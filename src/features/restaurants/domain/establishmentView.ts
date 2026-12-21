import type {
  Branch,
  BranchAddress,
  BranchAvailability,
  BranchImage,
  BranchRestriction,
  EstablishmentDetail,
} from "./establishments.types";

/** Códigos de nivel definidos por el backend (`complianceLevel`). */
const COMPLIANCE_LABELS: Record<number, string> = {
  1: "Garantizado",
  2: "Parcial",
  3: "Bajo solicitud",
};

export function complianceLabel(restriction: BranchRestriction): string | null {
  return (
    restriction.complianceLevelName?.trim() || COMPLIANCE_LABELS[restriction.complianceLevel] || null
  );
}

/** `HH:mm` si el valor es una hora o una fecha-hora ISO; si no, el texto tal cual. */
export function formatLocalTime(value: string | null | undefined): string | null {
  const text = value?.trim();
  if (!text) return null;
  const match = /(?:^|[T ])(\d{2}:\d{2})(?::\d{2})?/.exec(text);
  return match?.[1] ?? text;
}

export interface AvailabilityView {
  text: string;
  /** `true` solo si el backend confirma que la sede está abierta. */
  open: boolean;
  hours: string | null;
}

export function availabilityView(availability: BranchAvailability | null | undefined): AvailabilityView {
  if (!availability || availability.status === "NoSchedule") {
    return { text: "Horario no disponible", open: false, hours: null };
  }

  const opens = formatLocalTime(availability.opensAtLocal);
  const closes = formatLocalTime(availability.closesAtLocal);
  const hours = opens && closes ? `${opens} – ${closes}` : null;

  if (availability.isOpen) {
    return { text: closes ? `Abierto · Cierra ${closes}` : "Abierto", open: true, hours };
  }

  const name = availability.statusName?.trim() || "Cerrado";
  return { text: opens ? `${name} · Abre ${opens}` : name, open: false, hours };
}

export function addressLine(address: BranchAddress | null | undefined): string | null {
  if (!address) return null;
  const street = [address.street, address.number]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
  const line = [street, address.addressComplement, address.neighborhood, address.city]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
  return line || null;
}

/** Imágenes de una sede: la principal primero y luego por `sortOrder`. */
export function sortedImages(images: BranchImage[] | null | undefined): BranchImage[] {
  return (images ?? [])
    .filter((image) => Boolean(image.url))
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder);
}

/** Imágenes de todas las sedes sin repetir URL; si no hay, el logo. */
export function galleryUrls(detail: EstablishmentDetail): string[] {
  const urls: string[] = [];
  for (const branch of detail.branches ?? []) {
    for (const image of sortedImages(branch.images)) {
      if (image.url && !urls.includes(image.url)) urls.push(image.url);
    }
  }
  if (urls.length === 0 && detail.logoUrl) urls.push(detail.logoUrl);
  return urls;
}

export function directionsUrl(branch: Branch): string | null {
  if (branch.location) {
    const { latitude, longitude } = branch.location;
    return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
  }
  const line = addressLine(branch.address);
  return line ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(line)}` : null;
}

/** Solo se enlazan URLs http(s); cualquier otro esquema se descarta. */
export function safeWebUrl(value: string | null | undefined): string | null {
  const text = value?.trim();
  if (!text) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(candidate);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Acepta `@usuario`, `usuario` o una URL de Instagram. */
export function instagramView(value: string | null | undefined): { handle: string; url: string } | null {
  const text = value?.trim();
  if (!text) return null;

  if (/^https?:\/\//i.test(text) || /instagram\.com/i.test(text)) {
    const url = safeWebUrl(text);
    if (!url) return null;
    const handle = new URL(url).pathname.split("/").filter(Boolean)[0] ?? "instagram";
    return { handle, url };
  }

  const handle = text.replace(/^@/, "");
  if (!/^[\w.]+$/.test(handle)) return null;
  return { handle, url: `https://instagram.com/${handle}` };
}

export function phoneHref(value: string | null | undefined): string | null {
  const digits = value?.replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : null;
}

export function whatsappHref(value: string | null | undefined): string | null {
  const digits = value?.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}` : null;
}
