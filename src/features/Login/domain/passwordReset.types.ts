/**
 * Contratos de la recuperación de contraseña (operaciones públicas: sin
 * `Authorization` y sin renovación de tokens).
 *
 * - `POST /api/v1/auth/password-reset/request` → 202 `{ message }`
 * - `POST /api/v1/auth/password-reset/confirm` → 204 (sin tokens)
 */

/** Cuerpo exacto de `POST /auth/password-reset/request`. */
export interface RequestPasswordResetRequest {
  email: string;
}

/** Respuesta 202: el mensaje es siempre el mismo exista o no la cuenta. */
export interface RequestPasswordResetResponse {
  message: string;
}

/** Cuerpo exacto de `POST /auth/password-reset/confirm`. El código es texto: puede empezar por 0. */
export interface ConfirmPasswordResetRequest {
  email: string;
  code: string;
  newPassword: string;
}

/**
 * Estado del formulario del segundo paso.
 * `confirmPassword` es solo visual: nunca viaja al backend.
 */
export interface ResetPasswordFormState {
  code: string;
  newPassword: string;
  confirmPassword: string;
}
