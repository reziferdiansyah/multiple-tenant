"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "./cn";
import { Icon, type IconName } from "./icon";

type ToastTone = "success" | "error" | "info";
type ToastItem = { id: number; tone: ToastTone; title: string; description?: string };

type ToastApi = {
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const DURATION = 4000;

const tones: Record<ToastTone, { icon: IconName; iconClass: string }> = {
  success: { icon: "checkCircle", iconClass: "text-success-600" },
  error: { icon: "alertCircle", iconClass: "text-danger-600" },
  info: { icon: "alertCircle", iconClass: "text-brand-600" },
};

/**
 * Notifikasi singkat setelah aksi berhasil atau gagal.
 * Pemakaian: const toast = useToast(); toast.success("Anggota ditambahkan");
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setItems((list) => list.filter((t) => t.id !== id)), []);

  const push = useCallback((tone: ToastTone, title: string, description?: string) => {
    const id = nextId.current++;
    // Maksimal 3 toast sekaligus; yang terlama dibuang.
    setItems((list) => [...list.slice(-2), { id, tone, title, description }]);
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (title, description) => push("success", title, description),
      error: (title, description) => push("error", title, description),
      info: (title, description) => push("info", title, description),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        aria-relevant="additions"
        className="pointer-events-none fixed inset-x-3 top-3 z-[70] flex flex-col items-center gap-2 sm:top-5"
      >
        {items.map((item) => (
          <Toast key={item.id} item={item} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function Toast({ item, onDismiss }: { item: ToastItem; onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);

  // Masuk dengan transisi singkat setelah mount.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => onDismiss(item.id), item.tone === "error" ? DURATION * 1.5 : DURATION);
    return () => clearTimeout(timer);
  }, [paused, item.id, item.tone, onDismiss]);

  const tone = tones[item.tone];

  return (
    <div
      role={item.tone === "error" ? "alert" : "status"}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      className={cn(
        "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-3.5 pr-2.5 shadow-[var(--shadow-overlay)]",
        "transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none",
        visible ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0",
      )}
    >
      <Icon name={tone.icon} className={cn("mt-0.5 h-5 w-5 shrink-0", tone.iconClass)} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">{item.title}</p>
        {item.description && <p className="mt-0.5 text-sm text-pretty text-ink-muted">{item.description}</p>}
      </div>
      <button
        type="button"
        aria-label="Tutup notifikasi"
        onClick={() => onDismiss(item.id)}
        className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-md text-ink-faint transition-colors hover:bg-panel hover:text-ink max-sm:h-9 max-sm:w-9"
      >
        <Icon name="close" className="h-4 w-4" />
      </button>
    </div>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast harus dipakai di dalam ToastProvider");
  return context;
}
