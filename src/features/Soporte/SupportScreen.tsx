import {
  ChevronDown,
  Headphones,
  Mail,
  MessageCircle,
  Send,
} from "lucide-react";
import { useState, type FormEvent } from "react";

import nutria from "@/assets/nutria.png";
import { AppShell } from "@/layouts/AppShell";

const SUPPORT_EMAIL = "soporte@lyria.app";

interface SupportScreenProps {
  onNavigate: (screen: string) => void;
}

const TOPICS = [
  "Información incorrecta de un restaurante",
  "Problema con mi cuenta",
  "Sugerir un restaurante",
  "Otro",
];

const FAQS = [
  {
    question: "¿Qué significa “Garantizado” y “Parcial”?",
    answer:
      "Es el nivel de cumplimiento que declara cada sede para una restricción. “Garantizado” indica que toda la propuesta la cumple; “Parcial” indica que tiene opciones compatibles, pero conviene confirmar el plato y la contaminación cruzada.",
  },
  {
    question: "¿Cómo cambio mis restricciones alimentarias?",
    answer:
      "Las elegiste al registrarte y las ves en tu perfil. Si necesitas cambiarlas, escríbenos desde el formulario de abajo y te ayudamos.",
  },
  {
    question: "¿Cómo guardo un restaurante en favoritos?",
    answer:
      "Toca el corazón en la tarjeta del restaurante. Vas a encontrar todos tus lugares guardados en la pestaña Favoritos.",
  },
  {
    question: "Un restaurante no aparece en el mapa",
    answer:
      "Algunas sedes todavía no tienen la ubicación cargada. Igual las ves en la lista del mapa con su dirección, y se agregan al mapa apenas se completa el dato.",
  },
  {
    question: "Encontré información incorrecta",
    answer:
      "Avísanos desde el formulario eligiendo “Información incorrecta de un restaurante” y cuéntanos qué viste. Lo revisamos para mantener la información segura para todos.",
  },
];

export function SupportScreen({ onNavigate }: SupportScreenProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [topic, setTopic] = useState(TOPICS[0] ?? "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (message.trim().length < 10) {
      setError("Cuéntanos un poco más (al menos 10 caracteres).");
      return;
    }

    setError(null);

    const subject = encodeURIComponent(`Lyria · ${topic}`);
    const body = encodeURIComponent(message.trim());
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
  }

  return (
    <AppShell activeTab="support" onNavigate={onNavigate}>
      <main className="relative min-h-full bg-white text-[#394032]">
        <header className="bg-[#6C765D] px-6 pb-[62px] pt-9 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-[29px] font-extrabold tracking-[-0.04em]">Soporte</h1>
              <p className="mt-0.5 text-[11px] font-semibold text-white/85">
                ¿En qué podemos ayudarte?
              </p>
            </div>

            <span className="grid h-[50px] w-[50px] shrink-0 place-items-center rounded-full bg-white/20 text-white">
              <Headphones size={21} strokeWidth={1.9} />
            </span>
          </div>
        </header>

        <section className="-mt-[31px] min-h-[680px] rounded-t-[38px] bg-white px-5 pb-24 pt-6">
          <article className="flex items-center gap-3 overflow-hidden rounded-[25px] bg-[#FBF6E3] py-3 pl-4 pr-2 ring-1 ring-[#EEEAE1]">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-extrabold leading-tight text-[#394032]">
                ¡Hola! Estamos para ayudarte
              </p>
              <p className="mt-1 text-[10.5px] leading-[1.5] text-[#394032]/65">
                Revisa las preguntas frecuentes o escríbenos y te respondemos lo antes posible.
              </p>
            </div>
            <img
              src={nutria}
              alt=""
              className="h-[96px] w-auto shrink-0 object-contain mix-blend-multiply"
            />
          </article>

          <h2 className="mt-6 text-[18px] font-extrabold tracking-[-0.02em]">
            Preguntas frecuentes
          </h2>

          <ul className="mt-3 space-y-2.5">
            {FAQS.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <li
                  key={faq.question}
                  className="overflow-hidden rounded-[20px] bg-white shadow-[0_7px_20px_rgba(57,64,50,0.06)] ring-1 ring-[#EEEAE1]"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                  >
                    <span className="text-[12px] font-extrabold text-[#394032]">
                      {faq.question}
                    </span>
                    <ChevronDown
                      size={17}
                      className={`shrink-0 text-[#A3B153] transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="px-4 pb-4 text-[11px] leading-[1.6] text-[#394032]/70">
                      {faq.answer}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>

          <h2 className="mt-7 flex items-center gap-2 text-[18px] font-extrabold tracking-[-0.02em]">
            <MessageCircle size={18} className="text-[#A3B153]" /> Escríbenos
          </h2>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="mt-3 space-y-3 rounded-[25px] bg-white p-4 shadow-[0_7px_20px_rgba(57,64,50,0.06)] ring-1 ring-[#EEEAE1]"
          >
            <div>
              <p className="mb-2 text-[10.5px] font-bold text-[#394032]/60">Motivo</p>
              <div className="flex flex-wrap gap-2">
                {TOPICS.map((item) => {
                  const active = item === topic;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setTopic(item)}
                      className={`rounded-full border px-3 py-1.5 text-[10px] font-bold transition ${
                        active
                          ? "border-[#A3B153] bg-[#A3B153] text-white shadow-[0_6px_14px_rgba(163,177,83,0.20)]"
                          : "border-[#EAE6DD] bg-white text-[#6C765D] hover:border-[#A3B153]/40"
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block">
              <span className="mb-2 block text-[10.5px] font-bold text-[#394032]/60">Mensaje</span>
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                rows={4}
                maxLength={1000}
                placeholder="Cuéntanos qué pasó…"
                className="w-full resize-none rounded-[18px] bg-[#F6F5F0] px-4 py-3 text-[12px] text-[#394032] outline-none ring-1 ring-[#EEEAE1] placeholder:text-[#394032]/35 focus:ring-[#A3B153]"
              />
            </label>

            {error && (
              <p className="rounded-[16px] bg-[#EBB5B2]/30 px-3 py-2 text-[10.5px] font-bold text-[#6C765D]">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="flex h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#A3B153] text-[12px] font-extrabold text-white shadow-[0_8px_18px_rgba(163,177,83,0.28)] transition hover:scale-[1.01]"
            >
              <Send size={15} /> Enviar consulta
            </button>
          </form>

          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="mt-4 flex items-center gap-3 rounded-[20px] px-4 py-3 ring-1 ring-[#EEEAE1] transition hover:bg-[#FBF6E3]"
          >
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#FBF6E3] text-[#6C765D]">
              <Mail size={16} />
            </span>
            <span>
              <span className="block text-[10px] font-bold text-[#394032]/50">
                También puedes escribirnos a
              </span>
              <span className="block text-[12px] font-extrabold text-[#394032]">
                {SUPPORT_EMAIL}
              </span>
            </span>
          </a>
        </section>
      </main>
    </AppShell>
  );
}
