import { Heart, MapPin } from "lucide-react";

import nutria from "@/assets/nutria.png";
import { useFavorites } from "@/features/Favoritos/favorites.store";
import { RestaurantPhoto } from "@/features/restaurants/RestaurantPhoto";
import { ValidatedBadge } from "@/features/restaurants/ValidatedBadge";

import type { Restaurant } from "../domain/home.types";

interface MatchedRestaurantListProps {
  title?: string;
  subtitle?: string;
  items: Restaurant[];
  /** `restrictionId` elegidos en Home: sus etiquetas se resaltan en cada tarjeta. */
  selectedIds?: readonly string[];
  emptyText: string;
  onOpen: (restaurant: Restaurant) => void;
}

export function MatchedRestaurantList({
  title,
  subtitle,
  items,
  selectedIds = [],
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
          {items.map((restaurant) => {
            const favorite = isFavorite(restaurant.id);
            const tags = restaurant.restrictions ?? restaurant.diets.map((name) => ({ id: name, name }));
            const cities = restaurant.cities?.length
              ? restaurant.cities.join(", ")
              : restaurant.neighborhood;
            const branches =
              restaurant.branchCount && restaurant.branchCount > 1
                ? `${restaurant.branchCount} sedes`
                : null;

            return (
              <li key={restaurant.id}>
                <article className="relative flex gap-3 rounded-[22px] bg-white p-2.5 shadow-[0_7px_20px_rgba(57,64,50,0.06)] ring-1 ring-sage/15">
                  <button
                    type="button"
                    onClick={() => onOpen(restaurant)}
                    aria-label={`Abrir ${restaurant.name}`}
                    className="h-[92px] w-[92px] shrink-0 overflow-hidden rounded-[16px] bg-cream"
                  >
                    <RestaurantPhoto
                      src={restaurant.photo}
                      className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                    />
                  </button>

                  <div className="min-w-0 flex-1 py-0.5 pr-8">
                    <ValidatedBadge plan={restaurant.plan} />

                    <h3 className="truncate text-[14px] font-extrabold text-[#394032]">
                      {restaurant.name}
                    </h3>

                    <p className="mt-0.5 flex items-center gap-1 text-[10px] text-[#394032]/55">
                      {cities && (
                        <>
                          <MapPin size={10} className="shrink-0" />
                          <span className="truncate">{cities}</span>
                        </>
                      )}
                      {branches && (
                        <span className="shrink-0">
                          {cities ? "· " : ""}
                          {branches}
                        </span>
                      )}
                      {restaurant.isOpen === true && (
                        <span className="shrink-0 font-bold text-leaf">
                          {cities || branches ? "· " : ""}Abierto
                        </span>
                      )}
                    </p>

                    <ul className="mt-1.5 flex flex-wrap gap-1">
                      {tags.map((tag) => {
                        const isMatch = selectedIds.includes(tag.id);
                        return (
                          <li
                            key={tag.id}
                            className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                              isMatch
                                ? "bg-leaf/15 text-sage"
                                : "text-[#394032]/45 ring-1 ring-sage/15"
                            }`}
                          >
                            {tag.name}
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
