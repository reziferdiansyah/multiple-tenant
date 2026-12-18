import Link from "next/link";
import { Icon, type IconName } from "./icon";
import { cn } from "./cn";

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn("animate-spin", className ?? "h-5 w-5")} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function FullPageSpinner() {
  return (
    <div className="flex flex-1 items-center justify-center py-24 text-ink-muted" role="status" aria-label="Memuat">
      <Spinner className="h-6 w-6" />
    </div>
  );
}

type Tone = "info" | "success" | "warning" | "danger";

const tones: Record<Tone, string> = {
  info: "border-brand-100 bg-brand-50 text-brand-700",
  success: "border-success-600/20 bg-success-50 text-success-600",
  warning: "border-warning-600/20 bg-warning-50 text-warning-600",
  danger: "border-danger-600/20 bg-danger-50 text-danger-600",
};

export function Alert({ tone = "info", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("rounded-[var(--radius-control)] border px-3.5 py-2.5 text-sm", tones[tone], className)}>
      {children}
    </div>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "brand" | "success" | "warning" | "danger"; children: React.ReactNode }) {
  const styles = {
    neutral: "bg-panel text-ink-muted ring-line",
    brand: "bg-brand-50 text-brand-700 ring-brand-100",
    success: "bg-success-50 text-success-600 ring-success-600/20",
    warning: "bg-warning-50 text-warning-600 ring-warning-600/20",
    danger: "bg-danger-50 text-danger-600 ring-danger-600/20",
  }[tone];

  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", styles)}>{children}</span>;
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <p className="font-medium text-ink">{title}</p>
      {description && <p className="max-w-sm text-sm text-ink-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  badge,
  backHref,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  /** Status kecil di samping judul, misalnya Aktif. */
  badge?: React.ReactNode;
  /** Halaman induk; tampil sebagai tombol panah kecil di kiri judul. */
  backHref?: string;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        {backHref && (
          <Link
            href={backHref}
            aria-label="Kembali"
            className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink-muted shadow-[var(--shadow-raised)] transition-colors hover:border-brand-500/30 hover:text-ink max-sm:h-10 max-sm:w-10"
          >
            <Icon name="arrowLeft" className="h-4 w-4" />
          </Link>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-balance text-ink">{title}</h1>
            {badge}
          </div>
          {description && <p className="mt-0.5 max-w-[70ch] text-sm text-pretty text-ink-muted">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2 max-sm:[&>*]:flex-1">{actions}</div>}
    </div>
  );
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={cn("rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-raised)]", className)}>{children}</section>;
}

export function CardHeader({
  title,
  description,
  actions,
  icon,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  icon?: IconName;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div>
        <h2 className="flex items-center gap-2 font-semibold text-ink">
          {icon && <Icon name={icon} className="h-4 w-4 text-ink-muted" />}
          {title}
        </h2>
        {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
      </div>
      {actions}
    </div>
  );
}
