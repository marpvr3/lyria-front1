import { ChevronLeft } from "lucide-react";

import { AppShell } from "@/layouts/AppShell";

import { PLANS, PLAN_THEME, type PlanId } from "./plans.data";

interface PlansScreenProps {
  onBack: () => void;
  onNavigate: (screen: string) => void;
  onChoose: (plan: PlanId) => void;
}

export function PlansScreen({ onBack, onNavigate, onChoose }: PlansScreenProps) {
  return (
    <AppShell activeTab="profile" onNavigate={onNavigate}>
      <main className="relative min-h-full bg-white pb-28 text-[#394032]">
        <header className="bg-cream px-6 pb-14 pt-7">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            className="grid h-[38px] w-[38px] place-items-center rounded-full bg-white text-sage shadow-[0_7px_16px_rgba(57,64,50,0.10)] transition hover:scale-[1.03]"
          >
            <ChevronLeft size={19} strokeWidth={2} />
          </button>
          <h1 className="mt-4 text-[27px] font-black leading-[1.05] tracking-[-0.03em] text-sage">
            Planes para restaurantes
          </h1>
          <p className="mt-1.5 max-w-[280px] text-[12.5px] font-semibold text-sage/80">
            Elige cómo quieres que las personas encuentren tu local en Lyria.
          </p>
        </header>

        <div className="relative -mt-8 space-y-4 rounded-t-[32px] bg-white px-5 pt-6">
          {PLANS.map((plan) => {
            const theme = PLAN_THEME[plan.id];
            return (
              <article
                key={plan.id}
                className={`rounded-[24px] px-6 pb-6 pt-5 shadow-[0_12px_26px_rgba(57,64,50,0.16)] ${theme.card} ${theme.text}`}
              >
                <h2 className="font-brand text-[30px] leading-tight">{plan.name}</h2>
                <span className={`mt-2 block h-[3px] w-full rounded-full ${theme.line}`} aria-hidden />

                <ul className="mt-4 space-y-3">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex gap-2.5 text-[13px] leading-[1.45]">
                      <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => onChoose(plan.id)}
                  className={`mt-5 h-11 w-full rounded-full text-[12.5px] font-extrabold transition hover:opacity-90 ${theme.button}`}
                >
                  Elegir {plan.name}
                </button>
              </article>
            );
          })}
        </div>
      </main>
    </AppShell>
  );
}
