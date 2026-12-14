export type PlanId = "basico" | "medio" | "premium";

export interface Plan {
  id: PlanId;
  name: string;
  summary: string;
  features: string[];
}

export const PLANS: Plan[] = [
  {
    id: "basico",
    name: "Plan Básico",
    summary: "Tu local en el mapa con su ficha y sus restricciones.",
    features: [
      "Registro y aparición geolocalizada en el mapa.",
      "Ficha estándar (nombre, dirección e íconos de restricciones).",
      "Panel de control básico para gestionar el menú.",
    ],
  },
  {
    id: "medio",
    name: "Plan Medio",
    summary: "Distintivo de Local Validado y presencia en la comunidad.",
    features: [
      "Todo lo del Plan Básico.",
      "Distintivo visual de “Local Validado” o “Protocolo Seguro”.",
      "Publicación en una categoría específica de la comunidad, por ejemplo: Sin TACC, Veggie, Sin lactosa, etc.",
    ],
  },
  {
    id: "premium",
    name: "Plan Premium",
    summary: "Publicaciones especiales y campañas en fechas clave.",
    features: [
      "Todo lo del Plan Medio.",
      "Publicaciones especiales en la comunidad de Lyria.",
      "Campañas destacadas en fechas especiales, como celiaquía, veganismo o promociones saludables.",
    ],
  },
];

export const PLAN_THEME: Record<PlanId, { card: string; text: string; line: string; button: string }> = {
  basico: {
    card: "bg-sage",
    text: "text-white",
    line: "bg-cream",
    button: "bg-cream text-sage",
  },
  medio: {
    card: "bg-leaf",
    text: "text-white",
    line: "bg-cream",
    button: "bg-white text-sage",
  },
  premium: {
    card: "bg-rose",
    text: "text-sage",
    line: "bg-sage",
    button: "bg-sage text-white",
  },
};
