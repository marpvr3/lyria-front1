import type { Restaurant } from "./home.types";

/** Minúsculas, sin tildes ni signos diacríticos y con espacios colapsados. */
export function normalizeText(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Coincidencia AND por identificadores: el establecimiento debe tener asociadas
 * todas las restricciones elegidas. Sin selección, no filtra.
 */
export function hasAllRestrictions(restaurant: Restaurant, selectedIds: readonly string[]): boolean {
  if (selectedIds.length === 0) return true;
  const own = new Set((restaurant.restrictions ?? []).map((restriction) => restriction.id));
  return selectedIds.every((id) => own.has(id));
}

/** Busca por nombre, descripción y ciudad; cada palabra escrita debe aparecer (parcial). */
export function matchesSearch(restaurant: Restaurant, query: string): boolean {
  const terms = normalizeText(query).split(" ").filter(Boolean);
  if (terms.length === 0) return true;

  const haystack = normalizeText(
    [restaurant.name, restaurant.description, ...(restaurant.cities ?? [])].join(" "),
  );
  return terms.every((term) => haystack.includes(term));
}

export function filterRestaurants(
  restaurants: readonly Restaurant[],
  selectedIds: readonly string[],
  query: string,
): Restaurant[] {
  return restaurants.filter(
    (restaurant) => hasAllRestrictions(restaurant, selectedIds) && matchesSearch(restaurant, query),
  );
}
