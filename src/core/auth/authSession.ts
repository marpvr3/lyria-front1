/**
 * Sesión de autenticación: único punto donde se guardan y se leen los tokens.
 *
 * Reglas de esta capa:
 * - La contraseña NUNCA se guarda ni se pasa por aquí.
 * - Los tokens no se imprimen en consola (ni completos ni parciales).
 * - Ningún componente accede a `localStorage` por su cuenta: todo pasa por
 *   `saveSession` / `loadSession` / `clearSession`.
 *
 * Almacenamiento: `localStorage`, para que la sesión sobreviva a recargas y a
 * cierres de pestaña. Es una decisión consciente de esta fase: al vivir en
 * almacenamiento accesible por JavaScript, un XSS podría leer los tokens. La
 * alternativa robusta (cookie `HttpOnly` emitida por el backend) requiere
 * soporte del servidor y queda pendiente.
 *
 * Renovación (`POST /api/v1/auth/refresh`, cuerpo `{ refreshToken }`, respuesta
 * igual a la del login):
 * - El refresh token es de un solo uso: cada renovación sustituye ambos tokens
 *   y las fechas. Un token ya rotado devuelve 401.
 * - Una sola renovación en vuelo por refresh token: las peticiones concurrentes
 *   comparten la misma promesa.
 * - El resultado solo se guarda si la sesión almacenada sigue usando el refresh
 *   token que se envió (compare-and-swap). Si hubo logout o entró otra persona
 *   mientras tanto, el resultado se descarta y su refresh token se revoca.
 * - Entre pestañas se serializa con Web Locks (si el navegador los ofrece) y,
 *   además, un 401 se contrasta con el almacenamiento: si otra pestaña ya rotó
 *   el token, se adopta la sesión que dejó.
 * - Solo 400/401 del refresh terminan la sesión. Red, timeout, 429 y 5xx son
 *   transitorios: la sesión se conserva y el error se propaga.
 *
 * Fin de sesión: `endSession(motivo)` es el único camino para terminarla
 * localmente (logout, vencimiento, revocación y, más adelante, cambio de
 * contraseña o de correo y recuperación de contraseña).
 *
 * Este módulo registra el `AuthHandler` de `apiClient` al cargarse; por eso
 * `App.tsx` y los servicios autenticados lo importan.
 */

import {
  HttpError,
  requestJson,
  requestVoid,
  setAuthHandler,
  type AuthCredentials,
  type RequestOptions,
} from "@/core/http/apiClient";

const REFRESH_PATH = "/api/v1/auth/refresh";
const LOGOUT_PATH = "/api/v1/auth/logout";

/** Nombre del Web Lock que serializa las renovaciones entre pestañas. */
const REFRESH_LOCK_NAME = "lyria.auth.refresh";

/** Margen para renovar poco antes del vencimiento y no enviar un token a punto de caducar. */
const ACCESS_TOKEN_SKEW_MS = 10_000;

/** Clave de almacenamiento. Con prefijo para no chocar con otras apps del mismo origen. */
const STORAGE_KEY = "lyria.auth.session";

/** Valor usado cuando el backend no envía `tokenType`. */
const DEFAULT_TOKEN_TYPE = "Bearer";

/** Usuario autenticado, ya normalizado (sin nulos que ensucien la UI). */
export interface AuthSessionUser {
  userId: string;
  name: string;
  lastName: string;
  email: string;
  status: string;
}

/**
 * Sesión persistida.
 *
 * `accessToken` es obligatorio: una sesión sin token no es una sesión. Las
 * fechas se guardan como el string ISO que envía el backend, sin reinterpretar.
 */
export interface AuthSession {
  tokenType: string;
  accessToken: string;
  accessTokenExpiresAtUtc: string;
  refreshToken: string | null;
  refreshTokenExpiresAtUtc: string | null;
  user: AuthSessionUser;
}

