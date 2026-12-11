import type { MatchedRestaurant } from "../components/MatchedRestaurantList";
import type { Restaurant } from "./home.types";

export function matchRestaurants(
  restaurants: Restaurant[],
  wanted: string[],
): MatchedRestaurant[] {
  return restaurants
    .map((restaurant) => ({
      restaurant,
      matched: wanted.filter((item) => restaurant.diets.includes(item)),
      wanted: wanted.length,
    }))
    .filter((item) => item.wanted === 0 || item.matched.length > 0)
    .sort(
      (a, b) =>
        b.matched.length - a.matched.length ||
        (b.restaurant.rating ?? 0) - (a.restaurant.rating ?? 0),
    );
}
