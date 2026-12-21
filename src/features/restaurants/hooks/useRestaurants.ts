import { useCallback, useEffect, useMemo, useState } from "react";

import type { Restaurant } from "@/features/home/domain/home.types";

import type { EstablishmentSummary } from "../domain/establishments.types";
import { getCachedEstablishments, loadEstablishments } from "../services/establishmentsStore";

export function toRestaurant(summary: EstablishmentSummary): Restaurant {
  const restrictions = (summary.restrictions ?? [])
    .map((restriction) => ({ id: restriction.id, name: restriction.name?.trim() ?? "" }))
    .filter((restriction) => restriction.name !== "");

  return {
    id: summary.id,
    slug: summary.slug ?? "",
    name: summary.name?.trim() || "Restaurante",
    description: summary.description ?? "",
    photo: summary.primaryImageUrl || summary.logoUrl || null,
    rating: null,
    diets: restrictions.map((restriction) => restriction.name),
    restrictions,
    cities: (summary.cities ?? []).map((city) => city.trim()).filter((city) => city !== ""),
    branchCount: summary.branchCount,
    // `hasOpenBranch: false` también ocurre cuando faltan horarios: no se traduce a "Cerrado".
    isOpen: summary.hasOpenBranch ? true : undefined,
  };
}

interface UseRestaurantsResult {
  restaurants: Restaurant[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/** Establecimientos reales del listado público, compartidos entre pantallas. */
export function useRestaurants(): UseRestaurantsResult {
  const [items, setItems] = useState<EstablishmentSummary[] | null>(getCachedEstablishments);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    loadEstablishments({ force: attempt > 0 })
      .then((loaded) => {
        if (cancelled) return;
        setItems(loaded);
        setError(null);
      })
      .catch(() => {
        if (!cancelled) setError("No pudimos cargar los restaurantes.");
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const restaurants = useMemo(() => (items ?? []).map(toRestaurant), [items]);

  const reload = useCallback(() => {
    setError(null);
    setAttempt((value) => value + 1);
  }, []);

  return { restaurants, loading: items === null && error === null, error, reload };
}
