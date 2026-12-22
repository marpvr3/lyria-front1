import type { Restaurant } from "./home.types";

export interface MatchedRestaurant {
  restaurant: Restaurant;
  matched: string[];
  wanted: number;
}

/** Ordena por cantidad de restricciones propias (por id) que cubre cada establecimiento. */
export function matchRestaurants(
  restaurants: Restaurant[],
  wantedIds: string[],
): MatchedRestaurant[] {
  return restaurants
    .map((restaurant) => {
      const own = new Set((restaurant.restrictions ?? []).map((item) => item.id));
      return {
        restaurant,
        matched: wantedIds.filter((id) => own.has(id)),
        wanted: wantedIds.length,
      };
    })
    .filter((item) => item.wanted === 0 || item.matched.length > 0)
    .sort(
      (a, b) =>
        b.matched.length - a.matched.length ||
        a.restaurant.name.localeCompare(b.restaurant.name, "es"),
    );
}
