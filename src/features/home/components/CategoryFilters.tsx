import { useRef, useState, type MouseEvent } from "react";

import { getRestrictionStyle } from "@/features/restaurants/restrictionStyle";

export const FOR_YOU = "Para ti";

interface CategoryFiltersProps {
  categories: string[];
  highlighted?: string[];
  onCategory: (category: string) => void;
}

export function CategoryFilters({
  categories,
  highlighted = [],
  onCategory,
}: CategoryFiltersProps) {
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef({ active: false, startX: 0, startScroll: 0, distance: 0 });
  const [dragging, setDragging] = useState(false);

  function handleMouseDown(event: MouseEvent<HTMLDivElement>) {
    if (!sliderRef.current) return;
    dragRef.current = {
      active: true,
      startX: event.pageX,
      startScroll: sliderRef.current.scrollLeft,
      distance: 0,
    };
    setDragging(true);
  }

  function handleMouseMove(event: MouseEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag.active || !sliderRef.current) return;
    event.preventDefault();
    const distance = event.pageX - drag.startX;
    drag.distance = Math.max(drag.distance, Math.abs(distance));
    sliderRef.current.scrollLeft = drag.startScroll - distance;
  }

  function stopDragging() {
    dragRef.current.active = false;
    setDragging(false);
  }

  function handleCategory(category: string) {
    if (dragRef.current.distance > 6) {
      dragRef.current.distance = 0;
      return;
    }
    onCategory(category);
  }

  return (
    <section aria-label="Filtrar por restricción">
      <div
        ref={sliderRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDragging}
        onMouseLeave={stopDragging}
        className={`-mx-5 overflow-x-auto px-5 pb-2 pt-1.5 select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          dragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        <div className="flex w-max items-start gap-2">
          {categories.map((category) => {
            const { Icon } = getRestrictionStyle(category);
            const isMine = highlighted.includes(category);

            return (
              <button
                key={category}
                type="button"
                onClick={() => handleCategory(category)}
                aria-label={`Ver lugares ${category}`}
                className="group flex w-[60px] shrink-0 flex-col items-center gap-1.5 focus-visible:outline-none"
              >
                <span
                  className={`grid h-[42px] w-[42px] place-items-center rounded-full transition-transform duration-200 group-hover:scale-105 group-focus-visible:ring-2 group-focus-visible:ring-leaf/40 ${
                    isMine
                      ? "bg-leaf text-white shadow-[0_5px_12px_rgba(163,177,83,0.30)]"
                      : "bg-cream text-sage ring-1 ring-[#EEE6CC]"
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>

                <span
                  className={`line-clamp-2 w-full text-center text-[9.5px] leading-[1.15] ${
                    isMine ? "font-extrabold text-sage" : "font-semibold text-sage/65"
                  }`}
                >
                  {category}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
