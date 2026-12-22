import { Heart, MapPin, Search } from "lucide-react";
import { useMemo, useState } from "react";

import nutria from "@/assets/nutria.png";
import type { Restaurant } from "@/features/home/domain/home.types";
import { useRestaurants } from "@/features/restaurants/hooks/useRestaurants";
import { RestaurantPhoto } from "@/features/restaurants/RestaurantPhoto";
import { AppShell } from "@/layouts/AppShell";

import { useFavorites } from "./favorites.store";

interface FavoritesScreenProps {
  onNavigate: (screen: string) => void;
  onOpen?: (restaurant: Restaurant) => void;
}

export function FavoritesScreen({ onNavigate, onOpen }: FavoritesScreenProps) {
  // Los favoritos viven en el almacenamiento local de la cuenta; los datos del local salen del listado real.
  const { restaurants, loading, error, reload } = useRestaurants();
  const { favoriteIds, toggleFavorite } = useFavorites();
  const [search, setSearch] = useState("");

  const favorites = useMemo(
    () => restaurants.filter((restaurant) => favoriteIds.includes(restaurant.id)),
    [restaurants, favoriteIds],
  );

  const visible = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("es");
    if (!term) return favorites;
    return favorites.filter((restaurant) =>
      `${restaurant.name} ${restaurant.diets.join(" ")}`.toLocaleLowerCase("es").includes(term),
    );
  }, [favorites, search]);

  return (
    <AppShell activeTab="favorites" onNavigate={onNavigate}>
      <main className="relative min-h-full bg-white text-[#394032]">
        <header className="bg-leaf px-6 pb-[62px] pt-9 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-[29px] font-extrabold tracking-[-0.04em]">Favoritos</h1>
              <p className="mt-0.5 text-[11px] font-semibold text-white/85">
                {favorites.length === 1
                  ? "1 lugar guardado"
                  : `${favorites.length} lugares guardados`}
              </p>
            </div>

            <span className="grid h-[50px] w-[50px] shrink-0 place-items-center rounded-full bg-white/20 text-white">
              <Heart size={21} strokeWidth={1.9} fill="currentColor" />
            </span>
          </div>
        </header>

        <section className="-mt-[31px] min-h-[680px] rounded-t-[38px] bg-white px-5 pb-24 pt-6">
          {favorites.length > 0 && (
            <div className="relative mb-5">
              <Search
                size={16}
                strokeWidth={1.9}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sage"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar en tus favoritos"
                className="h-[44px] w-full rounded-full bg-cream pl-11 pr-4 text-[12px] font-semibold text-sage outline-none ring-1 ring-sage/15 placeholder:text-sage/50 focus:ring-leaf"
              />
            </div>
          )}

          {loading && favorites.length === 0 && (
            <p className="rounded-[20px] bg-cream px-4 py-3 text-[11px] font-bold text-sage">
              Cargando tus favoritos…
            </p>
          )}

          {error && favorites.length === 0 && (
            <div role="alert" className="rounded-[20px] bg-cream px-4 py-3 text-[11px] font-bold text-sage">
              <p>No pudimos cargar tus favoritos.</p>
              <button
                type="button"
                onClick={reload}
                className="mt-2 h-[34px] rounded-full bg-white px-4 text-[11px] font-extrabold text-sage"
              >
                Reintentar
              </button>
            </div>
          )}

          {!loading && !error && favorites.length === 0 && (
            <div className="flex flex-col items-center px-4 pt-4 text-center">
              <img src={nutria} alt="" className="h-[190px] w-auto object-contain" />
              <h2 className="mt-3 text-[18px] font-extrabold tracking-[-0.02em]">
                Aún no tienes favoritos
              </h2>
              <p className="mt-1.5 max-w-[250px] text-[11.5px] leading-[1.55] text-[#394032]/60">
                Toca el corazón de un restaurante para guardarlo y encontrarlo rápido aquí.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("home")}
                className="mt-5 h-[44px] rounded-full bg-leaf px-6 text-[12px] font-extrabold text-white shadow-[0_8px_18px_rgba(163,177,83,0.28)] transition hover:scale-[1.02]"
              >
                Explorar restaurantes
              </button>
            </div>
          )}

          {favorites.length > 0 && visible.length === 0 && (
            <p className="rounded-[20px] bg-cream px-4 py-3 text-[11px] font-bold text-sage">
              Ningún favorito coincide con “{search}”.
            </p>
          )}

          <ul className="space-y-4">
            {visible.map((restaurant) => (
              <li key={restaurant.id}>
                <article className="overflow-hidden rounded-[25px] bg-white shadow-[0_7px_20px_rgba(57,64,50,0.06)] ring-1 ring-sage/15">
                  <button
                    type="button"
                    onClick={() => onOpen?.(restaurant)}
                    className="relative block aspect-[2/1] w-full overflow-hidden bg-cream"
                    aria-label={`Abrir ${restaurant.name}`}
                  >
                    <RestaurantPhoto
                      src={restaurant.photo}
                      iconSize={44}
                      className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-t from-[#394032]/30 to-transparent" />
                    {restaurant.isOpen === true && (
                      <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1.5 text-[9px] font-bold text-leaf backdrop-blur-sm">
                        Abierto ahora
                      </span>
                    )}
                  </button>

                  <div className="flex items-start gap-3 px-4 pb-4 pt-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-[14px] font-extrabold text-[#394032]">
                        {restaurant.name}
                      </h3>
                      {restaurant.description && (
                        <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-[1.5] text-[#394032]/60">
                          {restaurant.description}
                        </p>
                      )}
                      {restaurant.diets.length > 0 && (
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {restaurant.diets.map((diet) => (
                            <li
                              key={diet}
                              className="rounded-full border border-sage/15 px-2.5 py-1 text-[9px] font-bold text-sage"
                            >
                              {diet}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigate("map")}
                        aria-label={`Ver ${restaurant.name} en el mapa`}
                        className="grid h-9 w-9 place-items-center rounded-full bg-cream text-sage transition hover:scale-105"
                      >
                        <MapPin size={16} strokeWidth={1.9} />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(restaurant.id)}
                        aria-label={`Quitar ${restaurant.name} de favoritos`}
                        className="grid h-9 w-9 place-items-center rounded-full bg-rose text-white shadow-[0_6px_14px_rgba(235,181,178,0.35)] transition hover:scale-105"
                      >
                        <Heart size={16} strokeWidth={1.9} fill="currentColor" />
                      </button>
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </AppShell>
  );
}
