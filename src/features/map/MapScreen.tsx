import { createElement, useEffect, useMemo, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  Heart,
  LocateFixed,
  Maximize2,
  Minus,
  Navigation,
  Plus,
  Search,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";

import { useFavorites } from "@/features/Favoritos/favorites.store";
import type { RestrictionFilter } from "@/features/home/domain/home.types";
import { useUserRestrictions } from "@/features/Perfil/hooks/useUserRestrictions";
import { availabilityView } from "@/features/restaurants/domain/establishmentView";
import type { RestrictionMatch } from "@/features/restaurants/domain/establishments.types";
import { RestaurantPhoto } from "@/features/restaurants/RestaurantPhoto";
import { getRestrictionStyle } from "@/features/restaurants/restrictionStyle";
import { AppShell } from "@/layouts/AppShell";

import {
  loadLeaflet,
  type LatLngTuple,
  type LeafletCircle,
  type LeafletCircleMarker,
  type LeafletMap,
  type LeafletMarker,
  type LeafletStatic,
} from "./leaflet";
import {
  directionsTo,
  distanceLabel,
  MAX_RESTRICTION_IDS,
  useMapBranches,
  type MapBounds,
  type MapBranch,
  type MapQuery,
} from "./useMapBranches";
import { locationFailureMessage, useUserLocation } from "./useUserLocation";

interface MapScreenProps {
  onNavigate: (screen: string) => void;
  /** Abre el detalle real del establecimiento de la sede (por id y slug). */
  onOpen: (id: string, slug: string | null) => void;
  /** Restricciones marcadas en Home; viven en `App` para conservarse al navegar. */
  selectedRestrictions: RestrictionFilter[];
  onSelectedRestrictionsChange: (selected: RestrictionFilter[]) => void;
}

/** Nombre de la sede cuando no repite el del establecimiento. */
function branchSubtitle(branch: MapBranch): string | null {
  const same =
    branch.branchName.toLocaleLowerCase("es") === branch.establishmentName.toLocaleLowerCase("es");
  return same ? null : branch.branchName;
}

const DEFAULT_CENTER: LatLngTuple = [-34.6037, -58.4116];
const DEFAULT_ZOOM = 12;
const FOCUS_ZOOM = 15;
const USER_ZOOM = 13;
const RADIUS_OPTIONS = [1, 3, 5, 10] as const;
const DEFAULT_RADIUS_KM = 5;

const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

const shadow = "shadow-[0_2px_10px_rgba(57,64,50,0.16)]";

const iconMarkupCache = new Map<string, string>();

function restrictionIconMarkup(restriction: string, size: number): string {
  const key = `${restriction}-${size}`;
  const cached = iconMarkupCache.get(key);
  if (cached) return cached;

  const { Icon, textColor } = getRestrictionStyle(restriction);
  const markup = renderToStaticMarkup(
    createElement(Icon, { width: size, height: size, color: textColor, strokeWidth: 2 }),
  );
  iconMarkupCache.set(key, markup);
  return markup;
}

const CREAM = "#FBF6E3";

function pinIcon(L: LeafletStatic, selected: boolean, restriction: string) {
  const { color } = getRestrictionStyle(restriction);
  const width = selected ? 46 : 36;
  const height = Math.round(width * 1.3);
  const iconSize = Math.round(width * 0.46);
  const outline = color === CREAM ? "#6C765D" : "#FFFFFF";

  const html = `
    <div style="position:relative;width:${width}px;height:${height}px;filter:drop-shadow(0 4px 5px rgba(57,64,50,.30));">
      <svg width="${width}" height="${height}" viewBox="0 0 40 52" style="position:absolute;inset:0;display:block;">
        <path d="M20 2C10.06 2 2 9.86 2 19.56c0 6.3 3.07 11.05 7.4 16.9l8.5 11.55a2.6 2.6 0 0 0 4.2 0l8.5-11.55C34.93 30.61 38 25.86 38 19.56 38 9.86 29.94 2 20 2Z"
          fill="${color}" stroke="${outline}" stroke-width="2.5" stroke-linejoin="round"/>
      </svg>
      <div style="position:absolute;left:0;right:0;top:${Math.round(height * 0.16)}px;display:flex;justify-content:center;">
        ${restrictionIconMarkup(restriction, iconSize)}
      </div>
    </div>`;

  return L.divIcon({
    html,
    className: "lyria-map-pin",
    iconSize: [width, height],
    iconAnchor: [width / 2, height - 2],
  });
}

function ColorDot({ restriction }: { restriction: string }) {
  return (
    <span
      aria-hidden
      className="h-2 w-2 shrink-0 rounded-full ring-1 ring-sage/30"
      style={{ backgroundColor: getRestrictionStyle(restriction).color }}
    />
  );
}

function ResultCard({ branch, onSelect }: { branch: MapBranch; onSelect: () => void }) {
  const status = availabilityView(branch.availability);
  const distance = distanceLabel(branch.distanceKm);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-[250px] shrink-0 snap-center items-center gap-3 rounded-[20px] bg-white p-2 text-left ${shadow} transition hover:-translate-y-0.5`}
    >
      <span className="block h-[64px] w-[64px] shrink-0 overflow-hidden rounded-[14px]">
        <RestaurantPhoto src={branch.imageUrl} iconSize={24} />
      </span>
      <span className="min-w-0 flex-1 pr-1">
        <span className="block truncate text-[13px] font-extrabold text-[#394032]">
          {branch.establishmentName}
        </span>
        <span className="mt-0.5 block truncate text-[10px] text-[#394032]/55">
          {branchSubtitle(branch) ?? branch.address}
        </span>
        <span
          className={`mt-0.5 block truncate text-[10px] font-bold ${
            status.open ? "text-leaf" : "text-sage"
          }`}
        >
          {status.text}
          {distance ? ` · ≈ ${distance}` : ""}
        </span>
        <span className="mt-1 flex gap-1">
          {branch.restrictions.slice(0, 4).map((restriction) => (
            <ColorDot key={restriction.id} restriction={restriction.name} />
          ))}
        </span>
      </span>
    </button>
  );
}

function BranchSheet({
  branch,
  isFavorite,
  onToggleFavorite,
  onOpen,
  onClose,
}: {
  branch: MapBranch;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onOpen: () => void;
  onClose: () => void;
}) {
  const status = availabilityView(branch.availability);
  const directions = directionsTo(branch);
  const distance = distanceLabel(branch.distanceKm);
  const subtitle = branchSubtitle(branch);

  const circleButton =
    "grid h-8 w-8 shrink-0 place-items-center rounded-full transition hover:opacity-80";

  return (
    <article className="max-h-[420px] overflow-y-auto rounded-t-[28px] bg-white px-5 pb-5 pt-2.5 shadow-[0_-8px_28px_rgba(57,64,50,0.16)]">
      <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#394032]/15" />

      <div className="flex items-start gap-3">
        <span className="block h-[72px] w-[72px] shrink-0 overflow-hidden rounded-[16px]">
          <RestaurantPhoto src={branch.imageUrl} iconSize={28} />
        </span>

        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-black leading-tight tracking-[-0.02em] text-[#394032]">
            {branch.establishmentName}
          </h2>
          {subtitle && <p className="mt-0.5 text-[12px] font-bold text-sage">{subtitle}</p>}
          {branch.address && (
            <p className="mt-0.5 text-[11px] text-[#394032]/60">{branch.address}</p>
          )}
          <p className={`mt-0.5 text-[11px] font-bold ${status.open ? "text-leaf" : "text-sage"}`}>
            {status.text}
            {status.hours ? ` · ${status.hours}` : ""}
          </p>
          {distance && (
            <p className="mt-0.5 text-[11px] font-semibold text-[#394032]/60">
              A ≈ {distance} · distancia aproximada en línea recta
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-col gap-1.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className={`${circleButton} bg-cream text-[#394032]/70`}
          >
            <X size={15} />
          </button>
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-pressed={isFavorite}
            aria-label={isFavorite ? "Quitar de favoritos" : "Guardar en favoritos"}
            className={`${circleButton} ${isFavorite ? "bg-rose text-white" : "bg-cream text-sage"}`}
          >
            <Heart size={15} fill={isFavorite ? "currentColor" : "none"} />
          </button>
        </div>
      </div>

      {branch.restrictions.length > 0 && (
        <>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {branch.restrictions.map((restriction) => (
              <li
                key={restriction.id}
                className="flex items-center gap-1.5 rounded-full bg-cream px-2.5 py-1 text-[10px] font-semibold text-[#394032]/75"
              >
                <ColorDot restriction={restriction.name} />
                {restriction.name}
                {restriction.level && <span className="text-[#394032]/45">· {restriction.level}</span>}
                {restriction.certified && (
                  <span className="flex items-center gap-0.5 font-extrabold text-sage">
                    <ShieldCheck size={11} strokeWidth={2.4} aria-hidden />
                    Certificado
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[10px] leading-snug text-[#394032]/50">
            Información declarada por la sede. Confirma siempre con el restaurante antes de consumir.
          </p>
        </>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onOpen}
          className="h-11 rounded-full bg-leaf text-[12px] font-extrabold text-white shadow-[0_6px_14px_rgba(163,177,83,0.30)] transition hover:opacity-90"
        >
          Ver restaurante
        </button>
        <a
          href={directions ?? undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!directions}
          className={`flex h-11 items-center justify-center gap-1.5 rounded-full bg-cream text-[12px] font-extrabold text-sage transition hover:opacity-80 ${
            directions ? "" : "pointer-events-none opacity-40"
          }`}
        >
          <Navigation size={15} />
          Cómo llegar
        </a>
      </div>
    </article>
  );
}

const floatingButton = `pointer-events-auto grid h-11 w-11 place-items-center rounded-full bg-white text-sage ${shadow} transition hover:bg-cream`;

export function MapScreen({
  onNavigate,
  onOpen,
  selectedRestrictions,
  onSelectedRestrictionsChange,
}: MapScreenProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { chips: userChips } = useUserRestrictions();
  const location = useUserLocation();

  const [search, setSearch] = useState("");
  const [restrictionMatch, setRestrictionMatch] = useState<RestrictionMatch>("all");
  const [radiusKm, setRadiusKm] = useState<number>(DEFAULT_RADIUS_KM);
  const [bounds, setBounds] = useState<MapBounds | null>(null);
  const [selected, setSelected] = useState<MapBranch | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [fitNonce, setFitNonce] = useState(0);

  const user = location.state.status === "granted" ? location.state.point : null;

  const selectedIds = useMemo(
    () => selectedRestrictions.map((restriction) => restriction.id),
    [selectedRestrictions],
  );

  const query = useMemo<MapQuery>(
    () => ({ search, restrictionIds: selectedIds, restrictionMatch, user, radiusKm, bounds }),
    [search, selectedIds, restrictionMatch, user, radiusKm, bounds],
  );

  const { data, loading, error, reload } = useMapBranches(query);
  const items = useMemo(() => data?.items ?? [], [data]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<LeafletStatic | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef(new Map<string, { marker: LeafletMarker; restriction: string }>());
  const userDotRef = useRef<LeafletCircleMarker | null>(null);
  const userCircleRef = useRef<LeafletCircle | null>(null);
  const itemsByIdRef = useRef(new Map<string, MapBranch>());
  /** `true` mientras la vista espera ajustarse a los resultados: los movimientos del mapa no fijan el área. */
  const awaitingFitRef = useRef(true);
  const fittedRef = useRef<unknown>(null);

  // Chips: restricciones reales del usuario más las marcadas en Home que no estén en su perfil.
  const chips = useMemo(() => {
    const list: RestrictionFilter[] = userChips.map((chip) => ({ id: chip.id, label: chip.label }));
    for (const restriction of selectedRestrictions) {
      if (!list.some((chip) => chip.id === restriction.id)) list.push(restriction);
    }
    return list;
  }, [userChips, selectedRestrictions]);

  const userIds = useMemo(() => userChips.map((chip) => chip.id), [userChips]);

  /** Restricción que da color a la marca: primero las filtradas, luego las del usuario. */
  function pinRestriction(branch: MapBranch): string {
    const byId = (ids: string[]) =>
      branch.restrictions.find((restriction) => ids.includes(restriction.id))?.name;
    return byId(selectedIds) ?? byId(userIds) ?? branch.restrictions[0]?.name ?? "";
  }

  /** Cambiar búsqueda o filtros conserva posición y zoom: solo se descarta la sede abierta. */
  function clearSelection() {
    setSelected(null);
  }

  /** Solo por pedido explícito (ver todas, centrar en mi ubicación, radio): la vista se reajusta a los resultados. */
  function resetArea() {
    awaitingFitRef.current = true;
    setBounds(null);
    setSelected(null);
  }

  function showNotice(text: string) {
    setNotice(text);
    window.setTimeout(() => setNotice(null), 3500);
  }

  function toggleRestriction(chip: RestrictionFilter) {
    const active = selectedIds.includes(chip.id);

    if (!active && selectedIds.length >= MAX_RESTRICTION_IDS) {
      showNotice(`Puedes combinar hasta ${MAX_RESTRICTION_IDS} restricciones.`);
      return;
    }

    onSelectedRestrictionsChange(
      active
        ? selectedRestrictions.filter((restriction) => restriction.id !== chip.id)
        : [...selectedRestrictions, chip],
    );
    clearSelection();
  }

  function showAll() {
    fittedRef.current = null;
    resetArea();
    setFitNonce((value) => value + 1);
  }

  function returnToRestaurants() {
    location.clear();
    setPanelOpen(false);
    showAll();
  }

  function clearFilters() {
    setSearch("");
    onSelectedRestrictionsChange([]);
    clearSelection();
  }

  function changeRadius(value: number) {
    setRadiusKm(value);
    resetArea();
  }

  function startLocating() {
    location.request(resetArea);
  }

  function stopLocating() {
    location.clear();
    setPanelOpen(false);
    clearSelection();
  }

  useEffect(() => {
    let cancelled = false;
    const markers = markersRef.current;

    loadLeaflet()
      .then((L) => {
        if (cancelled || !containerRef.current) return;
        leafletRef.current = L;

        const map = L.map(containerRef.current, {
          zoomControl: false,
          attributionControl: false,
        }).setView(DEFAULT_CENTER, DEFAULT_ZOOM);

        L.tileLayer(TILE_URL, { maxZoom: 19 }).addTo(map);

        // El área visible solo se consulta cuando ya se ajustó la vista a los resultados.
        map.on("moveend", () => {
          if (awaitingFitRef.current) return;
          const view = map.getBounds();
          setBounds({
            minLat: view.getSouth(),
            minLng: view.getWest(),
            maxLat: view.getNorth(),
            maxLng: view.getEast(),
          });
        });

        mapRef.current = map;
        setMapReady(true);
      })
      .catch(() => {
        if (!cancelled) setMapError("No se pudo cargar el mapa. Revisa tu conexión.");
      });

    return () => {
      cancelled = true;
      markers.forEach(({ marker }) => marker.remove());
      markers.clear();
      userDotRef.current = null;
      userCircleRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  // Ajusta la vista a los resultados de una consulta sin área: primera carga o pedido explícito.
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;

    if (error && bounds === null) {
      awaitingFitRef.current = false;
      return;
    }

    if (!data || data.query.bounds !== null || fittedRef.current === data) return;
    fittedRef.current = data;
    awaitingFitRef.current = false;

    const points = data.items.flatMap((branch) => (branch.position ? [branch.position] : []));
    if (points.length > 0 && data.query.user) {
      points.push([data.query.user.lat, data.query.user.lng]);
    }

    if (points.length > 1) {
      map.fitBounds(points, {
        paddingTopLeft: [40, 150],
        paddingBottomRight: [40, 190],
        maxZoom: FOCUS_ZOOM,
      });
    } else if (points[0]) {
      map.setView(points[0], FOCUS_ZOOM);
    } else if (data.query.user) {
      // Sin sedes cerca: se muestra dónde está la persona para que entienda el estado vacío.
      map.flyTo([data.query.user.lat, data.query.user.lng], USER_ZOOM, { duration: 0.6 });
    }
  }, [data, error, bounds, mapReady, fitNonce]);

  // Marcas: una por sede, sincronizadas por branchId sin reconstruirlas todas.
  const markerItems = useMemo(() => {
    const list = items.filter((branch) => branch.position);
    return selected?.position && !list.some((branch) => branch.id === selected.id)
      ? [...list, selected]
      : list;
  }, [items, selected]);

  useEffect(() => {
    itemsByIdRef.current = new Map(markerItems.map((branch) => [branch.id, branch]));

    const L = leafletRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map) return;

    const markers = markersRef.current;
    const wanted = new Set(markerItems.map((branch) => branch.id));

    markers.forEach(({ marker }, id) => {
      if (wanted.has(id)) return;
      marker.remove();
      markers.delete(id);
    });

    markerItems.forEach((branch) => {
      if (!branch.position) return;
      const restriction = pinRestriction(branch);
      const existing = markers.get(branch.id);

      if (existing) {
        if (existing.restriction !== restriction) {
          existing.marker.setIcon(pinIcon(L, branch.id === selected?.id, restriction));
          existing.restriction = restriction;
        }
        return;
      }

      const marker = L.marker(branch.position, {
        icon: pinIcon(L, false, restriction),
        title: `${branch.establishmentName} · ${branch.branchName}`,
      })
        .addTo(map)
        .on("click", () => {
          const clicked = itemsByIdRef.current.get(branch.id);
          if (clicked) setSelected(clicked);
        });
      markers.set(branch.id, { marker, restriction });
    });
    // `pinRestriction` depende solo de los ids ya listados en las dependencias.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markerItems, selectedIds, userIds, mapReady]);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map) return;

    markersRef.current.forEach(({ marker, restriction }, id) => {
      const isSelected = id === selected?.id;
      marker.setIcon(pinIcon(L, isSelected, restriction));
      marker.setZIndexOffset(isSelected ? 1000 : 0);
    });
  }, [selected, markerItems, mapReady]);

  function selectBranch(branch: MapBranch) {
    setSelected(branch);
    const map = mapRef.current;
    if (map && branch.position) {
      map.flyTo(branch.position, Math.max(map.getZoom(), FOCUS_ZOOM), { duration: 0.6 });
    }
  }

  // Punto y radio de la ubicación del usuario (solo en pantalla, nunca guardados).
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map) return;

    if (!user) {
      userDotRef.current?.remove();
      userCircleRef.current?.remove();
      userDotRef.current = null;
      userCircleRef.current = null;
      return;
    }

    const position: LatLngTuple = [user.lat, user.lng];

    if (userCircleRef.current) {
      userCircleRef.current.setLatLng(position).setRadius(radiusKm * 1000);
    } else {
      userCircleRef.current = L.circle(position, {
        radius: radiusKm * 1000,
        color: "#6C765D",
        weight: 1,
        fillColor: "#A3B153",
        fillOpacity: 0.1,
        interactive: false,
      }).addTo(map);
    }

    if (userDotRef.current) {
      userDotRef.current.setLatLng(position);
    } else {
      userDotRef.current = L.circleMarker(position, {
        radius: 8,
        color: "#ffffff",
        weight: 3,
        fillColor: "#6C765D",
        fillOpacity: 1,
      }).addTo(map);
    }
  }, [user, radiusKm, mapReady]);

  const emptyReason =
    !loading && !error && data && items.length === 0
      ? user
        ? "location"
        : data.query.bounds
          ? "area"
          : "filters"
      : null;

  const hasFilters = search.trim() !== "" || selectedIds.length > 0;
  const showEmpty = emptyReason !== null && !selected;

  const pill =
    mapError ??
    notice ??
    error ??
    (data?.truncated
      ? `Mostrando ${items.length} de ${data.totalItems} sedes. Acerca el mapa para ver el resto.`
      : null) ??
    (loading ? (mapReady ? "Buscando restaurantes…" : "Cargando mapa…") : null);

  const state = location.state;

  return (
    <AppShell activeTab="map" onNavigate={onNavigate}>
      <main className="relative -mb-[88px] h-[calc(100%+88px)] overflow-hidden bg-cream text-[#394032]">
        <div
          ref={containerRef}
          className="absolute inset-0 isolate z-0 [&_.leaflet-tile-pane]:[filter:saturate(0.55)_sepia(0.12)_brightness(1.03)]"
        />

        <div className="pointer-events-none absolute inset-x-0 top-0 z-[550] h-28 bg-gradient-to-b from-white/70 to-transparent" />

        <div className="pointer-events-none absolute inset-x-0 top-0 z-[600] pt-4">
          <div
            className={`pointer-events-auto mx-4 flex h-[48px] items-center gap-2.5 rounded-full bg-white pl-4 pr-1.5 ${shadow}`}
          >
            <Search size={17} className="shrink-0 text-sage" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                clearSelection();
              }}
              aria-label="Buscar restaurante"
              placeholder="Buscar restaurante o sede"
              className="min-w-0 flex-1 bg-transparent text-[13px] font-semibold text-[#394032] outline-none placeholder:font-medium placeholder:text-[#394032]/40 [&::-webkit-search-cancel-button]:hidden"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  clearSelection();
                }}
                aria-label="Borrar búsqueda"
                className="grid h-8 w-8 place-items-center rounded-full text-[#394032]/50 hover:bg-cream"
              >
                <X size={16} />
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate("profile")}
              aria-label="Abrir perfil"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sage text-white"
            >
              <UserRound size={16} strokeWidth={2} />
            </button>
          </div>

          {chips.length > 0 && (
            <div className="pointer-events-auto mt-2.5 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {chips.map((chip) => {
                const active = selectedIds.includes(chip.id);
                const { color, Icon } = getRestrictionStyle(chip.label);
                const iconColor = color === CREAM ? "#6C765D" : color;

                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleRestriction(chip)}
                    className={`flex h-[39px] shrink-0 items-center gap-2 rounded-full border px-3.5 shadow-[0_4px_12px_rgba(57,64,50,0.12)] transition-all duration-200 ${
                      active
                        ? "border-[#A3B153] bg-[#A3B153] text-white"
                        : "border-[#EAE6DD] bg-white text-[#6C765D] hover:border-[#A3B153]/40"
                    }`}
                  >
                    <Icon
                      className="h-3.5 w-3.5"
                      strokeWidth={1.9}
                      style={{ color: active ? "#FFFFFF" : iconColor }}
                    />
                    <span className="whitespace-nowrap text-[10px] font-bold">{chip.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {selectedIds.length > 1 && (
            <div
              role="group"
              aria-label="Cómo combinar las restricciones"
              className={`pointer-events-auto mx-4 flex w-fit items-center gap-1 rounded-full bg-white p-1 text-[10px] font-bold ${shadow}`}
            >
              <span className="pl-2 pr-1 text-[#394032]/55">Sedes que cumplan</span>
              {(
                [
                  ["all", "todas"],
                  ["any", "alguna"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={restrictionMatch === value}
                  onClick={() => {
                    setRestrictionMatch(value);
                    clearSelection();
                  }}
                  className={`h-6 rounded-full px-2.5 transition ${
                    restrictionMatch === value ? "bg-sage text-white" : "text-sage hover:bg-cream"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {pill && (
          <div className="pointer-events-none absolute inset-x-0 top-[168px] z-[600] flex justify-center px-6">
            <p
              role={error ? "alert" : "status"}
              className={`pointer-events-auto flex max-w-full items-center gap-2 rounded-full bg-white px-4 py-2 text-[11px] font-bold text-sage ${shadow}`}
            >
              <span className="min-w-0">{pill}</span>
              {pill === error && (
                <button
                  type="button"
                  onClick={reload}
                  className="shrink-0 rounded-full bg-cream px-2.5 py-1 text-[10px] font-extrabold"
                >
                  Reintentar
                </button>
              )}
            </p>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-[70px] z-[600]">
          {panelOpen && (
            <div
              className={`pointer-events-auto mx-4 mb-2.5 rounded-[20px] bg-white px-4 py-3 text-[12px] text-[#394032] ${shadow}`}
            >
              {state.status === "granted" ? (
                <>
                  <p className="font-bold">Sedes cercanas a tu ubicación</p>
                  <div role="group" aria-label="Radio de búsqueda" className="mt-2 flex flex-wrap gap-1.5">
                    {RADIUS_OPTIONS.map((option) => (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={radiusKm === option}
                        onClick={() => changeRadius(option)}
                        className={`h-8 rounded-full px-3 text-[11px] font-bold transition ${
                          radiusKm === option ? "bg-sage text-white" : "bg-cream text-sage hover:opacity-80"
                        }`}
                      >
                        {option} km
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={stopLocating}
                    className="mt-2.5 text-[11px] font-extrabold text-sage underline underline-offset-2"
                  >
                    Dejar de usar mi ubicación
                  </button>
                </>
              ) : state.status === "asking" ? (
                <p role="status" className="font-bold text-sage">
                  Obteniendo tu ubicación…
                </p>
              ) : state.status === "error" ? (
                <>
                  <p role="alert" className="font-semibold">
                    {locationFailureMessage(state.failure)}
                  </p>
                  <div className="mt-2.5 flex gap-2">
                    {state.failure !== "unsupported" && (
                      <button
                        type="button"
                        onClick={startLocating}
                        className="h-8 rounded-full bg-sage px-4 text-[11px] font-extrabold text-white"
                      >
                        Reintentar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        location.clear();
                        setPanelOpen(false);
                      }}
                      className="h-8 rounded-full bg-cream px-4 text-[11px] font-extrabold text-sage"
                    >
                      Cerrar
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="font-bold">¿Usar tu ubicación?</p>
                  <p className="mt-1 text-[11px] leading-snug text-[#394032]/65">
                    Se usa solo para mostrar las sedes más cercanas y su distancia aproximada. No la guardamos en
                    tu dispositivo ni en tu cuenta.
                  </p>
                  <div className="mt-2.5 flex gap-2">
                    <button
                      type="button"
                      onClick={startLocating}
                      className="h-8 rounded-full bg-sage px-4 text-[11px] font-extrabold text-white"
                    >
                      Permitir
                    </button>
                    <button
                      type="button"
                      onClick={() => setPanelOpen(false)}
                      className="h-8 rounded-full bg-cream px-4 text-[11px] font-extrabold text-sage"
                    >
                      Ahora no
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          <div className="mb-2.5 flex items-end justify-between px-4">
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
              className="pointer-events-auto rounded-full bg-white/80 px-2 py-0.5 text-[8px] text-[#394032]/60"
            >
              © OpenStreetMap contributors
            </a>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => mapRef.current?.zoomIn()}
                aria-label="Acercar"
                className={floatingButton}
              >
                <Plus size={19} />
              </button>
              <button
                type="button"
                onClick={() => mapRef.current?.zoomOut()}
                aria-label="Alejar"
                className={floatingButton}
              >
                <Minus size={19} />
              </button>
              <button
                type="button"
                onClick={showAll}
                aria-label="Ver todas las sedes"
                title="Ver todas las sedes"
                className={floatingButton}
              >
                <Maximize2 size={17} />
              </button>
              <button
                type="button"
                onClick={() => setPanelOpen((open) => !open)}
                aria-label="Mi ubicación"
                aria-expanded={panelOpen}
                className={`${floatingButton} ${user ? "!bg-sage !text-white" : ""}`}
              >
                <LocateFixed size={19} />
              </button>
            </div>
          </div>

          {selected ? (
            <div className="pointer-events-auto">
              <BranchSheet
                branch={selected}
                isFavorite={isFavorite(selected.establishmentId)}
                onToggleFavorite={() => toggleFavorite(selected.establishmentId)}
                onOpen={() => onOpen(selected.establishmentId, selected.establishmentSlug)}
                onClose={() => setSelected(null)}
              />
            </div>
          ) : showEmpty ? (
            <div
              className={`pointer-events-auto mx-4 mb-4 rounded-[20px] bg-white px-4 py-3 text-[12px] font-bold text-sage ${shadow}`}
            >
              <p>
                {emptyReason === "location"
                  ? `No hay restaurantes a menos de ${radiusKm} km de tu ubicación.`
                  : emptyReason === "area"
                    ? hasFilters
                    ? "No hay restaurantes en esta zona con tu búsqueda o filtros."
                    : "No hay restaurantes en esta zona del mapa."
                    : "Ningún restaurante coincide con tu búsqueda o filtros."}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {emptyReason !== "filters" && (
                  <button
                    type="button"
                    onClick={emptyReason === "location" ? returnToRestaurants : showAll}
                    className="h-8 rounded-full bg-sage px-4 text-[11px] font-extrabold text-white"
                  >
                    Volver al área de restaurantes
                  </button>
                )}
                {emptyReason !== "location" && hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="h-8 rounded-full bg-cream px-4 text-[11px] font-extrabold text-sage"
                  >
                    Quitar filtros
                  </button>
                )}
              </div>
            </div>
          ) : items.length > 0 ? (
            <div className="pointer-events-auto flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-4 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {items.map((branch) => (
                <ResultCard key={branch.id} branch={branch} onSelect={() => selectBranch(branch)} />
              ))}
            </div>
          ) : null}
        </div>
      </main>
    </AppShell>
  );
}
