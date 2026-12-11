
import { loadSession, withAuth } from "@/core/auth/authSession";
import {
  HttpError,
  NetworkError,
  TimeoutError,
  apiClient,
  requestVoid,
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

export interface UserRestriction {
  userId: string;
  restrictionId: string;
  restrictionName: string | null;
  importanceLevel: string | null;
  createdAtUtc: string;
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

export function getMyRestrictions(
  userId: string,
  signal?: AbortSignal,
): Promise<UserRestriction[]> {
  return apiClient.get<UserRestriction[]>(
    `/api/v1/users/${encodeURIComponent(userId)}/restrictions`,
    withAuth({ signal }),
  );
}

export async function logoutOnServer(): Promise<void> {
  const refreshToken = loadSession()?.refreshToken;
  if (!refreshToken) return;

  await requestVoid(
    "/api/v1/auth/logout",
    withAuth({ method: "POST", json: { refreshToken } }),
  ).catch(() => undefined);
}

export function isSessionExpired(cause: unknown): boolean {
  return cause instanceof HttpError && cause.status === 401;
}

export function getProfileErrorMessage(cause: unknown): string {
  if (isSessionExpired(cause)) return "Tu sesión venció. Inicia sesión de nuevo.";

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
