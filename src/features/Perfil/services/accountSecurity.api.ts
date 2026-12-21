/**
 * Servicio de API de seguridad de la cuenta propia: cambio de contraseña y
 * cambio de correo electrónico.
 *
 * Todas las operaciones son autenticadas (`withAuth`): `apiClient` adjunta el
 * Bearer y, solo ante un 401, renueva y repite UNA vez (el 401 se produce antes
 * de ejecutar la operación, así que repetirla es seguro). Los fallos de red,
 * timeout o servidor NUNCA se reintentan: la operación podría haberse ejecutado.
 *
 * Los éxitos (204) invalidan TODAS las sesiones en el backend y no devuelven
 * tokens: quien llama debe terminar la sesión local con
 * `endSession("security-change")` y llevar a la persona al login.
 *
 * Contraseñas y códigos solo existen dentro de la petición: no se guardan, no
 * se devuelven y no se registran.
 */

import { withAuth } from "@/core/auth/authSession";

import {
  HttpError,
  SessionEndedError,
  apiClient,
  isForbiddenError,
  requestVoid,
} from "@/core/http/apiClient";

import {
  ACCESS_DENIED_MESSAGE,
  SESSION_EXPIRED_MESSAGE,
  rateLimitMessage,
  unconfirmedResultMessage,
} from "@/core/http/errorMessages";

import {
  isSameEmail,
  validateCurrentPassword,
  validateEmailAddress,
  validateNewPassword,
  validatePasswordConfirmation,
  validateVerificationCode,
} from "@/core/validation/accountRules";

import type {
  ChangePasswordFormState,
  ChangePasswordRequest,
  ConfirmEmailChangeRequest,
  EmailChangeFormState,
  RequestEmailChangeRequest,
  RequestEmailChangeResponse,
} from "../domain/accountSecurity.types";

const CHANGE_PASSWORD_PATH = "/api/v1/users/me/password";
const EMAIL_CHANGE_REQUEST_PATH = "/api/v1/users/me/email-change/request";
const EMAIL_CHANGE_CONFIRM_PATH = "/api/v1/users/me/email-change/confirm";

const GENERIC_MESSAGE = "Algo salió mal. Intenta nuevamente.";
const UNAVAILABLE_MESSAGE = "El servicio no está disponible por ahora. Intenta más tarde.";
const REVIEW_DATA_MESSAGE = "Revisa los datos ingresados.";

// ---------------------------------------------------------------------------
// Validación de formularios
// ---------------------------------------------------------------------------

export interface ChangePasswordErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

export function validateChangePasswordForm(
  form: ChangePasswordFormState,
): ChangePasswordErrors {
  const errors: ChangePasswordErrors = {};

  const current = validateCurrentPassword(form.currentPassword);
  if (current) errors.currentPassword = current;

  const next = validateNewPassword(form.newPassword);
  if (next) {
    errors.newPassword = next;
  } else if (form.newPassword === form.currentPassword) {
    errors.newPassword = "La nueva contraseña debe ser distinta de la actual.";
  }

  const confirmation = validatePasswordConfirmation(form.newPassword, form.confirmPassword);
  if (confirmation) errors.confirmPassword = confirmation;

  return errors;
}

export interface EmailChangeErrors {
  newEmail?: string;
  currentPassword?: string;
}

export function validateEmailChangeForm(
  form: EmailChangeFormState,
  currentEmail: string,
): EmailChangeErrors {
  const errors: EmailChangeErrors = {};

  const email = validateEmailAddress(form.newEmail);
  if (email) {
    errors.newEmail = email;
  } else if (isSameEmail(form.newEmail, currentEmail)) {
    errors.newEmail = "El nuevo correo debe ser distinto del actual.";
  }

  const password = validateCurrentPassword(form.currentPassword);
  if (password) errors.currentPassword = password;

  return errors;
}

/** Valida el código del paso de confirmación. */
export function validateEmailChangeCode(code: string): string | undefined {
  return validateVerificationCode(code);
}

// ---------------------------------------------------------------------------
// Cuerpos de las peticiones (campo por campo: solo salen las claves del contrato)
// ---------------------------------------------------------------------------

export function buildChangePasswordRequest(
  form: ChangePasswordFormState,
): ChangePasswordRequest {
  return {
    currentPassword: form.currentPassword,
    newPassword: form.newPassword,
  };
}

export function buildRequestEmailChangeRequest(
  form: EmailChangeFormState,
): RequestEmailChangeRequest {
  return {
    currentPassword: form.currentPassword,
    newEmail: form.newEmail.trim(),
  };
}

export function buildConfirmEmailChangeRequest(code: string): ConfirmEmailChangeRequest {
  return { code };
}

// ---------------------------------------------------------------------------
// Llamadas
// ---------------------------------------------------------------------------

/** `PATCH /users/me/password` → 204. */
export function changePassword(payload: ChangePasswordRequest): Promise<void> {
  return requestVoid(CHANGE_PASSWORD_PATH, withAuth({ method: "PATCH", json: payload }));
}

