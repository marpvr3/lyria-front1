
export interface IdName {
  id: string;
  name: string | null;
}

export interface EstablishmentSummary {
  id: string;
  name: string | null;
  slug: string | null;
  description: string | null;
  logoUrl: string | null;
  primaryImageUrl: string | null;
  category: IdName | null;
  branchCount: number;
  openBranchCount: number;
  hasOpenBranch: boolean;
  cities: string[] | null;
  services: (IdName & { iconUrl: string | null })[] | null;
  restrictions: IdName[] | null;
}

export interface PagedResponse<T> {
  items: T[] | null;
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface EstablishmentFilters {
  search?: string;
  categoryId?: string;
  city?: string;
  restrictionId?: string;
  openNow?: boolean;
  page?: number;
  pageSize?: number;
}

export interface BranchAddress {
  street: string | null;
  number: string | null;
  addressComplement: string | null;
  neighborhood: string | null;
  city: string | null;
  province: string | null;
  postalCode: string | null;
  country: string | null;
}

export interface BranchLocation {
  latitude: number;
  longitude: number;
}

export interface BranchRestriction {
  id: string;
  name: string | null;
  description: string | null;
  complianceLevel: number;
  complianceLevelName: string | null;
  isCertified: boolean;
  observation: string | null;
}

export interface BranchAvailability {
  isOpen: boolean;
  /** Código del estado (p. ej. `NoSchedule` cuando la sede no tiene horario). */
  status: string | null;
  statusName: string | null;
  opensAtLocal: string | null;
  closesAtLocal: string | null;
  localDateTime?: string | null;
  timeZoneId?: string | null;
  reason?: string | null;
}

export interface BranchImage {
  id: string;
  url: string | null;
  alternativeText: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface Branch {
  id: string;
  name: string | null;
  address: BranchAddress | null;
  location: BranchLocation | null;
  contact: {
    phone: string | null;
    whatsApp: string | null;
    email: string | null;
  } | null;
  services?: (IdName & { iconUrl?: string | null })[] | null;
  restrictions: BranchRestriction[] | null;
  /** Se recibe del backend; no se muestra: el horario sale de `availability`. */
  schedules?: unknown[] | null;
  images: BranchImage[] | null;
  availability: BranchAvailability | null;
}

export interface EstablishmentDetail {
  id: string;
  name: string | null;
  slug: string | null;
  description: string | null;
  website: string | null;
  instagram: string | null;
  logoUrl: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  category?: (IdName & { description?: string | null; iconUrl?: string | null }) | null;
  branches: Branch[] | null;
}

export interface PublicCatalogs {
  restrictions: IdName[] | null;
}
