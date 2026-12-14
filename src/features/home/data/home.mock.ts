import type { User, Profile, Restaurant, Notification, PromoSlide } from "../domain/home.types";

export const mockUser: User = {
  nombre: "María Paula",
  email: "maria@example.com",
};

export const mockProfile: Profile = {
  photo: null,
};

export const mockRestaurants: Restaurant[] = [
  {
    id: "r1",
    name: "Verde & Sano",
    plan: "medio",
    description: "Cocina vegetal de estación, con carta 100% sin gluten.",
    photo: null,
    rating: 4.8,
    diets: ["Vegetariano", "Sin TACC", "Vegano", "Sin lactosa"],
    isOpen: true,
    neighborhood: "Palermo",
    address: "Gorriti 4800, Palermo",
    position: [-34.5899, -58.4296],
  },
  {
    id: "r2",
    name: "La Huerta Fit",
    description: "Bowls, wraps y platos bajos en carbohidratos.",
    photo: null,
    rating: 4.6,
    diets: ["Vegetariano", "Keto"],
    isOpen: true,
    neighborhood: "Belgrano",
    address: "Av. Cabildo 1900, Belgrano",
    position: [-34.5612, -58.4566],
  },
  {
    id: "r3",
    name: "Cocina Natural",
    plan: "medio",
    description: "Comida casera sin TACC, con cocina separada.",
    photo: null,
    rating: 4.9,
    diets: ["Sin TACC"],
    isOpen: false,
    neighborhood: "Caballito",
    address: "Av. Pedro Goyena 900, Caballito",
    position: [-34.6235, -58.4405],
  },
  {
    id: "r4",
    name: "Bowl & Grain",
    plan: "premium",
    description: "Bowls de granos y vegetales para armar a tu gusto.",
    photo: null,
    rating: 4.5,
    diets: ["Vegano", "Sin TACC", "Vegetariano", "Sin lactosa"],
    isOpen: true,
    neighborhood: "Recoleta",
    address: "Av. Santa Fe 1800, Recoleta",
    position: [-34.5955, -58.3935],
  },
  {
    id: "r5",
    name: "Delicias Verdes",
    description: "Pastelería y almuerzos vegetarianos y keto.",
    photo: null,
    rating: 4.2,
    diets: ["Vegetariano", "Keto", "Sin TACC"],
    isOpen: false,
    neighborhood: "Villa Crespo",
    address: "Av. Corrientes 5200, Villa Crespo",
    position: [-34.5983, -58.4378],
  },
  {
    id: "r6",
    name: "Raíces",
    description: "Cocina vegana de autor con productos locales.",
    photo: null,
    rating: 4.0,
    diets: ["Vegano", "Sin lactosa"],
    isOpen: true,
    neighborhood: "Colegiales",
    address: "Federico Lacroze 2700, Colegiales",
    position: [-34.5755, -58.4485],
  },
];

export const categories = [
  "Sin TACC",
  "Vegano",
  "Vegetariano",
  "Sin lactosa",
  "Sin azúcar",
  "Saludable",
  "Keto",
  "Sin frutos secos",
];

export const notificationPool: Notification[] = [
  {
    icon: "utensils",
    title: "Nuevo restaurante cerca de ti.",
  },
  {
    icon: "heart",
    title: "Uno de tus favoritos está en promoción.",
  },
];

export const promoSlides: PromoSlide[] = [
  {
    small: "Lyria estará en la",
    title: "Expo Saludable",
    action: "expo",
  },
  {
    small: "Experimenta nuestro nuevo plato",
    title: "30% OFF",
  },
  {
    small: "Descubre opciones seguras",
    title: "Sin tacc",
  },
  {
    small: "Lugares recomendados",
    title: "Veggie",
  },
];
