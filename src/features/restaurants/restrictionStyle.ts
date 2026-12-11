
import { Carrot, Flame, MilkOff, Salad, Sprout } from "lucide-react";

import {
  NutFreeIcon,
  SinTaccIcon,
  SugarFreeIcon,
  type RestrictionIcon,
} from "./restrictionIcons";

export interface RestrictionStyle {
  color: string;
  Icon: RestrictionIcon;
}

const STYLES: Record<string, RestrictionStyle> = {
  "Sin TACC": { color: "#D4918C", Icon: SinTaccIcon },
  Vegano: { color: "#A3B153", Icon: Sprout },
  Vegetariano: { color: "#6C765D", Icon: Carrot },
  "Sin lactosa": { color: "#B9A26A", Icon: MilkOff },
  Keto: { color: "#394032", Icon: Flame },
  "Sin azúcar": { color: "#B87D78", Icon: SugarFreeIcon },
  Saludable: { color: "#7E8B35", Icon: Salad },
  "Sin frutos secos": { color: "#8E8A63", Icon: NutFreeIcon },
};

const FALLBACK: RestrictionStyle = { color: "#6C765D", Icon: Salad };

export function getRestrictionStyle(name: string): RestrictionStyle {
  return STYLES[name] ?? FALLBACK;
}
