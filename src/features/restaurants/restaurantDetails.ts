
import type { Restaurant } from "@/features/home/domain/home.types";

export type ComplianceLevel = "Garantizado" | "Parcial";

export interface DaySchedule {
  day: number;
  open: string | null;
  close: string | null;
}

export interface RestaurantDetails {
  phone: string;
  priceRange: "$" | "$$" | "$$$";
  services: string[];
  instagram: string | null;
  website: string | null;
  schedule: DaySchedule[];
  compliance: Record<string, ComplianceLevel>;
  complianceNote: Record<ComplianceLevel, string>;
}

export const DAY_NAMES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

const COMPLIANCE_NOTE: Record<ComplianceLevel, string> = {
  Garantizado: "Toda la propuesta cumple esta restricción.",
  Parcial: "Tiene opciones aptas. Consulta el plato y la contaminación cruzada.",
};

function weekSchedule(open: string, close: string, closedDays: number[] = []): DaySchedule[] {
  return [0, 1, 2, 3, 4, 5, 6].map((day) =>
    closedDays.includes(day) ? { day, open: null, close: null } : { day, open, close },
  );
}

const EXAMPLES: Record<string, Partial<RestaurantDetails>> = {
  r1: {
    phone: "11 4772-0001",
    priceRange: "$$",
    services: ["Wi-Fi", "Para llevar", "Delivery", "Pet friendly"],
    instagram: "verdeysano.ba",
    schedule: weekSchedule("09:00", "23:00", [1]),
    compliance: { "Sin TACC": "Garantizado", Vegano: "Garantizado", Vegetariano: "Garantizado", "Sin lactosa": "Garantizado" },
  },
  r2: {
    phone: "11 4784-0002",
    priceRange: "$$",
    services: ["Wi-Fi", "Para llevar", "Terraza"],
    instagram: "lahuertafit",
    schedule: weekSchedule("08:00", "21:00", [0]),
    compliance: { Vegetariano: "Garantizado", Keto: "Parcial" },
  },
  r3: {
    phone: "11 4901-0003",
    priceRange: "$",
    services: ["Para llevar", "Cocina separada"],
    instagram: "cocinanatural.sintacc",
    schedule: weekSchedule("12:00", "16:00", [0, 6]),
    compliance: { "Sin TACC": "Garantizado" },
  },
  r4: {
    phone: "11 4811-0004",
    priceRange: "$$",
    services: ["Wi-Fi", "Delivery", "Para llevar", "Opciones para chicos"],
    instagram: "bowlandgrain",
    schedule: weekSchedule("11:00", "22:30"),
    compliance: { Vegano: "Garantizado", "Sin TACC": "Parcial", Vegetariano: "Garantizado", "Sin lactosa": "Parcial" },
  },
  r5: {
    phone: "11 4855-0005",
    priceRange: "$",
    services: ["Pastelería", "Para llevar", "Wi-Fi"],
    instagram: "deliciasverdes",
    schedule: weekSchedule("09:00", "20:00", [1, 2]),
    compliance: { Vegetariano: "Garantizado", Keto: "Parcial", "Sin TACC": "Parcial" },
  },
  r6: {
    phone: "11 4553-0006",
    priceRange: "$$$",
    services: ["Reservas", "Vinos naturales", "Terraza"],
    instagram: "raices.cocina",
    schedule: weekSchedule("19:30", "00:30", [1]),
    compliance: { Vegano: "Garantizado", "Sin lactosa": "Garantizado" },
  },
};

export function getRestaurantDetails(restaurant: Restaurant): RestaurantDetails {
  const example = EXAMPLES[restaurant.id] ?? {};

  const compliance: Record<string, ComplianceLevel> = {};
  restaurant.diets.forEach((diet) => {
    compliance[diet] = example.compliance?.[diet] ?? "Parcial";
  });

  return {
    phone: example.phone ?? "11 4000-0000",
    priceRange: example.priceRange ?? "$$",
    services: example.services ?? ["Para llevar"],
    instagram: example.instagram ?? null,
    website: example.website ?? null,
    schedule: example.schedule ?? weekSchedule("12:00", "23:00"),
    compliance,
    complianceNote: COMPLIANCE_NOTE,
  };
}

function toMinutes(time: string): number {
  const [hours = "0", minutes = "0"] = time.split(":");
  return Number(hours) * 60 + Number(minutes);
}

export function isOpenNow(details: RestaurantDetails, now = new Date()): boolean {
  const minutes = now.getHours() * 60 + now.getMinutes();
  const today = details.schedule.find((item) => item.day === now.getDay());
  const yesterday = details.schedule.find((item) => item.day === (now.getDay() + 6) % 7);

  if (yesterday?.open && yesterday.close) {
    const open = toMinutes(yesterday.open);
    const close = toMinutes(yesterday.close);
    if (close < open && minutes < close) return true;
  }

  if (!today?.open || !today.close) return false;

  const open = toMinutes(today.open);
  const close = toMinutes(today.close);
  return close < open ? minutes >= open : minutes >= open && minutes < close;
}

export function todayStatus(details: RestaurantDetails): { open: boolean; text: string } {
  const open = isOpenNow(details);
  const today = details.schedule.find((item) => item.day === new Date().getDay());

  if (open) return { open, text: today?.close ? `Abierto · Cierra ${today.close}` : "Abierto" };
  if (!today?.open) return { open, text: "Cerrado hoy" };

  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  return minutes < toMinutes(today.open)
    ? { open, text: `Cerrado · Abre ${today.open}` }
    : { open, text: "Cerrado por hoy" };
}

export function directionsUrl(restaurant: Restaurant): string {
  const destination = restaurant.position
    ? restaurant.position.join(",")
    : `${restaurant.name}, ${restaurant.address ?? "Buenos Aires"}`;

  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}
