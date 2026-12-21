import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import {
  BadgeCheck,
  Cake,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Heart,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Store,
  UserRound,
} from "lucide-react";

import { useFavorites } from "@/features/Favoritos/favorites.store";
import { AppShell } from "@/layouts/AppShell";

import { ChangeEmailView } from "./components/ChangeEmailView";
import { ChangePasswordView } from "./components/ChangePasswordView";

import {
  getMyProfile,
  getMyRestrictions,
  getProfileErrorMessage,
  isSessionExpired,
  updateProfile,
  type UpdateProfileRequest,
  type UserProfile,
  type UserRestriction,
} from "./services/profile.api";

interface ProfileScreenProps {
  onBack: () => void;
  onNavigate: (screen: string) => void;
  onLogout: () => void;
  /** Cambio de contraseña o de correo confirmado: la sesión ya terminó; lleva al login con el aviso. */
  onSecurityChanged: (notice: string) => void;
}

interface FormState {
  name: string;
  lastName: string;
  phone: string;
  birthDate: string;
}

function toForm(profile: UserProfile): FormState {
  return {
    name: profile.name ?? "",
    lastName: profile.lastName ?? "",
    phone: profile.phone ?? "",
    birthDate: profile.birthDate?.slice(0, 10) ?? "",
  };
}

function initials(profile: UserProfile | null): string {
  return [profile?.name, profile?.lastName]
    .map((part) => part?.trim().charAt(0) ?? "")
    .join("")
    .toUpperCase();
}

function formatBirthDate(value: string | null): string {
  if (!value) return "";
  const [year, month, day] = value.slice(0, 10).split("-");
  return year && month && day ? `${day}/${month}/${year}` : value;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 px-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#394032]/45">
        {title}
      </h2>
      <div className="divide-y divide-sage/10 overflow-hidden rounded-[18px] bg-white ring-1 ring-sage/15">
        {children}
      </div>
    </section>
  );
}

