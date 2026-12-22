/**
 * Cliente HTTP mínimo basado en `fetch`.
 *
 * - Usa `env.apiBaseUrl` como URL base (ver `src/core/config/env.ts`).
 * - Normaliza la unión de base + path para evitar `/` duplicados o ausentes.
 * - Aplica un timeout por petición (`DEFAULT_TIMEOUT_MS`, configurable por llamada).
 *
 * Contrato de resultado (dos operaciones explícitas, sin `null as T`):
 * - `requestJson<T>()`  → exige cuerpo JSON válido; cualquier otra cosa lanza error.
 * - `requestVoid()`     → descarta el cuerpo; para 204 u operaciones sin respuesta.
 *
 * Errores (todos derivados de `Error`, ninguno silencioso):
 * - `HttpError`          → status fuera de 2xx (incluye `status`, `statusText`, `data`).
 * - `ResponseParseError` → respuesta 2xx cuyo cuerpo no es JSON válido o viene vacío
 *                          cuando se esperaba JSON.
 * - `TimeoutError`       → se agotó el tiempo de la petición.
 * - `NetworkError`       → fallo real de red/CORS o error leyendo el cuerpo.
 * - Si el llamador aborta con su propio `AbortSignal`, se propaga su error original.
 *
 * Solicitudes públicas vs. autenticadas (`auth` en `RequestOptions`):
 * - `"none"` (por defecto): no se envía credencial ni se intenta renovar nada.
 *   Es lo que deben usar login, refresh, logout, registro y recuperación.
 * - `"required"`: la credencial la aporta el `AuthHandler` registrado por
 *   `src/core/auth/authSession.ts`. Ante un 401 se pide **una** renovación y la
 *   petición se repite **una** sola vez. Un 403 no renueva ni cierra la sesión.
 *   Los errores de red, timeout o servidor nunca se reintentan: la operación
 *   podría haberse ejecutado.
 */

import { env } from "@/core/config/env";

/** Tiempo máximo por petición (fetch + lectura del cuerpo). */
const DEFAULT_TIMEOUT_MS = 15_000;

/** Máximo de caracteres del cuerpo incluidos en mensajes de diagnóstico. */
const BODY_PREVIEW_LIMIT = 200;

/** Error lanzado cuando el servidor responde con un status fuera del rango 2xx. */
export class HttpError extends Error {
  readonly status: number;
  readonly statusText: string;
  /**
   * Cuerpo de error: objeto si era JSON válido, texto crudo si no lo era,
   * `undefined` si venía vacío o no se pudo leer.
   */
  readonly data: unknown;
  /** Segundos indicados por la cabecera `Retry-After` (típica de 429), si es legible. */
  readonly retryAfterSeconds: number | undefined;

  constructor(
    status: number,
    statusText: string,
    data: unknown,
    retryAfterSeconds?: number,
  ) {
    super(`HTTP ${status} ${statusText}`);
    this.name = "HttpError";
    this.status = status;
    this.statusText = statusText;
    this.data = data;
    this.retryAfterSeconds = retryAfterSeconds;
  }

  /** Código estable de `ProblemDetails` (p. ej. `Authentication.InvalidRefreshToken`). */
  get code(): string | undefined {
    return this.problemField("code");
  }

  /** `title` de `ProblemDetails`. */
  get title(): string | undefined {
    return this.problemField("title");
  }

  /** `detail` de `ProblemDetails`. Solo informativo: la lógica debe usar `status` y `code`. */
  get detail(): string | undefined {
    return this.problemField("detail");
  }

  private problemField(name: string): string | undefined {
    if (typeof this.data !== "object" || this.data === null) return undefined;
    const value = (this.data as Record<string, unknown>)[name];
    return typeof value === "string" ? value : undefined;
  }
}

/**
 * Se lanza cuando una petición autenticada no puede enviarse porque no hay
 * sesión (nunca existió, ya se cerró o terminó durante la renovación).
 */
