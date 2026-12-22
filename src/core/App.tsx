import { useEffect, useState } from "react";

import {
  loadSession,
  onSessionEnded,
  signOut,
  type SessionEndReason,
} from "@/core/auth/authSession";

import { HomeScreen } from "@/features/home";

import { mockProfile } from "@/features/home/data/home.mock";

import { FavoritesScreen } from "@/features/Favoritos/FavoritesScreen";

import { MapScreen } from "@/features/map/MapScreen";

import { RestaurantListScreen } from "@/features/home/RestaurantListScreen";

import { RestaurantDetailScreen } from "@/features/restaurants/RestaurantDetailScreen";

import { ExpoScreen } from "@/features/expo/ExpoScreen";

import { PlansScreen } from "@/features/planes/PlansScreen";

import type { PlanId } from "@/features/planes/plans.data";

import { AddRestaurantScreen } from "@/features/addRestaurant/AddRestaurantScreen";

import type { Restaurant } from "@/features/home/domain/home.types";

import {
  forAccount,
  forgetScroll,
  initialListNav,
  withMore,
  withQuery,
  withSelected,
  type ListNav,
} from "@/features/home/domain/listNavigation";

import { SupportScreen } from "@/features/Soporte/SupportScreen";

import { ProfileScreen } from "@/features/Perfil/ProfileScreen";

import { restoreSession } from "@/features/Login/services/auth.api";


import { CommunityScreen } from "../features/Comunidad/CommunityScreen";

import { CommunityGroupScreen } from "../features/Comunidad/CommunityGroupScreen";

import { CommunityPostDetailScreen } from "../features/Comunidad/CommunityPostDetailScreen";

import { CreateCommunityPostScreen } from "../features/Comunidad/CreateCommunityPostScreen";

import { EmailVerificationScreen } from "../features/Login/EmailVerificationScreen";

import { LoginScreen } from "../features/Login/LoginScreen";

import { PasswordResetScreen } from "../features/Login/PasswordResetScreen";

import { PASSWORD_RESET_SUCCESS_NOTICE } from "../features/Login/services/passwordReset.api";

import { RegisterScreen } from "../features/Login/RegisterScreen";

import { SplashScreen } from "../features/Login/SplashScreen";

import { WelcomeScreen } from "../features/Login/WelcomeScreen";

type Screen =
  | "splash"
  | "welcome"
  | "login"
  | "register"
  | "verify-email"
  | "forgot-password"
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

/** Pantallas que no requieren sesión: un fin de sesión no debe moverlas. */
const PUBLIC_SCREENS: readonly Screen[] = [
  "splash",
  "welcome",
  "login",
  "register",
  "verify-email",
  "forgot-password",
];

