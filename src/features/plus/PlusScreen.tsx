import { useState } from "react";

import {
  BadgePercent,
  BellRing,
  CalendarCheck,
  Check,
  ChevronLeft,
  Crown,
  EyeOff,
  SlidersHorizontal,
  Store,
  X,
} from "lucide-react";

import { AppShell } from "@/layouts/AppShell";

interface PlusScreenProps {
  onBack: () => void;
  onNavigate: (screen: string) => void;
}

type Billing = "monthly" | "yearly";

const PRICES: Record<Billing, { amount: string; period: string; note: string }> = {
  monthly: { amount: "$2.999", period: "/ mes", note: "Cancelas cuando quieras" },
  yearly: { amount: "$24.999", period: "/ año", note: "Equivale a $2.083 por mes" },
};

const BENEFITS = [
  {
    icon: BadgePercent,
    title: "Descuentos exclusivos",
    text: "Hasta 20% en restaurantes adheridos.",
  },
  {
    icon: BellRing,
    title: "Alertas de seguridad",
    text: "Te avisamos si un lugar cambia su nivel de cumplimiento.",
  },
  {
    icon: SlidersHorizontal,
    title: "Filtros avanzados",
    text: "Cocina separada, certificados y contaminación cruzada.",
  },
  {
    icon: CalendarCheck,
    title: "Reservas prioritarias",
    text: "Lugar asegurado en los restaurantes con reserva.",
  },
  {
    icon: EyeOff,
    title: "Sin publicidad",
    text: "Una app más limpia, solo con lo que te importa.",
  },
];

const COMPARISON: { label: string; free: boolean; plus: boolean }[] = [
  { label: "Buscar y filtrar restaurantes", free: true, plus: true },
  { label: "Mapa y favoritos", free: true, plus: true },
  { label: "Opiniones de la comunidad", free: true, plus: true },
  { label: "Descuentos exclusivos", free: false, plus: true },
  { label: "Alertas de seguridad", free: false, plus: true },
  { label: "Filtros avanzados", free: false, plus: true },
  { label: "Sin publicidad", free: false, plus: true },
];

