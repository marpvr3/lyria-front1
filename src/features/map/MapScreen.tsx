import { createElement, useEffect, useMemo, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  ChevronRight,
  Heart,
  LocateFixed,
  Navigation,
  Phone,
  Search,
  UserRound,
  X,
} from "lucide-react";

import { useFavorites } from "@/features/Favoritos/favorites.store";
import { useUserRestrictions } from "@/features/Perfil/hooks/useUserRestrictions";
import { availabilityView, phoneHref } from "@/features/restaurants/domain/establishmentView";
import { RestaurantPhoto } from "@/features/restaurants/RestaurantPhoto";
import { getRestrictionStyle } from "@/features/restaurants/restrictionStyle";
import { AppShell } from "@/layouts/AppShell";

import {
  loadLeaflet,
  type LatLngTuple,
  type LeafletCircleMarker,
  type LeafletMap,
  type LeafletMarker,
  type LeafletStatic,
} from "./leaflet";
import { useMapBranches, type MapBranch } from "./useMapBranches";

interface MapScreenProps {
  onNavigate: (screen: string) => void;
  /** Abre el detalle real del establecimiento de la sede (por slug). */
  onOpen: (id: string, slug: string | null) => void;
}

function directionsTo(branch: MapBranch): string | null {
  const destination = branch.position
    ? branch.position.join(",")
    : branch.address
      ? encodeURIComponent(branch.address)
      : null;
  return destination ? `https://www.google.com/maps/dir/?api=1&destination=${destination}` : null;
}

/** Nombre del local y, si la sede tiene uno propio, el de la sede. */
function branchTitle(branch: MapBranch): string {
  return branch.branchName === branch.establishmentName
    ? branch.establishmentName
    : `${branch.establishmentName} · ${branch.branchName}`;
}

const DEFAULT_CENTER: LatLngTuple = [-34.6037, -58.4116];
const DEFAULT_ZOOM = 12;
const FOCUS_ZOOM = 15;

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

