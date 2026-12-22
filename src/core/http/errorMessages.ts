/**
 * Mensajes de usuario para fallos comunes de transporte y límites de uso.
 *
 * Los mensajes específicos de cada operación viven en el servicio de su
 * feature; aquí solo lo que es igual en todas.
 */

import {
  HttpError,
  NetworkError,
  TimeoutError,
} from "@/core/http/apiClient";

/** Texto de espera ("1 minuto", "45 segundos") a partir de segundos. */
export function formatWait(seconds: number): string {
  if (seconds < 60) return `${Math.max(1, Math.ceil(seconds))} segundos`;

  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? "1 minuto" : `${minutes} minutos`;
}

/**
 * Mensaje para un 429.
 *
 * Si el navegador pudo leer `Retry-After` se usa ese valor (dato del backend).
 * Si no (el backend no expone la cabecera entre orígenes), se usa la ventana
 * documentada, redactada como orientación y no como dato devuelto por el API.
 */
export function rateLimitMessage(cause: HttpError, documentedWindow: string): string {
  if (cause.retryAfterSeconds !== undefined) {
    return `Demasiados intentos. Intenta nuevamente en ${formatWait(cause.retryAfterSeconds)}.`;
  }

  return `Demasiados intentos. ${documentedWindow}`;
}

/** Mensaje para 403. */
export const ACCESS_DENIED_MESSAGE = "No tienes permiso para realizar esta acción.";

/** Mensaje para 401 en operaciones autenticadas (la sesión ya se cerró). */
export const SESSION_EXPIRED_MESSAGE = "Tu sesión venció. Inicia sesión de nuevo.";

/**
 * Mensaje para fallos en los que el resultado de una operación que cambia
 * estado no puede confirmarse (timeout o red): nunca se presenta como éxito.
 */
export function unconfirmedResultMessage(cause: unknown, hint: string): string | null {
  if (cause instanceof TimeoutError) {
    return `La solicitud tardó demasiado y no pudimos confirmar el resultado. ${hint}`;
  }

  if (cause instanceof NetworkError) {
    return `No pudimos conectarnos y no pudimos confirmar el resultado. ${hint}`;
  }

  return null;
}
