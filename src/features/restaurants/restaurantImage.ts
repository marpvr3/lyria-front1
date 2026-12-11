import restaurante1 from "@/assets/restaurante-1.jpg";
import restaurante2 from "@/assets/restaurante-2.jpg";
import restaurante3 from "@/assets/restaurante-3.jpg";
import restaurante4 from "@/assets/restaurante-4.jpg";
import restaurante5 from "@/assets/restaurante-5.jpg";
import restaurante6 from "@/assets/restaurante-6.jpg";

const FALLBACK_IMAGES = [
  restaurante1,
  restaurante2,
  restaurante3,
  restaurante4,
  restaurante5,
  restaurante6,
];

function hash(value: string): number {
  let result = 0;
  for (let index = 0; index < value.length; index += 1) {
    result = (result * 31 + value.charCodeAt(index)) >>> 0;
  }
  return result;
}

export function restaurantImage(id: string, url?: string | null): string {
  if (url) return url;
  return FALLBACK_IMAGES[hash(id) % FALLBACK_IMAGES.length] ?? restaurante1;
}
