
import { Carrot, Flame, MilkOff, Salad, Sprout } from "lucide-react";

import {
  NutFreeIcon,
  SinTaccIcon,
  SugarFreeIcon,
  type RestrictionIcon,
} from "./restrictionIcons";

export interface RestrictionStyle {
  color: string;
  textColor: string;
  Icon: RestrictionIcon;
}

const SAGE = "#6C765D";
const LEAF = "#A3B153";
const ROSE = "#EBB5B2";
const CREAM = "#FBF6E3";
const WHITE = "#FFFFFF";
const TEXT = "#394032";

const STYLES: Record<string, RestrictionStyle> = {
  "Sin TACC": { color: ROSE, textColor: WHITE, Icon: SinTaccIcon },
  Vegano: { color: LEAF, textColor: WHITE, Icon: Sprout },
  Vegetariano: { color: SAGE, textColor: WHITE, Icon: Carrot },
  "Sin lactosa": { color: CREAM, textColor: SAGE, Icon: MilkOff },
  Keto: { color: TEXT, textColor: WHITE, Icon: Flame },
  "Sin azúcar": { color: ROSE, textColor: WHITE, Icon: SugarFreeIcon },
  Saludable: { color: LEAF, textColor: WHITE, Icon: Salad },
  "Sin frutos secos": { color: SAGE, textColor: WHITE, Icon: NutFreeIcon },
};

export const ALL_RESTRICTIONS = Object.keys(STYLES);

const FALLBACK: RestrictionStyle = { color: SAGE, textColor: WHITE, Icon: Salad };

export function getRestrictionStyle(name: string): RestrictionStyle {
  return STYLES[name] ?? FALLBACK;
}
