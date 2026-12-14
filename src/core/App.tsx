import { useEffect, useMemo, useState } from "react";

import {
  clearSession,
  loadSession,
} from "@/core/auth/authSession";

import { HomeScreen } from "@/features/home";

import {
  mockProfile,
  mockRestaurants,
} from "@/features/home/data/home.mock";

import { FavoritesScreen } from "@/features/Favoritos/FavoritesScreen";

import { MapScreen } from "@/features/map/MapScreen";

import { RestaurantListScreen } from "@/features/home/RestaurantListScreen";

import { RestaurantDetailScreen } from "@/features/restaurants/RestaurantDetailScreen";

import {
  getRestaurantDetails,
  isOpenNow,
} from "@/features/restaurants/restaurantDetails";

import { getReviewSummary } from "@/features/restaurants/reviews";

import { ExpoScreen } from "@/features/expo/ExpoScreen";

import { PlansScreen } from "@/features/planes/PlansScreen";

import type { PlanId } from "@/features/planes/plans.data";

import { AddRestaurantScreen } from "@/features/addRestaurant/AddRestaurantScreen";

import { FOR_YOU } from "@/features/home/components/CategoryFilters";

import { SupportScreen } from "@/features/Soporte/SupportScreen";

import { ProfileScreen } from "@/features/Perfil/ProfileScreen";

import { logoutOnServer } from "@/features/Perfil/services/profile.api";


import { CommunityScreen } from "../features/Comunidad/CommunityScreen";

import { CommunityGroupScreen } from "../features/Comunidad/CommunityGroupScreen";

import { CommunityPostDetailScreen } from "../features/Comunidad/CommunityPostDetailScreen";

import { CreateCommunityPostScreen } from "../features/Comunidad/CreateCommunityPostScreen";

import { EmailVerificationScreen } from "../features/Login/EmailVerificationScreen";

import { LoginScreen } from "../features/Login/LoginScreen";

import { RegisterScreen } from "../features/Login/RegisterScreen";

import { SplashScreen } from "../features/Login/SplashScreen";

import { WelcomeScreen } from "../features/Login/WelcomeScreen";

type Screen =
  | "splash"
  | "welcome"
  | "login"
  | "register"
  | "verify-email"
  | "home"
  | "map"
  | "profile"
  | "favorites"
  | "support"
  | "restaurants"
  | "restaurant"
  | "expo"
  | "plans"
  | "add-restaurant"
  | "community"
  | "community-group"
  | "community-post"
  | "community-create";

