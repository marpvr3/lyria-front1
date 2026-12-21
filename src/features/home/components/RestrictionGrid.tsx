import { Check } from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";

import type { UserRestrictionsStatus } from "@/features/Perfil/hooks/useUserRestrictions";
import type { RestrictionChip } from "@/features/Perfil/services/profile.api";
import { getRestrictionStyle } from "@/features/restaurants/restrictionStyle";

const PHOTO_IDS: Record<string, string> = {
  "Sin TACC": "1591374780698-fc4d1b0eefb4",
  Vegano: "1512621776951-a57141f2eefd",
  Vegetariano: "1630492782892-74f99406dc59",
  "Sin lactosa": "1528711545549-a46d7ce42574",
  Keto: "1613768997044-929e8aaa4539",
  "Sin azúcar": "1467887633195-23e82423e499",
  Saludable: "1594470603337-2e8778fda2be",
  "Sin frutos secos": "1526311444844-a6a2c8f730b3",
};

function photoUrl(name: string): string | undefined {
  const id = PHOTO_IDS[name];
  return id
    ? `https://images.unsplash.com/photo-${id}?w=220&h=220&fit=crop&auto=format&q=75`
    : undefined;
}

function inkFor(hex: string): string {
  const value = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (hex.toUpperCase() === "#FBF6E3") return "#6C765D";
  return luminance > 0.55 ? "#394032" : "#FFFFFF";
}

interface RestrictionGridProps {
  items: RestrictionChip[];
  status: UserRestrictionsStatus;
  /** `restrictionId` de las restricciones marcadas para filtrar; la selección es temporal. */
  selectedIds: readonly string[];
  onToggle: (chip: RestrictionChip) => void;
}

/** Restricciones por pantalla: el desplazamiento avanza de a un grupo completo. */
const PER_VIEW = 4;

export function RestrictionGrid({ items, status, selectedIds, onToggle }: RestrictionGridProps) {
  const sliderRef = useRef<HTMLUListElement | null>(null);
  const drag = useRef({ active: false, startX: 0, startScroll: 0 });
  const moved = useRef(false);
  const [dragging, setDragging] = useState(false);

  function handlePointerDown(event: PointerEvent<HTMLUListElement>) {
    if (event.pointerType !== "mouse" || !sliderRef.current) return;
    drag.current = { active: true, startX: event.clientX, startScroll: sliderRef.current.scrollLeft };
    moved.current = false;
  }

  function handlePointerMove(event: PointerEvent<HTMLUListElement>) {
    const state = drag.current;
    if (!state.active || !sliderRef.current) return;
    const distance = event.clientX - state.startX;
    if (Math.abs(distance) > 4) {
      moved.current = true;
      setDragging(true);
    }
    sliderRef.current.scrollLeft = state.startScroll - distance;
  }

  function endDrag() {
    drag.current.active = false;
    setDragging(false);
  }

  function handleToggle(chip: RestrictionChip) {
    // Un arrastre con el mouse no cuenta como selección.
    if (moved.current) {
      moved.current = false;
      return;
    }
    onToggle(chip);
  }

  return (
    <section className="mb-2" aria-labelledby="restrictions-title">
      <h2 id="restrictions-title" className="mb-3 text-[20px] font-black text-sage">
        Tus restricciones
      </h2>

      {status === "loading" && (
        <p role="status" className="py-4 text-[13px] font-semibold text-[#7D846F]">
          Cargando tus restricciones…
        </p>
      )}

      {status === "error" && (
        <p role="alert" className="py-4 text-[13px] font-semibold text-[#7D846F]">
          No pudimos cargar tus restricciones. Intenta nuevamente más tarde.
        </p>
      )}

      {status === "ready" && items.length === 0 && (
        <p className="py-4 text-[13px] font-semibold text-[#7D846F]">
          No tienes restricciones registradas.
        </p>
      )}

      {status === "ready" && items.length > 0 && (
        <ul
          ref={sliderRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerLeave={endDrag}
          className={`flex select-none items-start gap-3 overflow-x-auto pb-1 pt-1 ${
            dragging ? "cursor-grabbing" : "cursor-grab snap-x snap-mandatory"
          }`}
          style={{ scrollbarWidth: "none" }}
        >
          {items.map((chip, index) => {
            const { id, label: name } = chip;
            const { color, Icon } = getRestrictionStyle(name);
            const ink = inkFor(color);
            const hasPhoto = Boolean(photoUrl(name));
            const selected = selectedIds.includes(id);

            return (
              <li
                key={id}
                className={`flex w-[calc((100%-36px)/4)] shrink-0 first:ml-auto last:mr-auto ${
                  index % PER_VIEW === 0 ? "snap-start snap-always" : ""
                }`}
              >
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleToggle(chip)}
                  className="flex w-full flex-col items-center gap-2 rounded-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
                >
                  <span
                    className="block aspect-square w-full max-w-[86px] rounded-full p-[3px] transition-colors"
                    style={{
                      background: selected
                        ? "#6C765D"
                        : "conic-gradient(#A3B153, #EBB5B2, #6C765D, #A3B153)",
                    }}
                  >
                    <span className="relative block h-full w-full overflow-hidden rounded-full border-[3px] border-white bg-cream">
                      {hasPhoto ? (
                        <img
                          src={photoUrl(name)}
                          alt=""
                          draggable={false}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span
                          className="absolute inset-0 flex items-center justify-center"
                          style={{ backgroundColor: color, color: ink }}
                        >
                          <Icon className="h-[46%] w-[46%]" strokeWidth={1.9} aria-hidden="true" />
                        </span>
                      )}
                      {selected && (
                        <span className="absolute inset-0 flex items-center justify-center bg-sage/60 text-white">
                          <Check className="h-[44%] w-[44%]" strokeWidth={3} aria-hidden="true" />
                        </span>
                      )}
                    </span>
                  </span>

                  <span
                    className={`w-full text-center text-[11px] leading-tight [overflow-wrap:anywhere] min-[380px]:text-[12.5px] ${
                      selected ? "font-extrabold text-sage" : "font-semibold text-[#7D846F]"
                    }`}
                  >
                    {name}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
