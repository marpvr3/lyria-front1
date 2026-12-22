import { useEffect, useMemo, useState } from "react";

import { loadSession } from "@/core/auth/authSession";

import {
  getMyRestrictions,
  toRestrictionChips,
  type RestrictionChip,
  type UserRestriction,
} from "../services/profile.api";

export type UserRestrictionsStatus = "loading" | "ready" | "error";

interface Loaded {
  /** Usuario al que pertenece el resultado: evita mostrar datos de otra cuenta. */
  userId: string;
  items: UserRestriction[] | null;
  failed: boolean;
}

export function useUserRestrictions(): {
  restrictions: string[];
  chips: RestrictionChip[];
  status: UserRestrictionsStatus;
} {
  const userId = loadSession()?.user.userId ?? null;
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!userId) return;

    const controller = new AbortController();

    getMyRestrictions(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setLoaded({ userId, items, failed: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ userId, items: null, failed: true });
      });

    return () => controller.abort();
  }, [userId]);

  // Solo se usa el resultado si pertenece al usuario actual.
  const current = loaded !== null && loaded.userId === userId ? loaded : null;

  const chips = useMemo(() => toRestrictionChips(current?.items), [current]);
  const restrictions = useMemo(() => chips.map((chip) => chip.label), [chips]);

  const status: UserRestrictionsStatus =
    current === null ? (userId ? "loading" : "error") : current.failed ? "error" : "ready";

  return { restrictions, chips, status };
}
