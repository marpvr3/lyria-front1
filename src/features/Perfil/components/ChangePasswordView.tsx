import { useState, type FormEvent } from "react";

import { ShieldAlert } from "lucide-react";

import { endSession } from "@/core/auth/authSession";
import { createSingleFlight } from "@/core/validation/singleFlight";

import type { ChangePasswordFormState } from "../domain/accountSecurity.types";

import {
  buildChangePasswordRequest,
  changePassword,
  getChangePasswordErrorMessage,
  validateChangePasswordForm,
  type ChangePasswordErrors,
} from "../services/accountSecurity.api";

import { PasswordField } from "./PasswordField";

const EMPTY_FORM: ChangePasswordFormState = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

export const PASSWORD_CHANGED_NOTICE =
  "Tu contraseña fue cambiada y se cerraron todas tus sesiones. Inicia sesión con la nueva contraseña.";

export function ChangePasswordView({
  onCancel,
  onChanged,
}: {
  onCancel: () => void;
  /** Tras el 204 y el cierre local de la sesión: lleva al login con el aviso. */
  onChanged: (notice: string) => void;
}) {
  const [form, setForm] = useState<ChangePasswordFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<ChangePasswordErrors>({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Guarda síncrona contra envíos duplicados (doble clic, Enter + clic).
  const [flight] = useState(createSingleFlight);

  function update(field: keyof ChangePasswordFormState, value: string) {
    const next = { ...form, [field]: value };

    setForm(next);
    setError(null);

    if (hasSubmitted) setErrors(validateChangePasswordForm(next));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setHasSubmitted(true);

    const validation = validateChangePasswordForm(form);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    void flight.run(async () => {
      setSaving(true);
      setError(null);

      try {
        await changePassword(buildChangePasswordRequest(form));

        // 204: el backend invalidó TODAS las sesiones. No se intenta renovar.
        setForm(EMPTY_FORM);
        endSession("security-change");
        onChanged(PASSWORD_CHANGED_NOTICE);
      } catch (cause) {
        console.error(
          "No se pudo cambiar la contraseña:",
          cause instanceof Error ? cause.name : "Error desconocido",
        );

        // Un error de validación no toca la sesión: solo se informa.
        setError(getChangePasswordErrorMessage(cause));
      } finally {
        setSaving(false);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="min-h-full bg-cream text-[#394032]">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-sage/15 bg-white px-2 py-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="px-3 py-1.5 text-[13px] font-semibold text-[#394032]/70 hover:text-[#394032] disabled:opacity-50"
        >
          Cancelar
        </button>
        <h1 className="text-[15px] font-extrabold">Cambiar contraseña</h1>
        <div className="w-[72px]" aria-hidden="true" />
      </header>

      <div className="space-y-4 px-5 pb-10 pt-6">
        <PasswordField
          label="Contraseña actual"
          value={form.currentPassword}
          onChange={(value) => update("currentPassword", value)}
          error={errors.currentPassword}
          autoComplete="current-password"
          disabled={saving}
        />

        <PasswordField
          label="Nueva contraseña"
          value={form.newPassword}
          onChange={(value) => update("newPassword", value)}
          error={errors.newPassword}
          autoComplete="new-password"
          disabled={saving}
          placeholder="Entre 8 y 128 caracteres"
        />

        <PasswordField
          label="Confirmar nueva contraseña"
          value={form.confirmPassword}
          onChange={(value) => update("confirmPassword", value)}
          error={errors.confirmPassword}
          autoComplete="new-password"
          disabled={saving}
        />

        <div className="flex gap-3 rounded-[14px] bg-white px-4 py-3 ring-1 ring-sage/15">
          <ShieldAlert size={18} className="mt-0.5 shrink-0 text-rose" />
          <p className="text-[12px] leading-[1.5] text-[#394032]/70">
            Al confirmar, se cerrarán <strong>todas tus sesiones</strong>, también la de este
            dispositivo. Tendrás que iniciar sesión de nuevo con la nueva contraseña.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-[14px] bg-rose/30 px-4 py-3 text-[12px] font-semibold text-sage"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          aria-busy={saving}
          className="h-[48px] w-full rounded-[14px] bg-sage text-[14px] font-bold text-white transition hover:bg-leaf disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:bg-sage"
        >
          {saving ? "Cambiando..." : "Cambiar contraseña"}
        </button>
      </div>
    </form>
  );
}
