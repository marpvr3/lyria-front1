import {
  Bell,
  UserRound,
} from "lucide-react";

import type {
  Profile,
  User,
} from "../domain/home.types";

interface HomeHeaderProps {
  user: User | null;

  profile: Profile | null;

  onMap: () => void;

  onOpenNotifications: () => void;

  onNavigate: (
    screen: string,
  ) => void;
}

function fullName(user: User | null): string {
  return user?.nombre.trim() ?? "";
}

export function HomeHeader({
  user,
  onOpenNotifications,
  onNavigate,
}: HomeHeaderProps) {
  const name = fullName(user);

  return (
    <header>
      <div className="flex items-center justify-between gap-4">
        <h1 className="min-w-0 flex-1 text-[24px] font-black leading-[1.15] tracking-[-0.02em] text-white [overflow-wrap:anywhere]">
          {name ? (
            <>
              Hola,
              <span className="block">{name}</span>
            </>
          ) : (
            "Hola"
          )}
        </h1>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onNavigate(
                "profile",
              )
            }
            aria-label="Abrir perfil"
            className="
              grid
              h-[38px]
              w-[38px]
              place-items-center
              rounded-full
              bg-white
              text-sage
              shadow-[0_7px_16px_rgba(57,64,50,0.10)]
              transition
              duration-200
              hover:scale-[1.03]
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-white
            "
          >
            <UserRound
              size={17}
              strokeWidth={1.9}
            />
          </button>

          <button
            type="button"
            onClick={
              onOpenNotifications
            }
            aria-label="Abrir notificaciones"
            className="
              grid
              h-[38px]
              w-[38px]
              place-items-center
              rounded-full
              bg-leaf
              text-white
              shadow-[0_7px_16px_rgba(108,118,93,0.16)]
              transition
              duration-200
              hover:scale-[1.03]
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-white
            "
          >
            <Bell
              size={17}
              strokeWidth={1.9}
            />
          </button>
        </div>
      </div>
    </header>
  );
}