/** Lee `localStorage` sin propagar fallos (modo privado, cuota, storage bloqueado). */
function readRaw(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

/**
 * Valida la forma de lo almacenado antes de devolverlo como `AuthSession`.
 *
 * El contenido de `localStorage` es texto arbitrario: puede venir de una
 * versión anterior de la app o estar manipulado. Si no cumple el mínimo
 * (token y usuario con id) se descarta en vez de arrastrar una sesión rota.
 */
function parseSession(raw: string): AuthSession | null {
  let value: unknown;

  try {
    value = JSON.parse(raw) as unknown;
  } catch {
    return null;
  }

  if (typeof value !== "object" || value === null) return null;

  const candidate = value as Partial<AuthSession>;
  const user = candidate.user;

  if (!isNonEmptyString(candidate.accessToken)) return null;
  if (typeof user !== "object" || user === null) return null;
  if (!isNonEmptyString(user.userId)) return null;

  return {
    tokenType: isNonEmptyString(candidate.tokenType)
      ? candidate.tokenType
      : DEFAULT_TOKEN_TYPE,
    accessToken: candidate.accessToken,
    accessTokenExpiresAtUtc:
      typeof candidate.accessTokenExpiresAtUtc === "string"
        ? candidate.accessTokenExpiresAtUtc
        : "",
    refreshToken: isNonEmptyString(candidate.refreshToken)
      ? candidate.refreshToken
      : null,
    refreshTokenExpiresAtUtc: isNonEmptyString(candidate.refreshTokenExpiresAtUtc)
      ? candidate.refreshTokenExpiresAtUtc
      : null,
    user: {
      userId: user.userId,
      name: typeof user.name === "string" ? user.name : "",
      lastName: typeof user.lastName === "string" ? user.lastName : "",
      email: typeof user.email === "string" ? user.email : "",
      status: typeof user.status === "string" ? user.status : "",
    },
  };
}

/**
 * Guarda la sesión.
 *
 * Devuelve `false` si el almacenamiento no está disponible; en ese caso la
 * sesión solo vive en memoria hasta la próxima recarga. No se lanza error: no
 * tiene sentido tumbar un login exitoso porque el navegador bloquee el storage.
 */
export function saveSession(session: AuthSession): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    return true;
  } catch {
    return false;
  }
}

/** Devuelve la sesión almacenada, o `null` si no hay o es inválida. */
export function loadSession(): AuthSession | null {
  const raw = readRaw();
  if (raw === null) return null;

  const session = parseSession(raw);

  // Contenido corrupto o de un formato viejo: se limpia para no reintentar
  // parsearlo en cada lectura.
  if (session === null) {
    clearSession();
    return null;
  }

  return session;
}

/** Borra la sesión local. No llama al API (ver pendientes de la cabecera). */
export function clearSession(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Sin almacenamiento no hay nada que borrar.
  }
}

/** Token de acceso vigente en almacenamiento, o `null` si no hay sesión. */
export function getAccessToken(): string | null {
  return loadSession()?.accessToken ?? null;
}

/**
 * Indica si el access token ya venció.
 *
 * Una fecha ausente o ilegible se trata como vencida: es preferible pedir
 * login de nuevo que enviar un token que el backend rechazaría.
 */
export function isAccessTokenExpired(
  session: AuthSession,
  now: number = Date.now(),
): boolean {
  const expiresAt = Date.parse(session.accessTokenExpiresAtUtc);
  if (Number.isNaN(expiresAt)) return true;

  return expiresAt <= now;
}

/**
 * Marca una petición como autenticada (`auth: "required"`).
 *
 * ```ts
 * apiClient.get<Perfil>("/api/v1/users/me", withAuth());
 * ```
 *
 * `apiClient` adjunta el access token, lo renueva si ya venció y, ante un 401,
 * renueva y repite la petición una sola vez. Sin sesión lanza
 * `SessionEndedError` en vez de enviar la petición. Los endpoints públicos
 * (login, refresh, logout, registro, restricciones) no deben usar `withAuth`.
 */
