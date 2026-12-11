import { useRef, useState, type MouseEvent } from "react";

import { Heart, Star } from "lucide-react";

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

          return (
            <article
              key={restaurant.id}
              className="w-[156px] shrink-0 snap-start rounded-[22px] bg-white p-2 shadow-[0_8px_20px_rgba(57,64,50,0.08)] ring-1 ring-[#EEEAE1]"
            >
              <div className="relative">
                <button
                  type="button"
                  onClick={() => !wasDrag() && onOpen(restaurant.id)}
                  aria-label={`Abrir ${restaurant.name}`}
                  className="block h-[112px] w-full overflow-hidden rounded-[16px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                >
                  <img
                    src={restaurantImage(restaurant.id, restaurant.photo)}
                    alt=""
                    draggable={false}
                    className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                </button>

                {restaurant.rating !== null && (
                  <span className="absolute left-2 top-2 flex h-[22px] items-center gap-0.5 rounded-full bg-white px-[7px] text-[10px] font-extrabold text-sage shadow-sm">
                    <Star size={10} fill="currentColor" className="text-leaf" />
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
                  className={`absolute right-2 top-2 grid h-[28px] w-[28px] place-items-center rounded-full shadow-[0_4px_8px_rgba(108,118,93,0.18)] transition ${
                    favorite ? "bg-[#EBB5B2] text-white" : "bg-white text-leaf hover:bg-leaf hover:text-white"
                  }`}
                >
                  <Heart size={15} fill={favorite ? "currentColor" : "none"} />
                </button>
              </div>

              <h3 className="mt-2 truncate px-1.5 text-[13px] font-extrabold text-sage">
                {restaurant.name}
              </h3>
              <p className="truncate px-1.5 pb-1 text-[10px] font-semibold text-sage/55">
                {[restaurant.neighborhood, restaurant.diets.slice(0, 2).join(" · ")]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
