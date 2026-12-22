import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { HttpError, NetworkError, TimeoutError } from "@/core/http/apiClient";

import { addressLine, complianceLabel } from "@/features/restaurants/domain/establishmentView";
import type {
  BranchAvailability,
  MapBranchFilters,
  MapBranchItem,
  RestrictionMatch,
} from "@/features/restaurants/domain/establishments.types";
import { listAllMapBranches } from "@/features/restaurants/services/establishments.api";

import type { LatLngTuple } from "./leaflet";

/** Sede lista para dibujar: solo contiene lo que devuelve `GET /public/branches/map`. */
export interface MapBranch {
  /** `branchId` del backend; identifica la marca. */
  id: string;
  establishmentId: string;
  establishmentName: string;
  establishmentSlug: string | null;
  branchName: string;
  address: string;
  position: LatLngTuple | null;
  restrictions: { id: string; name: string; level: string | null; certified: boolean }[];
  availability: BranchAvailability | null;
  /** `primaryImage.url`, o el logo si la sede no tiene imagen; `null` si no hay ninguna. */
  imageUrl: string | null;
  /** Distancia aproximada en línea recta, solo si la consulta incluyó la ubicación. */
  distanceKm: number | null;
}

export function toMapBranch(item: MapBranchItem): MapBranch {
  const establishmentName = item.establishment.name?.trim() || "Restaurante";
  const { location } = item;

  return {
    id: item.branchId,
    establishmentId: item.establishment.id,
    establishmentName,
    establishmentSlug: item.establishment.slug?.trim() || null,
    branchName: item.name?.trim() || establishmentName,
    address: addressLine(item.address) ?? "",
    position: location ? [location.latitude, location.longitude] : null,
    restrictions: (item.restrictions ?? [])
      .map((restriction) => ({
        id: restriction.id,
        name: restriction.name?.trim() ?? "",
        level: complianceLabel(restriction),
        certified: restriction.isCertified,
      }))
      .filter((restriction) => restriction.name !== ""),
    availability: item.availability,
    imageUrl: item.primaryImage?.url || item.establishment.logoUrl || null,
    distanceKm: item.distanceKm,
  };
}

export interface MapBounds {
  minLat: number;
  minLng: number;
  maxLat: number;
  maxLng: number;
}

export interface UserPoint {
  lat: number;
  lng: number;
}

export interface MapQuery {
  search: string;
  restrictionIds: string[];
  restrictionMatch: RestrictionMatch;
  user: UserPoint | null;
  radiusKm: number;
  /** Área visible; `null` mientras la vista aún se ajusta a todos los resultados. */
  bounds: MapBounds | null;
}

/** El backend admite como máximo 10 restricciones por consulta. */
export const MAX_RESTRICTION_IDS = 10;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round = (value: number, decimals: number) => Number(value.toFixed(decimals));

/** Limita los límites visibles al rango que acepta el API (el mapa puede mostrar el mundo repetido). */
export function clampBounds(bounds: MapBounds): MapBounds {
  return {
    minLat: round(clamp(bounds.minLat, -90, 90), 5),
    maxLat: round(clamp(bounds.maxLat, -90, 90), 5),
    minLng: round(clamp(bounds.minLng, -180, 180), 5),
    maxLng: round(clamp(bounds.maxLng, -180, 180), 5),
  };
}

/** Traduce el estado de pantalla a los parámetros del endpoint. */
export function buildMapFilters(query: MapQuery): Omit<MapBranchFilters, "page" | "pageSize"> {
  const search = query.search.trim();

  return {
    ...(search ? { search } : {}),
    ...(query.restrictionIds.length > 0
      ? {
          restrictionIds: query.restrictionIds.slice(0, MAX_RESTRICTION_IDS),
          restrictionMatch: query.restrictionMatch,
        }
      : {}),
    // La ubicación se redondea (~100 m): basta para una distancia aproximada.
    ...(query.user
      ? { lat: round(query.user.lat, 3), lng: round(query.user.lng, 3), radiusKm: query.radiusKm }
      : {}),
    ...(query.bounds ? clampBounds(query.bounds) : {}),
  };
}

export function mapErrorMessage(cause: unknown): string {
  if (cause instanceof HttpError && cause.status === 400) {
    return "Los filtros seleccionados no son válidos.";
  }
  if (cause instanceof NetworkError || cause instanceof TimeoutError) {
    return "No pudimos conectar con el servidor. Revisa tu conexión.";
  }
  return "No pudimos cargar los restaurantes del mapa.";
}

/** "0,8 km": distancia aproximada en línea recta que devuelve el backend. */
export function distanceLabel(distanceKm: number | null): string | null {
  if (distanceKm === null || !Number.isFinite(distanceKm)) return null;
  return `${distanceKm.toLocaleString("es-AR", { maximumFractionDigits: 1 })} km`;
}

/** Ruta en Google Maps hacia las coordenadas reales de la sede (o, sin ellas, su dirección). */
export function directionsTo(branch: MapBranch): string | null {
  const destination = branch.position
    ? branch.position.join(",")
    : branch.address
      ? encodeURIComponent(branch.address)
      : null;
  return destination ? `https://www.google.com/maps/dir/?api=1&destination=${destination}` : null;
}

/** Espera tras el último cambio antes de consultar: evita una petición por cada movimiento del mapa. */
export const QUERY_DEBOUNCE_MS = 400;

export interface MapData {
  items: MapBranch[];
  totalItems: number;
  /** `true` si el backend tiene más sedes de las que se descargaron. */
  truncated: boolean;
  /** Consulta que originó esta respuesta. */
  query: MapQuery;
}

interface Settled {
  requestKey: string;
  data: MapData | null;
  error: string | null;
}

interface UseMapBranchesResult {
  data: MapData | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

export function useMapBranches(query: MapQuery): UseMapBranchesResult {
  const filters = useMemo(() => buildMapFilters(query), [query]);
  const filtersKey = JSON.stringify(filters);

  const latest = useRef({ query, filtersKey });
  useEffect(() => {
    latest.current = { query, filtersKey };
  });

  // Consulta "activa": sigue a la pedida con un retraso, salvo la primera, que sale de inmediato.
  const [active, setActive] = useState({ query, filtersKey });
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(
      // Mismos parámetros que la consulta en curso: no se repite la petición.
      () => setActive((current) => (current.filtersKey === latest.current.filtersKey ? current : latest.current)),
      QUERY_DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [filtersKey]);

  const requestKey = `${active.filtersKey}#${attempt}`;

  useEffect(() => {
    const controller = new AbortController();

    listAllMapBranches(JSON.parse(active.filtersKey) as MapBranchFilters, {
      signal: controller.signal,
    })
      .then((result) => {
        // Una respuesta anterior a un cambio de filtros o de área nunca pisa a la vigente.
        if (controller.signal.aborted) return;
        setSettled({
          requestKey,
          error: null,
          data: {
            items: result.items.map(toMapBranch),
            totalItems: result.totalItems,
            truncated: result.truncated,
            query: active.query,
          },
        });
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setSettled({ requestKey, data: null, error: mapErrorMessage(cause) });
      });

    return () => controller.abort();
  }, [requestKey, active]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  const current = settled?.requestKey === requestKey ? settled : null;
  const waiting = active.filtersKey !== filtersKey;

  return {
    data: current ? current.data : (settled?.data ?? null),
    loading: current === null || waiting,
    error: current?.error ?? null,
    reload,
  };
}