/** `POST /users/me/email-change/request` → 202 `{ expiresAtUtc }`. */
export function requestEmailChange(
  payload: RequestEmailChangeRequest,
): Promise<RequestEmailChangeResponse> {
  return apiClient.post<RequestEmailChangeResponse>(
    EMAIL_CHANGE_REQUEST_PATH,
    payload,
    withAuth(),
  );
}

/** `POST /users/me/email-change/confirm` → 204. */
export function confirmEmailChange(payload: ConfirmEmailChangeRequest): Promise<void> {
  return requestVoid(EMAIL_CHANGE_CONFIRM_PATH, withAuth({ method: "POST", json: payload }));
}

// ---------------------------------------------------------------------------
// Mensajes de error (por `status` y `code`; nunca por `detail`)
// ---------------------------------------------------------------------------

/** Errores comunes a las tres operaciones. `null` si no es uno de ellos. */
function commonErrorMessage(cause: unknown): string | null {
  if (cause instanceof SessionEndedError) return SESSION_EXPIRED_MESSAGE;
  if (!(cause instanceof HttpError)) return null;

  if (cause.status === 401) return SESSION_EXPIRED_MESSAGE;
  if (isForbiddenError(cause)) return ACCESS_DENIED_MESSAGE;
  if (cause.status === 503) return UNAVAILABLE_MESSAGE;
  if (cause.status >= 500) return GENERIC_MESSAGE;

  return null;
}

export function getChangePasswordErrorMessage(cause: unknown): string {
  const common = commonErrorMessage(cause);
  if (common) return common;

  if (cause instanceof HttpError) {
    if (cause.status === 400) {
      if (cause.code === "Users.CurrentPasswordIncorrect") {
        return "La contraseña actual no es correcta.";
      }
      if (cause.code === "Users.NewPasswordMustDiffer") {
        return "La nueva contraseña debe ser distinta de la actual.";
      }
      return `${REVIEW_DATA_MESSAGE} La nueva contraseña debe tener entre 8 y 128 caracteres.`;
    }
    if (cause.status === 409) {
      return "Tu cuenta cambió mientras procesábamos la solicitud. Intenta nuevamente.";
    }
    if (cause.status === 429) {
      return rateLimitMessage(cause, "Límite: 5 intentos cada 15 minutos.");
    }
    return GENERIC_MESSAGE;
  }

  return (
    unconfirmedResultMessage(
      cause,
      "Si tu contraseña ya cambió, inicia sesión con la nueva.",
    ) ?? GENERIC_MESSAGE
  );
}

export function getRequestEmailChangeErrorMessage(cause: unknown): string {
  const common = commonErrorMessage(cause);
  if (common) {
    return cause instanceof HttpError && cause.status === 503
      ? "No pudimos enviar el código al nuevo correo. Intenta de nuevo en un minuto."
      : common;
  }

  if (cause instanceof HttpError) {
    if (cause.status === 400) {
      if (cause.code === "Users.CurrentPasswordIncorrect") {
        return "La contraseña actual no es correcta.";
      }
      if (cause.code === "Users.NewEmailMustDiffer") {
        return "El nuevo correo debe ser distinto del actual.";
      }
      return REVIEW_DATA_MESSAGE;
    }
    if (cause.status === 409) {
      if (cause.code === "Users.EmailAlreadyExists") {
        return "Ese correo electrónico ya está en uso.";
      }
      return "Tu cuenta cambió mientras procesábamos la solicitud. Intenta nuevamente.";
    }
    if (cause.status === 429) {
      if (cause.code === "Users.EmailChangeTooManyRequests") {
        return "Pediste demasiados códigos. Espera al menos un minuto antes de solicitar otro.";
      }
      return rateLimitMessage(cause, "Límite: 3 solicitudes cada 15 minutos.");
    }
    return GENERIC_MESSAGE;
  }

  return (
    unconfirmedResultMessage(cause, "Revisa tu correo antes de pedir otro código.") ??
    GENERIC_MESSAGE
  );
}

export function getConfirmEmailChangeErrorMessage(cause: unknown): string {
  const common = commonErrorMessage(cause);
  if (common) return common;

  if (cause instanceof HttpError) {
    if (cause.status === 400) {
      return "El código no es válido o ha vencido. Solicita uno nuevo si es necesario.";
    }
    if (cause.status === 409) {
      if (cause.code === "Users.EmailAlreadyExists") {
        return "Ese correo electrónico ya fue tomado por otra cuenta. Elige otro.";
      }
      return "Tu cuenta cambió mientras procesábamos la solicitud. Intenta nuevamente.";
    }
    if (cause.status === 429) {
      return rateLimitMessage(cause, "Límite: 10 intentos cada 15 minutos.");
    }
    return GENERIC_MESSAGE;
  }

  return (
    unconfirmedResultMessage(
      cause,
      "Si tu correo ya cambió, inicia sesión con el nuevo.",
    ) ?? GENERIC_MESSAGE
  );
}