function ResultCard({
  branch,
  onSelect,
}: {
  branch: MapBranch;
  onSelect: () => void;
}) {
  const status = availabilityView(branch.availability);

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
          {branchTitle(branch)}
        </span>
        {(branch.neighborhood || branch.address) && (
          <span className="mt-0.5 block truncate text-[10px] text-[#394032]/55">
            {branch.neighborhood || branch.address}
          </span>
        )}
        <span
          className={`mt-0.5 block truncate text-[10px] font-bold ${
            status.open ? "text-leaf" : "text-sage"
          }`}
        >
          {status.text}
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

function RestaurantSheet({
  branch,
  userRestrictionIds,
  isFavorite,
  onToggleFavorite,
  onOpen,
  onClose,
}: {
  branch: MapBranch;
  userRestrictionIds: string[];
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onOpen: () => void;
  onClose: () => void;
}) {
  const status = availabilityView(branch.availability);
  const matching = branch.restrictions.filter((restriction) => userRestrictionIds.includes(restriction.id));
  const directions = directionsTo(branch);
  const phone = phoneHref(branch.phone);

  const actionClass =
    "flex flex-col items-center gap-1 text-[10px] font-bold text-sage transition hover:opacity-80";
  const circleClass = "grid h-11 w-11 place-items-center rounded-full";
  const disabledClass = "pointer-events-none opacity-40";

  return (
    <article className="rounded-t-[28px] bg-white px-5 pb-5 pt-2.5 shadow-[0_-8px_28px_rgba(57,64,50,0.16)]">
      <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#394032]/15" />

      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Ver detalle de ${branch.establishmentName}`}
          className="block h-[72px] w-[72px] shrink-0 overflow-hidden rounded-[16px]"
        >
          <RestaurantPhoto src={branch.imageUrl} iconSize={28} />
        </button>

        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[18px] font-black leading-tight tracking-[-0.02em] text-[#394032]">
            {branchTitle(branch)}
          </h2>
          {branch.address && (
            <p className="mt-0.5 line-clamp-2 text-[11px] text-[#394032]/60">{branch.address}</p>
          )}
          <p className={`mt-0.5 text-[11px] font-bold ${status.open ? "text-leaf" : "text-sage"}`}>
            {status.text}
            {status.hours ? ` · ${status.hours}` : ""}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cream text-[#394032]/70 hover:bg-sage/15"
        >
          <X size={15} />
        </button>
      </div>

      {userRestrictionIds.length > 0 && matching.length > 0 && (
        <p className="mt-3 rounded-[12px] bg-cream px-3 py-2 text-[11px] font-bold text-sage">
          Esta sede registra {matching.length} de tus {userRestrictionIds.length} restricciones
        </p>
      )}

      <ul className="mt-3 flex flex-wrap gap-1.5">
        {branch.restrictions.map((restriction) => (
          <li
            key={restriction.id}
            className="flex items-center gap-1.5 rounded-full bg-cream px-2.5 py-1 text-[10px] font-semibold text-[#394032]/75"
          >
            <ColorDot restriction={restriction.name} />
            {restriction.name}
            {restriction.level && <span className="text-[#394032]/40">· {restriction.level}</span>}
          </li>
        ))}
      </ul>

      <div className="mt-4 grid grid-cols-4 gap-2">
        <a
          href={directions ?? undefined}
          target="_blank"
          rel="noreferrer"
          aria-disabled={!directions}
          className={`${actionClass} ${directions ? "" : disabledClass}`}
        >
          <span className={`${circleClass} bg-leaf text-white shadow-[0_6px_14px_rgba(163,177,83,0.30)]`}>
            <Navigation size={18} />
          </span>
          Cómo llegar
        </a>
        <a
          href={phone ?? undefined}
          aria-disabled={!phone}
          className={`${actionClass} ${phone ? "" : disabledClass}`}
        >
          <span className={`${circleClass} bg-cream`}>
            <Phone size={18} />
          </span>
          Llamar
        </a>
        <button type="button" onClick={onToggleFavorite} aria-pressed={isFavorite} className={actionClass}>
          <span className={`${circleClass} ${isFavorite ? "bg-rose text-white" : "bg-cream"}`}>
            <Heart size={18} fill={isFavorite ? "currentColor" : "none"} />
          </span>
          {isFavorite ? "Guardado" : "Guardar"}
        </button>
        <button type="button" onClick={onOpen} className={actionClass}>
          <span className={`${circleClass} bg-cream`}>
            <ChevronRight size={20} />
          </span>
          Ver más
        </button>
      </div>
    </article>
  );
}

export function MapScreen({ onNavigate, onOpen }: MapScreenProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { chips: userChips } = useUserRestrictions();
  const { branches, loading, error, reload } = useMapBranches();
  const userRestrictionIds = useMemo(() => userChips.map((chip) => chip.id), [userChips]);
  const userRestrictions = useMemo(() => userChips.map((chip) => chip.label), [userChips]);

  const [search, setSearch] = useState("");
  const [activeChip, setActiveChip] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<LeafletStatic | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef(new Map<string, LeafletMarker>());
  const userDotRef = useRef<LeafletCircleMarker | null>(null);

  const chips = useMemo(() => {
    const all = new Set<string>();
    branches.forEach((branch) => branch.restrictions.forEach((item) => all.add(item.name)));
    const mine = userRestrictions.filter((name) => all.has(name));
    const rest = [...all].filter((name) => !mine.includes(name)).sort((a, b) => a.localeCompare(b, "es"));
    return [...mine, ...rest];
  }, [branches, userRestrictions]);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("es");
    return branches.filter((branch) => {
      const matchesChip =
        activeChip === null || branch.restrictions.some((item) => item.name === activeChip);
      const matchesSearch =
        term === "" ||
        `${branch.establishmentName} ${branch.branchName} ${branch.neighborhood} ${branch.address}`
          .toLocaleLowerCase("es")
          .includes(term);
      return matchesChip && matchesSearch;
    });
  }, [branches, activeChip, search]);

  // Solo se dibujan sedes con coordenadas reales; nunca se estima una ubicación.
  const located = useMemo(() => filtered.filter((branch) => branch.position), [filtered]);
  const selected = filtered.find((branch) => branch.id === selectedId) ?? null;

  const pinRestriction = useMemo(() => {
    const byId = new Map<string, string>();
    located.forEach((branch) => {
      const names = branch.restrictions.map((item) => item.name);
      const chosen =
        (activeChip && names.includes(activeChip) ? activeChip : undefined) ??
        names.find((name) => userRestrictions.includes(name)) ??
        names[0] ??
        "";
      byId.set(branch.id, chosen);
    });
    return byId;
  }, [located, activeChip, userRestrictions]);

  function showNotice(text: string) {
    setNotice(text);
    window.setTimeout(() => setNotice(null), 3000);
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

        mapRef.current = map;
        setMapReady(true);
      })
      .catch(() => {
        if (!cancelled) setMapError("No se pudo cargar el mapa. Revisa tu conexión.");
      });

    return () => {
      cancelled = true;
      markers.forEach((marker) => marker.remove());
      markers.clear();
      userDotRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map) return;

    const markers = markersRef.current;
    markers.forEach((marker) => marker.remove());
    markers.clear();

    located.forEach((branch) => {
      if (!branch.position) return;
      const marker = L.marker(branch.position, {
        icon: pinIcon(L, false, pinRestriction.get(branch.id) ?? ""),
        title: branchTitle(branch),
      })
        .addTo(map)
        .on("click", () => setSelectedId(branch.id));
      markers.set(branch.id, marker);
    });

    const points = located.flatMap((branch) => (branch.position ? [branch.position] : []));
    if (points.length > 1) map.fitBounds(points, { padding: [50, 50], maxZoom: FOCUS_ZOOM });
    else if (points.length === 1 && points[0]) map.setView(points[0], FOCUS_ZOOM);
  }, [located, pinRestriction, mapReady]);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map) return;

    markersRef.current.forEach((marker, id) => {
      const isSelected = id === selectedId;
      marker.setIcon(pinIcon(L, isSelected, pinRestriction.get(id) ?? ""));
      marker.setZIndexOffset(isSelected ? 1000 : 0);
    });

    if (selected?.position) {
      map.flyTo(selected.position, Math.max(map.getZoom(), FOCUS_ZOOM), { duration: 0.6 });
    }
  }, [selected, selectedId, located, pinRestriction, mapReady]);

  function locateMe() {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;

    if (!("geolocation" in navigator)) {
      showNotice("Tu navegador no permite obtener la ubicación.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const position: LatLngTuple = [coords.latitude, coords.longitude];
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
        map.flyTo(position, FOCUS_ZOOM, { duration: 0.8 });
      },
      () => showNotice("No pudimos obtener tu ubicación."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const message =
    mapError ??
    notice ??
    error ??
    (loading ? "Cargando restaurantes…" : !mapReady ? "Cargando mapa…" : null);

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
                setSelectedId(null);
              }}
              placeholder="Buscar restaurante o barrio"
              className="min-w-0 flex-1 bg-transparent text-[13px] font-semibold text-[#394032] outline-none placeholder:font-medium placeholder:text-[#394032]/40 [&::-webkit-search-cancel-button]:hidden"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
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

          <div className="pointer-events-auto mt-2.5 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {chips.map((name) => {
              const active = name === activeChip;
              const { color, Icon } = getRestrictionStyle(name);
              const iconColor = color === CREAM ? "#6C765D" : color;

              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    setActiveChip(active ? null : name);
                    setSelectedId(null);
                  }}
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
                  <span className="whitespace-nowrap text-[10px] font-bold">{name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {message && (
          <div className="pointer-events-none absolute inset-x-0 top-[120px] z-[600] flex justify-center px-6">
            <p
              className={`pointer-events-auto flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[11px] font-bold text-sage ${shadow}`}
            >
              {message}
              {message === error && (
                <button type="button" onClick={reload} className="rounded-full bg-cream px-2.5 py-1 text-[10px] font-extrabold">
                  Reintentar
                </button>
              )}
            </p>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-[70px] z-[600]">
          {!selected && (
            <div className="mb-2.5 flex items-end justify-between px-4">
              <span className="rounded-full bg-white/80 px-2 py-0.5 text-[8px] text-[#394032]/50">
                © OpenStreetMap
              </span>
              <button
                type="button"
                onClick={locateMe}
                aria-label="Mi ubicación"
                className={`pointer-events-auto grid h-11 w-11 place-items-center rounded-full bg-white text-sage ${shadow} hover:bg-cream`}
              >
                <LocateFixed size={19} />
              </button>
            </div>
          )}

          {selected ? (
            <div className="pointer-events-auto">
              <RestaurantSheet
                branch={selected}
                userRestrictionIds={userRestrictionIds}
                isFavorite={isFavorite(selected.establishmentId)}
                onToggleFavorite={() => toggleFavorite(selected.establishmentId)}
                onOpen={() => onOpen(selected.establishmentId, selected.establishmentSlug || null)}
                onClose={() => setSelectedId(null)}
              />
            </div>
          ) : filtered.length === 0 ? (
            <div className={`pointer-events-auto mx-4 mb-4 rounded-[20px] bg-white px-4 py-3 text-[12px] font-bold text-sage ${shadow}`}>
              {loading || error
                ? "Los restaurantes del mapa aparecerán aquí."
                : "No hay restaurantes que coincidan con tu búsqueda."}
            </div>
          ) : (
            <div className="pointer-events-auto flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-4 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {filtered.map((branch) => (
                <ResultCard
                  key={branch.id}
                  branch={branch}
                  onSelect={() => setSelectedId(branch.id)}
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </AppShell>
  );
}