export class SessionEndedError extends Error {
  constructor() {
    super("No hay una sesión activa.");
    this.name = "SessionEndedError";
  }
}

/** Credencial usada por una petición autenticada y la persona a la que pertenece. */
export interface AuthCredentials {
  /** Valor completo de la cabecera `Authorization` (p. ej. `Bearer xxx`). */
  authorization: string;
  userId: string;
}

/**
 * Puente con la sesión. Lo registra `authSession.ts`; `apiClient` no conoce
 * dónde ni cómo se almacenan los tokens.
 */
export interface AuthHandler {
  /**
   * Credencial vigente, renovándola antes si el access token ya venció.
   * `null` si no hay sesión. Lanza el error original si la renovación falla
   * por un motivo transitorio (red, timeout, servidor).
   */
  getCredentials(): Promise<AuthCredentials | null>;
  /**
   * El API rechazó con 401 `rejected`. Devuelve la credencial con la que
   * repetir la petición o `null` si la sesión terminó.
   */
  renewAfterUnauthorized(rejected: AuthCredentials): Promise<AuthCredentials | null>;
  /** La credencial recién renovada también fue rechazada: la sesión no es válida. */
  rejectedAfterRenewal(rejected: AuthCredentials): void;
}

let authHandler: AuthHandler | null = null;

/** Registra el puente de sesión. Se invoca una vez, al cargar `authSession.ts`. */
export function setAuthHandler(handler: AuthHandler): void {
  authHandler = handler;
}

/** `true` ante fallos que no prueban nada sobre la sesión: red, timeout, 408, 429 y 5xx. */
export function isTransientError(cause: unknown): boolean {
  if (cause instanceof NetworkError || cause instanceof TimeoutError) return true;
  return (
    cause instanceof HttpError &&
    (cause.status === 408 || cause.status === 429 || cause.status >= 500)
  );
}

/** `true` si el API respondió 403 (sin permiso). No implica sesión inválida. */
export function isForbiddenError(cause: unknown): boolean {
  return cause instanceof HttpError && cause.status === 403;
}

/** `true` si el API respondió 401 o la petición no pudo enviarse por falta de sesión. */
export function isUnauthorizedError(cause: unknown): boolean {
  return (
    cause instanceof SessionEndedError ||
    (cause instanceof HttpError && cause.status === 401)
  );
}

/** Error lanzado cuando la petición no llega a completarse (red, CORS, lectura del cuerpo). */
export class NetworkError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "NetworkError";
  }
}

/** Error lanzado cuando la petición supera el tiempo máximo configurado. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number, options?: { cause?: unknown }) {
    super(`La petición superó el tiempo máximo de ${timeoutMs} ms.`, options);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** Error lanzado cuando una respuesta 2xx no contiene el JSON esperado. */
export class ResponseParseError extends Error {
  readonly contentType: string | null;
  readonly bodyPreview: string;

  constructor(
    message: string,
    details: { contentType: string | null; bodyPreview: string; cause?: unknown },
  ) {
    super(message, { cause: details.cause });
    this.name = "ResponseParseError";
    this.contentType = details.contentType;
    this.bodyPreview = details.bodyPreview;
  }
}

export type RequestOptions = Omit<RequestInit, "body"> & {
  /** `"required"` adjunta la sesión y renueva ante 401. Por defecto `"none"` (pública). */
  auth?: "none" | "required";
  /** Cuerpo serializable a JSON. Se serializa automáticamente. */
  json?: unknown;
  /** Timeout en ms. `0` o `Infinity` lo desactivan. Por defecto `DEFAULT_TIMEOUT_MS`. */
  timeoutMs?: number;
};

/** Une base y path evitando `/` duplicados o ausentes. */
function buildUrl(baseUrl: string, path: string): string {
  const normalizedPath = path.replace(/^\/+/, "");
  return normalizedPath ? `${baseUrl}/${normalizedPath}` : baseUrl;
}

