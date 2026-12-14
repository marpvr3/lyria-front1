import { useCallback, useMemo, useSyncExternalStore } from "react";

export interface Review {
  id: string;
  restaurantId: string;
  author: string;
  rating: number;
  text: string;
  date: string;
  restriction: string | null;
  feltSafe: boolean | null;
  mine?: boolean;
}

export interface ReviewSummary {
  average: number;
  count: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

const SEED: Review[] = [
  { id: "s1", restaurantId: "r1", author: "Lucía M.", rating: 5, restriction: "Sin TACC", feltSafe: true, date: "2026-11-28", text: "Por fin un lugar donde puedo pedir cualquier cosa de la carta sin preguntar mil veces. Las empanadas de verdura son increíbles." },
  { id: "s2", restaurantId: "r1", author: "Tomás R.", rating: 5, restriction: "Vegano", feltSafe: true, date: "2026-11-15", text: "Todo vegano y muy rico. La atención es súper amable." },
  { id: "s3", restaurantId: "r1", author: "Carla P.", rating: 4, restriction: "Sin lactosa", feltSafe: true, date: "2026-10-30", text: "Muy buena opción, aunque los fines de semana se llena bastante." },
  { id: "s4", restaurantId: "r2", author: "Martín G.", rating: 5, restriction: "Keto", feltSafe: true, date: "2026-11-20", text: "Los bowls keto son abundantes y te explican bien qué lleva cada plato." },
  { id: "s5", restaurantId: "r2", author: "Sofía L.", rating: 4, restriction: "Vegetariano", feltSafe: true, date: "2026-11-02", text: "Rico y rápido. Ideal para almorzar cerca del trabajo." },
  { id: "s6", restaurantId: "r3", author: "Valentina C.", rating: 5, restriction: "Sin TACC", feltSafe: true, date: "2026-11-25", text: "Soy celíaca y nunca me sentí tan tranquila comiendo afuera. Tienen cocina separada." },
  { id: "s7", restaurantId: "r3", author: "Diego F.", rating: 5, restriction: "Sin TACC", feltSafe: true, date: "2026-11-10", text: "Comida casera de verdad. El guiso de lentejas es un abrazo." },
  { id: "s8", restaurantId: "r4", author: "Julieta S.", rating: 5, restriction: "Vegano", feltSafe: true, date: "2026-11-27", text: "Armás tu bowl como quieras y todo está bien señalizado." },
  { id: "s9", restaurantId: "r4", author: "Nicolás B.", rating: 4, restriction: "Sin TACC", feltSafe: false, date: "2026-11-05", text: "Muy rico, pero tuve que preguntar por la contaminación cruzada en algunos toppings." },
  { id: "s10", restaurantId: "r5", author: "Agustina V.", rating: 4, restriction: "Keto", feltSafe: true, date: "2026-11-18", text: "La torta keto de chocolate vale la visita." },
  { id: "s11", restaurantId: "r5", author: "Federico T.", rating: 4, restriction: "Vegetariano", feltSafe: null, date: "2026-10-22", text: "Buen café y opciones dulces sin culpa." },
  { id: "s12", restaurantId: "r6", author: "Camila D.", rating: 4, restriction: "Vegano", feltSafe: true, date: "2026-11-29", text: "Cocina vegana de autor, especial para una cena tranquila." },
  { id: "s13", restaurantId: "r6", author: "Joaquín A.", rating: 4, restriction: "Sin lactosa", feltSafe: true, date: "2026-11-08", text: "Platos muy creativos. Un poco caro, pero lo vale." },
];

const STORAGE_KEY = "lyria.reviews";
const listeners = new Set<() => void>();
let cache: Review[] | null = null;

function readMine(): Review[] {
  if (cache) return cache;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    cache = Array.isArray(parsed) ? (parsed as Review[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function saveMine(reviews: Review[]): void {
  cache = reviews;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reviews));
  } catch {
    cache = reviews;
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function summarize(reviews: Review[]): ReviewSummary {
  const distribution: ReviewSummary["distribution"] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  reviews.forEach((review) => {
    const stars = Math.min(5, Math.max(1, Math.round(review.rating))) as 1 | 2 | 3 | 4 | 5;
    distribution[stars] += 1;
  });
  const total = reviews.reduce((sum, review) => sum + review.rating, 0);
  return {
    average: reviews.length ? total / reviews.length : 0,
    count: reviews.length,
    distribution,
  };
}

export function getReviewSummary(restaurantId: string): ReviewSummary {
  return summarize(
    [...readMine(), ...SEED].filter((review) => review.restaurantId === restaurantId),
  );
}

export function useReviews(restaurantId: string) {
  const mine = useSyncExternalStore(subscribe, readMine, readMine);

  const reviews = useMemo(
    () =>
      [...mine.filter((review) => review.restaurantId === restaurantId), ...SEED.filter((review) => review.restaurantId === restaurantId)].sort(
        (a, b) => b.date.localeCompare(a.date),
      ),
    [mine, restaurantId],
  );

  const summary = useMemo(() => summarize(reviews), [reviews]);

  const addReview = useCallback(
    (review: Omit<Review, "id" | "date" | "restaurantId" | "mine">) => {
      saveMine([
        {
          ...review,
          id: `u${Date.now()}`,
          restaurantId,
          date: new Date().toISOString().slice(0, 10),
          mine: true,
        },
        ...readMine(),
      ]);
    },
    [restaurantId],
  );

  return { reviews, summary, addReview };
}

export function formatReviewDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  const date = new Date(year, month - 1, day);
  const days = Math.round((Date.now() - date.getTime()) / 86_400_000);
  if (days <= 0) return "Hoy";
  if (days === 1) return "Ayer";
  if (days < 7) return `Hace ${days} días`;
  if (days < 31) return `Hace ${Math.round(days / 7)} ${Math.round(days / 7) === 1 ? "semana" : "semanas"}`;
  return date.toLocaleDateString("es-AR", { day: "numeric", month: "short" });
}
