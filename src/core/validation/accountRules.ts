/**
 * Reglas de validación compartidas por los flujos de seguridad de la cuenta
 * (cambio de contraseña, cambio de correo y recuperación de contraseña).
 *
 * Reflejan los validadores del backend; el backend sigue siendo la autoridad
 * y estas reglas solo evitan viajes de red evidentemente inútiles:
 * - Contraseña nueva: 8–128 caracteres (`RegisterMobileUserCommandValidator`).
 * - Contraseña actual: obligatoria, máximo 128.
 * - Correo: obligatorio, máximo 254 caracteres y con formato válido.
 * - Código: exactamente 6 dígitos (se maneja como texto: puede empezar por 0).
 */

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const EMAIL_MAX_LENGTH = 254;
export const VERIFICATION_CODE_LENGTH = 6;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Valida una contraseña nueva. Devuelve el mensaje de error o `undefined`. */
export function validateNewPassword(password: string): string | undefined {
  if (!password) return "Completa la nueva contraseña.";

  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  }

  if (password.length > PASSWORD_MAX_LENGTH) {
    return `No puede superar los ${PASSWORD_MAX_LENGTH} caracteres.`;
  }

  return undefined;
}

/** Valida la contraseña actual (solo presencia y longitud máxima). */
export function validateCurrentPassword(password: string): string | undefined {
  if (!password) return "Completa tu contraseña actual.";

  if (password.length > PASSWORD_MAX_LENGTH) {
    return "La contraseña actual no es válida.";
  }

  return undefined;
}

/** Valida que la confirmación coincida con la contraseña nueva. */
export function validatePasswordConfirmation(
  password: string,
  confirmation: string,
): string | undefined {
  if (!confirmation) return "Confirma la nueva contraseña.";

  return password === confirmation ? undefined : "Las contraseñas no coinciden.";
}

/** Valida un correo electrónico. */
export function validateEmailAddress(email: string): string | undefined {
  const value = email.trim();

  if (!value) return "Completa el correo electrónico.";

  if (value.length > EMAIL_MAX_LENGTH) {
    return `No puede superar los ${EMAIL_MAX_LENGTH} caracteres.`;
  }

  return EMAIL_PATTERN.test(value)
    ? undefined
    : "Ingresa un correo electrónico válido.";
}

/** Deja solo dígitos y recorta a 6: lo que escribe la persona nunca excede el formato. */
export function normalizeVerificationCode(value: string): string {
  return value.replace(/\D/g, "").slice(0, VERIFICATION_CODE_LENGTH);
}

/** Valida el código de seis dígitos (como texto, conservando ceros iniciales). */
export function validateVerificationCode(code: string): string | undefined {
  return /^\d{6}$/.test(code)
    ? undefined
    : `Ingresa el código de ${VERIFICATION_CODE_LENGTH} dígitos.`;
}

/** Compara correos ignorando mayúsculas y espacios. */
export function isSameEmail(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}
