import { createElement, useEffect, useMemo, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  ChevronRight,
  Heart,
  LocateFixed,
  Navigation,
  Phone,
  Search,
  Star,
  UserRound,
  X,
} from "lucide-react";

import { useFavorites } from "@/features/Favoritos/favorites.store";
import type { Restaurant } from "@/features/home/domain/home.types";
import { useUserRestrictions } from "@/features/Perfil/hooks/useUserRestrictions";
import {
  directionsUrl,
  getRestaurantDetails,
  todayStatus,
} from "@/features/restaurants/restaurantDetails";
import { restaurantImage } from "@/features/restaurants/restaurantImage";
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

interface MapScreenProps {
  restaurants: Restaurant[];
  onNavigate: (screen: string) => void;
  onOpen: (id: string) => void;
}

const DEFAULT_CENTER: LatLngTuple = [-34.6037, -58.4116];
const DEFAULT_ZOOM = 12;
const FOCUS_ZOOM = 15;

const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

const shadow = "shadow-[0_2px_10px_rgba(57,64,50,0.16)]";

const iconMarkupCache = new Map<string, string>();

function restrictionIconMarkup(restriction: string): string {
  const cached = iconMarkupCache.get(restriction);
  if (cached) return cached;

  const { Icon } = getRestrictionStyle(restriction);
  const markup = renderToStaticMarkup(
    createElement(Icon, { width: 16, height: 16, color: "#ffffff", strokeWidth: 2.2 }),
  );
  iconMarkupCache.set(restriction, markup);
  return markup;
}

function pinIcon(L: LeafletStatic, selected: boolean, restriction: string) {
  const { color } = getRestrictionStyle(restriction);
  const size = selected ? 44 : 34;

  const html = `
    <div style="position:relative;width:${size}px;height:${size + 8}px;transition:transform .2s;">
      <div style="position:absolute;left:50%;bottom:1px;width:10px;height:10px;
        transform:translateX(-50%) rotate(45deg);background:${color};
        border-right:2.5px solid #fff;border-bottom:2.5px solid #fff;"></div>
      <div style="position:absolute;top:0;left:0;width:${size}px;height:${size}px;
        display:grid;place-items:center;border-radius:9999px;background:${color};
        border:2.5px solid #fff;box-shadow:0 4px 10px rgba(57,64,50,.25);">
        <div style="display:grid;transform:scale(${selected ? 1.2 : 1});">${restrictionIconMarkup(restriction)}</div>
      </div>
    </div>`;

  return L.divIcon({
    html,
    className: "lyria-map-pin",
    iconSize: [size, size + 8],
    iconAnchor: [size / 2, size + 6],
  });
}

function ColorDot({ restriction }: { restriction: string }) {
  return (
    <span
      aria-hidden
      className="h-2 w-2 shrink-0 rounded-full"
      style={{ backgroundColor: getRestrictionStyle(restriction).color }}
    />
  );
}