export function withAuth(options: RequestOptions = {}): RequestOptions {
  return { ...options, auth: "required" };
}

// ---------------------------------------------------------------------------
// Fin de sesión
// ---------------------------------------------------------------------------

/**
 * Por qué terminó la sesión:
 * - `logout`: la persona cerró sesión.
 * - `expired`: el refresh token venció o el backend lo rechazó.
 * - `revoked`: el backend rechazó incluso un access token recién renovado.
 * - `security-change`: cambio/restablecimiento de contraseña o cambio de correo
 *   (el backend invalida todas las sesiones y no emite tokens nuevos).
 * - `remote`: otra pestaña cerró la sesión o inició con otra cuenta.
 */
export type SessionEndReason =
  | "logout"
  | "expired"
  | "revoked"
  | "security-change"
  | "remote";

type SessionEndListener = (reason: SessionEndReason) => void;

const endListeners = new Set<SessionEndListener>();

/** Suscribe a los fines de sesión. Devuelve la función para cancelar. */
export function onSessionEnded(listener: SessionEndListener): () => void {
  endListeners.add(listener);
  return () => {
    endListeners.delete(listener);
  };
}

function notifySessionEnded(reason: SessionEndReason): void {
  for (const listener of [...endListeners]) {
    try {
      listener(reason);
    } catch {
      // Un oyente defectuoso no debe impedir que los demás se enteren.
    }
  }
}

/**
 * Termina la sesión **localmente**: borra los tokens, invalida cualquier
 * renovación pendiente (su resultado ya no se guardará) y avisa a los oyentes.
 *
 * No llama al API. Para cerrar sesión revocando el refresh token usa
 * `signOut()`. Tras cambiar contraseña o correo, o restablecerla, basta con
 * `endSession("security-change")`: el backend ya invalidó todo y no hay nada
 * que revocar.
 */
export function endSession(reason: SessionEndReason): void {
  clearSession();
  inFlight = null;
  notifySessionEnded(reason);
}

/** Revoca un refresh token en el backend. Idempotente; nunca lanza. */
async function revokeRefreshToken(refreshToken: string): Promise<void> {
  try {
    await requestVoid(LOGOUT_PATH, { method: "POST", json: { refreshToken } });
  } catch {
    // La sesión local ya no existe; si la revocación falla, el token caduca solo.
  }
}

/**
 * Cierra sesión: la sesión local desaparece de inmediato (sin esperar a la
 * red) y el refresh token se revoca en `POST /api/v1/auth/logout`, que es
 * público e idempotente. Una renovación pendiente no puede resucitar la sesión
 * y el token que obtenga se revoca al llegar.
 */
export async function signOut(): Promise<void> {
  const refreshToken = loadSession()?.refreshToken ?? null;

  endSession("logout");

  if (refreshToken !== null) await revokeRefreshToken(refreshToken);
}

// ---------------------------------------------------------------------------
// Renovación
// ---------------------------------------------------------------------------

/** Forma (tolerante) de las respuestas de login y refresh. */
export interface AuthTokensResponse {
  tokenType?: string | null;
  accessToken?: string | null;
  accessTokenExpiresAtUtc?: string | null;
  refreshToken?: string | null;
  refreshTokenExpiresAtUtc?: string | null;
  user?: {
    userId?: string | null;
    name?: string | null;
    lastName?: string | null;
    email?: string | null;
    status?: string | null;
  } | null;
}

/**
 * Convierte la respuesta de login o refresh en la sesión que se persiste.
 *
 * Devuelve `null` si no trae un `accessToken` o un `userId` utilizables: sin
 * token real no se abre sesión, aunque el status sea 200. Los campos nulos se
 * normalizan a cadena vacía para que la UI no tenga que defenderse de `null`.
 */
