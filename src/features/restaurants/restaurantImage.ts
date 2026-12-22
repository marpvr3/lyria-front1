import foto01 from "@/assets/restaurantes/restaurante-01.webp";
import foto02 from "@/assets/restaurantes/restaurante-02.webp";
import foto03 from "@/assets/restaurantes/restaurante-03.webp";
import foto04 from "@/assets/restaurantes/restaurante-04.webp";
import foto06 from "@/assets/restaurantes/restaurante-06.webp";
import foto07 from "@/assets/restaurantes/restaurante-07.webp";
import foto09 from "@/assets/restaurantes/restaurante-09.webp";
import foto11 from "@/assets/restaurantes/restaurante-11.webp";
import foto13 from "@/assets/restaurantes/restaurante-13.webp";
import foto14 from "@/assets/restaurantes/restaurante-14.webp";

export const RESTAURANT_PHOTOS = [
  foto01,
  foto02,
  foto03,
  foto04,
  foto06,
  foto07,
  foto09,
  foto11,
  foto13,
  foto14,
];

const BY_RESTAURANT: Record<string, string> = {
  r1: foto01,
  r2: foto04,
  r3: foto02,
  r4: foto06,
  r5: foto09,
  r6: foto03,
};

function hash(value: string): number {
  let result = 0;
  for (let index = 0; index < value.length; index += 1) {
    result = (result * 31 + value.charCodeAt(index)) >>> 0;
  }
  return result;
}

export function restaurantImage(id: string, url?: string | null): string {
  if (url) return url;
  return BY_RESTAURANT[id] ?? RESTAURANT_PHOTOS[hash(id) % RESTAURANT_PHOTOS.length] ?? foto01;
}
