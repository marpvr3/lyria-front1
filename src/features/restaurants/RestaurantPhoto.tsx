import { Utensils } from "lucide-react";
import { useState } from "react";

interface RestaurantPhotoProps {
  src: string | null | undefined;
  alt?: string;
  className?: string;
  iconSize?: number;
}

/** Foto real del establecimiento o, si falta o no carga, un marcador neutral (nunca la foto de otro). */
export function RestaurantPhoto({
  src,
  alt = "",
  className = "h-full w-full object-cover",
  iconSize = 28,
}: RestaurantPhotoProps) {
  const [failed, setFailed] = useState<string | null>(null);

  if (!src || failed === src) {
    return (
      <span className="grid h-full w-full place-items-center bg-cream text-sage/45">
        <Utensils size={iconSize} strokeWidth={1.6} aria-hidden="true" />
      </span>
    );
  }

  return <img src={src} alt={alt} loading="lazy" draggable={false} onError={() => setFailed(src)} className={className} />;
}
