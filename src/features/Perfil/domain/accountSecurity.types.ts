/**
 * Contratos de la seguridad de la cuenta propia (identidad solo por el access
 * token: nunca se envía `userId`).
 *
 * - `PATCH /api/v1/users/me/password`             → 204
 * - `POST  /api/v1/users/me/email-change/request` → 202 `{ expiresAtUtc }`
 * - `POST  /api/v1/users/me/email-change/confirm` → 204
 */

/** Cuerpo exacto de `PATCH /users/me/password`. */
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

/** Cuerpo exacto de `POST /users/me/email-change/request`. */
export interface RequestEmailChangeRequest {
  currentPassword: string;
  newEmail: string;
}

/** Respuesta 202 de `POST /users/me/email-change/request`. */
export interface RequestEmailChangeResponse {
  /** Fecha UTC (ISO 8601) hasta la que el código es válido. */
  expiresAtUtc: string;
}

/** Cuerpo exacto de `POST /users/me/email-change/confirm`. El código es texto: puede empezar por 0. */
export interface ConfirmEmailChangeRequest {
  code: string;
}

/**
 * Estado del formulario de cambio de contraseña.
 * `confirmPassword` es solo visual: nunca viaja al backend.
 */
export interface ChangePasswordFormState {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

/** Estado del formulario de solicitud de cambio de correo. */
export interface EmailChangeFormState {
  newEmail: string;
  currentPassword: string;
}
