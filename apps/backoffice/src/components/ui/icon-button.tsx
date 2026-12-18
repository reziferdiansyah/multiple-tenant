"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "./cn";
import { Spinner } from "./feedback";
import { Icon, type IconName } from "./icon";

type Tone = "neutral" | "danger" | "success" | "brand";

/** Ikon selalu abu saat diam; warna hanya muncul tipis saat disorot (merah untuk aksi berisiko). */
const tones: Record<Tone, string> = {
  neutral: "hover:border-line hover:bg-panel hover:text-ink",
  brand: "hover:border-line hover:bg-panel hover:text-ink",
  danger: "hover:border-danger-600/20 hover:bg-danger-50 hover:text-danger-600",
  success: "hover:border-line hover:bg-panel hover:text-ink",
};

type Props = {
  icon: IconName;
  /** Nama aksi; dipakai untuk tooltip dan label pembaca layar. */
  label: string;
  tone?: Tone;
  href?: string;
  onClick?: () => void;
  loading?: boolean;
  disabled?: boolean;
};

/**
 * Tombol aksi ikon dengan tooltip (hover dan fokus keyboard).
 * Tooltip memakai posisi fixed agar tidak terpotong oleh tabel yang bisa digeser.
 */
export function IconButton({ icon, label, tone = "neutral", href, onClick, loading, disabled }: Props) {
  const id = useId();
  const [anchor, setAnchor] = useState<DOMRect | null>(null);

  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = (el: HTMLElement) => setAnchor(el.getBoundingClientRect());
  const hide = () => setAnchor(null);

  // Tooltip berposisi fixed: sembunyikan saat halaman/tabel digeser.
  useEffect(() => {
    if (!anchor) return;
    const onScroll = () => setAnchor(null);
    window.addEventListener("scroll", onScroll, true);
    return () => window.removeEventListener("scroll", onScroll, true);
  }, [anchor]);

  const className = cn(
    "grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-transparent text-ink-muted transition-colors duration-150 max-sm:h-10 max-sm:w-10",
    "disabled:cursor-not-allowed disabled:opacity-50",
    tones[tone],
  );
  const shared = {
    "aria-label": label,
    "aria-describedby": anchor ? id : undefined,
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => e.pointerType === "mouse" && show(e.currentTarget),
    onPointerLeave: hide,
    onFocus: (e: React.FocusEvent<HTMLElement>) => e.currentTarget.matches(":focus-visible") && show(e.currentTarget),
    onBlur: hide,
    // Layar sentuh: tekan agak lama untuk melihat nama aksi.
    onTouchStart: (e: React.TouchEvent<HTMLElement>) => {
      const el = e.currentTarget;
      pressTimer.current = setTimeout(() => {
        show(el);
        setTimeout(hide, 1800);
      }, 450);
    },
    onTouchEnd: () => pressTimer.current && clearTimeout(pressTimer.current),
    onContextMenu: (e: React.MouseEvent) => anchor && e.preventDefault(),
    className,
  };
  const content = loading ? <Spinner className="h-4 w-4" /> : <Icon name={icon} className="h-4 w-4" />;

  // Jaga tooltip tetap di dalam layar.
  const halfWidth = label.length * 3.8 + 14;
  const left = anchor ? Math.min(Math.max(anchor.left + anchor.width / 2, halfWidth + 8), window.innerWidth - halfWidth - 8) : 0;

  return (
    <>
      {href && /^https?:\/\//.test(href) ? (
        // Tautan keluar (contoh: WhatsApp) dibuka di tab baru.
        <a href={href} target="_blank" rel="noopener noreferrer" {...shared}>
          {content}
        </a>
      ) : href ? (
        <Link href={href} {...shared}>
          {content}
        </Link>
      ) : (
        <button type="button" onClick={onClick} disabled={disabled || loading} {...shared}>
          {content}
        </button>
      )}
      {anchor && (
        <span
          id={id}
          role="tooltip"
          style={{ top: anchor.top - 10, left }}
          className="pointer-events-none fixed z-[60] -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-[13px] font-medium leading-none text-canvas shadow-[var(--shadow-overlay)]"
        >
          {label}
          <span
            aria-hidden
            style={{ left: `calc(50% + ${anchor.left + anchor.width / 2 - left}px)` }}
            className="absolute top-full h-2 w-2 -translate-x-1/2 -translate-y-1 rotate-45 rounded-[1px] bg-ink"
          />
        </span>
      )}
    </>
  );
}
