import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";

import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  Eye,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";

import { categories } from "@/features/home/data/home.mock";
import { PLANS, PLAN_THEME, type PlanId } from "@/features/planes/plans.data";
import { getRestrictionStyle } from "@/features/restaurants/restrictionStyle";
import { AppShell } from "@/layouts/AppShell";

interface AddRestaurantScreenProps {
  initialPlan?: PlanId;
  onBack: () => void;
  onNavigate: (screen: string) => void;
}

type Level = "Garantizado" | "Parcial";

const TYPES = ["Restaurante", "Café", "Panadería", "Delivery"];
const MAX_PHOTOS = 4;

interface FormState {
  name: string;
  type: string;
  description: string;
  address: string;
  neighborhood: string;
  phone: string;
  email: string;
  instagram: string;
}

const EMPTY: FormState = {
  name: "",
  type: TYPES[0] ?? "Restaurante",
  description: "",
  address: "",
  neighborhood: "",
  phone: "",
  email: "",
  instagram: "",
};

const inputClass =
  "h-[46px] w-full rounded-[14px] border border-sage/20 bg-white px-4 text-[13px] text-[#394032] outline-none transition placeholder:text-[#394032]/35 focus:border-leaf focus:ring-2 focus:ring-leaf/20";

function Card({ title, step, children }: { title: string; step: number; children: ReactNode }) {
  return (
    <section className="mt-5 rounded-[22px] bg-white p-4 ring-1 ring-sage/15">
      <h2 className="mb-3 flex items-center gap-2 text-[14px] font-extrabold text-[#394032]">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-leaf text-[11px] text-white">{step}</span>
        {title}
      </h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11.5px] font-bold text-[#394032]/65">
        {label}
        {required && <span className="text-sage"> *</span>}
      </span>
      {children}
    </label>
  );
}

