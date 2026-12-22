import type { RestrictionFilter } from "./home.types";

/** Cantidad de establecimientos que se muestran por tanda en el listado. */
export const PAGE_SIZE = 10;

/**
 * Estado de navegación del listado que debe sobrevivir a abrir un detalle o
 * volver a Home: criterios de búsqueda, cuántos resultados están cargados y de
 * qué cuenta son. Vive en memoria durante la sesión; nunca se persiste.
 */
export interface ListNav {
  ownerId: string;
  selected: RestrictionFilter[];
  query: string;
  visible: number;
}

export function initialListNav(ownerId = ""): ListNav {
  return { ownerId, selected: [], query: "", visible: PAGE_SIZE };
}

/** Si el estado pertenece a otra cuenta, vuelve al estado inicial de la cuenta actual. */
export function forAccount(state: ListNav, ownerId: string): ListNav {
  return state.ownerId === ownerId ? state : initialListNav(ownerId);
}

/** Cambiar los criterios reinicia la paginación; la cantidad cargada y el filtro nuevo van juntos. */
export function withSelected(state: ListNav, selected: RestrictionFilter[]): ListNav {
  return { ...state, selected, visible: PAGE_SIZE };
}

export function withQuery(state: ListNav, query: string): ListNav {
  return { ...state, query, visible: PAGE_SIZE };
}

/** Cargar más conserva filtros y texto. */
export function withMore(state: ListNav): ListNav {
  return { ...state, visible: state.visible + PAGE_SIZE };
}

/** Posición de desplazamiento del listado; solo se recuerda para la cuenta que la generó. */
let scrollMemory: { ownerId: string; top: number } | null = null;

export function rememberScroll(ownerId: string, top: number): void {
  scrollMemory = { ownerId, top };
}

export function recalledScroll(ownerId: string): number {
  return scrollMemory && scrollMemory.ownerId === ownerId ? scrollMemory.top : 0;
}

export function forgetScroll(): void {
  scrollMemory = null;
}
