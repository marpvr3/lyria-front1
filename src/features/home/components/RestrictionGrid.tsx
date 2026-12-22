import { ArrowRight, Check } from "lucide-react";
import { useMemo, useRef, useState, type PointerEvent } from "react";

import { useActiveRestrictions } from "@/features/Login/hooks/useActiveRestrictions";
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
  onOpen: (chip: RestrictionChip) => void;
  onSeeAll: () => void;
}

export function RestrictionGrid({ items, status, onOpen, onSeeAll }: RestrictionGridProps) {
  const { restrictions: catalog } = useActiveRestrictions();
  const sliderRef = useRef<HTMLUListElement | null>(null);
  const drag = useRef({ active: false, startX: 0, startScroll: 0 });
  const moved = useRef(false);
  const [dragging, setDragging] = useState(false);

  const mineIds = useMemo(() => new Set(items.map((chip) => chip.id)), [items]);

  const all = useMemo(() => {
    const rest = catalog
      .filter((item) => !mineIds.has(item.id))
      .map((item) => ({ id: item.id, label: item.name }));
    return [...items, ...rest];
  }, [catalog, items, mineIds]);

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

  function handleOpen(chip: RestrictionChip) {
    if (moved.current) {
      moved.current = false;
      return;
    }
    onOpen(chip);
  }

  return (
    <section className="mb-2" aria-labelledby="restrictions-title">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 id="restrictions-title" className="text-[20px] font-black leading-tight text-sage">
            Restricciones
          </h2>
          <p className="mt-0.5 text-[11.5px] font-semibold text-[#7D846F]">
            Toca una para ver dónde comer
          </p>
        </div>
        <button
          type="button"
          onClick={onSeeAll}
          className="group flex shrink-0 items-center gap-1.5 rounded-full bg-cream py-2 pl-3.5 pr-2 text-[12px] font-extrabold text-sage transition hover:bg-sage hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
        >
          Ver todos
          <span className="grid h-6 w-6 place-items-center rounded-full bg-sage text-white transition group-hover:translate-x-0.5 group-hover:bg-white group-hover:text-sage">
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden="true" />
          </span>
        </button>
      </div>

      {status === "loading" && all.length === 0 && (
        <p role="status" className="py-4 text-[13px] font-semibold text-[#7D846F]">
          Cargando restricciones…
        </p>
      )}

      {all.length > 0 && (
        <ul
          ref={sliderRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerLeave={endDrag}
          className={`-mx-5 flex select-none items-start gap-3 overflow-x-auto px-5 pb-2 pt-1 ${
            dragging ? "cursor-grabbing" : "cursor-grab snap-x"
          }`}
          style={{ scrollbarWidth: "none" }}
        >
          {all.map((chip) => {
            const { id, label: name } = chip;
            const { color, Icon } = getRestrictionStyle(name);
            const ink = inkFor(color);
            const hasPhoto = Boolean(photoUrl(name));
            const mine = mineIds.has(id);

            return (
              <li key={id} className="w-[82px] shrink-0 snap-start">
                <button
                  type="button"
                  onClick={() => handleOpen(chip)}
                  aria-label={`${name}${mine ? ", tu restricción" : ""}. Ver restaurantes`}
                  className="group flex w-full flex-col items-center gap-2 rounded-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
                >
                  <span
                    className={`relative block h-[76px] w-[76px] rounded-full p-[3px] transition duration-300 group-hover:-translate-y-0.5 group-active:scale-95 ${
                      mine ? "bg-sage shadow-[0_10px_20px_rgba(108,118,93,0.3)]" : "bg-[#E7E9DF]"
                    }`}
                  >
                    <span className="relative block h-full w-full overflow-hidden rounded-full border-[3px] border-white bg-cream">
                      {hasPhoto ? (
                        <img
                          src={photoUrl(name)}
                          alt=""
                          draggable={false}
                          className={`h-full w-full object-cover transition duration-300 ${
                            mine ? "" : "opacity-80 saturate-[0.65] group-hover:opacity-100 group-hover:saturate-100"
                          }`}
                        />
                      ) : (
                        <span
                          className="absolute inset-0 flex items-center justify-center"
                          style={{ backgroundColor: color, color: ink }}
                        >
                          <Icon className="h-[46%] w-[46%]" strokeWidth={1.9} aria-hidden="true" />
                        </span>
                      )}
                    </span>
                    {mine && (
                      <span
                        className="absolute -right-0.5 bottom-0 grid h-[24px] w-[24px] place-items-center rounded-full border-[2.5px] border-white bg-[#394032]"
                        aria-hidden="true"
                      >
                        <Check className="h-3 w-3 text-white" strokeWidth={3.4} />
                      </span>
                    )}
                  </span>
                  <span
                    className={`w-full text-center text-[11.5px] leading-tight [overflow-wrap:anywhere] ${
                      mine ? "font-extrabold text-[#394032]" : "font-semibold text-[#7D846F]"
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