function App() {
  const [screen, setScreen] =
    useState<Screen>("splash");

  /**
   * Estado de navegación del listado (restricciones marcadas en Home, texto del
   * buscador y cantidad cargada). Vive aquí para conservarse al abrir un
   * detalle o volver a Home; solo se reinicia al limpiar los criterios, al
   * cerrar sesión o al cambiar de cuenta. No toca las restricciones guardadas.
   */
  const [
    storedListNav,
    setStoredListNav,
  ] = useState(
    initialListNav,
  );

  const currentUserId =
    loadSession()?.user
      .userId ?? "";

  const listNav =
    forAccount(
      storedListNav,
      currentUserId,
    );

  /** Cambia criterios o paginación; los criterios nuevos descartan el scroll guardado. */
  function updateListNav(
    change: (
      state: ListNav,
    ) => ListNav,
    criteria = false,
  ) {
    if (criteria) {
      forgetScroll();
    }

    setStoredListNav(
      (current) =>
        change(
          forAccount(
            current,
            currentUserId,
          ),
        ),
    );
  }

  function resetListNav() {
    forgetScroll();

    setStoredListNav(
      initialListNav(),
    );
  }

  const [
    openedRestaurant,
    setOpenedRestaurant,
  ] = useState<{
    id: string;
    slug: string | null;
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

  /** `slug` solo existe para establecimientos reales; sin él el detalle no tiene qué consultar. */
  function openRestaurant(
    id: string,
    slug: string | null = null,
  ) {
    setOpenedRestaurant({
      id,
      slug,
      from: screen,
    });
    setScreen("restaurant");
  }

  /** Abre el detalle real de un establecimiento del listado (id y slug del backend). */
  function openEstablishment(
    restaurant: Restaurant,
  ) {
    openRestaurant(
      restaurant.id,
      restaurant.slug ||
        null,
    );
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

  const [
    loginNotice,
    setLoginNotice,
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

  /**
   * Arranque: el splash dura al menos 2 s y, en paralelo, se resuelve la
   * sesión guardada. No se muestra ninguna pantalla protegida hasta tener el
   * resultado.
   * - sin sesión → welcome
   * - sesión válida, o que no se pudo verificar por un fallo transitorio → home
   * - sesión que ya no es válida → login
   */
  useEffect(() => {
    if (
      screen !== "splash"
    ) {
      return;
    }

    let cancelled = false;

    const minimumSplash =
      new Promise<void>(
        (resolve) => {
          window.setTimeout(
            resolve,
            2000,
          );
        },
      );

    void Promise.all([
      minimumSplash,
      restoreSession(),
    ]).then(([, result]) => {
      if (cancelled) {
        return;
      }

      setScreen(
        result === "none"
          ? "welcome"
          : result === "ended"
            ? "login"
            : "home",
      );
    });

    return () => {
      cancelled = true;
    };
  }, [screen]);

  /**
   * Sesión terminada desde cualquier punto (renovación rechazada, 401 tras
   * renovar, logout en otra pestaña, y más adelante cambio de contraseña o de
   * correo). Solo se navega si la persona está en una pantalla protegida; el
   * splash decide su destino por su cuenta.
   */
  useEffect(
    () =>
      onSessionEnded(
        (reason: SessionEndReason) => {
          setPendingVerificationEmail(
            "",
          );

          resetListNav();

          setScreen(
            (current) =>
              PUBLIC_SCREENS.includes(
                current,
              )
                ? current
                : reason ===
                      "logout" ||
                    reason ===
                      "remote"
                  ? "welcome"
                  : "login",
          );
        },
      ),
    [],
  );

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

  /**
   * Lleva al login con un aviso (p. ej. tras cambiar la contraseña o el
   * correo). El aviso solo vive en memoria y se descarta al salir del login.
   */
  function goToLoginWithNotice(
    notice: string,
  ) {
    setLoginNotice(
      notice,
    );

    setScreen(
      "login",
    );
  }

  /** Vuelve al login y descarta el correo pendiente: ya cumplió su función. */
  function goToLogin() {
    setPendingVerificationEmail(
      "",
    );

    setLoginNotice(
      "",
    );

    setScreen(
      "login",
    );
  }

  /**
   * La sesión local desaparece al instante; la revocación del refresh token en
   * el backend sigue en segundo plano y no bloquea la navegación.
   */
  function handleLogout() {
    void signOut();

    resetListNav();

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
    function leaveLogin(
      destination: Screen,
    ) {
      setLoginNotice(
        "",
      );

      setScreen(
        destination,
      );
    }

    return (
      <LoginScreen
        notice={
          loginNotice
        }
        onBack={() =>
          leaveLogin(
            "welcome",
          )
        }
        onSubmit={() =>
          leaveLogin(
            "home",
          )
        }
        onRegister={() =>
          leaveLogin(
            "register",
          )
        }
        onForgotPassword={() =>
          leaveLogin(
            "forgot-password",
          )
        }
      />
    );
  }

  if (
    screen ===
    "forgot-password"
  ) {
    return (
      <PasswordResetScreen
        onBack={
          goToLogin
        }
        onReset={() =>
          goToLoginWithNotice(
            PASSWORD_RESET_SUCCESS_NOTICE,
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
        selectedRestrictions={
          listNav.selected
        }
        onSelectedRestrictionsChange={(
          selected,
        ) =>
          updateListNav(
            (state) =>
              withSelected(
                state,
                selected,
              ),
            true,
          )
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

  if (
    screen === "restaurant" &&
    openedRestaurant
  ) {
    return (
      <RestaurantDetailScreen
        slug={
          openedRestaurant.slug
        }
        onBack={() =>
          setScreen(
            openedRestaurant.from,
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
        ownerId={
          currentUserId
        }
        selected={
          listNav.selected
        }
        query={
          listNav.query
        }
        visible={
          listNav.visible
        }
        onQueryChange={(
          query,
        ) =>
          updateListNav(
            (state) =>
              withQuery(
                state,
                query,
              ),
            true,
          )
        }
        onLoadMore={() =>
          updateListNav(
            withMore,
          )
        }
        onBack={() =>
          setScreen("home")
        }
        onNavigate={
          handleNavigation
        }
        onOpen={
          openEstablishment
        }
      />
    );
  }

  if (screen === "favorites") {
    return (
      <FavoritesScreen
        onOpen={
          openEstablishment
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
        onSecurityChanged={
          goToLoginWithNotice
        }
      />
    );
  }

  return (
    <HomeScreen
      user={user}
      profile={
        mockProfile
      }
      onOpen={
        openEstablishment
      }
      onMap={() =>
        setScreen("map")
      }
      onFavorites={() =>
        setScreen("favorites")
      }
      selectedRestrictions={
        listNav.selected
      }
      onSelectedRestrictionsChange={(
        selected,
      ) =>
        updateListNav(
          (state) =>
            withSelected(
              state,
              selected,
            ),
          true,
        )
      }
      onRecommend={() =>
        setScreen(
          "restaurants",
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