/**
 * Combina las cabeceras por defecto con las del llamador.
 *
 * `new Headers(init)` acepta las tres formas de `HeadersInit` (instancia
 * `Headers`, array de tuplas y objeto plano), por lo que la fusión funciona
 * en todos los casos —a diferencia del spread de objetos, que perdía las
 * cabeceras de `Headers` y de los arrays—. Lo del llamador siempre gana.
 */
function buildHeaders(hasJsonBody: boolean, custom?: HeadersInit): Headers {
  const headers = new Headers({ Accept: "application/json" });

  if (hasJsonBody) {
    headers.set("Content-Type", "application/json");
  }

  if (custom !== undefined) {
    new Headers(custom).forEach((value, key) => {
      headers.set(key, value);
    });
  }

  return headers;
}

/** Interpreta `Retry-After` (segundos o fecha HTTP) como segundos de espera. */
function parseRetryAfter(value: string | null): number | undefined {
  if (value === null) return undefined;

  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);

  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return undefined;

  return Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

function previewOf(text: string): string {
  return text.length > BODY_PREVIEW_LIMIT
    ? `${text.slice(0, BODY_PREVIEW_LIMIT)}…`
    : text;
}

/** Lee el cuerpo de una respuesta de error sin enmascarar el status HTTP. */
async function readErrorData(response: Response): Promise<unknown> {
  let text: string;
  try {
    text = await response.text();
  } catch {
    // El status HTTP es más informativo que el fallo de lectura: no lo tapamos.
    return undefined;
  }

  if (!text) return undefined;

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * Ejecuta un único intento de la petición y delega la interpretación del
 * cuerpo en `parse`.
 *
 * El timeout cubre tanto el `fetch` como la lectura del cuerpo, y se limpia
 * siempre en el `finally`. Cada intento tiene su propio timeout.
 */
async function performOnce<T>(
  path: string,
  options: Omit<RequestOptions, "auth">,
  authorization: string | null,
  parse: (response: Response, text: string) => T,
): Promise<T> {
  const { json, headers, timeoutMs = DEFAULT_TIMEOUT_MS, signal, ...rest } = options;
  const hasJsonBody = json !== undefined;

  const requestHeaders = buildHeaders(hasJsonBody, headers);
  if (authorization !== null) requestHeaders.set("Authorization", authorization);

  const init: RequestInit = {
    ...rest,
    headers: requestHeaders,
    ...(hasJsonBody ? { body: JSON.stringify(json) } : {}),
  };

  const controller = new AbortController();
  const cleanups: Array<() => void> = [];
  let timedOut = false;

  if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    cleanups.push(() => clearTimeout(timeoutId));
  }

  if (signal) {
    if (signal.aborted) {
      controller.abort(signal.reason);
    } else {
      const onAbort = () => controller.abort(signal.reason);
      signal.addEventListener("abort", onAbort, { once: true });
      cleanups.push(() => signal.removeEventListener("abort", onAbort));
    }
  }

  /** Traduce cualquier fallo de transporte (fetch o lectura) a un error propio. */
  const toTransportError = (cause: unknown, action: string): Error => {
    if (timedOut) return new TimeoutError(timeoutMs, { cause });
    // Cancelación explícita del llamador: se respeta su error original.
    if (signal?.aborted) return cause instanceof Error ? cause : new Error(String(cause));
    return new NetworkError(
      `${action} Verifica tu conexión, la URL base o la configuración de CORS.`,
      { cause },
    );
  };

  try {
    let response: Response;
    try {
      response = await fetch(buildUrl(env.apiBaseUrl, path), {
        ...init,
        signal: controller.signal,
      });
    } catch (cause) {
      throw toTransportError(cause, "No se pudo conectar con el API.");
    }

    if (!response.ok) {
      throw new HttpError(
        response.status,
        response.statusText,
        await readErrorData(response),
        parseRetryAfter(response.headers.get("Retry-After")),
      );
    }

    let text: string;
    try {
      text = await response.text();
    } catch (cause) {
      throw toTransportError(cause, "No se pudo leer el cuerpo de la respuesta.");
    }

    return parse(response, text);
  } finally {
    for (const cleanup of cleanups) cleanup();
  }
}

