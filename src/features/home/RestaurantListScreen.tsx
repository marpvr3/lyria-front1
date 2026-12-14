import { ChevronLeft, Sparkles } from "lucide-react";
import { useMemo, useRef, useState, type MouseEvent } from "react";

import { useUserRestrictions } from "@/features/Perfil/hooks/useUserRestrictions";
import { getRestrictionStyle } from "@/features/restaurants/restrictionStyle";
import { AppShell } from "@/layouts/AppShell";

import { FOR_YOU } from "./components/CategoryFilters";
import { MatchedRestaurantList } from "./components/MatchedRestaurantList";
import { categories } from "./data/home.mock";
import type { Restaurant } from "./domain/home.types";
import { matchRestaurants } from "./domain/matchRestaurants";

interface RestaurantListScreenProps {
  restaurants: Restaurant[];
  initialFilter: string;
  onBack: () => void;
  onNavigate: (screen: string) => void;
  onOpen: (id: string) => void;
}

export function RestaurantListScreen({
  restaurants,
  initialFilter,
  onBack,
  onNavigate,
  onOpen,
}: RestaurantListScreenProps) {
  const { restrictions } = useUserRestrictions();
  const [filter, setFilter] = useState(initialFilter);

  const sliderRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef({ active: false, startX: 0, startScroll: 0, distance: 0 });
  const [isDragging, setIsDragging] = useState(false);

  function handleMouseDown(event: MouseEvent<HTMLDivElement>) {
    if (!sliderRef.current) return;
    dragRef.current = {
      active: true,
      startX: event.pageX,
      startScroll: sliderRef.current.scrollLeft,
      distance: 0,
    };
    setIsDragging(true);
  }

  function handleMouseMove(event: MouseEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag.active || !sliderRef.current) return;
    event.preventDefault();
    const distance = event.pageX - drag.startX;
    drag.distance = Math.max(drag.distance, Math.abs(distance));
    sliderRef.current.scrollLeft = drag.startScroll - distance;
  }

  function stopDragging() {
    dragRef.current.active = false;
    setIsDragging(false);
  }

  function handleFilter(option: string) {
    if (dragRef.current.distance > 6) {
      dragRef.current.distance = 0;
      return;
    }
    setFilter(option);
  }

  const options = useMemo(() => {
    const rest = categories.filter((category) => !restrictions.includes(category));
    return [FOR_YOU, ...restrictions, ...rest];
  }, [restrictions]);

  const wanted = filter === FOR_YOU ? restrictions : [filter];
  const items = matchRestaurants(restaurants, wanted);

  const title = filter === FOR_YOU ? "Tus restaurantes" : `Lugares ${filter}`;

  const subtitle =
    filter === FOR_YOU
      ? restrictions.length > 0
        ? `Según tus restricciones: ${restrictions.join(", ")}`
        : "Todos los lugares disponibles"
      : `${items.length} ${items.length === 1 ? "lugar" : "lugares"}`;

  return (
    <AppShell activeTab="home" onNavigate={onNavigate}>
      <main className="min-h-full bg-white text-[#394032]">
        <header className="bg-sage px-5 pb-[58px] pt-7 text-white">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Volver al inicio"
              className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full bg-white text-sage shadow-[0_7px_16px_rgba(57,64,50,0.10)] transition hover:scale-[1.03]"
            >
              <ChevronLeft size={19} strokeWidth={2} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[22px] font-black leading-tight tracking-[-0.02em]">
                {title}
              </h1>
              <p className="truncate text-[11px] font-semibold text-white/80">{subtitle}</p>
            </div>
          </div>
        </header>

        <section className="-mt-[31px] min-h-[680px] rounded-t-[38px] bg-white px-5 pb-24 pt-5">
          <div
            ref={sliderRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={stopDragging}
            onMouseLeave={stopDragging}
            className={`-mx-5 mb-4 flex gap-2.5 overflow-x-auto px-5 pb-3 select-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${
              isDragging ? "cursor-grabbing" : "cursor-grab"
            }`}
          >
            {options.map((option) => {
              const isSelected = option === filter;
              const Icon = option === FOR_YOU ? Sparkles : getRestrictionStyle(option).Icon;

              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => handleFilter(option)}
                  className={`flex h-[39px] shrink-0 items-center gap-2 rounded-full border px-3.5 transition-all duration-200 ${
                    isSelected
                      ? "border-[#A3B153] bg-[#A3B153] text-white shadow-[0_6px_14px_rgba(163,177,83,0.20)]"
                      : "border-[#EAE6DD] bg-white text-[#6C765D] hover:border-[#A3B153]/40"
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 ${isSelected ? "text-white" : "text-[#A3B153]"}`}
                    strokeWidth={1.9}
                  />
                  <span className="whitespace-nowrap text-[10px] font-bold">{option}</span>
                </button>
              );
            })}
          </div>

          <MatchedRestaurantList
            items={items}
            emptyText={
              filter === FOR_YOU
                ? "Todavía no tenemos lugares para tu combinación. ¡Pronto vamos a sumar más!"
                : `Todavía no tenemos lugares ${filter}.`
            }
            onOpen={onOpen}
          />
        </section>
      </main>
    </AppShell>
  );
}
