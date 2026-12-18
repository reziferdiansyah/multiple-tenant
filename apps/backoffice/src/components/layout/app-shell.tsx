"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/components/ui/cn";
import { Icon } from "@/components/ui/icon";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useToast } from "@/components/ui/toast";
import { useDismiss } from "@/components/ui/use-dismiss";
import { adminNavigation, pathAfterTenantSwitch, visibleTenantNavigation, type NavGroup } from "@/lib/navigation";
import { initialsOf } from "@/lib/format";
import { useSession } from "@/lib/session";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  // Tutup drawer setiap kali halaman berganti.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMobileOpen(false);
  }, [pathname]);

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-64 shrink-0 border-r border-line bg-surface lg:block">
        <div className="sticky top-0 h-screen">
          <Sidebar />
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Tutup menu" className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative h-full w-72 max-w-[85%] border-r border-line bg-surface shadow-[var(--shadow-overlay)]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup menu"
              className="absolute right-2 top-2 grid h-10 w-10 place-items-center rounded-md text-ink-muted hover:bg-panel"
            >
              <Icon name="close" className="h-5 w-5" />
            </button>
            <Sidebar />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMenu={() => setMobileOpen(true)} />
        <main className="w-full flex-1 px-4 pb-16 pt-5 sm:px-6 lg:pt-6">{children}</main>
      </div>
    </div>
  );
}

function Sidebar() {
  const { me, can, hasModule, context } = useSession();
  const pathname = usePathname();
  const groups = context ? visibleTenantNavigation(can, hasModule) : [];

  return (
    <div className="flex h-full flex-col">
      <Link href="/dashboard" className="flex h-[var(--header-height)] shrink-0 items-center gap-3 border-b border-line px-4">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-xs font-bold text-on-accent shadow-[var(--shadow-raised)]">
          IW
        </span>
        <span className="leading-tight">
          <span className="block text-[15px] font-bold text-ink">InovasiWeb Hub</span>
          <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">Backoffice</span>
        </span>
      </Link>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Menu utama">
        {groups.map((group) => (
          <NavSection key={group.title} group={group} pathname={pathname} />
        ))}
        {me?.user.is_super_admin && <NavSection group={adminNavigation} pathname={pathname} />}
        {groups.length === 0 && !me?.user.is_super_admin && <p className="px-3 text-sm text-ink-muted">Pilih usaha di bagian atas untuk melihat menu.</p>}
      </nav>

      <p className="border-t border-line px-5 py-3 text-[11px] text-ink-faint">One platform • multiple businesses</p>
    </div>
  );
}

