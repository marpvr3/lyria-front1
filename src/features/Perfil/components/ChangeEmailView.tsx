import { useEffect, useId, useState, type FormEvent } from "react";

import { MailCheck, ShieldAlert } from "lucide-react";

import { endSession } from "@/core/auth/authSession";

import {
  VERIFICATION_CODE_LENGTH,
  normalizeVerificationCode,
} from "@/core/validation/accountRules";

import { createSingleFlight } from "@/core/validation/singleFlight";

import type { EmailChangeFormState } from "../domain/accountSecurity.types";

import {
  buildConfirmEmailChangeRequest,
  buildRequestEmailChangeRequest,
  confirmEmailChange,
  getConfirmEmailChangeErrorMessage,
  getRequestEmailChangeErrorMessage,
  requestEmailChange,
  validateEmailChangeCode,
  validateEmailChangeForm,
  type EmailChangeErrors,
} from "../services/accountSecurity.api";

import { FieldError, PasswordField, profileInputClass } from "./PasswordField";

/**
 * Espera orientativa antes de pedir otro código. El backend exige un mínimo de
 * 60 s entre solicitudes por cuenta; es una guía de la interfaz, no un tiempo
 * devuelto por el API (el backend es quien decide).
 */
const RESEND_COOLDOWN_SECONDS = 60;

export const EMAIL_CHANGED_NOTICE =
  "Tu correo fue cambiado y se cerraron todas tus sesiones. Inicia sesión con tu nuevo correo electrónico.";

const EMPTY_FORM: EmailChangeFormState = { newEmail: "", currentPassword: "" };

