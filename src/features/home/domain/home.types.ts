export interface User {
  nombre: string;
  email: string;
}

export interface Profile {
  photo: string | null;
}

/** Restricción elegida en Home para filtrar el listado; `id` es el `restrictionId` del backend. */
export interface RestrictionFilter {
  id: string;
  label: string;
}

export interface Restaurant {
  id: string;
  slug?: string;
  name: string;
  description?: string;
  photo: string | null;
  rating: number | null;
  diets: string[];
  /** Restricciones con id (listado real); `diets` conserva solo los nombres. */
  restrictions?: { id: string; name: string }[];
  /** Ciudades de las sedes (listado real). */
  cities?: string[];
  branchCount?: number;
  isOpen?: boolean;
  plan?: "basico" | "medio" | "premium";
  neighborhood?: string;
  address?: string;
  position?: [number, number];
}

export interface Notification {
  icon: "utensils" | "heart";
  title: string;
}

export interface PromoSlide {
  small: string;
  title: string;
  action?: string;
}

export interface HomeScreenProps {
  user: User | null;
  profile: Profile | null;
  onOpen: (restaurant: Restaurant) => void;
  onMap: () => void;
  onFavorites?: () => void;
  onRecommend: () => void;
  /** Restricciones marcadas en Home (viven en `App` para conservarse al volver del listado). */
  selectedRestrictions?: RestrictionFilter[];
  onSelectedRestrictionsChange?: (selected: RestrictionFilter[]) => void;
  onNavigate: (screen: string) => void;
  onLogout: () => void;
}
