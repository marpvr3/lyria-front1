
import { useCallback, useSyncExternalStore } from "react";

import { loadSession } from "@/core/auth/authSession";

const KEY_PREFIX = "lyria.favorites.";
const EMPTY: readonly string[] = [];

const listeners = new Set<() => void>();
let cacheKey = "";
let cacheValue: readonly string[] = EMPTY;

function storageKey(): string {
  return `${KEY_PREFIX}${loadSession()?.user.userId ?? "anonimo"}`;
}

function read(): readonly string[] {
  const key = storageKey();
  if (key === cacheKey) return cacheValue;

  let value: readonly string[] = EMPTY;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    if (Array.isArray(parsed)) {
      value = parsed.filter((item): item is string => typeof item === "string");
    }
  } catch {
    value = EMPTY;
  }

  cacheKey = key;
  cacheValue = value;
  return value;
}

function write(ids: readonly string[]): void {
  const key = storageKey();
  cacheKey = key;
  cacheValue = ids;

  try {
    window.localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    cacheValue = ids;
  }

  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useFavorites() {
  const ids = useSyncExternalStore(subscribe, read, read);

  const isFavorite = useCallback((id: string) => ids.includes(id), [ids]);

  const toggleFavorite = useCallback((id: string) => {
    const current = read();
    write(current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }, []);

  return { favoriteIds: ids, isFavorite, toggleFavorite };
}
