import {
  AtSign,
  ChevronLeft,
  Clock,
  Heart,
  Info,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  Star,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { useFavorites } from "@/features/Favoritos/favorites.store";
import type { Restaurant } from "@/features/home/domain/home.types";
import { useUserRestrictions } from "@/features/Perfil/hooks/useUserRestrictions";
import { AppShell } from "@/layouts/AppShell";

import {
  DAY_NAMES,
  directionsUrl,
  getRestaurantDetails,
  todayStatus,
} from "./restaurantDetails";
import { restaurantImage } from "./restaurantImage";
import { getRestrictionStyle } from "./restrictionStyle";

interface RestaurantDetailScreenProps {
  restaurant: Restaurant;
  onBack: () => void;
  onNavigate: (screen: string) => void;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-3 text-[16px] font-extrabold tracking-[-0.01em] text-[#394032]">{title}</h2>
      {children}
    </section>
  );
}

export function RestaurantDetailScreen({
  restaurant,
  onBack,
  onNavigate,
}: RestaurantDetailScreenProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { restrictions: userRestrictions } = useUserRestrictions();
  const [showWeek, setShowWeek] = useState(false);

  const details = getRestaurantDetails(restaurant);
  const status = todayStatus(details);
  const favorite = isFavorite(restaurant.id);
  const today = new Date().getDay();

  const matching = restaurant.diets.filter((diet) => userRestrictions.includes(diet));
  const fitsAll = userRestrictions.length > 0 && matching.length === userRestrictions.length;

  const week = [...details.schedule].sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7));
  const todaySchedule = details.schedule.find((item) => item.day === today);

  return (
    <AppShell activeTab="home" onNavigate={onNavigate}>
      <main className="relative min-h-full bg-white pb-28 text-[#394032]">
        <div className="relative h-[250px] overflow-hidden bg-[#F3F2ED]">
          <img
            src={restaurantImage(restaurant.id, restaurant.photo)}
            alt=""
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/10" />

          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            className="absolute left-4 top-5 grid h-10 w-10 place-items-center rounded-full bg-white/95 text-[#394032] shadow-[0_4px_12px_rgba(57,64,50,0.18)] transition hover:scale-105"
          >
            <ChevronLeft size={21} />
          </button>

          <button
            type="button"
            onClick={() => toggleFavorite(restaurant.id)}
            aria-pressed={favorite}
            aria-label={favorite ? "Quitar de favoritos" : "Agregar a favoritos"}
            className={`absolute right-4 top-5 grid h-10 w-10 place-items-center rounded-full shadow-[0_4px_12px_rgba(57,64,50,0.18)] transition hover:scale-105 ${
              favorite ? "bg-[#EBB5B2] text-white" : "bg-white/95 text-[#394032]"
            }`}
          >
            <Heart size={18} fill={favorite ? "currentColor" : "none"} />
          </button>
        </div>

        <div className="relative -mt-7 rounded-t-[30px] bg-white px-5 pt-6">
          {userRestrictions.length > 0 && matching.length > 0 && (
            <span
              className={`mb-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                fitsAll ? "bg-[#A3B153] text-white" : "bg-[#FBF6E3] text-[#8A7A3F] ring-1 ring-[#EFE3B8]"
              }`}
            >
              <ShieldCheck size={12} />
              {fitsAll ? "Apto para ti" : `Cumple ${matching.length} de ${userRestrictions.length} de tus restricciones`}
            </span>
          )}

          <h1 className="text-[25px] font-black leading-[1.1] tracking-[-0.03em]">{restaurant.name}</h1>

          <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[12px] text-[#394032]/60">
            {restaurant.rating !== null && (
              <span className="flex items-center gap-0.5 font-bold text-[#394032]">
                <Star size={13} fill="#A3B153" className="text-[#A3B153]" />
                {restaurant.rating.toFixed(1)}
              </span>
            )}
            <span>·</span>
            <span>Restaurante</span>
            <span>·</span>
            <span className="font-semibold">{details.priceRange}</span>
            {restaurant.neighborhood && (
              <>
                <span>·</span>
                <span>{restaurant.neighborhood}</span>
              </>
            )}
          </p>

          <p className={`mt-1 text-[12px] font-bold ${status.open ? "text-[#7E8B35]" : "text-[#B5655F]"}`}>
            {status.text}
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <a
              href={directionsUrl(restaurant)}
              target="_blank"
              rel="noreferrer"
              className="flex flex-col items-center gap-1 rounded-[16px] bg-[#A3B153] py-2.5 text-[11px] font-extrabold text-white shadow-[0_6px_14px_rgba(163,177,83,0.28)] transition hover:opacity-90"
            >
              <Navigation size={17} /> Cómo llegar
            </a>
            <a
              href={`tel:${details.phone.replace(/\s|-/g, "")}`}
              className="flex flex-col items-center gap-1 rounded-[16px] bg-[#FBF6E3] py-2.5 text-[11px] font-extrabold text-[#6C765D] transition hover:bg-[#F5EDD2]"
            >
              <Phone size={17} /> Llamar
            </a>
            <button
              type="button"
              onClick={() => onNavigate("map")}
              className="flex flex-col items-center gap-1 rounded-[16px] bg-[#FBF6E3] py-2.5 text-[11px] font-extrabold text-[#6C765D] transition hover:bg-[#F5EDD2]"
            >
              <MapPin size={17} /> Ver en mapa
            </button>
          </div>

          {restaurant.description && (
            <Section title="Sobre el lugar">
              <p className="text-[12.5px] leading-[1.6] text-[#394032]/70">{restaurant.description}</p>
            </Section>
          )}

          <Section title="Apto para">
            <ul className="space-y-2">
              {restaurant.diets.map((diet) => {
                const { color, Icon } = getRestrictionStyle(diet);
                const level = details.compliance[diet] ?? "Parcial";
                const isMine = userRestrictions.includes(diet);

                return (
                  <li
                    key={diet}
                    className={`flex items-start gap-3 rounded-[18px] p-3 ring-1 ${
                      isMine ? "bg-[#F7F8EF] ring-[#E2E7C6]" : "bg-white ring-[#EEEAE1]"
                    }`}
                  >
                    <span
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white"
                      style={{ backgroundColor: color }}
                    >
                      <Icon className="h-[17px] w-[17px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="text-[13px] font-extrabold">{diet}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold ${
                            level === "Garantizado" ? "bg-[#A3B153] text-white" : "bg-[#FBF6E3] text-[#8A7A3F]"
                          }`}
                        >
                          {level}
                        </span>
                        {isMine && <span className="text-[9.5px] font-bold text-[#7E8B35]">Tu restricción</span>}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-[1.45] text-[#394032]/60">
                        {details.complianceNote[level]}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Section>

          <Section title="Información">
            <div className="divide-y divide-[#F1EEE6] overflow-hidden rounded-[18px] ring-1 ring-[#EEEAE1]">
              <a
                href={directionsUrl(restaurant)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 px-4 py-3 transition hover:bg-[#FAF9F5]"
              >
                <MapPin size={17} className="shrink-0 text-[#6C765D]" />
                <span className="text-[12.5px]">{restaurant.address ?? "Dirección a confirmar"}</span>
              </a>

              <button
                type="button"
                onClick={() => setShowWeek((value) => !value)}
                aria-expanded={showWeek}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-[#FAF9F5]"
              >
                <Clock size={17} className="shrink-0 text-[#6C765D]" />
                <span className="flex-1 text-[12.5px]">
                  Hoy:{" "}
                  {todaySchedule?.open ? `${todaySchedule.open} – ${todaySchedule.close}` : "Cerrado"}
                </span>
                <span className="text-[11px] font-bold text-[#7E8B35]">
                  {showWeek ? "Ocultar" : "Ver semana"}
                </span>
              </button>

              {showWeek && (
                <ul className="bg-[#FAF9F5] px-4 py-2">
                  {week.map((item) => (
                    <li
                      key={item.day}
                      className={`flex justify-between py-1 text-[12px] ${
                        item.day === today ? "font-extrabold text-[#394032]" : "text-[#394032]/65"
                      }`}
                    >
                      <span>{DAY_NAMES[item.day]}</span>
                      <span>{item.open ? `${item.open} – ${item.close}` : "Cerrado"}</span>
                    </li>
                  ))}
                </ul>
              )}

              <a
                href={`tel:${details.phone.replace(/\s|-/g, "")}`}
                className="flex items-center gap-3 px-4 py-3 transition hover:bg-[#FAF9F5]"
              >
                <Phone size={17} className="shrink-0 text-[#6C765D]" />
                <span className="text-[12.5px]">{details.phone}</span>
              </a>

              {details.instagram && (
                <a
                  href={`https://instagram.com/${details.instagram}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 px-4 py-3 transition hover:bg-[#FAF9F5]"
                >
                  <AtSign size={17} className="shrink-0 text-[#6C765D]" />
                  <span className="text-[12.5px]">@{details.instagram}</span>
                </a>
              )}
            </div>
          </Section>

          {details.services.length > 0 && (
            <Section title="Servicios">
              <ul className="flex flex-wrap gap-2">
                {details.services.map((service) => (
                  <li
                    key={service}
                    className="rounded-full bg-[#F6F5F0] px-3 py-1.5 text-[11px] font-semibold text-[#394032]/75"
                  >
                    {service}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <p className="mt-6 flex gap-2 rounded-[16px] bg-[#FBF6E3] p-3 text-[10.5px] leading-[1.5] text-[#394032]/65">
            <Info size={14} className="mt-px shrink-0 text-[#B9A26A]" />
            La información la declara cada restaurante. Si tienes una alergia severa, confirma siempre con el
            personal antes de pedir.
          </p>
        </div>
      </main>
    </AppShell>
  );
}
