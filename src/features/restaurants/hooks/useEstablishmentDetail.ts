import { useEffect, useState } from "react";

import type { EstablishmentDetail } from "../domain/establishments.types";
import { getEstablishmentBySlug } from "../services/establishments.api";

export type EstablishmentDetailState =
  | { status: "loading" }
  | { status: "error"; notFound: boolean }
  | { status: "ready"; detail: EstablishmentDetail };

interface Settled {
  slug: string;
  state: Exclude<EstablishmentDetailState, { status: "loading" }>;
}

/** Detalle de un establecimiento; se pide solo al abrirlo, nunca para armar el listado. */
export function useEstablishmentDetail(
  slug: string | null,
): EstablishmentDetailState & { reload: () => void } {
  const [settled, setSettled] = useState<Settled | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!slug) return;

    const controller = new AbortController();

    getEstablishmentBySlug(slug, { signal: controller.signal })
      .then((detail) => {
        if (!controller.signal.aborted) setSettled({ slug, state: { status: "ready", detail } });
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        const notFound = (cause as { status?: number } | null)?.status === 404;
        setSettled({ slug, state: { status: "error", notFound } });
      });

    return () => controller.abort();
  }, [slug, attempt]);

  const reload = () => {
    setSettled(null);
    setAttempt((value) => value + 1);
  };

  if (!slug) return { status: "error", notFound: true, reload };
  if (settled?.slug !== slug) return { status: "loading", reload };
  return { ...settled.state, reload };
}