export function sessionFromAuthResponse(
  response: AuthTokensResponse | null | undefined,
): AuthSession | null {
  const accessToken = response?.accessToken?.trim();
  const userId = response?.user?.userId?.trim();

  if (!accessToken || !userId) return null;

  const refreshToken = response?.refreshToken?.trim();

  return {
    tokenType: response?.tokenType?.trim() || DEFAULT_TOKEN_TYPE,
    accessToken,
    accessTokenExpiresAtUtc: response?.accessTokenExpiresAtUtc ?? "",
    refreshToken: refreshToken || null,
    refreshTokenExpiresAtUtc: response?.refreshTokenExpiresAtUtc || null,
    user: {
      userId,
      name: response?.user?.name ?? "",
      lastName: response?.user?.lastName ?? "",
      email: response?.user?.email ?? "",
      status: response?.user?.status ?? "",
    },
  };
}

/** `true` si el refresh token ya venció (o falta). Sin fecha legible no se asume vencido. */
function isRefreshTokenExpired(session: AuthSession, now: number = Date.now()): boolean {
  if (session.refreshToken === null) return true;
  if (session.refreshTokenExpiresAtUtc === null) return false;

  const expiresAt = Date.parse(session.refreshTokenExpiresAtUtc);
  if (Number.isNaN(expiresAt)) return false;

  return expiresAt <= now;
}

function toCredentials(session: AuthSession): AuthCredentials {
  return {
    authorization: `${session.tokenType} ${session.accessToken}`,
    userId: session.user.userId,
  };
}

/**
 * Resultado de una renovación. Los fallos transitorios no son un resultado:
 * se propagan como excepción y la sesión se conserva.
 */
type RenewOutcome =
  | { kind: "renewed"; session: AuthSession }
  | { kind: "ended" };

/** Renovación en vuelo. Se identifica por el refresh token que usa. */
let inFlight: { token: string; promise: Promise<RenewOutcome> } | null = null;

/** Ejecuta `task` en exclusiva entre pestañas cuando el navegador ofrece Web Locks. */
function withCrossTabLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && "locks" in navigator) {
    return navigator.locks.request(REFRESH_LOCK_NAME, task);
  }
  return task();
}

/**
 * Una renovación completa para `usedToken`. Dentro del lock vuelve a leer el
 * almacenamiento: puede que otra pestaña ya haya rotado el token.
 */
async function runRefresh(usedToken: string, userId: string): Promise<RenewOutcome> {
  const current = loadSession();

  // Sesión cerrada o de otra persona: no se toca nada.
  if (current === null || current.user.userId !== userId) return { kind: "ended" };

  // Otra pestaña (o petición) ya rotó el token: se adopta su resultado.
  if (current.refreshToken !== usedToken) return { kind: "renewed", session: current };

  if (isRefreshTokenExpired(current)) {
    endSession("expired");
    return { kind: "ended" };
  }

  let response: AuthTokensResponse;
  try {
    response = await requestJson<AuthTokensResponse>(REFRESH_PATH, {
      method: "POST",
      json: { refreshToken: usedToken },
    });
  } catch (cause) {
    if (cause instanceof HttpError && (cause.status === 401 || cause.status === 400)) {
      // Puede ser un token ya consumido por otra pestaña que sí llegó primero.
      const latest = loadSession();
      if (latest === null || latest.user.userId !== userId) return { kind: "ended" };
      if (latest.refreshToken !== usedToken) return { kind: "renewed", session: latest };

      endSession("expired");
      return { kind: "ended" };
    }

    // Red, timeout, 429, 5xx...: no prueban nada sobre la sesión.
    throw cause;
  }

  const next = sessionFromAuthResponse(response);

  // 200 sin tokens utilizables: el refresh token ya se consumió y no hay
  // reemplazo. La sesión no es recuperable.
  if (next === null || next.refreshToken === null || next.user.userId !== userId) {
    endSession("expired");
    return { kind: "ended" };
  }

  // Compare-and-swap: solo se guarda si nadie cambió la sesión mientras tanto.
  const latest = loadSession();
  if (latest === null || latest.refreshToken !== usedToken) {
    // Logout o nueva sesión durante la renovación: el resultado se descarta y
    // el refresh token recién emitido se revoca para que no quede huérfano.
    void revokeRefreshToken(next.refreshToken);

    if (latest !== null && latest.user.userId === userId) {
      return { kind: "renewed", session: latest };
    }
    return { kind: "ended" };
  }

  saveSession(next);
  return { kind: "renewed", session: next };
}

