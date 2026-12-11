import { ChevronRight } from "lucide-react";
import type { Restaurant } from "../domain/home.types";
import { restaurantImage } from "@/features/restaurants/restaurantImage";


interface BestSellerListProps {
  restaurants: Restaurant[];
  onOpen: (id: string) => void;
  onRecommend: () => void;
  title?: string;
}

export function BestSellerList({
  restaurants,
  onOpen,
  onRecommend,
  title = "Populares",
}: BestSellerListProps) {
  return (
    <section className="mb-5" aria-labelledby="best-seller-title">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="best-seller-title" className="text-[20px] font-black text-sage">
          {title}
        </h2>

        <button
          type="button"
          className="flex items-center gap-0.5 rounded text-[12px] font-extrabold text-sage hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
          onClick={onRecommend}
        >
          Ver Todo
          <ChevronRight size={12} />
        </button>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {restaurants.map((restaurant) => (
          <button
            key={restaurant.id}
            className="h-[82px] overflow-hidden rounded-[16px] p-0 shadow-[0_10px_22px_rgba(108,118,93,0.16)] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
            type="button"
            onClick={() => onOpen(restaurant.id)}
            aria-label={`Abrir ${restaurant.name}`}
          >
            <img
              src={restaurantImage(restaurant.id, restaurant.photo)}
              alt={restaurant.name}
              className="h-full w-full object-cover"
            />
          </button>
        ))}
      </div>
    </section>
  );
}