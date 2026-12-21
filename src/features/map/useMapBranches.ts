import { useCallback, useEffect, useState } from "react";

import type {
  Branch,
  BranchAddress,
  BranchAvailability,
  EstablishmentDetail,
} from "@/features/restaurants/domain/establishments.types";
import { getEstablishmentBySlug } from "@/features/restaurants/services/establishments.api";
import { loadEstablishments } from "@/features/restaurants/services/establishmentsStore";

import { complianceLabel } from "@/features/restaurants/domain/establishmentView";

import type { LatLngTuple } from "./leaflet";

export interface MapBranch {
  id: string;
  establishmentId: string;
  establishmentName: string;
  establishmentSlug: string;
  description: string;
  branchName: string;
  address: string;
  neighborhood: string;
  position: LatLngTuple | null;
  restrictions: { id: string; name: string; level: string | null }[];
  availability: BranchAvailability | null;
  phone: string | null;
  whatsApp: string | null;
  imageUrl: string | null;
}

function formatAddress(address: BranchAddress | null): string {
  if (!address) return "";

  const street = [address.street, address.number].filter(Boolean).join(" ");
  return [street, address.neighborhood, address.city]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
}

function primaryImage(branch: Branch): string | null {
  const images = (branch.images ?? []).filter((image) => image.url);
  const primary = images.find((image) => image.isPrimary) ?? images[0];
  return primary?.url ?? null;
}

export function toMapBranches(detail: EstablishmentDetail): MapBranch[] {
  const establishmentName = detail.name?.trim() || "Restaurante";

  return (detail.branches ?? []).map((branch) => ({
    id: branch.id,
    establishmentId: detail.id,
    establishmentName,
    establishmentSlug: detail.slug ?? "",
    description: detail.description ?? "",
    branchName: branch.name?.trim() || establishmentName,
    address: formatAddress(branch.address),
    neighborhood: branch.address?.neighborhood?.trim() ?? "",
    position: branch.location
      ? [branch.location.latitude, branch.location.longitude]
      : null,
    restrictions: (branch.restrictions ?? [])
      .map((restriction) => ({
        id: restriction.id,
        name: restriction.name?.trim() ?? "",
        level: complianceLabel(restriction),
      }))
      .filter((restriction) => restriction.name !== ""),
    availability: branch.availability,
    phone: branch.contact?.phone ?? null,
    whatsApp: branch.contact?.whatsApp ?? null,
    imageUrl: primaryImage(branch) ?? detail.logoUrl ?? null,
  }));
}

interface UseMapBranchesResult {
  branches: MapBranch[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/** Las sedes cambian poco: se reutilizan unos minutos para no repetir una petición por establecimiento. */
const BRANCHES_FRESH_MS = 5 * 60_000;
let cache: { items: MapBranch[]; at: number } | null = null;

/**
 * El listado público no trae coordenadas: hay que pedir el detalle de cada
 * establecimiento (una petición por local) para ubicar sus sedes.
 */
export function useMapBranches(): UseMapBranchesResult {
  const [branches, setBranches] = useState<MapBranch[]>(cache?.items ?? []);
  const [loading, setLoading] = useState(cache === null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };

    async function load() {
      const establishments = await loadEstablishments({ force: attempt > 0 });

      const results = await Promise.allSettled(
        establishments
          .filter((item) => item.slug)
          .map((item) => getEstablishmentBySlug(item.slug ?? "", options)),
      );

      if (results.length > 0 && results.every((result) => result.status === "rejected")) {
        throw new Error("No se pudo cargar ninguna sede.");
      }

      return results.flatMap((result) =>
        result.status === "fulfilled" ? toMapBranches(result.value) : [],
      );
    }

    if (attempt === 0 && cache && Date.now() - cache.at < BRANCHES_FRESH_MS) {
      return;
    }

    load()
      .then((items) => {
        cache = { items, at: Date.now() };
        setBranches(items);
        setError(null);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError("No pudimos cargar los restaurantes del mapa.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [attempt]);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setAttempt((value) => value + 1);
  }, []);

  return { branches, loading, error, reload };
}