function ResultCard({
  restaurant,
  onSelect,
}: {
  restaurant: Restaurant;
  onSelect: () => void;
}) {
  const status = todayStatus(getRestaurantDetails(restaurant));

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-[250px] shrink-0 snap-center items-center gap-3 rounded-[20px] bg-white p-2 text-left ${shadow} transition hover:-translate-y-0.5`}
    >
      <img
        src={restaurantImage(restaurant.id, restaurant.photo)}
        alt=""
        className="h-[64px] w-[64px] shrink-0 rounded-[14px] object-cover"
      />
      <span className="min-w-0 flex-1 pr-1">
        <span className="block truncate text-[13px] font-extrabold text-[#394032]">
          {restaurant.name}
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-[10px] text-[#394032]/55">
          {restaurant.rating !== null && (
            <>
              <Star size={10} fill="#A3B153" className="text-[#A3B153]" />
              <span className="font-bold text-[#394032]/80">{restaurant.rating.toFixed(1)}</span>
              <span>·</span>
            </>
          )}
          <span className="truncate">{restaurant.neighborhood}</span>
        </span>
        <span
          className={`mt-0.5 block truncate text-[10px] font-bold ${
            status.open ? "text-[#7E8B35]" : "text-[#B5655F]"
          }`}
        >
          {status.text}
        </span>
        <span className="mt-1 flex gap-1">
          {restaurant.diets.slice(0, 4).map((diet) => (
            <ColorDot key={diet} restriction={diet} />
          ))}
        </span>
      </span>
    </button>
  );
}

function RestaurantSheet({
  restaurant,
  userRestrictions,
  isFavorite,
  onToggleFavorite,
  onOpen,
  onClose,
}: {
  restaurant: Restaurant;
  userRestrictions: string[];
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onOpen: () => void;
  onClose: () => void;
}) {
  const details = getRestaurantDetails(restaurant);
  const status = todayStatus(details);
  const matching = restaurant.diets.filter((diet) => userRestrictions.includes(diet));
  const fitsAll = userRestrictions.length > 0 && matching.length === userRestrictions.length;

  const actionClass =
    "flex flex-col items-center gap-1 text-[10px] font-bold text-[#6C765D] transition hover:opacity-80";
  const circleClass = "grid h-11 w-11 place-items-center rounded-full";

  return (
    <article className="rounded-t-[28px] bg-white px-5 pb-5 pt-2.5 shadow-[0_-8px_28px_rgba(57,64,50,0.16)]">
      <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#394032]/15" />

      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Ver detalle de ${restaurant.name}`}
          className="shrink-0"
        >
          <img
            src={restaurantImage(restaurant.id, restaurant.photo)}
            alt=""
            className="h-[72px] w-[72px] rounded-[16px] object-cover"
          />
        </button>

        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[18px] font-black leading-tight tracking-[-0.02em] text-[#394032]">
            {restaurant.name}
          </h2>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#394032]/60">
            {restaurant.rating !== null && (
              <>
                <Star size={11} fill="#A3B153" className="text-[#A3B153]" />
                <span className="font-bold text-[#394032]/80">{restaurant.rating.toFixed(1)}</span>
                <span>·</span>
              </>
            )}
            <span>{details.priceRange}</span>
            <span>·</span>
            <span className="truncate">{restaurant.neighborhood}</span>
          </p>
          <p className={`mt-0.5 text-[11px] font-bold ${status.open ? "text-[#7E8B35]" : "text-[#B5655F]"}`}>
            {status.text}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#F3F2ED] text-[#394032]/70 hover:bg-[#EAE6DD]"
        >
          <X size={15} />
        </button>
      </div>

      {userRestrictions.length > 0 && matching.length > 0 && (
        <p
          className={`mt-3 rounded-[12px] px-3 py-2 text-[11px] font-bold ${
            fitsAll ? "bg-[#F1F4E2] text-[#5C6650]" : "bg-[#FBF6E3] text-[#8A7A3F]"
          }`}
        >
          {fitsAll
            ? "✓ Apto para ti: cumple todas tus restricciones"
            : `Cumple ${matching.length} de tus ${userRestrictions.length} restricciones`}
        </p>
      )}

      <ul className="mt-3 flex flex-wrap gap-1.5">
        {restaurant.diets.map((diet) => (
          <li
            key={diet}
            className="flex items-center gap-1.5 rounded-full bg-[#F6F5F0] px-2.5 py-1 text-[10px] font-semibold text-[#394032]/75"
          >
            <ColorDot restriction={diet} />
            {diet}
            <span className="text-[#394032]/40">· {details.compliance[diet]}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4 grid grid-cols-4 gap-2">
        <a href={directionsUrl(restaurant)} target="_blank" rel="noreferrer" className={actionClass}>
          <span className={`${circleClass} bg-[#A3B153] text-white shadow-[0_6px_14px_rgba(163,177,83,0.30)]`}>
            <Navigation size={18} />
          </span>
          Cómo llegar
        </a>
        <a href={`tel:${details.phone.replace(/\s|-/g, "")}`} className={actionClass}>
          <span className={`${circleClass} bg-[#FBF6E3]`}>
            <Phone size={18} />
          </span>
          Llamar
        </a>
        <button type="button" onClick={onToggleFavorite} aria-pressed={isFavorite} className={actionClass}>
          <span className={`${circleClass} ${isFavorite ? "bg-[#EBB5B2] text-white" : "bg-[#FBF6E3]"}`}>
            <Heart size={18} fill={isFavorite ? "currentColor" : "none"} />
          </span>
          {isFavorite ? "Guardado" : "Guardar"}
        </button>
        <button type="button" onClick={onOpen} className={actionClass}>
          <span className={`${circleClass} bg-[#FBF6E3]`}>
            <ChevronRight size={20} />
          </span>
          Ver más
        </button>
      </div>
    </article>
  );
}

export function MapScreen({ restaurants, onNavigate, onOpen }: MapScreenProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { restrictions: userRestrictions } = useUserRestrictions();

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
    restaurants.forEach((restaurant) => restaurant.diets.forEach((diet) => all.add(diet)));
    const mine = userRestrictions.filter((name) => all.has(name));
    const rest = [...all].filter((name) => !mine.includes(name)).sort((a, b) => a.localeCompare(b, "es"));
    return [...mine, ...rest];
  }, [restaurants, userRestrictions]);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("es");
    return restaurants.filter((restaurant) => {
      const matchesChip = activeChip === null || restaurant.diets.includes(activeChip);
      const matchesSearch =
        term === "" ||
        `${restaurant.name} ${restaurant.neighborhood ?? ""} ${restaurant.address ?? ""}`
          .toLocaleLowerCase("es")
          .includes(term);
      return matchesChip && matchesSearch;
    });
  }, [restaurants, activeChip, search]);

  const located = useMemo(() => filtered.filter((restaurant) => restaurant.position), [filtered]);
  const selected = filtered.find((restaurant) => restaurant.id === selectedId) ?? null;

  const pinRestriction = useMemo(() => {
    const byId = new Map<string, string>();
    located.forEach((restaurant) => {
      const chosen =
        (activeChip && restaurant.diets.includes(activeChip) ? activeChip : undefined) ??
        restaurant.diets.find((diet) => userRestrictions.includes(diet)) ??
        restaurant.diets[0] ??
        "";
      byId.set(restaurant.id, chosen);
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

    located.forEach((restaurant) => {
      if (!restaurant.position) return;
      const marker = L.marker(restaurant.position, {
        icon: pinIcon(L, false, pinRestriction.get(restaurant.id) ?? ""),
        title: restaurant.name,
      })
        .addTo(map)
        .on("click", () => setSelectedId(restaurant.id));
      markers.set(restaurant.id, marker);
    });

    const points = located.flatMap((restaurant) => (restaurant.position ? [restaurant.position] : []));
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
            fillColor: "#4285F4",
            fillOpacity: 1,
          }).addTo(map);
        }
        map.flyTo(position, FOCUS_ZOOM, { duration: 0.8 });
      },
      () => showNotice("No pudimos obtener tu ubicación."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const message = mapError ?? notice ?? (!mapReady ? "Cargando mapa…" : null);

  return (
    <AppShell activeTab="map" onNavigate={onNavigate}>
      <main className="relative h-full overflow-hidden bg-[#F3F2ED] text-[#394032]">
        <div
          ref={containerRef}
          className="absolute inset-0 isolate z-0 [&_.leaflet-tile-pane]:[filter:saturate(0.55)_sepia(0.12)_brightness(1.03)]"
        />

        <div className="pointer-events-none absolute inset-x-0 top-0 z-[550] h-28 bg-gradient-to-b from-white/70 to-transparent" />

        <div className="pointer-events-none absolute inset-x-0 top-0 z-[600] pt-4">
          <div
            className={`pointer-events-auto mx-4 flex h-[48px] items-center gap-2.5 rounded-full bg-white pl-4 pr-1.5 ${shadow}`}
          >
            <Search size={17} className="shrink-0 text-[#6C765D]" />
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
                className="grid h-8 w-8 place-items-center rounded-full text-[#394032]/50 hover:bg-[#F3F2ED]"
              >
                <X size={16} />
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate("profile")}
              aria-label="Abrir perfil"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#6C765D] text-white"
            >
              <UserRound size={16} strokeWidth={2} />
            </button>
          </div>

          <div className="pointer-events-auto mt-2.5 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {chips.map((name) => {
              const active = name === activeChip;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    setActiveChip(active ? null : name);
                    setSelectedId(null);
                  }}
                  className={`flex h-[32px] shrink-0 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold transition ${shadow} ${
                    active ? "bg-[#6C765D] text-white" : "bg-white text-[#394032]/75 hover:bg-[#FBF6E3]"
                  }`}
                >
                  <ColorDot restriction={name} />
                  {name}
                </button>
              );
            })}
          </div>
        </div>

        {message && (
          <div className="pointer-events-none absolute inset-x-0 top-[120px] z-[600] flex justify-center px-6">
            <p className={`rounded-full bg-white px-4 py-2 text-[11px] font-bold text-[#6C765D] ${shadow}`}>
              {message}
            </p>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[600]">
          {!selected && (
            <div className="mb-2.5 flex items-end justify-between px-4">
              <span className="rounded-full bg-white/80 px-2 py-0.5 text-[8px] text-[#394032]/50">
                © OpenStreetMap
              </span>
              <button
                type="button"
                onClick={locateMe}
                aria-label="Mi ubicación"
                className={`pointer-events-auto grid h-11 w-11 place-items-center rounded-full bg-white text-[#4285F4] ${shadow} hover:bg-[#F3F2ED]`}
              >
                <LocateFixed size={19} />
              </button>
            </div>
          )}

          {selected ? (
            <div className="pointer-events-auto">
              <RestaurantSheet
                restaurant={selected}
                userRestrictions={userRestrictions}
                isFavorite={isFavorite(selected.id)}
                onToggleFavorite={() => toggleFavorite(selected.id)}
                onOpen={() => onOpen(selected.id)}
                onClose={() => setSelectedId(null)}
              />
            </div>
          ) : filtered.length === 0 ? (
            <div className={`pointer-events-auto mx-4 mb-4 rounded-[20px] bg-white px-4 py-3 text-[12px] font-bold text-[#6C765D] ${shadow}`}>
              No hay restaurantes que coincidan con tu búsqueda.
            </div>
          ) : (
            <div className="pointer-events-auto flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-4 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {filtered.map((restaurant) => (
                <ResultCard
                  key={restaurant.id}
                  restaurant={restaurant}
                  onSelect={() => setSelectedId(restaurant.id)}
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </AppShell>
  );
}
