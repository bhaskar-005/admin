"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * A boolean persisted in localStorage, read without a sync setState in an effect.
 *
 * `useSyncExternalStore` is the right tool: it gives a server snapshot for SSR, subscribes
 * to changes (including from another tab), and never needs a mount flag.
 */

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useLocalFlag(key: string, serverValue = false) {
  const value = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key) === "1",
    () => serverValue,
  );

  const setValue = useCallback(
    (next: boolean) => {
      localStorage.setItem(key, next ? "1" : "0");
      emit();
    },
    [key],
  );

  return [value, setValue] as const;
}
