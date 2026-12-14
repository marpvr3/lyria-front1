import { useState } from "react";

import { CalendarPlus, ChevronLeft, Clock, MapPin, Share2, Store } from "lucide-react";

import nutria from "@/assets/nutria.png";
import heroPhoto from "@/assets/restaurantes/restaurante-14.webp";
import { AppShell } from "@/layouts/AppShell";

import { EXPO } from "./expo.data";

interface ExpoScreenProps {
  onBack: () => void;
  onNavigate: (screen: string) => void;
}

function calendarUrl(): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `Lyria en la ${EXPO.name} ${EXPO.edition}`,
    dates: `${EXPO.calendarStart}/${EXPO.calendarEnd}`,
    details: `Visítanos en el ${EXPO.stand}.`,
    location: `${EXPO.place}, ${EXPO.address}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function mapsUrl(): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${EXPO.place}, ${EXPO.address}`)}`;
}

export function ExpoScreen({ onBack, onNavigate }: ExpoScreenProps) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const text = `¿Vamos a la ${EXPO.name}? ${EXPO.dateLabel} en ${EXPO.place}. Lyria está en el ${EXPO.stand}.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${EXPO.name} ${EXPO.edition}`, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <AppShell activeTab="home" onNavigate={onNavigate}>
      <main className="relative min-h-full bg-white pb-28 text-[#394032]">
        <div className="relative h-[260px] overflow-hidden">
          <img src={heroPhoto} alt="" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#394032]/25 to-transparent" />

          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            className="absolute left-4 top-5 grid h-10 w-10 place-items-center rounded-full bg-white text-[#394032] shadow-[0_4px_12px_rgba(57,64,50,0.18)] transition hover:scale-105"
          >
            <ChevronLeft size={21} />
          </button>
        </div>

        <div className="relative -mt-9 px-5">
          <div className="w-[68px] overflow-hidden rounded-[16px] bg-white text-center shadow-[0_8px_20px_rgba(57,64,50,0.18)]">
            <p className="bg-rose py-1 text-[10px] font-extrabold tracking-[0.12em] text-white">{EXPO.month}</p>
            <p className="py-1.5 text-[17px] font-black leading-none text-[#394032]">{EXPO.days}</p>
          </div>

          <p className="mt-3 text-[12px] font-semibold text-sage">Lyria va a estar en la</p>
          <h1 className="text-[26px] font-black leading-[1.05] tracking-[-0.03em]">
            {EXPO.name} {EXPO.edition}
          </h1>

          <p className="mt-4 text-[13px] leading-[1.6] text-[#394032]/75">{EXPO.intro}</p>

          <ul className="mt-5 divide-y divide-sage/10 rounded-[20px] bg-cream px-4">
            <li className="flex items-center gap-3 py-3">
              <Clock size={17} className="shrink-0 text-sage" />
              <span className="text-[12.5px]">
                <span className="block font-bold">{EXPO.dateLabel}</span>
                <span className="block text-[#394032]/60">{EXPO.hours}</span>
              </span>
            </li>
            <li className="flex items-center gap-3 py-3">
              <MapPin size={17} className="shrink-0 text-sage" />
              <span className="min-w-0 flex-1 text-[12.5px]">
                <span className="block font-bold">{EXPO.place}</span>
                <span className="block text-[#394032]/60">{EXPO.address}</span>
              </span>
              <a
                href={mapsUrl()}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 text-[11.5px] font-extrabold text-sage underline underline-offset-2"
              >
                Cómo llegar
              </a>
            </li>
            <li className="flex items-center gap-3 py-3">
              <Store size={17} className="shrink-0 text-sage" />
              <span className="text-[12.5px] font-bold">{EXPO.stand}</span>
            </li>
          </ul>

          <div className="mt-4 flex gap-2">
            <a
              href={calendarUrl()}
              target="_blank"
              rel="noreferrer"
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-leaf text-[12.5px] font-extrabold text-white transition hover:opacity-90"
            >
              <CalendarPlus size={16} /> Agendar
            </a>
            <button
              type="button"
              onClick={() => {
                void share();
              }}
              className="flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[12.5px] font-extrabold text-sage ring-1 ring-sage/25 transition hover:bg-cream"
            >
              <Share2 size={16} /> {copied ? "Copiado" : "Invitar"}
            </button>
          </div>

          <section className="mt-8">
            <h2 className="text-[17px] font-extrabold tracking-[-0.01em]">Qué va a pasar en el stand</h2>
            <p className="mt-0.5 text-[11.5px] text-[#394032]/55">Los dos días, mismo cronograma.</p>

            <ol className="mt-4">
              {EXPO.agenda.map((item, index) => (
                <li key={item.time} className="flex gap-3">
                  <div className="flex w-12 shrink-0 flex-col items-center">
                    <span className="text-[12px] font-extrabold text-sage">{item.time}</span>
                    {index < EXPO.agenda.length - 1 && <span className="mt-1 w-px flex-1 bg-sage/20" />}
                  </div>
                  <div className="pb-5">
                    <p className="text-[13px] font-extrabold leading-tight">{item.title}</p>
                    <p className="mt-0.5 text-[11.5px] text-[#394032]/60">{item.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-3 flex overflow-hidden rounded-[18px] bg-rose/25">
            <div className="flex flex-1 flex-col justify-center py-4 pl-4 pr-3">
              <p className="text-[11px] font-bold text-sage">Solo para quienes usan Lyria</p>
              <p className="mt-1 text-[28px] font-black leading-none text-[#394032]">{EXPO.discount}</p>
              <p className="mt-1.5 text-[11px] leading-[1.45] text-[#394032]/70">
                Muestra la app en el stand y te llevas un descuento en restaurantes adheridos.
              </p>
            </div>
            <div className="relative w-0 border-l-2 border-dashed border-white" aria-hidden>
              <span className="absolute -left-[9px] -top-2 h-4 w-4 rounded-full bg-white" />
              <span className="absolute -bottom-2 -left-[9px] h-4 w-4 rounded-full bg-white" />
            </div>
            <div className="grid w-[88px] shrink-0 place-items-center text-center">
              <span className="text-[10px] font-extrabold leading-tight text-sage">
                Válido
                <br />
                13 y 14
                <br />
                de marzo
              </span>
            </div>
          </section>

          <div className="mt-8 flex items-end justify-center gap-2">
            <img src={nutria} alt="" className="h-[110px] w-auto mix-blend-multiply" />
            <p className="mb-8 rounded-[18px] rounded-bl-none bg-cream px-4 py-2.5 text-[13px] font-extrabold text-sage">
              ¡Te esperamos!
            </p>
          </div>
        </div>
      </main>
    </AppShell>
  );
}