/**
 * Ejecuta la petición. Las autenticadas (`auth: "required"`) usan el
 * `AuthHandler`: ante 401 piden una renovación y repiten **una sola vez**; si
 * la credencial renovada también es rechazada, la sesión se da por inválida y
 * se propaga el 401. Cualquier otro error se propaga sin reintentos.
 */
async function execute<T>(
  path: string,
  options: RequestOptions,
  parse: (response: Response, text: string) => T,
): Promise<T> {
  const { auth = "none", ...rest } = options;

  if (auth === "none") return performOnce(path, rest, null, parse);

  if (authHandler === null) {
    throw new Error(
      "Petición autenticada sin sesión configurada: importa " +
        "`@/core/auth/authSession` antes de usar `auth: \"required\"`.",
    );
  }
  const handler = authHandler;

  const credentials = await handler.getCredentials();
  if (credentials === null) throw new SessionEndedError();

  try {
    return await performOnce(path, rest, credentials.authorization, parse);
  } catch (cause) {
    if (!(cause instanceof HttpError) || cause.status !== 401) throw cause;

    const renewed = await handler.renewAfterUnauthorized(credentials);
    if (renewed === null) throw cause;

    try {
      return await performOnce(path, rest, renewed.authorization, parse);
    } catch (retryCause) {
      if (retryCause instanceof HttpError && retryCause.status === 401) {
        handler.rejectedAfterRenewal(renewed);
      }
      throw retryCause;
    }
  }
}

/**
 * Petición que **exige** un cuerpo JSON válido.
 *
 * Lanza `ResponseParseError` si la respuesta viene vacía (por ejemplo 204) o si
 * el cuerpo no es JSON válido; nunca devuelve `null`/texto crudo disfrazado de `T`.
 */
export function requestJson<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  return execute<T>(path, options, (response, text) => {
    const contentType = response.headers.get("Content-Type");

    if (text.trim() === "") {
      throw new ResponseParseError(
        `El API respondió ${response.status} sin cuerpo, pero se esperaba JSON. ` +
          "Si el endpoint no devuelve contenido, usa `requestVoid`.",
        { contentType, bodyPreview: "" },
      );
    }

    try {
      return JSON.parse(text) as T;
    } catch (cause) {
      throw new ResponseParseError(
        `El API respondió ${response.status} con un cuerpo que no es JSON válido ` +
          `(Content-Type: ${contentType ?? "desconocido"}).`,
        { contentType, bodyPreview: previewOf(text), cause },
      );
    }
  });
}

/**
 * Petición cuyo cuerpo se descarta.
 *
 * Pensada para 204 No Content u operaciones sin respuesta útil. El cuerpo se
 * consume y se ignora; solo se valida el status HTTP.
 */
export function requestVoid(
  path: string,
  options: RequestOptions = {},
): Promise<void> {
  return execute<void>(path, options, () => undefined);
}

export const apiClient = {
  /** Verbos que devuelven JSON tipado. */
  get: <T>(path: string, options?: RequestOptions) =>
    requestJson<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, json?: unknown, options?: RequestOptions) =>
    requestJson<T>(path, { ...options, method: "POST", json }),
  put: <T>(path: string, json?: unknown, options?: RequestOptions) =>
    requestJson<T>(path, { ...options, method: "PUT", json }),
  patch: <T>(path: string, json?: unknown, options?: RequestOptions) =>
    requestJson<T>(path, { ...options, method: "PATCH", json }),
  delete: <T>(path: string, options?: RequestOptions) =>
    requestJson<T>(path, { ...options, method: "DELETE" }),

  /** Primitivas explícitas: JSON obligatorio vs. respuesta sin cuerpo. */
  requestJson,
  requestVoid,
};