function App() {
  const [screen, setScreen] =
    useState<Screen>("splash");

  const [
    listFilter,
    setListFilter,
  ] = useState(FOR_YOU);

  function openRestaurantList(
    filter: string,
  ) {
    setListFilter(filter);
    setScreen("restaurants");
  }

  const restaurants = useMemo(
    () =>
      mockRestaurants.map(
        (restaurant) => {
          const reviews =
            getReviewSummary(
              restaurant.id,
            );

          return {
            ...restaurant,
            rating: reviews.count
              ? Math.round(
                  reviews.average *
                    10,
                ) / 10
              : restaurant.rating,
            isOpen: isOpenNow(
              getRestaurantDetails(
                restaurant,
              ),
            ),
          };
        },
      ),
    [],
  );

  const [
    openedRestaurant,
    setOpenedRestaurant,
  ] = useState<{
    id: string;
    from: Screen;
  } | null>(null);

  const [
    selectedPlan,
    setSelectedPlan,
  ] = useState<PlanId>("basico");

  const [
    returnTo,
    setReturnTo,
  ] = useState<
    Partial<Record<Screen, Screen>>
  >({});

  function openRestaurant(
    id: string,
  ) {
    setOpenedRestaurant({
      id,
      from: screen,
    });
    setScreen("restaurant");
  }

  const sessionUser =
    loadSession()?.user;

  const user =
    sessionUser
      ? {
          nombre: [
            sessionUser.name,
            sessionUser.lastName,
          ]
            .filter(Boolean)
            .join(" "),
          email:
            sessionUser.email ??
            "",
        }
      : null;

  const [
    selectedGroupId,
    setSelectedGroupId,
  ] = useState<string>(
    "sin-tacc",
  );

  /**
   * Id de la publicación abierta.
   *
   * Se guarda al abrir el detalle, pero todavía nadie lo lee:
   * `CommunityPostDetailScreen` aún es estático y no acepta `postId`. Por eso
   * se omite el valor del destructuring —declararlo rompería `noUnusedLocals`—
   * y se conserva solo el setter, listo para cuando la pantalla lo reciba.
   */
  const [
    ,
    setSelectedPostId,
  ] = useState<string>(
    "",
  );

  /**
   * Correo pendiente de verificar.
   *
   * Vive solo en memoria y solo entre el registro y la verificación: la
   * navegación ya vive en este componente, así que no hace falta persistirlo
   * —una recarga vuelve al splash de todas formas—. Nunca se guarda la
   * contraseña.
   */
  const [
    pendingVerificationEmail,
    setPendingVerificationEmail,
  ] = useState<string>(
    "",
  );

  useEffect(() => {
    if (
      screen !== "splash"
    ) {
      return;
    }

    const timer =
      window.setTimeout(
        () => {
          setScreen(
            "welcome",
          );
        },
        2000,
      );

    return () => {
      window.clearTimeout(
        timer,
      );
    };
  }, [screen]);

  function handleNavigation(
    destination: string,
  ) {
    if (
      destination === "home"
    ) {
      setScreen(
        "home",
      );

      return;
    }

    if (
      destination ===
      "community"
    ) {
      setScreen(
        "community",
      );

      return;
    }

    if (
      destination ===
      "favorites"
    ) {
      setScreen("favorites");

      return;
    }

    if (
      destination === "map"
    ) {
      setScreen("map");

      return;
    }

    if (
      destination ===
      "profile"
    ) {
      setScreen("profile");

      return;
    }

    if (
      destination ===
      "support"
    ) {
      setScreen("support");

      return;
    }

    if (
      destination === "expo" ||
      destination === "plans" ||
      destination ===
        "add-restaurant"
    ) {
      setReturnTo((current) => ({
        ...current,
        [destination]: screen,
      }));
      setScreen(destination);
    }
  }

  /**
   * Registro exitoso (201): la cuenta queda sin verificar, así que el paso
   * siguiente es la verificación del correo y no el login.
   */
  function handleRegistered(
    email: string,
  ) {
    setPendingVerificationEmail(
      email,
    );

    setScreen(
      "verify-email",
    );
  }

  /** Vuelve al login y descarta el correo pendiente: ya cumplió su función. */
  function goToLogin() {
    setPendingVerificationEmail(
      "",
    );

    setScreen(
      "login",
    );
  }

  async function handleLogout() {
    await logoutOnServer();

    clearSession();

    setScreen("welcome");
  }

  function handleOpenGroup(
    groupId: string,
  ) {
    setSelectedGroupId(
      groupId,
    );

    setScreen(
      "community-group",
    );
  }

  function handleCreatePost() {
    setScreen(
      "community-create",
    );
  }

  function handleOpenPost(
    postId: string,
  ) {
    setSelectedPostId(
      postId,
    );

    setScreen(
      "community-post",
    );
  }

  if (
    screen === "splash"
  ) {
    return (
      <SplashScreen />
    );
  }

  if (
    screen === "welcome"
  ) {
    return (
      <WelcomeScreen
        onLogin={() =>
          setScreen(
            "login",
          )
        }
        onRegister={() =>
          setScreen(
            "register",
          )
        }
      />
    );
  }

  if (
    screen === "login"
  ) {
    return (
      <LoginScreen
        onBack={() =>
          setScreen(
            "welcome",
          )
        }
        onSubmit={() =>
          setScreen(
            "home",
          )
        }
        onRegister={() =>
          setScreen(
            "register",
          )
        }
      />
    );
  }

  if (
    screen === "register"
  ) {
    return (
      <RegisterScreen
        onBack={() =>
          setScreen(
            "welcome",
          )
        }
        onLogin={() =>
          setScreen(
            "login",
          )
        }
        onRegistered={
          handleRegistered
        }
      />
    );
  }

  if (
    screen ===
    "verify-email"
  ) {
    return (
      <EmailVerificationScreen
        email={
          pendingVerificationEmail
        }
        onVerified={
          goToLogin
        }
        onBack={
          goToLogin
        }
      />
    );
  }

  if (
    screen ===
    "community"
  ) {
    return (
      <CommunityScreen
        onNavigate={
          handleNavigation
        }
        onOpenGroup={
          handleOpenGroup
        }
        onCreatePost={
          handleCreatePost
        }
        onOpenPost={
          handleOpenPost
        }
      />
    );
  }

  if (
    screen ===
    "community-group"
  ) {
    return (
      <CommunityGroupScreen
        groupId={
          selectedGroupId
        }
        onBack={() =>
          setScreen(
            "community",
          )
        }
        onCreatePost={
          handleCreatePost
        }
        onOpenPost={
          handleOpenPost
        }
      />
    );
  }

  if (
    screen ===
    "community-create"
  ) {
    return (
      <CreateCommunityPostScreen
        onBack={() =>
          setScreen(
            "community",
          )
        }
        onPublish={(
          post,
        ) => {
          console.info(
            "Nueva publicación:",
            post,
          );

          setScreen(
            "community",
          );
        }}
      />
    );
  }

  if (
    screen ===
    "community-post"
  ) {
    return (
      <CommunityPostDetailScreen
        onBack={() =>
          setScreen(
            "community",
          )
        }
      />
    );
  }

  if (screen === "map") {
    return (
      <MapScreen
        restaurants={
          restaurants
        }
        onOpen={
          openRestaurant
        }
        onNavigate={
          handleNavigation
        }
      />
    );
  }

  const detailRestaurant =
    openedRestaurant
      ? restaurants.find(
          (item) =>
            item.id ===
            openedRestaurant.id,
        )
      : undefined;

  if (
    screen === "restaurant" &&
    detailRestaurant
  ) {
    return (
      <RestaurantDetailScreen
        restaurant={
          detailRestaurant
        }
        onBack={() =>
          setScreen(
            openedRestaurant?.from ??
              "home",
          )
        }
        onNavigate={
          handleNavigation
        }
      />
    );
  }

  if (screen === "expo") {
    return (
      <ExpoScreen
        onBack={() =>
          setScreen(
            returnTo.expo ?? "home",
          )
        }
        onNavigate={
          handleNavigation
        }
      />
    );
  }

  if (screen === "plans") {
    return (
      <PlansScreen
        onBack={() =>
          setScreen(
            returnTo.plans ??
              "profile",
          )
        }
        onNavigate={
          handleNavigation
        }
        onChoose={(plan) => {
          setSelectedPlan(plan);
          setReturnTo((current) => ({
            ...current,
            "add-restaurant":
              "plans",
          }));
          setScreen(
            "add-restaurant",
          );
        }}
      />
    );
  }

  if (
    screen ===
    "add-restaurant"
  ) {
    return (
      <AddRestaurantScreen
        initialPlan={
          selectedPlan
        }
        onBack={() =>
          setScreen(
            returnTo[
              "add-restaurant"
            ] ?? "profile",
          )
        }
        onNavigate={
          handleNavigation
        }
      />
    );
  }

  if (screen === "restaurants") {
    return (
      <RestaurantListScreen
        restaurants={
          restaurants
        }
        initialFilter={
          listFilter
        }
        onBack={() =>
          setScreen("home")
        }
        onNavigate={
          handleNavigation
        }
        onOpen={
          openRestaurant
        }
      />
    );
  }

  if (screen === "favorites") {
    return (
      <FavoritesScreen
        restaurants={
          restaurants
        }
        onOpen={
          openRestaurant
        }
        onNavigate={
          handleNavigation
        }
      />
    );
  }

  if (screen === "support") {
    return (
      <SupportScreen
        onNavigate={
          handleNavigation
        }
      />
    );
  }

  if (screen === "profile") {
    return (
      <ProfileScreen
        onBack={() =>
          setScreen("home")
        }
        onNavigate={
          handleNavigation
        }
        onLogout={() => {
          void handleLogout();
        }}
      />
    );
  }

  return (
    <HomeScreen
      user={user}
      profile={
        mockProfile
      }
      restaurants={
        restaurants
      }
      onCategory={
        openRestaurantList
      }
      onOpen={
        openRestaurant
      }
      onMap={() =>
        setScreen("map")
      }
      onFavorites={() =>
        setScreen("favorites")
      }
      onRecommend={() =>
        openRestaurantList(
          FOR_YOU,
        )
      }
      onNavigate={
        handleNavigation
      }
      onLogout={() => {
        void handleLogout();
      }}
    />
  );
}

export default App;