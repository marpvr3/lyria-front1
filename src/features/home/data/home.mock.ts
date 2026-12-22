import type { User, Profile, Notification, PromoSlide } from "../domain/home.types";

export const mockUser: User = {
  nombre: "María Paula",
  email: "maria@example.com",
};

export const mockProfile: Profile = {
  photo: null,
};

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
