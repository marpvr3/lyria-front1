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

import { loadSession } from "@/core/auth/authSession";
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
import { ReviewsSection } from "./ReviewsSection";
import { ValidatedBadge } from "./ValidatedBadge";
import { useReviews } from "./reviews";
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
  const { summary } = useReviews(restaurant.id);
  const sessionUser = loadSession()?.user;
  const authorName =
    [sessionUser?.name, sessionUser?.lastName?.charAt(0) ? `${sessionUser.lastName.charAt(0)}.` : ""]
      .filter(Boolean)
      .join(" ") || "Tú";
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
        <div className="relative h-[250px] overflow-hidden bg-cream">
          <img
            src={restaurantImage(restaurant.id, restaurant.photo)}
            alt=""
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#394032]/30 via-transparent to-[#394032]/10" />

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
              favorite ? "bg-rose text-white" : "bg-white/95 text-[#394032]"
            }`}
          >
            <Heart size={18} fill={favorite ? "currentColor" : "none"} />
          </button>
        </div>

        <div className="relative -mt-7 rounded-t-[30px] bg-white px-5 pt-6">
          {userRestrictions.length > 0 && matching.length > 0 && (
            <span
              className={`mb-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                fitsAll ? "bg-leaf text-white" : "bg-cream text-sage ring-1 ring-sage/15"
              }`}
            >
              <ShieldCheck size={12} />
              {fitsAll ? "Apto para ti" : `Cumple ${matching.length} de ${userRestrictions.length} de tus restricciones`}
            </span>
          )}

          <h1 className="flex flex-wrap items-center gap-2 text-[25px] font-black leading-[1.1] tracking-[-0.03em]">
            {restaurant.name}
            <ValidatedBadge plan={restaurant.plan} />
          </h1>

          <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[12px] text-[#394032]/60">
            {summary.count > 0 && (
              <span className="flex items-center gap-0.5 font-bold text-[#394032]">
                <Star size={13} fill="#A3B153" className="text-leaf" />
                {summary.average.toFixed(1)}
                <span className="font-normal text-[#394032]/50">({summary.count})</span>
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

          <p className={`mt-1 text-[12px] font-bold ${status.open ? "text-leaf" : "text-sage"}`}>
            {status.text}
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <a
              href={directionsUrl(restaurant)}
              target="_blank"
              rel="noreferrer"
              className="flex flex-col items-center gap-1 rounded-[16px] bg-leaf py-2.5 text-[11px] font-extrabold text-white shadow-[0_6px_14px_rgba(163,177,83,0.28)] transition hover:opacity-90"
            >
              <Navigation size={17} /> Cómo llegar
            </a>
            <a
              href={`tel:${details.phone.replace(/\s|-/g, "")}`}
              className="flex flex-col items-center gap-1 rounded-[16px] bg-cream py-2.5 text-[11px] font-extrabold text-sage transition hover:bg-sage/10"
            >
              <Phone size={17} /> Llamar
            </a>
            <button
              type="button"
              onClick={() => onNavigate("map")}
              className="flex flex-col items-center gap-1 rounded-[16px] bg-cream py-2.5 text-[11px] font-extrabold text-sage transition hover:bg-sage/10"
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
                const { color, textColor, Icon } = getRestrictionStyle(diet);
                const level = details.compliance[diet] ?? "Parcial";
                const isMine = userRestrictions.includes(diet);

                return (
                  <li
                    key={diet}
                    className={`flex items-start gap-3 rounded-[18px] p-3 ring-1 ${
                      isMine ? "bg-leaf/10 ring-leaf/30" : "bg-white ring-sage/15"
                    }`}
                  >
                    <span
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full ring-1 ring-sage/10"
                      style={{ backgroundColor: color, color: textColor }}
                    >
                      <Icon className="h-[17px] w-[17px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="text-[13px] font-extrabold">{diet}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold ${
                            level === "Garantizado" ? "bg-leaf text-white" : "bg-cream text-sage"
                          }`}
                        >
                          {level}
                        </span>
                        {isMine && <span className="text-[9.5px] font-bold text-leaf">Tu restricción</span>}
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

          <ReviewsSection
            restaurantId={restaurant.id}
            diets={restaurant.diets}
            userRestrictions={userRestrictions}
            authorName={authorName}
          />

          <Section title="Información">
            <div className="divide-y divide-sage/10 overflow-hidden rounded-[18px] ring-1 ring-sage/15">
              <a
                href={directionsUrl(restaurant)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 px-4 py-3 transition hover:bg-cream"
              >
                <MapPin size={17} className="shrink-0 text-sage" />
                <span className="text-[12.5px]">{restaurant.address ?? "Dirección a confirmar"}</span>
              </a>

              <button
                type="button"
                onClick={() => setShowWeek((value) => !value)}
                aria-expanded={showWeek}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-cream"
              >
                <Clock size={17} className="shrink-0 text-sage" />
                <span className="flex-1 text-[12.5px]">
                  Hoy:{" "}
                  {todaySchedule?.open ? `${todaySchedule.open} – ${todaySchedule.close}` : "Cerrado"}
                </span>
                <span className="text-[11px] font-bold text-leaf">
                  {showWeek ? "Ocultar" : "Ver semana"}
                </span>
              </button>

              {showWeek && (
                <ul className="bg-cream px-4 py-2">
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
                className="flex items-center gap-3 px-4 py-3 transition hover:bg-cream"
              >
                <Phone size={17} className="shrink-0 text-sage" />
                <span className="text-[12.5px]">{details.phone}</span>
              </a>

              {details.instagram && (
                <a
                  href={`https://instagram.com/${details.instagram}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 px-4 py-3 transition hover:bg-cream"
                >
                  <AtSign size={17} className="shrink-0 text-sage" />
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
                    className="rounded-full bg-cream px-3 py-1.5 text-[11px] font-semibold text-[#394032]/75"
                  >
                    {service}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <p className="mt-6 flex gap-2 rounded-[16px] bg-cream p-3 text-[10.5px] leading-[1.5] text-[#394032]/65">
            <Info size={14} className="mt-px shrink-0 text-sage" />
            La información la declara cada restaurante. Si tienes una alergia severa, confirma siempre con el
            personal antes de pedir.
          </p>
        </div>
      </main>
    </AppShell>
  );
}
