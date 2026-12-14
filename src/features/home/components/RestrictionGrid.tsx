import { useRef, useState, type PointerEvent } from "react";
import { Check } from "lucide-react";

import {
  ALL_RESTRICTIONS,
  getRestrictionStyle,
} from "@/features/restaurants/restrictionStyle";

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
  selected: string[];
  order: string[];
  onToggle: (restriction: string) => void;
}

export function RestrictionGrid({ selected, order, onToggle }: RestrictionGridProps) {
  const sliderRef = useRef<HTMLUListElement | null>(null);
  const drag = useRef({ active: false, startX: 0, startScroll: 0, moved: 0 });
  const [dragging, setDragging] = useState(false);

  const ordered = [
    ...order.filter((name) => ALL_RESTRICTIONS.includes(name)),
    ...ALL_RESTRICTIONS.filter((name) => !order.includes(name)),
  ];

  function handlePointerDown(event: PointerEvent<HTMLUListElement>) {
    if (event.pointerType !== "mouse" || !sliderRef.current) return;
    drag.current = {
      active: true,
      startX: event.clientX,
      startScroll: sliderRef.current.scrollLeft,
      moved: 0,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLUListElement>) {
    const state = drag.current;
    if (!state.active || !sliderRef.current) return;
    const distance = event.clientX - state.startX;
    state.moved = Math.max(state.moved, Math.abs(distance));
    if (state.moved > 4) setDragging(true);
    sliderRef.current.scrollLeft = state.startScroll - distance;
  }

  function endDrag() {
    drag.current.active = false;
    setDragging(false);
  }

  function handleSelect(name: string) {
    if (drag.current.moved > 6) {
      drag.current.moved = 0;
      return;
    }
    onToggle(name);
  }

  return (
    <section className="mb-2" aria-labelledby="restrictions-title">
      <h2 id="restrictions-title" className="mb-3 text-[20px] font-black text-sage">
        Tus restricciones
      </h2>

      <ul
        ref={sliderRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        className={`-mx-5 flex select-none gap-3.5 overflow-x-auto px-5 pb-1 pt-1 ${
          dragging ? "cursor-grabbing" : "cursor-grab"
        }`}
        style={{ scrollbarWidth: "none" }}
      >
        {ordered.map((name) => {
          const active = selected.includes(name);
          const { color, Icon } = getRestrictionStyle(name);
          const isCream = color.toUpperCase() === "#FBF6E3";
          const accent = isCream ? "#6C765D" : color;
          const ink = inkFor(color);

          return (
            <li key={name} className="shrink-0">
              <button
                type="button"
                onClick={() => handleSelect(name)}
                aria-pressed={active}
                className="group flex w-[92px] flex-col items-center gap-2 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
              >
                <span
                  className={`relative block h-[86px] w-[86px] rounded-full p-[3px] transition-all duration-300 group-active:scale-90 ${
                    active ? "scale-100" : "scale-[0.94]"
                  }`}
                  style={{
                    background: active
                      ? accent
                      : "conic-gradient(#A3B153, #EBB5B2, #6C765D, #A3B153)",
                    boxShadow: active ? `0 12px 24px ${accent}55` : "none",
                  }}
                >
                  <span
                    className="relative block h-full w-full overflow-hidden rounded-full border-[3px] bg-cream"
                    style={{ borderColor: active && isCream ? "#FBF6E3" : "#FFFFFF" }}
                  >
                    <img
                      src={photoUrl(name)}
                      alt=""
                      draggable={false}
                      className={`h-full w-full object-cover transition duration-500 ${
                        active ? "scale-125 opacity-0" : "scale-100 opacity-100"
                      }`}
                    />
                    <span
                      className={`absolute inset-0 flex items-center justify-center transition-all duration-500 ${
                        active ? "opacity-100" : "opacity-0"
                      }`}
                      style={{ backgroundColor: color, color: ink }}
                    >
                      <Icon
                        className={`h-9 w-9 transition-transform duration-500 ${
                          active ? "scale-100" : "scale-50"
                        }`}
                        strokeWidth={1.9}
                        aria-hidden="true"
                      />
                    </span>
                  </span>

                  <span
                    className={`absolute -right-0.5 bottom-0.5 flex h-[26px] w-[26px] items-center justify-center rounded-full border-[2.5px] border-white bg-[#394032] shadow transition-all duration-300 ${
                      active ? "scale-100 opacity-100" : "scale-0 opacity-0"
                    }`}
                    aria-hidden="true"
                  >
                    <Check className="h-3.5 w-3.5 text-white" strokeWidth={3.2} />
                  </span>
                </span>

                <span
                  className={`text-center text-[12.5px] leading-tight transition-colors ${
                    active ? "font-extrabold text-[#394032]" : "font-semibold text-[#7D846F]"
                  }`}
                >
                  {name}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