export function PlusScreen({ onBack, onNavigate }: PlusScreenProps) {
  const [billing, setBilling] = useState<Billing>("yearly");
  const [requested, setRequested] = useState(false);
  const price = PRICES[billing];

  return (
    <AppShell activeTab="profile" onNavigate={onNavigate}>
      <main className="relative min-h-full bg-white pb-28 text-[#394032]">
        <header className="relative overflow-hidden bg-[#6C765D] px-6 pb-16 pt-7 text-white">
          <span className="absolute -right-8 -top-8 h-32 w-32 rounded-full border-[18px] border-[#A3B153]/60" aria-hidden />
          <span className="absolute right-16 top-24 h-10 w-10 rounded-full border-[7px] border-[#EBB5B2]/80" aria-hidden />

          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            className="grid h-[38px] w-[38px] place-items-center rounded-full bg-white text-[#6C765D] shadow-[0_7px_16px_rgba(57,64,50,0.12)] transition hover:scale-[1.03]"
          >
            <ChevronLeft size={19} strokeWidth={2} />
          </button>

          <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold">
            <Crown size={13} className="text-[#F3D98B]" /> Lyria Plus
          </span>
          <h1 className="mt-2 max-w-[260px] text-[27px] font-black leading-[1.05] tracking-[-0.03em]">
            Come afuera con más tranquilidad
          </h1>
        </header>

        <div className="relative -mt-9 rounded-t-[32px] bg-white px-5 pt-6">
          <div className="grid grid-cols-2 rounded-full bg-[#F3F2ED] p-1">
            {(["monthly", "yearly"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setBilling(option)}
                className={`relative h-9 rounded-full text-[12px] font-extrabold transition ${
                  billing === option ? "bg-white text-[#394032] shadow-sm" : "text-[#394032]/55"
                }`}
              >
                {option === "monthly" ? "Mensual" : "Anual"}
                {option === "yearly" && (
                  <span className="absolute -right-1 -top-2.5 rounded-full bg-[#EBB5B2] px-1.5 py-0.5 text-[8.5px] font-extrabold text-[#8E4D47]">
                    -30%
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="mt-4 rounded-[24px] bg-[#FBF6E3] p-5 ring-1 ring-[#F0E6C4]">
            <p className="text-[12px] font-bold text-[#8A7A3F]">7 días gratis, después</p>
            <p className="mt-1 flex items-baseline gap-1">
              <span className="text-[34px] font-black leading-none tracking-[-0.02em]">{price.amount}</span>
              <span className="text-[13px] font-bold text-[#394032]/55">{price.period}</span>
            </p>
            <p className="mt-1 text-[11px] text-[#394032]/55">{price.note}</p>

            <button
              type="button"
              onClick={() => setRequested(true)}
              className="mt-4 h-12 w-full rounded-full bg-[#A3B153] text-[13px] font-extrabold text-white shadow-[0_10px_20px_rgba(163,177,83,0.30)] transition hover:opacity-90"
            >
              Probar 7 días gratis
            </button>

            {requested && (
              <p className="mt-3 rounded-[14px] bg-white px-3 py-2.5 text-center text-[11.5px] font-bold text-[#6C765D]">
                ¡Muy pronto vas a poder suscribirte desde la app! Te avisaremos.
              </p>
            )}
          </div>

          <section className="mt-7">
            <h2 className="mb-3 text-[17px] font-extrabold tracking-[-0.01em]">Lo que incluye</h2>
            <ul className="space-y-2.5">
              {BENEFITS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-[#EEF1DF] text-[#6C765D]">
                    <Icon size={18} />
                  </span>
                  <span className="pt-0.5">
                    <span className="block text-[13px] font-extrabold">{title}</span>
                    <span className="block text-[11.5px] leading-[1.45] text-[#394032]/60">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-7">
            <h2 className="mb-3 text-[17px] font-extrabold tracking-[-0.01em]">Gratis vs. Plus</h2>
            <div className="overflow-hidden rounded-[18px] ring-1 ring-[#EEEAE1]">
              <div className="grid grid-cols-[1fr_56px_56px] bg-[#FAF9F5] px-4 py-2 text-[10.5px] font-extrabold text-[#394032]/55">
                <span />
                <span className="text-center">Gratis</span>
                <span className="text-center text-[#7E8B35]">Plus</span>
              </div>
              {COMPARISON.map((row) => (
                <div
                  key={row.label}
                  className="grid grid-cols-[1fr_56px_56px] items-center border-t border-[#F1EEE6] px-4 py-2.5 text-[12px]"
                >
                  <span>{row.label}</span>
                  <span className="flex justify-center">
                    {row.free ? (
                      <Check size={16} className="text-[#A3B153]" />
                    ) : (
                      <X size={15} className="text-[#394032]/25" />
                    )}
                  </span>
                  <span className="flex justify-center">
                    <Check size={16} className="text-[#A3B153]" />
                  </span>
                </div>
              ))}
            </div>
          </section>

          <button
            type="button"
            onClick={() => onNavigate("add-restaurant")}
            className="mt-7 flex w-full items-center gap-3 rounded-[20px] bg-white p-4 text-left ring-1 ring-[#EEEAE1] transition hover:bg-[#FAF9F5]"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#EBB5B2]/35 text-[#A4564F]">
              <Store size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-extrabold">¿Tienes un restaurante?</span>
              <span className="block text-[11px] text-[#394032]/55">Súmalo a Lyria y destácalo frente a miles de personas.</span>
            </span>
          </button>

          <p className="mt-5 text-center text-[10px] leading-[1.5] text-[#394032]/40">
            Precios de referencia en pesos argentinos. La suscripción todavía no está disponible.
          </p>
        </div>
      </main>
    </AppShell>
  );
}
