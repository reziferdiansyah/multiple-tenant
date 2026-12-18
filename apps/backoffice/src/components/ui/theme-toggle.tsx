"use client";

import { useTheme } from "@/lib/theme";
import { cn } from "./cn";
import { Icon } from "./icon";

/** Tombol ganti tema gelap/terang. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const label = theme === "dark" ? "Ganti ke tema terang" : "Ganti ke tema gelap";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={cn(
        "grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-line bg-surface text-ink-muted shadow-[var(--shadow-raised)] transition-colors hover:bg-panel hover:text-ink",
        className,
      )}
    >
      <Icon name={theme === "dark" ? "sun" : "moon"} className="h-[18px] w-[18px]" />
    </button>
  );
}
