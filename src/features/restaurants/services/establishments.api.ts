
import { apiClient, type RequestOptions } from "@/core/http/apiClient";

import type {
  EstablishmentDetail,
  EstablishmentFilters,
  EstablishmentSummary,
  MapBranchFilters,
  MapBranchItem,
  PagedResponse,
  PublicCatalogs,
} from "../domain/establishments.types";

const ESTABLISHMENTS_PATH = "/api/v1/public/establishments";
const CATALOGS_PATH = "/api/v1/public/catalogs";

const FULL_PAGE_SIZE = 100;

function toQuery(filters: EstablishmentFilters): string {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === "") continue;
    params.set(key, String(value));
  }

  const query = params.toString();
  return query ? `?${query}` : "";
}

export function listEstablishments(
  filters: EstablishmentFilters = {},
  options?: RequestOptions,
): Promise<PagedResponse<EstablishmentSummary>> {
  return apiClient.get<PagedResponse<EstablishmentSummary>>(
    `${ESTABLISHMENTS_PATH}${toQuery(filters)}`,
    options,
  );
}

export async function listAllEstablishments(
  filters: Omit<EstablishmentFilters, "page" | "pageSize"> = {},
  options?: RequestOptions,
): Promise<EstablishmentSummary[]> {
  const all: EstablishmentSummary[] = [];
  let page = 1;
  let totalPages: number;

  do {
    const response = await listEstablishments(
      { ...filters, page, pageSize: FULL_PAGE_SIZE },
      options,
    );

    all.push(...(response.items ?? []));
    totalPages = response.totalPages || 1;
    page += 1;
  } while (page <= totalPages);

  return all;
}

const MAP_BRANCHES_PATH = "/api/v1/public/branches/map";

/** Tope de seguridad de páginas por consulta; si se alcanza, el resultado se marca como truncado. */
const MAP_MAX_PAGES = 10;

/** Los `restrictionIds` se envían como parámetros repetidos. */
export function mapBranchesQuery(filters: MapBranchFilters): string {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === "" || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, String(item));
      continue;
    }
    params.set(key, String(value));
  }

  const query = params.toString();
  return query ? `?${query}` : "";
}

export function listMapBranches(
  filters: MapBranchFilters = {},
  options?: RequestOptions,
): Promise<PagedResponse<MapBranchItem>> {
  return apiClient.get<PagedResponse<MapBranchItem>>(
    `${MAP_BRANCHES_PATH}${mapBranchesQuery(filters)}`,
    options,
  );
}

export interface MapBranchesResult {
  items: MapBranchItem[];
  totalItems: number;
  /** `true` si hay más sedes que las recibidas (se alcanzó `MAP_MAX_PAGES`). */
  truncated: boolean;
}

/** Recorre todas las páginas de la consulta (de 100 en 100) sin descartar resultados en silencio. */
export async function listAllMapBranches(
  filters: Omit<MapBranchFilters, "page" | "pageSize"> = {},
  options?: RequestOptions,
): Promise<MapBranchesResult> {
  const first = await listMapBranches({ ...filters, page: 1, pageSize: FULL_PAGE_SIZE }, options);
  const totalPages = first.totalPages || 1;
  const lastPage = Math.min(totalPages, MAP_MAX_PAGES);

  const rest = await Promise.all(
    Array.from({ length: Math.max(0, lastPage - 1) }, (_, index) =>
      listMapBranches({ ...filters, page: index + 2, pageSize: FULL_PAGE_SIZE }, options),
    ),
  );

  // Si el catálogo cambia entre páginas una sede puede repetirse: se identifica por branchId.
  const byId = new Map<string, MapBranchItem>();
  for (const page of [first, ...rest]) {
    for (const item of page.items ?? []) byId.set(item.branchId, item);
  }

  return {
    items: [...byId.values()],
    totalItems: first.totalItems,
    truncated: totalPages > lastPage,
  };
}

export function getEstablishmentBySlug(
  slug: string,
  options?: RequestOptions,
): Promise<EstablishmentDetail> {
  return apiClient.get<EstablishmentDetail>(
    `${ESTABLISHMENTS_PATH}/${encodeURIComponent(slug)}`,
    options,
  );
}

export function getPublicCatalogs(
  options?: RequestOptions,
): Promise<PublicCatalogs> {
  return apiClient.get<PublicCatalogs>(CATALOGS_PATH, options);
}