function Row({
  icon: Icon,
  label,
  value,
  onClick,
}: {
  icon: typeof Mail;
  label: string;
  value?: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      <Icon size={18} strokeWidth={1.8} className="shrink-0 text-sage" />
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold text-[#394032]">{label}</span>
        {value !== undefined && (
          <span className="block truncate text-[11px] text-[#394032]/50">
            {value || "Sin completar"}
          </span>
        )}
      </span>
      {onClick && <ChevronRight size={17} className="shrink-0 text-[#394032]/30" />}
    </>
  );

  if (!onClick) {
    return <div className="flex items-center gap-3.5 px-4 py-3.5">{content}</div>;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-cream active:bg-cream"
    >
      {content}
    </button>
  );
}

function Avatar({ profile, size }: { profile: UserProfile | null; size: number }) {
  const letters = initials(profile);

  return (
    <div
      style={{ width: size, height: size }}
      className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-leaf/15 text-sage"
    >
      {profile?.photoUrl ? (
        <img src={profile.photoUrl} alt="" className="h-full w-full object-cover" />
      ) : letters ? (
        <span style={{ fontSize: size * 0.36 }} className="font-extrabold">
          {letters}
        </span>
      ) : (
        <UserRound size={size * 0.45} />
      )}
    </div>
  );
}

const inputClass =
  "h-[48px] w-full rounded-[14px] border border-sage/20 bg-white px-4 text-[14px] text-[#394032] outline-none transition placeholder:text-[#394032]/35 focus:border-leaf focus:ring-2 focus:ring-leaf/20";

function EditProfile({
  profile,
  onCancel,
  onSaved,
  onExpired,
}: {
  profile: UserProfile;
  onCancel: () => void;
  onSaved: (updated: UserProfile) => void;
  onExpired: () => void;
}) {
  const [form, setForm] = useState<FormState>(() => toForm(profile));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateField(field: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (form.name.trim() === "") {
      setError("El nombre no puede quedar vacío.");
      return;
    }

    const payload: UpdateProfileRequest = {
      name: form.name.trim(),
      lastName: form.lastName.trim() || null,
      phone: form.phone.trim() || null,
      birthDate: form.birthDate || null,
      photoUrl: profile.photoUrl,
    };

    setSaving(true);
    setError(null);

    try {
      await updateProfile(profile.userId, payload);
      onSaved({ ...profile, ...payload });
    } catch (cause) {
      if (isSessionExpired(cause)) onExpired();
      setError(getProfileErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="min-h-full bg-cream text-[#394032]">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-sage/15 bg-white px-2 py-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="px-3 py-1.5 text-[13px] font-semibold text-[#394032]/70 hover:text-[#394032]"
        >
          Cancelar
        </button>
        <h1 className="text-[15px] font-extrabold">Editar perfil</h1>
        <button
          type="submit"
          disabled={saving}
          className="px-3 py-1.5 text-[13px] font-extrabold text-leaf disabled:opacity-50"
        >
          {saving ? "Guardando…" : "Guardar"}
        </button>
      </header>

      <div className="flex flex-col items-center pb-2 pt-6">
        <Avatar profile={profile} size={84} />
        <p className="mt-2 text-[11px] text-[#394032]/50">{profile.email}</p>
      </div>

      <div className="space-y-4 px-5 pb-10 pt-4">
        <label className="block">
          <span className="mb-1.5 block text-[12px] font-semibold text-[#394032]/70">Nombre</span>
          <input
            className={inputClass}
            value={form.name}
            onChange={(event) => updateField("name", event.target.value)}
            autoComplete="given-name"
            maxLength={100}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-[12px] font-semibold text-[#394032]/70">Apellido</span>
          <input
            className={inputClass}
            value={form.lastName}
            onChange={(event) => updateField("lastName", event.target.value)}
            autoComplete="family-name"
            maxLength={100}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-[12px] font-semibold text-[#394032]/70">Teléfono</span>
          <input
            className={inputClass}
            type="tel"
            value={form.phone}
            onChange={(event) => updateField("phone", event.target.value)}
            autoComplete="tel"
            placeholder="Ej. 11 2345 6789"
            maxLength={30}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-[12px] font-semibold text-[#394032]/70">
            Fecha de nacimiento
          </span>
          <input
            className={inputClass}
            type="date"
            value={form.birthDate}
            onChange={(event) => updateField("birthDate", event.target.value)}
          />
        </label>

        <p className="text-[11px] leading-[1.5] text-[#394032]/45">
          Tu correo no se puede cambiar desde aquí. Si lo necesitas, escríbenos desde Soporte.
        </p>

        {error && (
          <p className="rounded-[14px] bg-rose/30 px-4 py-3 text-[12px] font-semibold text-sage">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}

export function ProfileScreen({
  onBack,
  onNavigate,
  onLogout,
  onSecurityChanged,
}: ProfileScreenProps) {
  const { favoriteIds } = useFavorites();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [restrictions, setRestrictions] = useState<UserRestriction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [editing, setEditing] = useState(false);
  const [securityView, setSecurityView] = useState<"password" | "email" | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      const me = await getMyProfile(controller.signal);
      setProfile(me);

      try {
        setRestrictions(await getMyRestrictions(controller.signal));
      } catch {
        setRestrictions([]);
      }
    }

    load()
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setExpired(isSessionExpired(cause));
        setError(getProfileErrorMessage(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  function showToast(text: string) {
    setToast(text);
    window.setTimeout(() => setToast(null), 2500);
  }

  const fullName = [profile?.name, profile?.lastName].filter(Boolean).join(" ");

  if (securityView === "password") {
    return (
      <AppShell activeTab="profile" onNavigate={onNavigate}>
        <ChangePasswordView
          onCancel={() => setSecurityView(null)}
          onChanged={onSecurityChanged}
        />
      </AppShell>
    );
  }

  if (securityView === "email" && profile) {
    return (
      <AppShell activeTab="profile" onNavigate={onNavigate}>
        <ChangeEmailView
          currentEmail={profile.email ?? ""}
          onCancel={() => setSecurityView(null)}
          onChanged={onSecurityChanged}
        />
      </AppShell>
    );
  }

  if (editing && profile) {
    return (
      <AppShell activeTab="profile" onNavigate={onNavigate}>
        <EditProfile
          profile={profile}
          onCancel={() => setEditing(false)}
          onExpired={() => setExpired(true)}
          onSaved={(updated) => {
            setProfile(updated);
            setEditing(false);
            showToast("Cambios guardados");
          }}
        />
      </AppShell>
    );
  }

  return (
    <AppShell activeTab="profile" onNavigate={onNavigate}>
      <main className="relative min-h-full bg-cream text-[#394032]">
        <header className="sticky top-0 z-10 flex items-center gap-2 bg-cream/95 px-3 py-3 backdrop-blur">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            className="grid h-9 w-9 place-items-center rounded-full text-[#394032] hover:bg-sage/15"
          >
            <ChevronLeft size={22} />
          </button>
          <h1 className="text-[17px] font-extrabold">Perfil</h1>
        </header>

        <div className="px-5 pb-10">
          {error && (
            <div className="mb-4 rounded-[16px] bg-rose/30 px-4 py-3">
              <p className="text-[12px] font-semibold text-sage">{error}</p>
              {expired && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="mt-2 text-[12px] font-extrabold text-[#394032] underline underline-offset-2"
                >
                  Iniciar sesión de nuevo
                </button>
              )}
            </div>
          )}

          <section className="flex items-center gap-4 pt-1">
            {loading ? (
              <div className="h-[72px] w-[72px] animate-pulse rounded-full bg-sage/15" />
            ) : (
              <Avatar profile={profile} size={72} />
            )}

            <div className="min-w-0 flex-1">
              {loading ? (
                <>
                  <div className="h-4 w-36 animate-pulse rounded bg-sage/15" />
                  <div className="mt-2 h-3 w-44 animate-pulse rounded bg-sage/15" />
                </>
              ) : (
                <>
                  <p className="truncate text-[19px] font-extrabold leading-tight tracking-[-0.02em]">
                    {fullName || "Tu perfil"}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-[12px] text-[#394032]/55">
                    {profile?.email}
                    {profile?.isEmailVerified && (
                      <BadgeCheck size={14} className="shrink-0 text-leaf" aria-label="Correo verificado" />
                    )}
                  </p>
                </>
              )}
            </div>
          </section>

          {profile && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="mt-4 h-[40px] w-full rounded-[12px] bg-white text-[13px] font-bold text-[#394032] ring-1 ring-sage/20 transition hover:bg-cream"
            >
              Editar perfil
            </button>
          )}

          {profile && (
            <section className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate("favorites")}
                className="rounded-[16px] bg-white px-4 py-3 text-left ring-1 ring-sage/15 transition hover:bg-cream"
              >
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#394032]/55">
                  <Heart size={13} className="text-rose" fill="currentColor" /> Favoritos
                </span>
                <span className="mt-1 block text-[22px] font-extrabold leading-none">
                  {favoriteIds.length}
                </span>
              </button>

              <div className="rounded-[16px] bg-white px-4 py-3 ring-1 ring-sage/15">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#394032]/55">
                  <ShieldCheck size={13} className="text-leaf" /> Restricciones
                </span>
                <span className="mt-1 block text-[22px] font-extrabold leading-none">
                  {restrictions.length}
                </span>
              </div>
            </section>
          )}

          {profile && (
            <section className="mt-6">
              <h2 className="mb-2 px-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#394032]/45">
                Mi alimentación
              </h2>
              <div className="rounded-[18px] bg-white p-4 ring-1 ring-sage/15">
                {restrictions.length === 0 ? (
                  <p className="text-[12px] text-[#394032]/55">
                    No tienes restricciones cargadas.
                  </p>
                ) : (
                  <ul className="flex flex-wrap gap-2">
                    {restrictions.map((item) => (
                      <li
                        key={item.restrictionId}
                        className="rounded-full bg-leaf/15 px-3 py-1.5 text-[12px] font-semibold text-sage"
                      >
                        {item.restrictionName ?? "Restricción"}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-[11px] leading-[1.5] text-[#394032]/45">
                  Usamos esta información para mostrarte lugares seguros para ti.
                </p>
              </div>
            </section>
          )}

          {profile && (
            <>
              <Group title="Datos personales">
                <Row icon={Mail} label="Correo electrónico" value={profile.email ?? ""} />
                <Row
                  icon={Phone}
                  label="Teléfono"
                  value={profile.phone ?? ""}
                  onClick={() => setEditing(true)}
                />
                <Row
                  icon={Cake}
                  label="Fecha de nacimiento"
                  value={formatBirthDate(profile.birthDate)}
                  onClick={() => setEditing(true)}
                />
              </Group>

              <Group title="Seguridad">
                <Row
                  icon={KeyRound}
                  label="Cambiar contraseña"
                  onClick={() => setSecurityView("password")}
                />
                <Row
                  icon={Mail}
                  label="Cambiar correo electrónico"
                  onClick={() => setSecurityView("email")}
                />
              </Group>

              <Group title="Actividad">
                <Row icon={Heart} label="Mis favoritos" onClick={() => onNavigate("favorites")} />
                <Row icon={MapPin} label="Explorar el mapa" onClick={() => onNavigate("map")} />
              </Group>

              <Group title="Para restaurantes">
                <Row icon={Store} label="Suma tu restaurante" onClick={() => onNavigate("add-restaurant")} />
                <Row icon={BadgeCheck} label="Planes para restaurantes" onClick={() => onNavigate("plans")} />
              </Group>

              <Group title="Ayuda">
                <Row icon={Headphones} label="Centro de ayuda" onClick={() => onNavigate("support")} />
              </Group>
            </>
          )}

          {!loading && (
            <button
              type="button"
              onClick={onLogout}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-[18px] bg-white py-3.5 text-[13px] font-bold text-sage ring-1 ring-sage/15 transition hover:bg-rose/20"
            >
              <LogOut size={17} /> Cerrar sesión
            </button>
          )}

          <p className="mt-5 text-center text-[10px] text-[#394032]/35">Lyria</p>
        </div>

        {toast && (
          <div className="pointer-events-none sticky bottom-4 z-20 flex justify-center">
            <p className="rounded-full bg-[#394032] px-4 py-2 text-[12px] font-semibold text-white shadow-lg">
              {toast}
            </p>
          </div>
        )}
      </main>
    </AppShell>
  );
}
