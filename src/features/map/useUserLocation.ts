import { useCallback, useEffect, useRef, useState } from "react";

import type { UserPoint } from "./useMapBranches";

export type LocationFailure = "denied" | "unavailable" | "timeout" | "unsupported";

export type LocationState =
  | { status: "idle" }
  | { status: "asking" }
  | { status: "granted"; point: UserPoint }
  | { status: "error"; failure: LocationFailure };

const TIMEOUT_MS = 10_000;

/** Códigos de `GeolocationPositionError`: 1 permiso denegado, 2 no disponible, 3 tiempo agotado. */
export function failureFromCode(code: number): LocationFailure {
  if (code === 1) return "denied";
  if (code === 3) return "timeout";
  return "unavailable";
}

export function locationFailureMessage(failure: LocationFailure): string {
  switch (failure) {
    case "denied":
      return "No diste permiso para usar tu ubicación. Puedes activarlo desde la configuración del navegador.";
    case "timeout":
      return "Tardamos demasiado en obtener tu ubicación. Inténtalo de nuevo.";
    case "unsupported":
      return "Tu navegador no permite obtener la ubicación.";
    default:
      return "No pudimos determinar tu ubicación en este momento.";
  }
}

/**
 * Ubicación del navegador. Solo se consulta cuando la persona lo pide y vive
 * únicamente en memoria: no se escribe en `localStorage` ni en ningún otro lado.
 */
export function useUserLocation(): {
  state: LocationState;
  /** `onGranted` se ejecuta solo si la persona concedió el permiso y la respuesta sigue vigente. */
  request: (onGranted?: () => void) => void;
  clear: () => void;
} {
  const [state, setState] = useState<LocationState>({ status: "idle" });
  // Una respuesta que llega después de `clear` o de una petición nueva se descarta.
  const ticket = useRef(0);

  useEffect(
    () => () => {
      ticket.current += 1;
    },
    [],
  );

  const request = useCallback((onGranted?: () => void) => {
    const mine = ++ticket.current;

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setState({ status: "error", failure: "unsupported" });
      return;
    }

    setState({ status: "asking" });

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (mine !== ticket.current) return;
        setState({ status: "granted", point: { lat: coords.latitude, lng: coords.longitude } });
        onGranted?.();
      },
      (error) => {
        if (mine !== ticket.current) return;
        setState({ status: "error", failure: failureFromCode(error.code) });
      },
      { enableHighAccuracy: false, timeout: TIMEOUT_MS, maximumAge: 30_000 },
    );
  }, []);

  const clear = useCallback(() => {
    ticket.current += 1;
    setState({ status: "idle" });
  }, []);

  return { state, request, clear };
}
