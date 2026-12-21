import {
  useEffect,
  useMemo,
  useState,
} from "react";

import type {
  HomeScreenProps,
  RestrictionFilter,
} from "./domain/home.types";

import {
  notificationPool,
  promoSlides,
} from "./data/home.mock";

import { useUserRestrictions } from "@/features/Perfil/hooks/useUserRestrictions";
import { useRestaurants } from "@/features/restaurants/hooks/useRestaurants";
import { AppShell } from "@/layouts/AppShell";

import { HomeHeader } from "./components/HomeHeader";
import { matchRestaurants } from "./domain/matchRestaurants";
import { RestrictionGrid } from "./components/RestrictionGrid";
import { PromoCard } from "./components/PromoCard";
import { RecommendedGrid } from "./components/RecommendedGrid";
import { NotificationsDrawer } from "./components/NotificationsDrawer";

function HomePromo({
  onAction,
}: {
  onAction: (action: string) => void;
}) {
  const [
    activeSlide,
    setActiveSlide,
  ] = useState(0);

  useEffect(() => {
    if (promoSlides.length <= 1) {
      return;
    }

    const interval =
      window.setInterval(
        () => {
          if (document.hidden) {
            return;
          }

          setActiveSlide(
            (current) =>
              (current + 1) %
              promoSlides.length,
          );
        },
        6000,
      );

    return () => {
      window.clearInterval(
        interval,
      );
    };
  }, []);

  if (promoSlides.length === 0) {
    return null;
  }

  const activePromo =
    promoSlides[
      activeSlide %
        promoSlides.length
    ];

  if (!activePromo) {
    return null;
  }

  return (
    <div className="mt-5">
      <PromoCard
        activePromo={
          activePromo
        }
        promoSlides={
          promoSlides
        }
        activeSlide={
          activeSlide
        }
        onSlideChange={
          setActiveSlide
        }
        onAction={onAction}
      />
    </div>
  );
}

/** Máximo de recomendados en el carrusel de Home. */
const RECOMMENDED_LIMIT = 12;

export function HomeScreen({
  user,
  profile,
  onOpen,
  onMap,
  onRecommend,
  selectedRestrictions = [],
  onSelectedRestrictionsChange,
  onNavigate,
  onLogout,
}: HomeScreenProps) {
  const [
    notificationsOpen,
    setNotificationsOpen,
  ] = useState(false);

  const { chips, status } =
    useUserRestrictions();

  const {
    restaurants,
    loading: restaurantsLoading,
    error: restaurantsError,
    reload: reloadRestaurants,
  } = useRestaurants();

  // Selección temporal para filtrar el listado: no toca las restricciones guardadas del usuario.
  function toggleRestriction(chip: RestrictionFilter) {
    onSelectedRestrictionsChange?.(
      selectedRestrictions.some((item) => item.id === chip.id)
        ? selectedRestrictions.filter((item) => item.id !== chip.id)
        : [...selectedRestrictions, { id: chip.id, label: chip.label }],
    );
  }

  // Las restricciones guardadas del usuario ordenan las recomendaciones (por id).
  const recommended =
    useMemo(
      () =>
        matchRestaurants(
          restaurants,
          chips.map(
            (chip) =>
              chip.id,
          ),
        )
          .map(
            (item) =>
              item.restaurant,
          )
          .slice(
            0,
            RECOMMENDED_LIMIT,
          ),
      [
        restaurants,
        chips,
      ],
    );

  const notifications =
    useMemo(() => {
      return notificationPool.map(
        (
          notification,
          index,
        ) => ({
          id: String(index),
          title:
            notification.title,
          message: "",
          type:
            notification.icon ===
            "heart"
              ? ("favorite" as const)
              : ("restaurant" as const),
        }),
      );
    }, []);

  return (
    <AppShell
      activeTab="home"
      onNavigate={
        onNavigate
      }
    >
      <main
        className={`min-h-full bg-white ${
          notificationsOpen
            ? "pointer-events-none"
            : ""
        }`}
      >
        <section className="bg-sage px-6 pb-11 pt-11">
          <HomeHeader
            user={user}
            profile={profile}
            onMap={onMap}
            onOpenNotifications={() =>
              setNotificationsOpen(
                true,
              )
            }
            onNavigate={
              onNavigate
            }
          />
        </section>

        <section className="-mt-7 rounded-t-[38px] bg-white px-5 pb-5 pt-5 shadow-[0_-10px_24px_rgba(57,64,50,0.08)]">
          <RestrictionGrid
            items={chips}
            status={status}
            selectedIds={selectedRestrictions.map(
              (item) => item.id,
            )}
            onToggle={toggleRestriction}
          />

          <button
            type="button"
            onClick={onRecommend}
            className="mt-3 flex h-[48px] w-full items-center justify-center rounded-full bg-leaf text-[13px] font-extrabold text-white shadow-[0_7px_16px_rgba(108,118,93,0.16)] transition duration-200 hover:scale-[1.01] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
          >
            Ver restaurantes
          </button>

          <HomePromo
            onAction={
              onNavigate
            }
          />

          {restaurantsLoading && (
            <p
              role="status"
              className="mt-4 text-[13px] font-semibold text-[#7D846F]"
            >
              Cargando restaurantes…
            </p>
          )}

          {restaurantsError && (
            <div
              role="alert"
              className="mt-4 text-[13px] font-semibold text-[#7D846F]"
            >
              <p>{restaurantsError}</p>
              <button
                type="button"
                onClick={
                  reloadRestaurants
                }
                className="mt-2 h-[36px] rounded-full bg-cream px-5 text-[12px] font-extrabold text-sage"
              >
                Reintentar
              </button>
            </div>
          )}

          {recommended.length > 0 && (
            <div className="mt-4">
              <RecommendedGrid
                restaurants={
                  recommended
                }
                onOpen={onOpen}
              />
            </div>
          )}
        </section>
      </main>

      <NotificationsDrawer
        open={
          notificationsOpen
        }
        notifications={
          notifications
        }
        showLogout={
          user !== null
        }
        onClose={() =>
          setNotificationsOpen(
            false,
          )
        }
        onLogout={
          onLogout
        }
      />
    </AppShell>
  );
}