/** Punto único de renovación: comparte la promesa entre llamadas concurrentes. */
function renew(usedToken: string, userId: string): Promise<RenewOutcome> {
  if (inFlight !== null && inFlight.token === usedToken) return inFlight.promise;

  const entry: { token: string; promise: Promise<RenewOutcome> } = {
    token: usedToken,
    promise: Promise.resolve({ kind: "ended" }),
  };

  entry.promise = withCrossTabLock(() => runRefresh(usedToken, userId)).finally(() => {
    if (inFlight === entry) inFlight = null;
  });
  inFlight = entry;

  return entry.promise;
}

/** `true` si el access token ya venció o lo hará dentro del margen. */
function needsRenewal(session: AuthSession): boolean {
  return isAccessTokenExpired(session, Date.now() + ACCESS_TOKEN_SKEW_MS);
}

async function renewSession(session: AuthSession): Promise<AuthCredentials | null> {
  if (session.refreshToken === null) {
    endSession("expired");
    return null;
  }

  const outcome = await renew(session.refreshToken, session.user.userId);
  return outcome.kind === "renewed" ? toCredentials(outcome.session) : null;
}

setAuthHandler({
  async getCredentials() {
    const session = loadSession();
    if (session === null) return null;

    return needsRenewal(session) ? renewSession(session) : toCredentials(session);
  },

  async renewAfterUnauthorized(rejected) {
    const session = loadSession();

    // Sin sesión, o ahora es de otra persona: no se reutiliza ni se borra nada.
    if (session === null || session.user.userId !== rejected.userId) return null;

    // Otra petición o pestaña ya renovó mientras esta esperaba su respuesta.
    const current = toCredentials(session);
    if (current.authorization !== rejected.authorization) return current;

    return renewSession(session);
  },

  rejectedAfterRenewal(rejected) {
    const session = loadSession();
    if (session === null || session.user.userId !== rejected.userId) return;
    if (toCredentials(session).authorization !== rejected.authorization) return;

    endSession("revoked");
  },
});

/**
 * Actualiza los datos del usuario de la sesión (p. ej. tras `GET /users/me`)
 * sin tocar los tokens. Ignora el cambio si la sesión ya es de otra persona.
 */
export function updateSessionUser(user: AuthSessionUser): void {
  const session = loadSession();
  if (session === null || session.user.userId !== user.userId) return;

  const unchanged =
    session.user.name === user.name &&
    session.user.lastName === user.lastName &&
    session.user.email === user.email &&
    session.user.status === user.status;
  if (unchanged) return;

  saveSession({ ...session, user });
}

// ---------------------------------------------------------------------------
// Sincronización entre pestañas
// ---------------------------------------------------------------------------

/**
 * Si otra pestaña cierra la sesión o entra con otra cuenta, esta pestaña
 * también debe enterarse. Las rotaciones de tokens de la misma persona se
 * ignoran: esta pestaña siempre lee los tokens vigentes del almacenamiento.
 */
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== null && event.key !== STORAGE_KEY) return;

    const next = event.newValue === null ? null : parseSession(event.newValue);
    const previous = event.oldValue === null ? null : parseSession(event.oldValue);

    if (previous === null) return;
    if (next !== null && next.user.userId === previous.user.userId) return;

    inFlight = null;
    notifySessionEnded("remote");
  });
}