function formatClock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export function ChangeEmailView({
  currentEmail,
  onCancel,
  onChanged,
}: {
  /** Correo actual, solo lectura. No se modifica localmente. */
  currentEmail: string;
  onCancel: () => void;
  /** Tras el 204 y el cierre local de la sesión: lleva al login con el aviso. */
  onChanged: (notice: string) => void;
}) {
  const emailId = useId();
  const codeId = useId();

  const [step, setStep] = useState<"request" | "confirm">("request");

  // El nuevo correo se conserva entre pasos; la contraseña NUNCA se conserva.
  const [form, setForm] = useState<EmailChangeFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<EmailChangeErrors>({});
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | undefined>();

  const [pendingEmail, setPendingEmail] = useState("");
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [requestedAt, setRequestedAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [flight] = useState(createSingleFlight);

  // Reloj de un tick por segundo, solo mientras se espera el código.
  useEffect(() => {
    if (step !== "confirm") return;

    const timer = window.setTimeout(() => setNow(Date.now()), 1000);
    return () => window.clearTimeout(timer);
  }, [step, now]);

  const cooldownLeft = Math.max(
    0,
    RESEND_COOLDOWN_SECONDS - Math.floor((now - requestedAt) / 1000),
  );

  function updateForm(field: keyof EmailChangeFormState, value: string) {
    const next = { ...form, [field]: value };

    setForm(next);
    setError(null);

    if (hasSubmitted) setErrors(validateEmailChangeForm(next, currentEmail));
  }

  function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setHasSubmitted(true);

    const validation = validateEmailChangeForm(form, currentEmail);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    void flight.run(async () => {
      setBusy(true);
      setError(null);

      try {
        const response = await requestEmailChange(buildRequestEmailChangeRequest(form));

        const expires = Date.parse(response?.expiresAtUtc ?? "");
        const startedAt = Date.now();

        setPendingEmail(form.newEmail.trim());
        setExpiresAt(Number.isNaN(expires) ? null : expires);
        setRequestedAt(startedAt);
        setNow(startedAt);
        setCode("");
        setCodeError(undefined);

        // La contraseña no se conserva: un nuevo envío la vuelve a pedir.
        setForm((current) => ({ ...current, currentPassword: "" }));
        setHasSubmitted(false);
        setErrors({});

        setStep("confirm");
      } catch (cause) {
        console.error(
          "No se pudo solicitar el cambio de correo:",
          cause instanceof Error ? cause.name : "Error desconocido",
        );

        setError(getRequestEmailChangeErrorMessage(cause));
      } finally {
        setBusy(false);
      }
    });
  }

  function handleConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const problem = validateEmailChangeCode(code);
    setCodeError(problem);
    if (problem) return;

    void flight.run(async () => {
      setBusy(true);
      setError(null);

      try {
        await confirmEmailChange(buildConfirmEmailChangeRequest(code));

        // 204: el correo cambió y el backend invalidó TODAS las sesiones.
        setCode("");
        setForm(EMPTY_FORM);
        endSession("security-change");
        onChanged(EMAIL_CHANGED_NOTICE);
      } catch (cause) {
        console.error(
          "No se pudo confirmar el cambio de correo:",
          cause instanceof Error ? cause.name : "Error desconocido",
        );

        setError(getConfirmEmailChangeErrorMessage(cause));
      } finally {
        setBusy(false);
      }
    });
  }

  /** Volver a pedir un código exige la contraseña de nuevo: se regresa al primer paso. */
  function handleRequestAnother() {
    setCode("");
    setCodeError(undefined);
    setError(null);
    setStep("request");
  }

  const expired = expiresAt !== null && expiresAt <= now;

  return (
    <div className="min-h-full bg-cream text-[#394032]">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-sage/15 bg-white px-2 py-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="px-3 py-1.5 text-[13px] font-semibold text-[#394032]/70 hover:text-[#394032] disabled:opacity-50"
        >
          Cancelar
        </button>
        <h1 className="text-[15px] font-extrabold">Cambiar correo</h1>
        <div className="w-[72px]" aria-hidden="true" />
      </header>

      {step === "request" ? (
        <form onSubmit={handleRequest} noValidate className="space-y-4 px-5 pb-10 pt-6">
          <div>
            <p className="mb-1.5 text-[12px] font-semibold text-[#394032]/70">Correo actual</p>
            <p className="flex h-[48px] items-center rounded-[14px] bg-sage/10 px-4 text-[14px] text-[#394032]/70">
              <span className="truncate">{currentEmail}</span>
            </p>
          </div>

          <div>
            <label htmlFor={emailId} className="mb-1.5 block text-[12px] font-semibold text-[#394032]/70">
              Nuevo correo electrónico
            </label>
            <input
              id={emailId}
              type="email"
              className={profileInputClass}
              value={form.newEmail}
              onChange={(event) => updateForm("newEmail", event.target.value)}
              autoComplete="email"
              disabled={busy}
              maxLength={254}
              aria-invalid={Boolean(errors.newEmail)}
              aria-describedby={errors.newEmail ? `${emailId}-error` : undefined}
            />
            <FieldError id={`${emailId}-error`} message={errors.newEmail} />
          </div>

          <PasswordField
            label="Contraseña actual"
            value={form.currentPassword}
            onChange={(value) => updateForm("currentPassword", value)}
            error={errors.currentPassword}
            autoComplete="current-password"
            disabled={busy}
          />

          <div className="flex gap-3 rounded-[14px] bg-white px-4 py-3 ring-1 ring-sage/15">
            <ShieldAlert size={18} className="mt-0.5 shrink-0 text-rose" />
            <p className="text-[12px] leading-[1.5] text-[#394032]/70">
              Te enviaremos un código al nuevo correo. Al confirmarlo se cerrarán{" "}
              <strong>todas tus sesiones</strong> y deberás iniciar sesión con el nuevo correo.
            </p>
          </div>

          {error && (
            <p role="alert" className="rounded-[14px] bg-rose/30 px-4 py-3 text-[12px] font-semibold text-sage">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            aria-busy={busy}
            className="h-[48px] w-full rounded-[14px] bg-sage text-[14px] font-bold text-white transition hover:bg-leaf disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:bg-sage"
          >
            {busy ? "Enviando..." : "Enviar código"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleConfirm} noValidate className="px-5 pb-10 pt-6">
          <div className="flex flex-col items-center text-center">
            <span className="grid h-[54px] w-[54px] place-items-center rounded-full bg-white text-leaf ring-1 ring-sage/15">
              <MailCheck size={24} strokeWidth={1.7} />
            </span>

            <h2 className="mt-4 text-[20px] font-extrabold tracking-[-0.03em]">Revisa tu nuevo correo</h2>

            <p className="mt-2 text-[12px] leading-[1.65] text-[#394032]/65">
              Enviamos un código de {VERIFICATION_CODE_LENGTH} dígitos a{" "}
              <span className="font-bold text-[#394032]">{pendingEmail}</span>. Tu correo actual no
              cambia hasta que lo confirmes.
            </p>

            {expiresAt !== null && (
              <p role="status" className="mt-2 text-[11px] font-semibold text-[#394032]/55">
                {expired
                  ? "El código venció. Solicita uno nuevo."
                  : `Vence a las ${formatClock(expiresAt)} (${formatRemaining(expiresAt - now)})`}
              </p>
            )}
          </div>

          <div className="mt-6">
            <label htmlFor={codeId} className="mb-2 ml-2 block text-[11px] font-bold">
              Código de verificación
            </label>

            <div
              className={`flex h-[58px] items-center justify-center rounded-full bg-white px-5 ring-1 transition duration-200 ${
                codeError ? "ring-[#EBB5B2]" : "ring-sage/15 focus-within:ring-leaf/40"
              }`}
            >
              <input
                id={codeId}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                maxLength={VERIFICATION_CODE_LENGTH}
                value={code}
                disabled={busy}
                onChange={(event) => {
                  setCode(normalizeVerificationCode(event.target.value));
                  setCodeError(undefined);
                  setError(null);
                }}
                aria-invalid={Boolean(codeError)}
                aria-describedby={codeError ? `${codeId}-error` : undefined}
                className="w-full bg-transparent text-center text-[20px] font-bold tracking-[0.45em] text-[#394032] outline-none placeholder:font-normal placeholder:tracking-[0.45em] placeholder:text-sage/30 disabled:cursor-not-allowed"
              />
            </div>

            <div className="text-center">
              <FieldError id={`${codeId}-error`} message={codeError} />
            </div>
          </div>

          <div className="mt-4 flex gap-3 rounded-[14px] bg-white px-4 py-3 ring-1 ring-sage/15">
            <ShieldAlert size={18} className="mt-0.5 shrink-0 text-rose" />
            <p className="text-[12px] leading-[1.5] text-[#394032]/70">
              Al confirmar se cerrarán <strong>todas tus sesiones</strong>, también la de este
              dispositivo.
            </p>
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-[14px] bg-rose/30 px-4 py-3 text-[12px] font-semibold text-sage">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            aria-busy={busy}
            className="mt-5 h-[48px] w-full rounded-[14px] bg-sage text-[14px] font-bold text-white transition hover:bg-leaf disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:bg-sage"
          >
            {busy ? "Confirmando..." : "Confirmar cambio de correo"}
          </button>

          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={handleRequestAnother}
              disabled={busy || cooldownLeft > 0}
              className="text-[12px] font-bold text-sage transition hover:text-leaf disabled:cursor-not-allowed disabled:font-medium disabled:text-sage/45 disabled:hover:text-sage/45"
            >
              Solicitar un código nuevo
            </button>

            <p className="mt-1.5 min-h-[14px] text-[10.5px] leading-none text-[#394032]/50">
              {cooldownLeft > 0
                ? `Podrás pedir otro código en ${cooldownLeft} s. Te pediremos tu contraseña de nuevo.`
                : "Te pediremos tu contraseña de nuevo."}
            </p>
          </div>
        </form>
      )}
    </div>
  );
}
