import { useRef, useState, type MouseEvent } from "react";

import { Heart, ShieldCheck, Star } from "lucide-react";

import { useFavorites } from "@/features/Favoritos/favorites.store";
import { restaurantImage } from "@/features/restaurants/restaurantImage";

import type { Restaurant } from "../domain/home.types";

interface RecommendedGridProps {
  restaurants: Restaurant[];
  onOpen: (id: string) => void;
  title?: string;
}

export function RecommendedGrid({
  restaurants,
  onOpen,
  title = "Recomendados",
}: RecommendedGridProps) {
  const { isFavorite, toggleFavorite } = useFavorites();

  const sliderRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef({ active: false, startX: 0, startScroll: 0, distance: 0 });
  const [dragging, setDragging] = useState(false);

  function handleMouseDown(event: MouseEvent<HTMLDivElement>) {
    if (!sliderRef.current) return;
    dragRef.current = {
      active: true,
      startX: event.pageX,
      startScroll: sliderRef.current.scrollLeft,
      distance: 0,
    };
    setDragging(true);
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
    setDragging(false);
  }

  function wasDrag(): boolean {
    if (dragRef.current.distance > 6) {
      dragRef.current.distance = 0;
      return true;
    }
    return false;
  }

  return (
    <section aria-labelledby="recommended-title">
      <h2 id="recommended-title" className="mb-3 text-[20px] font-black text-sage">
        {title}
      </h2>

      <div
        ref={sliderRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDragging}
        onMouseLeave={stopDragging}
        className={`-mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-5 pt-1 select-none after:block after:w-2 after:shrink-0 after:content-[''] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          dragging ? "cursor-grabbing" : "cursor-grab snap-mandatory"
        }`}
      >
        {restaurants.map((restaurant) => {
          const favorite = isFavorite(restaurant.id);
          const validated = restaurant.plan === "medio" || restaurant.plan === "premium";

          return (
            <article key={restaurant.id} className="group w-[156px] shrink-0 snap-start rounded-[22px] bg-white p-1.5 pb-2.5 shadow-[0_8px_22px_rgba(57,64,50,0.10)]">
              <div className="relative h-[104px] w-full overflow-hidden rounded-[17px] bg-cream">
                <button
                  type="button"
                  onClick={() => !wasDrag() && onOpen(restaurant.id)}
                  aria-label={`Abrir ${restaurant.name}`}
                  className="absolute inset-0 block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-leaf"
                >
                  <img
                    src={restaurantImage(restaurant.id, restaurant.photo)}
                    alt=""
                    draggable={false}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                </button>

                {restaurant.rating !== null && (
                  <span className="pointer-events-none absolute left-2 top-2 flex h-[20px] items-center gap-0.5 rounded-full bg-white/95 px-1.5 text-[10px] font-extrabold text-[#394032] shadow-sm">
                    <Star size={9} fill="currentColor" className="text-leaf" />
                    {restaurant.rating.toFixed(1)}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => !wasDrag() && toggleFavorite(restaurant.id)}
                  aria-pressed={favorite}
                  aria-label={
                    favorite
                      ? `Quitar ${restaurant.name} de favoritos`
                      : `Agregar ${restaurant.name} a favoritos`
                  }
                  className={`absolute right-2 top-2 grid h-[26px] w-[26px] place-items-center rounded-full shadow-sm transition active:scale-90 ${
                    favorite ? "bg-rose text-white" : "bg-white text-[#394032] hover:text-rose"
                  }`}
                >
                  <Heart size={13} fill={favorite ? "currentColor" : "none"} />
                </button>

              </div>

              <button
                type="button"
                onClick={() => !wasDrag() && onOpen(restaurant.id)}
                className="mt-2 block w-full px-1.5 text-left focus-visible:outline-none"
                tabIndex={-1}
              >
                <span className="flex items-center gap-1">
                  <span className="truncate text-[13px] font-extrabold text-[#394032]">
                    {restaurant.name}
                  </span>
                  {validated && (
                    <ShieldCheck
                      className="h-[13px] w-[13px] shrink-0 text-leaf"
                      strokeWidth={2.4}
                      aria-label="Local validado"
                    />
                  )}
                </span>
                <span className="mt-0.5 flex items-center gap-1 text-[10.5px] font-semibold text-[#7D846F]">
                  {restaurant.neighborhood && <span className="truncate">{restaurant.neighborhood}</span>}
                  {restaurant.neighborhood && restaurant.isOpen !== undefined && (
                    <span aria-hidden="true">·</span>
                  )}
                  {restaurant.isOpen !== undefined && (
                    <span className={restaurant.isOpen ? "text-leaf" : "text-[#394032]/60"}>
                      {restaurant.isOpen ? "Abierto" : "Cerrado"}
                    </span>
                  )}
                </span>
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
