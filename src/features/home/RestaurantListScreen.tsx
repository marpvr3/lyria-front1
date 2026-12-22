import { ChevronLeft, Search, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";

import { useRestaurants } from "@/features/restaurants/hooks/useRestaurants";
import { getRestrictionStyle } from "@/features/restaurants/restrictionStyle";
import { AppShell } from "@/layouts/AppShell";

import { MatchedRestaurantList } from "./components/MatchedRestaurantList";
import type { Restaurant, RestrictionFilter } from "./domain/home.types";
import { filterRestaurants } from "./domain/filterRestaurants";
import { recalledScroll, rememberScroll } from "./domain/listNavigation";

interface RestaurantListScreenProps {
  /** Cuenta a la que pertenece el estado del listado (la posición de scroll se recuerda por cuenta). */
  ownerId: string;
  /** Restricciones elegidas en Home; vacío significa listado general. */
  selected: RestrictionFilter[];
  query: string;
  /** Cantidad de establecimientos cargados; el estado vive en `App` para sobrevivir al detalle. */
  visible: number;
  onQueryChange: (query: string) => void;
  onLoadMore: () => void;
  onBack: () => void;
  onNavigate: (screen: string) => void;
  onOpen: (restaurant: Restaurant) => void;
}

export function RestaurantListScreen({
  ownerId,
  selected,
  query,
  visible,
  onQueryChange,
  onLoadMore,
  onBack,
  onNavigate,
  onOpen,
}: RestaurantListScreenProps) {
  const { restaurants, loading, error, reload } = useRestaurants();

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const moreRef = useRef<HTMLButtonElement | null>(null);

  const selectedIds = useMemo(() => selected.map((item) => item.id), [selected]);

  const filtered = useMemo(
    () => filterRestaurants(restaurants, selectedIds, query),
    [restaurants, selectedIds, query],
  );

  const shown = filtered.slice(0, visible);
  const hasMore = filtered.length > visible;

  function changeQuery(value: string) {
    onQueryChange(value);
    scrollRef.current?.scrollTo({ top: 0 });
  }

  const restored = useRef(false);
  const ready = !(loading && restaurants.length === 0) && !(error !== null && restaurants.length === 0);

  // Al volver del detalle se restaura la posición exacta, una vez que hay tarjetas para recorrer.
  useLayoutEffect(() => {
    if (restored.current || !ready || !scrollRef.current) return;
    restored.current = true;
    scrollRef.current.scrollTop = recalledScroll(ownerId);
  }, [ready, ownerId]);

  // Al llegar al final del listado se muestran los siguientes; se vuelve a observar tras cada tanda.
  useEffect(() => {
    const target = moreRef.current;
    if (!hasMore || !target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMore();
        }
      },
      { root: scrollRef.current, rootMargin: "0px 0px 120px 0px" },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, visible, onLoadMore]);

  const searching = query.trim() !== "";
  const showLoading = loading && restaurants.length === 0;
  const showError = error !== null && restaurants.length === 0;

  const emptyText = searching
    ? `No encontramos lugares para “${query.trim()}”${
        selected.length > 0 ? " con las restricciones elegidas" : ""
      }.`
    : selected.length > 0
      ? "Ningún lugar tiene todas las restricciones elegidas. Prueba con menos restricciones."
      : "Todavía no hay lugares para mostrar.";

  return (
    <AppShell activeTab="home" onNavigate={onNavigate}>
      <main className="flex h-full flex-col bg-white text-[#394032]">
        <header className="shrink-0 bg-sage px-5 pb-8 pt-7 text-white">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Volver al inicio"
              className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full bg-white text-sage shadow-[0_7px_16px_rgba(57,64,50,0.10)] transition hover:scale-[1.03]"
            >
              <ChevronLeft size={19} strokeWidth={2} />
            </button>
            <h1 className="min-w-0 truncate text-[22px] font-black leading-tight tracking-[-0.02em]">
              Tus restaurantes
            </h1>
          </div>

          {selected.length > 0 && (
            <ul aria-label="Restricciones elegidas" className="mt-3 flex flex-wrap gap-1.5">
              {selected.map(({ id, label }) => {
                const { Icon } = getRestrictionStyle(label);
                return (
                  <li
                    key={id}
                    className="flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[10.5px] font-extrabold text-sage"
                  >
                    <Icon className="h-3 w-3 text-leaf" strokeWidth={2} aria-hidden="true" />
                    {label}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="relative mt-4">
            <Search
              size={16}
              strokeWidth={2.2}
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sage/60"
            />
            <input
              type="text"
              value={query}
              onChange={(event) => changeQuery(event.target.value)}
              placeholder="Busca por nombre, descripción o ciudad"
              aria-label="Buscar restaurantes por nombre, descripción o ciudad"
              autoComplete="off"
              enterKeyHint="search"
              className="h-[44px] w-full rounded-full border-0 bg-white pl-11 pr-11 text-[12.5px] font-semibold text-[#394032] shadow-[0_7px_16px_rgba(57,64,50,0.12)] outline-none placeholder:text-[#7D846F]/80 focus-visible:ring-2 focus-visible:ring-leaf"
            />
            {query !== "" && (
              <button
                type="button"
                onClick={() => changeQuery("")}
                aria-label="Limpiar búsqueda"
                className="absolute right-2 top-1/2 grid h-[30px] w-[30px] -translate-y-1/2 place-items-center rounded-full bg-cream text-sage transition hover:bg-sage/10"
              >
                <X size={14} strokeWidth={2.4} />
              </button>
            )}
          </div>
        </header>

        <div
          ref={scrollRef}
          onScroll={(event) => {
            if (restored.current) rememberScroll(ownerId, event.currentTarget.scrollTop);
          }}
          className="relative -mt-4 min-h-0 flex-1 overflow-y-auto overflow-x-hidden rounded-t-[30px] bg-white px-5 pb-8 pt-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {showLoading && (
            <p role="status" className="py-10 text-center text-[13px] font-semibold text-[#7D846F]">
              Cargando restaurantes…
            </p>
          )}

          {showError && (
            <div role="alert" className="py-10 text-center">
              <p className="text-[13px] font-semibold text-[#7D846F]">{error}</p>
              <button
                type="button"
                onClick={reload}
                className="mt-3 h-[40px] rounded-full bg-leaf px-6 text-[12px] font-extrabold text-white transition hover:scale-[1.02]"
              >
                Reintentar
              </button>
            </div>
          )}

          {!showLoading && !showError && (
            <>
              <p aria-live="polite" className="mb-3 text-[11px] font-bold text-[#7D846F]">
                {filtered.length} {filtered.length === 1 ? "lugar" : "lugares"}
              </p>

              <MatchedRestaurantList
                items={shown}
                selectedIds={selectedIds}
                emptyText={emptyText}
                onOpen={onOpen}
              />

              {hasMore && (
                <button
                  ref={moreRef}
                  type="button"
                  onClick={onLoadMore}
                  className="mt-4 h-[40px] w-full rounded-full bg-cream text-[12px] font-extrabold text-sage transition hover:bg-sage/10"
                >
                  Mostrar más lugares
                </button>
              )}

              {!hasMore && filtered.length > 0 && (
                <p className="mt-5 text-center text-[11px] font-semibold text-[#7D846F]">
                  Llegaste al final del listado.
                </p>
              )}
            </>
          )}
        </div>
      </main>
    </AppShell>
  );
}
