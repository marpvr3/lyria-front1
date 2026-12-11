import { useEffect, useState } from "react";

import { loadSession } from "@/core/auth/authSession";

import { getMyRestrictions } from "../services/profile.api";

export function useUserRestrictions(): { restrictions: string[] } {
  const [restrictions, setRestrictions] = useState<string[]>([]);

  useEffect(() => {
    const userId = loadSession()?.user.userId;
    if (!userId) return;

    const controller = new AbortController();

    getMyRestrictions(userId, controller.signal)
      .then((items) => {
        const names = items
          .map((item) => item.restrictionName?.trim() ?? "")
          .filter((name) => name !== "");
        setRestrictions([...new Set(names)]);
      })
      .catch(() => {
        if (!controller.signal.aborted) setRestrictions([]);
      });

    return () => controller.abort();
  }, []);

  return { restrictions };
}
