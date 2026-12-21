import type { EstablishmentSummary } from "../domain/establishments.types";
import { listAllEstablishments } from "./establishments.api";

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
    .then((items) => {
      cache = { items, at: Date.now() };
      return items;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}
