"use client";

import { useSyncExternalStore } from "react";

export type Theme = "dark" | "light";

const STORAGE_KEY = "theme";

/**
 * Dijalankan di <head> sebelum halaman tampil, supaya tidak berkedip.
 * Bawaan: gelap, kecuali pengguna pernah memilih terang.
 */
export const themeInitScript = `try{document.documentElement.dataset.theme=localStorage.getItem("${STORAGE_KEY}")==="light"?"light":"dark"}catch(e){document.documentElement.dataset.theme="dark"}`;

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const current = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, current, () => "dark" as Theme);

  function setTheme(next: Theme) {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Penyimpanan diblokir: tema tetap berlaku sampai halaman dimuat ulang.
    }
  }

  return { theme, setTheme, toggle: () => setTheme(theme === "dark" ? "light" : "dark") };
}
