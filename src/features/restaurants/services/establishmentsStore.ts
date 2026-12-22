import type { EstablishmentSummary } from "../domain/establishments.types";
import { galleryUrls } from "../domain/establishmentView";
import { getEstablishmentBySlug, listAllEstablishments } from "./establishments.api";

async function withPhotos(items: EstablishmentSummary[]): Promise<EstablishmentSummary[]> {
  const missing = items.filter((item) => !item.primaryImageUrl && item.slug);
  if (missing.length === 0) return items;

  const results = await Promise.allSettled(
    missing.map((item) => getEstablishmentBySlug(item.slug ?? "")),
  );
  const photos = new Map<string, string>();
  results.forEach((result, index) => {
    if (result.status !== "fulfilled") return;
    const url = galleryUrls(result.value)[0];
    if (url) photos.set(missing[index].id, url);
  });

  return items.map((item) =>
    photos.has(item.id) ? { ...item, primaryImageUrl: photos.get(item.id) ?? null } : item,
  );
}

/** Mientras el listado sea más reciente que esto, las pantallas lo reutilizan sin volver a pedirlo. */
const FRESH_MS = 60_000;

let cache: { items: EstablishmentSummary[]; at: number } | null = null;
let inflight: Promise<EstablishmentSummary[]> | null = null;

export function getCachedEstablishments(): EstablishmentSummary[] | null {
  return cache?.items ?? null;
}

/**
 * Listado público compartido por Home, listado, favoritos y mapa. Una sola
 * petición en curso y un resultado reciente se reutilizan; `force` los ignora.
 * Si falla, el error se propaga: no hay datos alternativos.
 */
export function loadEstablishments({ force = false } = {}): Promise<EstablishmentSummary[]> {
  if (!force && cache && Date.now() - cache.at < FRESH_MS) return Promise.resolve(cache.items);
  if (inflight) return inflight;

  inflight = listAllEstablishments()
    .then(withPhotos)
    .then((items) => {
      cache = { items, at: Date.now() };
      return items;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}
