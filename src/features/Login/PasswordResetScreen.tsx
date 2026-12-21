import {
  ChevronLeft,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Mail,
} from "lucide-react";

import {
  useEffect,
  useId,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { endSession } from "@/core/auth/authSession";

import {
  VERIFICATION_CODE_LENGTH,
  normalizeVerificationCode,
} from "@/core/validation/accountRules";

import { createSingleFlight } from "@/core/validation/singleFlight";

import type { ResetPasswordFormState } from "./domain/passwordReset.types";

import {
  buildConfirmPasswordResetRequest,
  buildRequestPasswordResetRequest,
  confirmPasswordReset,
  getConfirmPasswordResetErrorMessage,
  getRequestPasswordResetErrorMessage,
  requestPasswordReset,
  validatePasswordResetRequestEmail,
  validateResetPasswordForm,
  type ResetPasswordErrors,
} from "./services/passwordReset.api";

/**
 * Segundos que el botón de nuevo código permanece bloqueado. Es orientativo:
 * el backend aplica en silencio un mínimo de 60 s entre solicitudes por cuenta.
 */
const RESEND_COOLDOWN_SECONDS = 60;

const EMPTY_FORM: ResetPasswordFormState = {
  code: "",
  newPassword: "",
  confirmPassword: "",
};

const pillClass = (hasError: boolean) =>
  `flex h-[58px] items-center gap-3 rounded-full bg-cream px-5 transition duration-200 ${
    hasError
      ? "shadow-[0_0_0_1.5px_rgba(235,181,178,0.8)]"
      : "focus-within:shadow-[0_0_0_3px_rgba(163,177,83,0.14)]"
  }`;

const inputClass =
  "min-w-0 flex-1 bg-transparent text-[13px] font-normal text-sage outline-none placeholder:text-sage/40";

/** Campo con etiqueta asociada y mensaje de error enlazado por `aria-describedby`. */
function Field({
  id,
  label,
  error,
  className = "block",
  children,
}: {
  id: string;
  label: string;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 ml-2 block text-[11px] font-bold text-sage">
        {label}
      </label>
      {children}
      {error && (
        <p
          id={`${id}-error`}
          className="ml-3 mt-1.5 text-[10px] font-medium leading-none text-[#D98F8C]"
        >
          {error}
        </p>
      )}
    </div>
  );
}

function PasswordInput({
  id,
  label,
  value,
  error,
  onChange,
  disabled,
  autoComplete = "new-password",
  placeholder,
  className,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  autoComplete?: string;
  placeholder: string;
  className?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <Field id={id} label={label} error={error} className={className}>
      <div className={pillClass(Boolean(error))}>
        <LockKeyhole size={18} strokeWidth={1.8} className="shrink-0 text-rose" />

        <input
          id={id}
          type={visible ? "text" : "password"}
          placeholder={placeholder}
          autoComplete={autoComplete}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={inputClass}
        />

        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          className="grid h-8 w-8 shrink-0 place-items-center text-sage/50 transition hover:text-sage"
        >
          {visible ? <Eye size={17} strokeWidth={1.8} /> : <EyeOff size={17} strokeWidth={1.8} />}
        </button>
      </div>
    </Field>
  );
}

interface PasswordResetScreenProps {
  /** Vuelve al login sin restablecer nada. */
  onBack: () => void;
  /** Se invoca tras un 204: lleva al login, sin iniciar sesión. */
  onReset: () => void;
}

export function PasswordResetScreen({ onBack, onReset }: PasswordResetScreenProps) {
  const emailId = useId();
  const codeId = useId();
  const passwordId = useId();
  const confirmId = useId();

  const [step, setStep] = useState<"request" | "confirm">("request");

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();

  const [form, setForm] = useState<ResetPasswordFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<ResetPasswordErrors>({});
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  // Guarda síncrona: dos envíos en el mismo tick no pueden salir ambos.
  const [flight] = useState(createSingleFlight);

  // Un `setTimeout` por segundo: al desmontar no queda ningún temporizador vivo.
  useEffect(() => {
    if (secondsLeft <= 0) return;

    const timer = window.setTimeout(() => {
      setSecondsLeft((current) => current - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  function resetSensitiveFields() {
    setForm(EMPTY_FORM);
    setErrors({});
    setHasSubmitted(false);
  }

  function updateForm(field: keyof ResetPasswordFormState, value: string) {
    const next = {
      ...form,
      [field]: field === "code" ? normalizeVerificationCode(value) : value,
    };

    setForm(next);
    setErrorMessage(null);

    if (hasSubmitted) setErrors(validateResetPasswordForm(next));
  }

  /** Pide el código. Sirve para el primer paso y para solicitar uno nuevo. */
  async function requestCode(targetEmail: string, isResend: boolean) {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const message = await requestPasswordReset(
        buildRequestPasswordResetRequest(targetEmail),
      );

      setInfoMessage(message);
      setSecondsLeft(RESEND_COOLDOWN_SECONDS);

      if (isResend) {
        // Un código nuevo invalida el anterior: se limpia lo escrito.
        resetSensitiveFields();
      } else {
        setStep("confirm");
      }
    } catch (cause) {
      console.error(
        "No se pudo solicitar el código:",
        cause instanceof Error ? cause.name : "Error desconocido",
      );

      setErrorMessage(getRequestPasswordResetErrorMessage(cause));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleRequestSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const problem = validatePasswordResetRequestEmail(email);
    setEmailError(problem);
    if (problem) return;

    void flight.run(() => requestCode(email.trim(), false));
  }

  function handleResend() {
    if (secondsLeft > 0) return;

    void flight.run(() => requestCode(email.trim(), true));
  }

  function handleConfirmSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setHasSubmitted(true);

    const validation = validateResetPasswordForm(form);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    void flight.run(async () => {
      setErrorMessage(null);
      setInfoMessage(null);
      setIsSubmitting(true);

      try {
        await confirmPasswordReset(buildConfirmPasswordResetRequest(email, form));

        // 204: el backend invalidó todas las sesiones de la cuenta. Se limpia
        // cualquier sesión local y los datos sensibles; no se inicia sesión.
        resetSensitiveFields();
        endSession("security-change");
        onReset();
      } catch (cause) {
        console.error(
          "No se pudo restablecer la contraseña:",
          cause instanceof Error ? cause.name : "Error desconocido",
        );

        setErrorMessage(getConfirmPasswordResetErrorMessage(cause));
      } finally {
        setIsSubmitting(false);
      }
    });
  }

  function handleChangeEmail() {
    resetSensitiveFields();
    setErrorMessage(null);
    setInfoMessage(null);
    setSecondsLeft(0);
    setStep("request");
  }

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-[#ECEEE8] antialiased [-webkit-font-smoothing:antialiased] [text-rendering:optimizeLegibility] sm:px-5 sm:py-6">
      <section className="relative flex min-h-screen w-full max-w-[390px] flex-col overflow-hidden bg-cream sm:min-h-[844px] sm:rounded-[38px] sm:shadow-[0_24px_60px_rgba(57,64,50,0.14)]">
        <header className="grid h-[190px] shrink-0 grid-cols-[40px_1fr_40px] items-center bg-rose px-5 pb-4">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver al inicio de sesión"
            className="flex h-10 w-10 items-center justify-start text-white transition-transform duration-200 hover:-translate-x-0.5"
          >
            <ChevronLeft size={23} strokeWidth={2} />
          </button>

          <h1 className="text-center text-[27px] font-extrabold tracking-[-0.035em] text-white">
            Recuperar acceso
          </h1>

          <div className="h-10 w-10" aria-hidden="true" />
        </header>

        <section className="relative -mt-7 flex flex-1 flex-col rounded-t-[34px] bg-white px-6 pb-7 shadow-[0_-10px_28px_rgba(57,64,50,0.06)]">
          <div className="flex flex-1 items-center">
            <div className="mx-auto w-full max-w-[326px]">
              <div className="flex flex-col items-center text-center">
                <span className="grid h-[54px] w-[54px] place-items-center rounded-full bg-cream text-leaf">
                  <KeyRound size={24} strokeWidth={1.7} />
                </span>

                <h2 className="mt-4 text-[22px] font-extrabold tracking-[-0.03em] text-sage">
                  {step === "request" ? "¿Olvidaste tu contraseña?" : "Crea una nueva contraseña"}
                </h2>

                <p className="mt-2 text-[12px] leading-[1.65] text-sage/65">
                  {step === "request"
                    ? "Ingresa tu correo y te enviaremos un código para restablecerla."
                    : `Ingresa el código de ${VERIFICATION_CODE_LENGTH} dígitos y elige tu nueva contraseña. Al restablecerla se cerrarán todas tus sesiones.`}
                </p>
              </div>

              {step === "request" ? (
                <form onSubmit={handleRequestSubmit} noValidate className="mt-7">
                  <Field id={emailId} label="Correo electrónico" error={emailError}>
                    <div className={pillClass(Boolean(emailError))}>
                      <Mail size={18} strokeWidth={1.8} className="shrink-0 text-leaf" />

                      <input
                        id={emailId}
                        type="email"
                        placeholder="Ingresa tu correo"
                        autoComplete="email"
                        value={email}
                        onChange={(event) => {
                          setEmail(event.target.value);
                          setEmailError(undefined);
                          setErrorMessage(null);
                        }}
                        aria-invalid={Boolean(emailError)}
                        aria-describedby={emailError ? `${emailId}-error` : undefined}
                        className={inputClass}
                      />
                    </div>
                  </Field>

                  {errorMessage && (
                    <p
                      role="alert"
                      className="mx-auto mt-4 max-w-[280px] text-center text-[10.5px] font-medium leading-[1.45] text-[#D98F8C]"
                    >
                      {errorMessage}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    aria-busy={isSubmitting}
                    className="mx-auto mt-7 flex h-[54px] w-[190px] items-center justify-center rounded-full bg-sage px-6 text-[14px] font-bold text-white shadow-[0_12px_24px_rgba(108,118,93,0.24)] transition duration-200 hover:-translate-y-0.5 hover:bg-leaf disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0 disabled:hover:bg-sage"
                  >
                    {isSubmitting ? "Enviando..." : "Enviar código"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleConfirmSubmit} noValidate className="mt-7">
                  {infoMessage && (
                    <p
                      role="status"
                      className="mx-auto mb-4 max-w-[300px] text-center text-[10.5px] font-medium leading-[1.45] text-sage/70"
                    >
                      {infoMessage}
                    </p>
                  )}

                  <p className="mb-4 text-center text-[11px] text-sage/65">
                    Correo:{" "}
                    <span className="font-bold text-sage">{email.trim()}</span>
                  </p>

                  <Field id={codeId} label="Código de verificación" error={errors.code}>
                    <div
                      className={`${pillClass(Boolean(errors.code))} justify-center`}
                    >
                      <input
                        id={codeId}
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="000000"
                        maxLength={VERIFICATION_CODE_LENGTH}
                        value={form.code}
                        disabled={isSubmitting}
                        onChange={(event) => updateForm("code", event.target.value)}
                        aria-invalid={Boolean(errors.code)}
                        aria-describedby={errors.code ? `${codeId}-error` : undefined}
                        className="w-full bg-transparent text-center text-[20px] font-bold tracking-[0.45em] text-sage outline-none placeholder:font-normal placeholder:tracking-[0.45em] placeholder:text-sage/30 disabled:cursor-not-allowed"
                      />
                    </div>
                  </Field>

                  <PasswordInput
                    id={passwordId}
                    className="mt-5 block"
                    label="Nueva contraseña"
                    placeholder="Mínimo 8 caracteres"
                    value={form.newPassword}
                    error={errors.newPassword}
                    disabled={isSubmitting}
                    onChange={(value) => updateForm("newPassword", value)}
                  />

                  <PasswordInput
                    id={confirmId}
                    className="mt-5 block"
                    label="Confirmar nueva contraseña"
                    placeholder="Repite la nueva contraseña"
                    value={form.confirmPassword}
                    error={errors.confirmPassword}
                    disabled={isSubmitting}
                    onChange={(value) => updateForm("confirmPassword", value)}
                  />

                  {errorMessage && (
                    <p
                      role="alert"
                      className="mx-auto mt-4 max-w-[280px] text-center text-[10.5px] font-medium leading-[1.45] text-[#D98F8C]"
                    >
                      {errorMessage}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    aria-busy={isSubmitting}
                    className="mx-auto mt-7 flex h-[54px] w-[220px] items-center justify-center rounded-full bg-sage px-6 text-[14px] font-bold text-white shadow-[0_12px_24px_rgba(108,118,93,0.24)] transition duration-200 hover:-translate-y-0.5 hover:bg-leaf disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0 disabled:hover:bg-sage"
                  >
                    {isSubmitting ? "Restableciendo..." : "Restablecer contraseña"}
                  </button>

                  <div className="mt-5 text-center">
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={isSubmitting || secondsLeft > 0}
                      className="text-[11px] font-bold text-sage transition hover:text-leaf disabled:cursor-not-allowed disabled:font-medium disabled:text-sage/45 disabled:hover:text-sage/45"
                    >
                      Solicitar un código nuevo
                    </button>

                    <p className="mt-1.5 min-h-[14px] text-[10px] leading-none text-sage/50">
                      {secondsLeft > 0
                        ? `Podrás pedir otro código en ${secondsLeft} s.`
                        : "¿No te llegó? Revisa tu carpeta de spam."}
                    </p>

                    <button
                      type="button"
                      onClick={handleChangeEmail}
                      disabled={isSubmitting}
                      className="mt-3 text-[10.5px] font-medium text-sage/60 transition hover:text-leaf disabled:cursor-not-allowed"
                    >
                      Usar otro correo
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          <p className="text-center text-[10.5px] text-sage/60">
            ¿Ya la recordaste?{" "}
            <button
              type="button"
              onClick={onBack}
              className="font-bold text-sage transition hover:text-leaf"
            >
              Inicia sesión
            </button>
          </p>
        </section>
      </section>
    </main>
  );
}
