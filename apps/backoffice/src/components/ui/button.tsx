import Link from "next/link";
import { cn } from "./cn";
import { Spinner } from "./feedback";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "dangerGhost";
type Size = "sm" | "md";

const variants: Record<Variant, string> = {
  primary: "bg-brand-600 text-on-accent shadow-[var(--shadow-raised)] hover:bg-brand-700",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-panel",
  ghost: "text-ink-muted hover:bg-panel hover:text-ink",
  danger: "bg-danger-600 text-on-accent hover:bg-danger-700",
  /** Aksi berisiko sekunder (Keluarkan, Hapus, Cabut) tanpa bobot tombol penuh. */
  dangerGhost: "text-danger-600 hover:bg-danger-50",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-sm gap-1.5 max-sm:h-10",
  md: "h-9 px-3.5 text-sm gap-2 max-sm:h-11",
};

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
};

const base =
  "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-[var(--radius-control)] font-medium transition-colors duration-150";

export function Button({ variant = "primary", size = "md", loading, disabled, className, children, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(base, "disabled:cursor-not-allowed disabled:opacity-55", variants[variant], sizes[size], className)}
      {...props}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}

/** Tautan navigasi yang tampil seperti tombol (bukan <button> di dalam <a>). */
export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: React.ReactNode;
}) {
  const classes = cn(base, variants[variant], sizes[size], className);
  // Tautan keluar (contoh: WhatsApp) dibuka di tab baru.
  if (/^https?:\/\//.test(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      {children}
    </Link>
  );
}
