import { Check, Heart, MapPin } from "lucide-react";

import nutria from "@/assets/nutria.png";
import { useFavorites } from "@/features/Favoritos/favorites.store";
import { restaurantImage } from "@/features/restaurants/restaurantImage";
import { ValidatedBadge } from "@/features/restaurants/ValidatedBadge";

import type { Restaurant } from "../domain/home.types";

export interface MatchedRestaurant {
  restaurant: Restaurant;
  matched: string[];
  wanted: number;
}

interface MatchedRestaurantListProps {
  title?: string;
  subtitle?: string;
  items: MatchedRestaurant[];
  emptyText: string;
  onOpen: (id: string) => void;
}

function MatchBadge({ matched, wanted }: { matched: number; wanted: number }) {
  if (wanted === 0) return null;

  if (matched >= wanted) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-leaf px-2 py-[3px] text-[9px] font-extrabold text-white">
        <Check size={10} strokeWidth={3} /> Apto para ti
      </span>
    );
  }

  return (
    <span className="inline-flex rounded-full bg-cream px-2 py-[3px] text-[9px] font-extrabold text-sage ring-1 ring-sage/15">
      Cumple {matched} de {wanted}
    </span>
  );
}

export function MatchedRestaurantList({
  title,
  subtitle,
  items,
  emptyText,
  onOpen,
}: MatchedRestaurantListProps) {
  const { isFavorite, toggleFavorite } = useFavorites();

  return (
    <section aria-label={title ?? "Restaurantes"}>
      {title && (
        <div className="mb-3">
          <h2 className="text-[20px] font-black text-sage">{title}</h2>
          {subtitle && (
            <p className="mt-0.5 text-[11px] font-semibold text-sage/60">{subtitle}</p>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <div className="flex items-center gap-3 rounded-[22px] bg-cream py-2 pl-4 pr-2">
          <p className="flex-1 text-[12px] font-bold leading-[1.45] text-sage">{emptyText}</p>
          <img src={nutria} alt="" className="h-[84px] w-auto shrink-0 mix-blend-multiply" />
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map(({ restaurant, matched, wanted }) => {
            const favorite = isFavorite(restaurant.id);

            return (
              <li key={restaurant.id}>
                <article className="relative flex gap-3 rounded-[22px] bg-white p-2.5 shadow-[0_7px_20px_rgba(57,64,50,0.06)] ring-1 ring-sage/15">
                  <button
                    type="button"
                    onClick={() => onOpen(restaurant.id)}
                    aria-label={`Abrir ${restaurant.name}`}
                    className="h-[92px] w-[92px] shrink-0 overflow-hidden rounded-[16px] bg-cream"
                  >
                    <img
                      src={restaurantImage(restaurant.id, restaurant.photo)}
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                    />
                  </button>

                  <div className="min-w-0 flex-1 py-0.5 pr-8">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <MatchBadge matched={matched.length} wanted={wanted} />
                      <ValidatedBadge plan={restaurant.plan} />
                    </span>

                    <h3 className="mt-1 truncate text-[14px] font-extrabold text-[#394032]">
                      {restaurant.name}
                    </h3>

                    <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] text-[#394032]/55">
                      {restaurant.neighborhood && (
                        <>
                          <MapPin size={10} className="shrink-0" />
                          {restaurant.neighborhood} ·{" "}
                        </>
                      )}
                      {restaurant.isOpen ? (
                        <span className="font-bold text-leaf">Abierto</span>
                      ) : (
                        <span className="font-bold text-sage">Cerrado</span>
                      )}
                    </p>

                    <ul className="mt-1.5 flex flex-wrap gap-1">
                      {restaurant.diets.map((diet) => {
                        const isMatch = matched.includes(diet);
                        return (
                          <li
                            key={diet}
                            className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                              isMatch
                                ? "bg-leaf/15 text-sage"
                                : "text-[#394032]/45 ring-1 ring-sage/15"
                            }`}
                          >
                            {diet}
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleFavorite(restaurant.id)}
                    aria-pressed={favorite}
                    aria-label={
                      favorite
                        ? `Quitar ${restaurant.name} de favoritos`
                        : `Agregar ${restaurant.name} a favoritos`
                    }
                    className={`absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full transition hover:scale-105 ${
                      favorite ? "bg-rose text-white" : "bg-cream text-[#394032]/45"
                    }`}
                  >
                    <Heart size={15} fill={favorite ? "currentColor" : "none"} />
                  </button>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
