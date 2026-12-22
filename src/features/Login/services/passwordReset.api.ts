/**
 * Servicio de API de recuperación de contraseña olvidada.
 *
 * Endpoints (ambos públicos y limitados por IP):
 * - `POST /api/v1/auth/password-reset/request` → 202 `{ message }`
 * - `POST /api/v1/auth/password-reset/confirm` → 204 sin cuerpo
 *
 * No usan `withAuth`: no llevan `Authorization` ni disparan renovación de
 * tokens. El restablecimiento no emite tokens ni inicia sesión.
 *
 * Privacidad: el 202 es idéntico exista o no la cuenta, y el único rechazo del
 * confirm (`PasswordReset.InvalidCode`) cubre correo inexistente, cuenta no
 * activa y cualquier código inválido. Los mensajes de esta capa no deben
 * distinguir esos casos.
 *
 * El código y la contraseña solo existen dentro de la petición: no se
 * guardan, no se devuelven y no se registran.
 */

import {
  HttpError,
  apiClient,
  requestVoid,
} from "@/core/http/apiClient";

import { rateLimitMessage, unconfirmedResultMessage } from "@/core/http/errorMessages";

import {
  validateEmailAddress,
  validateNewPassword,
  validatePasswordConfirmation,
  validateVerificationCode,
} from "@/core/validation/accountRules";

import type {
  ConfirmPasswordResetRequest,
  RequestPasswordResetRequest,
  RequestPasswordResetResponse,
  ResetPasswordFormState,
} from "../domain/passwordReset.types";

const REQUEST_PATH = "/api/v1/auth/password-reset/request";
const CONFIRM_PATH = "/api/v1/auth/password-reset/confirm";

const GENERIC_MESSAGE = "Algo salió mal. Intenta nuevamente.";

/**
 * Mensaje genérico documentado por el backend. Solo se usa si el 202 llega sin
 * `message`; normalmente se muestra el que devuelve el API.
 */
export const PASSWORD_RESET_REQUESTED_FALLBACK =
  "Si existe una cuenta con ese correo, se enviará un código para restablecer la contraseña.";

export const PASSWORD_RESET_SUCCESS_NOTICE =
  "Tu contraseña fue restablecida. Inicia sesión con la nueva contraseña.";

// ---------------------------------------------------------------------------
// Validación
// ---------------------------------------------------------------------------

export function validatePasswordResetRequestEmail(email: string): string | undefined {
  return validateEmailAddress(email);
}

export interface ResetPasswordErrors {
  code?: string;
  newPassword?: string;
  confirmPassword?: string;
}

export function validateResetPasswordForm(form: ResetPasswordFormState): ResetPasswordErrors {
  const errors: ResetPasswordErrors = {};

  const code = validateVerificationCode(form.code);
  if (code) errors.code = code;

  const password = validateNewPassword(form.newPassword);
  if (password) errors.newPassword = password;

  const confirmation = validatePasswordConfirmation(form.newPassword, form.confirmPassword);
  if (confirmation) errors.confirmPassword = confirmation;

  return errors;
}

// ---------------------------------------------------------------------------
// Cuerpos de las peticiones
// ---------------------------------------------------------------------------

export function buildRequestPasswordResetRequest(email: string): RequestPasswordResetRequest {
  return { email: email.trim() };
}

export function buildConfirmPasswordResetRequest(
  email: string,
  form: ResetPasswordFormState,
): ConfirmPasswordResetRequest {
  return {
    email: email.trim(),
    code: form.code,
    newPassword: form.newPassword,
  };
}

// ---------------------------------------------------------------------------
// Llamadas
// ---------------------------------------------------------------------------

/** Solicita el código. Resuelve con el mensaje genérico del backend. */
export async function requestPasswordReset(
  payload: RequestPasswordResetRequest,
): Promise<string> {
  const response = await apiClient.post<Partial<RequestPasswordResetResponse>>(
    REQUEST_PATH,
    payload,
  );

  const message = typeof response?.message === "string" ? response.message.trim() : "";
  return message || PASSWORD_RESET_REQUESTED_FALLBACK;
}

/** Confirma el código y fija la nueva contraseña. Resuelve sin valor con 204. */
export function confirmPasswordReset(payload: ConfirmPasswordResetRequest): Promise<void> {
  return requestVoid(CONFIRM_PATH, { method: "POST", json: payload });
}

// ---------------------------------------------------------------------------
// Mensajes de error
// ---------------------------------------------------------------------------

export function getRequestPasswordResetErrorMessage(cause: unknown): string {
  if (cause instanceof HttpError) {
    if (cause.status === 400) return "Ingresa un correo electrónico válido.";
    if (cause.status === 429) {
      return rateLimitMessage(cause, "Límite: 5 solicitudes cada 15 minutos.");
    }
    if (cause.status === 503) return "El servicio no está disponible por ahora. Intenta más tarde.";
    return GENERIC_MESSAGE;
  }

  return (
    unconfirmedResultMessage(cause, "Intenta nuevamente en unos instantes.") ?? GENERIC_MESSAGE
  );
}

export function getConfirmPasswordResetErrorMessage(cause: unknown): string {
  if (cause instanceof HttpError) {
    if (cause.status === 400) {
      // Un único mensaje para el rechazo del código: no se revela por qué.
      if (cause.code === "PasswordReset.InvalidCode") {
        return "El código no es válido o ha vencido. Solicita uno nuevo.";
      }
      return "Revisa los datos ingresados.";
    }
    if (cause.status === 429) {
      return rateLimitMessage(cause, "Límite: 10 intentos cada 15 minutos.");
    }
    if (cause.status === 503) return "El servicio no está disponible por ahora. Intenta más tarde.";
    return GENERIC_MESSAGE;
  }

  return (
    unconfirmedResultMessage(
      cause,
      "Si tu contraseña ya cambió, inicia sesión con la nueva.",
    ) ?? GENERIC_MESSAGE
  );
}
