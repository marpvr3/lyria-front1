
import { apiClient, type RequestOptions } from "@/core/http/apiClient";

import type {
  EstablishmentDetail,
  EstablishmentFilters,
  EstablishmentSummary,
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
