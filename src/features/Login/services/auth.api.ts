/**
 * Servicio de API para el inicio de sesión.
 *
 * Endpoint: `POST /api/v1/auth/login`
 *
 * Todo el consumo pasa por `apiClient` (`src/core/http/apiClient.ts`); no se
 * usa `fetch` directo en componentes. El cuerpo enviado contiene únicamente
 * `email` y `password`, tal como define el contrato.
 *
 * La contraseña solo existe dentro de esta petición: no se guarda, no se
 * devuelve y no se registra en ningún log.
 */

import {
  endSession,
  loadSession,
  sessionFromAuthResponse,
  updateSessionUser,
  withAuth,
  type AuthSession,
} from "@/core/auth/authSession";

import {
  HttpError,
  NetworkError,
  TimeoutError,
  apiClient,
  isUnauthorizedError,
} from "@/core/http/apiClient";

import type {
  AuthenticationResponse,
  LoginFormState,
  LoginRequest,
} from "../domain/auth.types";

const LOGIN_PATH = "/api/v1/auth/login";

/** Mensaje usado cuando el fallo no encaja en ningún caso conocido. */
const GENERIC_ERROR_MESSAGE = "No pudimos iniciar sesión. Intenta nuevamente.";

/**
 * Construye el cuerpo de `POST /api/v1/auth/login`.
 *
 * El objeto se arma campo por campo (sin `spread`) para que solo puedan salir
 * las dos claves del contrato. El correo se normaliza recortando espacios; la
 * contraseña se envía tal cual, porque los espacios pueden ser parte de ella.
 */
export function buildLoginRequest(form: LoginFormState): LoginRequest {
  return {
    email: form.email.trim() || null,
    password: form.password || null,
  };
}

/** Inicia sesión. Resuelve con la respuesta cruda del backend. */
export function login(payload: LoginRequest): Promise<AuthenticationResponse> {
  return apiClient.post<AuthenticationResponse>(LOGIN_PATH, payload);
}

/**
 * Convierte la respuesta del API en la sesión que se persiste.
 *
 * La lógica vive en `core/auth/authSession.ts` porque la comparten el login y
 * la renovación de tokens. Devuelve `null` si la respuesta no trae un
 * `accessToken` o un `userId` utilizables.
 */
export function toAuthSession(
  response: AuthenticationResponse,
): AuthSession | null {
  return sessionFromAuthResponse(response);
}

/** Resultado de intentar restaurar la sesión guardada al abrir la app. */
export type RestoreSessionResult =
  /** No había sesión guardada. */
  | "none"
  /** Sesión válida y cuenta confirmada con `GET /users/me`. */
  | "restored"
  /** Había sesión, pero ya no es válida (se limpió). */
  | "ended"
  /** Había sesión, pero no se pudo verificar (red, timeout, servidor). Se conserva. */
  | "unverified";

/** Campos de `GET /api/v1/users/me` que usa la restauración. */
interface CurrentUserResponse {
  userId: string;
  name: string | null;
  lastName: string | null;
  email: string | null;
  status: string | null;
}

const CURRENT_USER_PATH = "/api/v1/users/me";

/**
 * Restaura la sesión guardada al iniciar la app.
 *
 * `GET /users/me` es autenticado: `apiClient` renueva el access token vencido
 * (o ante 401) antes de contestar, y limpia la sesión si el refresh token ya no
 * sirve. Un fallo transitorio no cierra la sesión: devuelve `"unverified"`.
 */
export async function restoreSession(): Promise<RestoreSessionResult> {
  const stored = loadSession();
  if (stored === null) return "none";

  try {
    const me = await apiClient.get<CurrentUserResponse>(
      CURRENT_USER_PATH,
      withAuth(),
    );

    if (me?.userId !== stored.user.userId) {
      endSession("revoked");
      return "ended";
    }

    updateSessionUser({
      userId: me.userId,
      name: me.name ?? "",
      lastName: me.lastName ?? "",
      email: me.email ?? "",
      status: me.status ?? "",
    });

    return "restored";
  } catch (cause) {
    if (isUnauthorizedError(cause)) return "ended";
    return "unverified";
  }
}

/**
 * Traduce cualquier fallo a un mensaje apto para la persona usuaria.
 *
 * Nunca expone status crudos, stacktraces, tokens ni el JSON de error del
 * backend. El 401 no distingue entre correo inexistente, contraseña incorrecta
 * y cuenta deshabilitada: hacerlo permitiría enumerar cuentas.
 */
export function getLoginErrorMessage(cause: unknown): string {
  if (cause instanceof HttpError) {
    if (cause.status === 400) return "Revisa los datos ingresados.";
    if (cause.status === 401) return "El correo o la contraseña no son válidos.";
    if (cause.status === 429) {
      return "Se superó el límite de intentos. Intenta nuevamente más tarde.";
    }
    return GENERIC_ERROR_MESSAGE;
  }

  if (cause instanceof TimeoutError) {
    return "La solicitud tardó demasiado. Intenta nuevamente.";
  }

  if (cause instanceof NetworkError) {
    return "No pudimos iniciar sesión. Verifica tu conexión e intenta nuevamente.";
  }

  return GENERIC_ERROR_MESSAGE;
}
