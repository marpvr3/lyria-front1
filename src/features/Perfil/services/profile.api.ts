
import { withAuth } from "@/core/auth/authSession";
import {
  NetworkError,
  TimeoutError,
  apiClient,
  isForbiddenError,
  isUnauthorizedError,
  requestVoid,
  HttpError,
} from "@/core/http/apiClient";

export interface UserProfile {
  userId: string;
  name: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  birthDate: string | null;
  photoUrl: string | null;
  status: string | null;
  isEmailVerified: boolean;
}

export interface UpdateProfileRequest {
  name: string | null;
  lastName: string | null;
  phone: string | null;
  birthDate: string | null;
  photoUrl: string | null;
}

/** `GET /api/v1/users/me/restrictions`: `name` es el nombre completo del usuario. */
export interface UserRestriction {
  name: string | null;
  restrictionId: string;
  restrictionName: string | null;
}

export function getMyProfile(signal?: AbortSignal): Promise<UserProfile> {
  return apiClient.get<UserProfile>("/api/v1/users/me", withAuth({ signal }));
}

export function updateProfile(
  userId: string,
  payload: UpdateProfileRequest,
): Promise<void> {
  return requestVoid(
    `/api/v1/users/${encodeURIComponent(userId)}`,
    withAuth({ method: "PUT", json: payload }),
  );
}

/** Restricciones del usuario autenticado: la identidad sale del JWT, no se envía userId. */
export function getMyRestrictions(signal?: AbortSignal): Promise<UserRestriction[]> {
  return apiClient.get<UserRestriction[]>(
    "/api/v1/users/me/restrictions",
    withAuth({ signal }),
  );
}

export interface RestrictionChip {
  id: string;
  label: string;
}

/**
 * Convierte la respuesta en elementos visibles: `restrictionId` es la clave y
 * `restrictionName` el texto. No se descarta ninguna restricción desconocida;
 * solo se omiten duplicados de id y filas sin id ni nombre.
 */
export function toRestrictionChips(items: UserRestriction[] | null | undefined): RestrictionChip[] {
  const seen = new Set<string>();
  const chips: RestrictionChip[] = [];

  for (const item of items ?? []) {
    const label = item.restrictionName?.trim() ?? "";
    const id = item.restrictionId?.trim() || label;
    if (id === "" || seen.has(id)) continue;

    seen.add(id);
    chips.push({ id, label: label || "Restricción" });
  }

  return chips;
}

/** 401 del API o petición sin sesión: la persona debe volver a iniciar sesión. */
export function isSessionExpired(cause: unknown): boolean {
  return isUnauthorizedError(cause);
}

export function getProfileErrorMessage(cause: unknown): string {
  if (isSessionExpired(cause)) return "Tu sesión venció. Inicia sesión de nuevo.";

  if (isForbiddenError(cause)) {
    return "No tienes permiso para realizar esta acción.";
  }

  if (cause instanceof HttpError && cause.status === 400) {
    return "Revisa los datos ingresados.";
  }

  if (cause instanceof TimeoutError) {
    return "La solicitud tardó demasiado. Intenta nuevamente.";
  }

  if (cause instanceof NetworkError) {
    return "No pudimos conectarnos. Verifica tu conexión.";
  }

  return "Algo salió mal. Intenta nuevamente.";
}
