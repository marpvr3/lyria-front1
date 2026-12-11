import { useCallback, useEffect, useState } from "react";

import type { Restaurant } from "@/features/home/domain/home.types";

import type { EstablishmentSummary } from "../domain/establishments.types";
import { listAllEstablishments } from "../services/establishments.api";

export function toRestaurant(summary: EstablishmentSummary): Restaurant {
  return {
    id: summary.id,
    slug: summary.slug ?? "",
    name: summary.name?.trim() || "Restaurante",
    description: summary.description ?? "",
    photo: summary.primaryImageUrl || summary.logoUrl || null,
    rating: null,
    diets: (summary.restrictions ?? [])
      .map((restriction) => restriction.name?.trim() ?? "")
      .filter((name) => name !== ""),
    isOpen: summary.hasOpenBranch,
  };
}

interface UseRestaurantsResult {
  restaurants: Restaurant[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

export function useRestaurants(): UseRestaurantsResult {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    listAllEstablishments({}, { signal: controller.signal })
      .then((items) => {
        setRestaurants(items.map(toRestaurant));
        setError(null);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError("No pudimos cargar los restaurantes.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [attempt]);

  const reload = useCallback(() => {
    setLoading(true);
    setAttempt((value) => value + 1);
  }, []);

  return { restaurants, loading, error, reload };
}