export function AddRestaurantScreen({ initialPlan = "basico", onBack, onNavigate }: AddRestaurantScreenProps) {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [levels, setLevels] = useState<Record<string, Level>>({});
  const [photos, setPhotos] = useState<string[]>([]);
  const [plan, setPlan] = useState<PlanId>(initialPlan);
  const chosenPlan = PLANS.find((item) => item.id === plan) ?? PLANS[0];
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [sent, setSent] = useState(false);

  const photosRef = useRef<string[]>([]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => () => photosRef.current.forEach((url) => URL.revokeObjectURL(url)), []);

  function update(field: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function toggleRestriction(name: string) {
    setLevels((current) => {
      const next = { ...current };
      if (next[name]) delete next[name];
      else next[name] = "Parcial";
      return next;
    });
  }

  function handlePhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []).filter((file) => file.type.startsWith("image/"));
    const room = MAX_PHOTOS - photos.length;
    const urls = files.slice(0, room).map((file) => URL.createObjectURL(file));
    setPhotos((current) => [...current, ...urls]);
    event.target.value = "";
  }

  function removePhoto(url: string) {
    URL.revokeObjectURL(url);
    setPhotos((current) => current.filter((item) => item !== url));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problems: string[] = [];
    if (!form.name.trim()) problems.push("el nombre del local");
    if (!form.address.trim()) problems.push("la dirección");
    if (!form.neighborhood.trim()) problems.push("el barrio");
    if (!form.phone.trim()) problems.push("el teléfono");
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) problems.push("un correo válido");
    if (Object.keys(levels).length === 0) problems.push("al menos una restricción");
    if (!accepted) problems.push("aceptar la declaración");
    setErrors(problems);
    if (problems.length === 0) {
      setSent(true);
      document.querySelector("main")?.scrollIntoView({ block: "start" });
    }
  }

  if (sent) {
    return (
      <AppShell activeTab="profile" onNavigate={onNavigate}>
        <main className="flex min-h-full flex-col items-center justify-center bg-white px-8 pb-28 pt-16 text-center text-[#394032]">
          <span className="grid h-20 w-20 place-items-center rounded-full bg-leaf/15 text-leaf">
            <CheckCircle2 size={40} />
          </span>
          <h1 className="mt-5 text-[24px] font-black leading-tight tracking-[-0.02em]">¡Recibimos tu solicitud!</h1>
          <p className="mt-2 text-[13px] leading-[1.6] text-[#394032]/65">
            Nuestro equipo va a revisar <strong>{form.name}</strong> en las próximas 48 horas hábiles y te
            escribiremos a <strong>{form.email}</strong> para confirmar la información.
          </p>
          {chosenPlan && (
            <p className="mt-4 rounded-[16px] bg-cream px-4 py-3 text-[12px] font-semibold text-sage">
              Elegiste el {chosenPlan.name}. Te contactaremos para activarlo.
            </p>
          )}
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="mt-7 h-12 w-full rounded-full bg-leaf text-[13px] font-extrabold text-white shadow-[0_10px_20px_rgba(163,177,83,0.28)] transition hover:opacity-90"
          >
            Volver al inicio
          </button>
        </main>
      </AppShell>
    );
  }

  return (
    <AppShell activeTab="profile" onNavigate={onNavigate}>
      <main className="relative min-h-full bg-cream pb-28 text-[#394032]">
        <header className="bg-rose px-6 pb-14 pt-7">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            className="grid h-[38px] w-[38px] place-items-center rounded-full bg-white text-[#394032] shadow-[0_7px_16px_rgba(57,64,50,0.10)] transition hover:scale-[1.03]"
          >
            <ChevronLeft size={19} strokeWidth={2} />
          </button>
          <h1 className="mt-4 text-[28px] font-black leading-[1.05] tracking-[-0.03em] text-[#394032]">
            Suma tu restaurante
          </h1>
          <p className="mt-1 max-w-[270px] text-[12.5px] font-semibold text-[#394032]/70">
            Llega a personas que buscan lugares seguros para su alimentación.
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate className="relative -mt-8 rounded-t-[32px] bg-cream px-5 pt-6">
          <ul className="grid grid-cols-3 gap-2">
            {[
              { icon: Users, text: "Nuevos clientes" },
              { icon: ShieldCheck, text: "Muestra lo que cumples" },
              { icon: Eye, text: "Aparece en el mapa" },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex flex-col items-center gap-1.5 rounded-[18px] bg-white p-3 text-center ring-1 ring-sage/15">
                <Icon size={18} className="text-leaf" />
                <span className="text-[10px] font-bold leading-tight text-[#394032]/70">{text}</span>
              </li>
            ))}
          </ul>

          <Card title="Datos del local" step={1}>
            <Field label="Nombre del local" required>
              <input className={inputClass} value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Ej. Verde & Sano" maxLength={80} />
            </Field>
            <div>
              <span className="mb-1.5 block text-[11.5px] font-bold text-[#394032]/65">Tipo</span>
              <div className="flex flex-wrap gap-1.5">
                {TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => update("type", type)}
                    className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                      form.type === type ? "bg-sage text-white" : "bg-cream text-[#394032]/65 hover:bg-sage/15"
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>
            <Field label="Descripción">
              <textarea
                value={form.description}
                onChange={(event) => update("description", event.target.value)}
                rows={3}
                maxLength={300}
                placeholder="¿Qué tipo de comida ofrecen? ¿Qué los hace especiales?"
                className="w-full resize-none rounded-[14px] border border-sage/20 bg-white px-4 py-3 text-[13px] text-[#394032] outline-none placeholder:text-[#394032]/35 focus:border-leaf focus:ring-2 focus:ring-leaf/20"
              />
            </Field>
          </Card>

          <Card title="Ubicación y contacto" step={2}>
            <Field label="Dirección" required>
              <input className={inputClass} value={form.address} onChange={(event) => update("address", event.target.value)} placeholder="Calle y número" maxLength={120} />
            </Field>
            <Field label="Barrio" required>
              <input className={inputClass} value={form.neighborhood} onChange={(event) => update("neighborhood", event.target.value)} placeholder="Ej. Palermo" maxLength={60} />
            </Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Teléfono" required>
                <input className={inputClass} type="tel" value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="11 2345 6789" maxLength={30} />
              </Field>
              <Field label="Instagram">
                <input className={inputClass} value={form.instagram} onChange={(event) => update("instagram", event.target.value.replace(/^@/, ""))} placeholder="@tulocal" maxLength={40} />
              </Field>
            </div>
            <Field label="Correo de contacto" required>
              <input className={inputClass} type="email" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="hola@tulocal.com" maxLength={120} />
            </Field>
          </Card>

          <Card title="Restricciones que cumplen" step={3}>
            <p className="-mt-1 text-[11px] leading-[1.45] text-[#394032]/55">
              Elige las que apliquen e indica si toda la carta las cumple (Garantizado) o solo algunas opciones (Parcial).
            </p>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((name) => {
                const { color, textColor, Icon } = getRestrictionStyle(name);
                const active = Boolean(levels[name]);
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => toggleRestriction(name)}
                    aria-pressed={active}
                    style={active ? { backgroundColor: color, color: textColor } : undefined}
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                      active ? "ring-1 ring-sage/15" : "bg-cream text-[#394032]/65 hover:bg-sage/15"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {name}
                  </button>
                );
              })}
            </div>
            {Object.keys(levels).length > 0 && (
              <ul className="space-y-1.5">
                {Object.entries(levels).map(([name, level]) => (
                  <li key={name} className="flex items-center justify-between rounded-[12px] bg-cream px-3 py-2">
                    <span className="text-[12px] font-bold">{name}</span>
                    <span className="flex rounded-full bg-white p-0.5 ring-1 ring-sage/15">
                      {(["Garantizado", "Parcial"] as const).map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setLevels((current) => ({ ...current, [name]: option }))}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold transition ${
                            level === option ? "bg-leaf text-white" : "text-[#394032]/50"
                          }`}
                        >
                          {option}
                        </button>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Fotos" step={4}>
            <div className="grid grid-cols-4 gap-2">
              {photos.map((url) => (
                <div key={url} className="relative aspect-square overflow-hidden rounded-[14px]">
                  <img src={url} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(url)}
                    aria-label="Quitar foto"
                    className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-white/90 text-[#394032]"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <label className="grid aspect-square cursor-pointer place-items-center rounded-[14px] border-2 border-dashed border-sage/25 bg-cream text-[#394032]/45 transition hover:border-leaf hover:text-leaf">
                  <Camera size={20} />
                  <input type="file" accept="image/*" multiple className="sr-only" onChange={handlePhotos} />
                </label>
              )}
            </div>
            <p className="text-[10.5px] text-[#394032]/45">Hasta {MAX_PHOTOS} fotos del local y sus platos.</p>
          </Card>

          <Card title="Elige tu plan" step={5}>
            {PLANS.map((option) => {
              const selected = plan === option.id;
              const theme = PLAN_THEME[option.id];
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setPlan(option.id)}
                  aria-pressed={selected}
                  className={`flex w-full items-start gap-3 rounded-[16px] p-3.5 text-left ring-1 transition ${
                    selected ? `${theme.card} ${theme.text} ring-transparent` : "bg-white ring-sage/15 hover:bg-cream"
                  }`}
                >
                  <span
                    className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
                      selected ? "border-current" : "border-sage/30"
                    }`}
                  >
                    {selected && <span className="h-2 w-2 rounded-full bg-current" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-brand text-[22px] leading-tight">{option.name}</span>
                    <span className={`mt-0.5 block text-[11px] leading-[1.45] ${selected ? "" : "text-[#394032]/60"}`}>
                      {option.summary}
                    </span>
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => onNavigate("plans")}
              className="w-full text-center text-[11.5px] font-extrabold text-sage underline underline-offset-2"
            >
              Ver qué incluye cada plan
            </button>
          </Card>

          <label className="mt-5 flex cursor-pointer items-start gap-2.5 px-1">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-leaf"
            />
            <span className="text-[11.5px] leading-[1.5] text-[#394032]/70">
              Declaro que la información sobre las restricciones es correcta y me comprometo a mantenerla actualizada.
            </span>
          </label>

          {errors.length > 0 && (
            <p className="mt-4 rounded-[14px] bg-rose/20 px-4 py-3 text-[11.5px] font-bold leading-[1.5] text-sage">
              Para enviar falta completar: {errors.join(", ")}.
            </p>
          )}

          <button
            type="submit"
            className="mt-5 h-12 w-full rounded-full bg-leaf text-[13px] font-extrabold text-white shadow-[0_10px_20px_rgba(163,177,83,0.28)] transition hover:opacity-90"
          >
            Enviar solicitud
          </button>
        </form>
      </main>
    </AppShell>
  );
}
