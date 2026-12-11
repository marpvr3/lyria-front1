import { ChevronLeft } from "lucide-react";
import { useMemo, useState } from "react";

import { useUserRestrictions } from "@/features/Perfil/hooks/useUserRestrictions";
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

  const options = useMemo(() => {
    const rest = categories.filter((category) => !restrictions.includes(category));
    return restrictions.length > 0 ? [FOR_YOU, ...restrictions, ...rest] : categories;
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
          <div className="-mx-5 mb-5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex w-max gap-2">
              {options.map((option) => {
                const active = option === filter;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setFilter(option)}
                    className={`h-[34px] shrink-0 rounded-full border px-3.5 text-[11px] font-bold transition ${
                      active
                        ? "border-[#A3B153] bg-[#A3B153] text-white shadow-[0_5px_12px_rgba(163,177,83,0.18)]"
                        : "border-[#E7E2D8] bg-white text-[#6C765D] hover:border-[#A3B153]/40"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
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
