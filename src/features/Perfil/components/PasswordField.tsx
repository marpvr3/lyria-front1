import { useId, useState } from "react";

import { Eye, EyeOff } from "lucide-react";

export const profileInputClass =
  "h-[48px] w-full rounded-[14px] border border-sage/20 bg-white px-4 text-[14px] text-[#394032] outline-none transition placeholder:text-[#394032]/35 focus:border-leaf focus:ring-2 focus:ring-leaf/20 disabled:opacity-60";

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;

  return (
    <p id={id} className="mt-1.5 text-[11px] font-semibold text-[#C0766F]">
      {message}
    </p>
  );
}

/**
 * Campo de contraseña con mostrar/ocultar, en el estilo de los formularios de
 * Perfil. Etiqueta y mensaje de error quedan enlazados al input.
 */
export function PasswordField({
  label,
  value,
  onChange,
  error,
  autoComplete,
  disabled,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  autoComplete: string;
  disabled?: boolean;
  placeholder?: string;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[12px] font-semibold text-[#394032]/70">
        {label}
      </label>

      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          className={`${profileInputClass} pr-12`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          disabled={disabled}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />

        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center text-sage/55 transition hover:text-sage"
        >
          {visible ? <Eye size={17} strokeWidth={1.8} /> : <EyeOff size={17} strokeWidth={1.8} />}
        </button>
      </div>

      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}