function NavSection({ group, pathname }: { group: NavGroup; pathname: string }) {
  return (
    <div className="mb-6 last:mb-0">
      <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">{group.title}</p>
      <ul className="space-y-0.5">
        {group.items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-9 items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-150 max-lg:min-h-11",
                  active ? "bg-brand-50 font-medium text-brand-600" : "text-ink hover:bg-panel",
                )}
              >
                <Icon name={item.icon} className={cn("h-4 w-4", active ? "text-brand-600" : "text-ink-muted")} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Header({ onOpenMenu }: { onOpenMenu: () => void }) {
  return (
    <header className="sticky top-0 z-30 flex h-[var(--header-height)] items-center gap-2.5 border-b border-line bg-surface/90 px-4 backdrop-blur-md sm:px-6">
      <button
        type="button"
        className={cn(boxed, "grid h-10 w-10 shrink-0 place-items-center text-ink-muted lg:hidden")}
        onClick={onOpenMenu}
        aria-label="Buka menu"
      >
        <Icon name="menu" className="h-5 w-5" />
      </button>
      <TenantSwitcher />
      <div className="ml-auto flex shrink-0 items-center gap-2 pl-2">
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}

/** Gaya kontrol header seperti referensi: kotak berborder dengan bayangan tipis. */
const boxed = "rounded-xl border border-line bg-surface shadow-[var(--shadow-raised)] transition-colors hover:border-brand-500/30 hover:bg-brand-50/40";

/**
 * Pemilih usaha aktif di ujung kiri header, berbentuk kotak pencarian.
 * Klik atau Ctrl/⌘ K membuka daftar usaha yang bisa dicari dan dipilih dengan keyboard.
 */
function TenantSwitcher() {
  const { me, tenantId, context, selectTenant } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);
  useDismiss(ref, open, close);

  const canSwitch = !!me && (me.tenants.length > 1 || me.user.is_super_admin);

  useEffect(() => {
    if (!canSwitch) return;
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setHighlight(0);
        setOpen((o) => !o);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [canSwitch]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  if (!me) return null;

  const active = me.tenants.find((t) => t.id === tenantId);
  const name = context?.tenant.name ?? active?.name;
  const q = query.trim().toLowerCase();
  const results = q ? me.tenants.filter((t) => t.name.toLowerCase().includes(q) || t.slug.includes(q)) : me.tenants;

  /** Pindah usaha tanpa meninggalkan halaman: data halaman dimuat ulang untuk usaha baru. */
  function choose(id: number) {
    close();
    if (id === tenantId) return;
    selectTenant(id);
    const target = pathAfterTenantSwitch(pathname);
    if (target !== pathname) router.replace(target);
    const next = me?.tenants.find((t) => t.id === id);
    if (next) toast.info(`Sekarang membuka ${next.name}`);
  }

  const triggerInner = (
    <>
      <span
        className={cn(
          "grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[11px] font-bold",
          name ? "bg-gradient-to-br from-brand-500 to-brand-700 text-on-accent" : "bg-panel text-ink-faint",
        )}
        aria-hidden
      >
        {name ? initialsOf(name) : <Icon name="building" className="h-4 w-4" />}
      </span>
      <span className={cn("min-w-0 flex-1 truncate text-sm font-semibold", name ? "text-ink" : "text-ink-muted")}>{name ?? "Pilih usaha"}</span>
    </>
  );

  // Hanya satu usaha: cukup label, bukan kontrol.
  if (!canSwitch) {
    return <div className="flex min-w-0 max-w-xs flex-1 items-center gap-2.5 px-1">{triggerInner}</div>;
  }

  return (
    <div ref={ref} className="relative min-w-0 max-w-sm flex-1">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Usaha aktif: ${name ?? "belum dipilih"}. Ganti usaha`}
        onClick={() => {
          setHighlight(0);
          setOpen((o) => !o);
        }}
        className={cn(
          boxed,
          "flex h-10 w-full cursor-pointer items-center gap-2.5 pl-1.5 pr-2.5 text-left max-sm:h-11",
          open && "border-brand-500/40 ring-3 ring-brand-100",
        )}
      >
        {triggerInner}
        <kbd className="hidden shrink-0 rounded-md border border-line bg-canvas px-1.5 py-0.5 font-sans text-[10px] font-semibold text-ink-faint xl:inline">
          Ctrl K
        </kbd>
        <Icon name="chevronDown" className={cn("h-4 w-4 shrink-0 text-ink-faint transition-transform duration-150", open && "rotate-180")} />
      </button>

      {open && (
        <div className="fixed inset-x-3 top-[calc(var(--header-height)-0.25rem)] z-50 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-overlay)] sm:absolute sm:inset-x-auto sm:left-0 sm:top-full sm:mt-2 sm:w-[24rem]">
          <div className="p-2.5">
            <label className="relative block">
              <span className="sr-only">Cari usaha</span>
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
              <input
                ref={inputRef}
                role="combobox"
                aria-expanded
                aria-controls="tenant-options"
                aria-activedescendant={results[highlight] ? `tenant-option-${results[highlight].id}` : undefined}
                placeholder="Cari nama usaha…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlight(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setHighlight((h) => Math.min(h + 1, results.length - 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setHighlight((h) => Math.max(h - 1, 0));
                  } else if (e.key === "Enter" && results[highlight]) {
                    e.preventDefault();
                    choose(results[highlight].id);
                  }
                }}
                className="h-10 w-full rounded-lg border border-line bg-canvas pl-9 pr-3 text-sm text-ink placeholder:text-ink-faint focus:border-brand-500 focus:bg-surface focus:outline-none focus:ring-3 focus:ring-brand-100 max-sm:h-11"
              />
            </label>
          </div>

          <p className="px-4 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
            {q ? `Hasil (${results.length})` : `Usaha Anda (${me.tenants.length})`}
          </p>

          {results.length === 0 ? (
            <p className="px-4 pb-6 pt-3 text-center text-sm text-ink-muted">
              {me.tenants.length === 0 ? "Belum ada usaha." : <>Tidak ada usaha dengan nama “{query}”.</>}
            </p>
          ) : (
            <ul id="tenant-options" role="listbox" aria-label="Daftar usaha" className="max-h-[min(20rem,60vh)] overflow-y-auto px-1.5 pb-1.5">
              {results.map((tenant, index) => {
                const selected = tenant.id === tenantId;
                return (
                  <li
                    key={tenant.id}
                    id={`tenant-option-${tenant.id}`}
                    role="option"
                    aria-selected={selected}
                    onPointerMove={() => setHighlight(index)}
                    onClick={() => choose(tenant.id)}
                    className={cn(
                      "flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2",
                      index === highlight && "bg-panel",
                      selected && "bg-brand-50",
                    )}
                  >
                    <span
                      className={cn(
                        "grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[11px] font-bold",
                        selected ? "bg-gradient-to-br from-brand-500 to-brand-700 text-on-accent" : "bg-panel text-ink-muted",
                      )}
                    >
                      {initialsOf(tenant.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate text-sm font-medium", selected ? "text-brand-700" : "text-ink")}>{tenant.name}</span>
                      <span className="block truncate text-xs text-ink-muted">
                        {tenant.status === "suspended" ? (
                          <span className="text-danger-600">Dinonaktifkan</span>
                        ) : selected ? (
                          "Sedang dibuka"
                        ) : tenant.roles.length ? (
                          `Peran: ${tenant.roles.join(", ")}`
                        ) : (
                          "Akses Super Admin"
                        )}
                      </span>
                    </span>
                    {selected && <Icon name="check" className="h-4 w-4 shrink-0 text-brand-600" />}
                  </li>
                );
              })}
            </ul>
          )}

          <div
            className={cn(
              "items-center justify-between gap-3 border-t border-line bg-canvas px-4 py-2.5 text-xs text-ink-faint",
              me.user.is_super_admin ? "flex" : "hidden sm:flex",
            )}
          >
            <span className="hidden sm:inline">
              <kbd className="font-sans font-semibold">↑↓</kbd> pilih · <kbd className="font-sans font-semibold">Enter</kbd> buka ·{" "}
              <kbd className="font-sans font-semibold">Esc</kbd> tutup
            </span>
            {me.user.is_super_admin && (
              <Link href="/admin/tenants" onClick={close} className="ml-auto inline-flex min-h-8 items-center gap-1 font-medium text-brand-600 hover:underline">
                Kelola daftar usaha
                <Icon name="arrowUpRight" className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { me, tenantId, logout } = useSession();
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  if (!me) return null;

  const roleText = me.user.is_super_admin ? "Super Admin" : me.tenants.find((t) => t.id === tenantId)?.roles.join(", ");
  const roleSubtitle = roleText && roleText !== me.user.name ? roleText : me.user.email;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menu akun"
        onClick={() => setOpen((o) => !o)}
        className={cn(boxed, "flex h-10 cursor-pointer items-center gap-2 px-1 sm:px-2")}
      >
        <span
          className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-500 to-teal-500 text-[11px] font-bold text-on-accent"
          aria-hidden
        >
          {initialsOf(me.user.name)}
        </span>
        <span className="hidden max-w-40 text-left leading-tight md:block">
          <span className="block truncate text-xs font-semibold text-ink">{me.user.name}</span>
          <span className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-ink-muted">
            {roleSubtitle !== me.user.email && <Icon name="shield" className="h-3 w-3 text-ink-faint" />}
            {roleSubtitle}
          </span>
        </span>
        <Icon name="chevronDown" className="hidden h-4 w-4 text-ink-faint md:block" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-overlay)]"
        >
          <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
            <span
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-teal-500 text-xs font-bold text-on-accent"
              aria-hidden
            >
              {initialsOf(me.user.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{me.user.name}</p>
              <p className="truncate text-xs text-ink-muted">{me.user.email}</p>
              {roleText && (
                <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-panel px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                  <Icon name="shield" className="h-3 w-3" />
                  {roleText}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={async () => {
              setOpen(false);
              await logout();
              toast.info("Anda sudah keluar", "Sampai jumpa lagi.");
              router.replace("/login");
            }}
            className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 px-4 text-left text-sm font-medium text-danger-600 hover:bg-danger-50"
          >
            <Icon name="logout" className="h-4 w-4" />
            Keluar dari akun
          </button>
        </div>
      )}
    </div>
  );
}
