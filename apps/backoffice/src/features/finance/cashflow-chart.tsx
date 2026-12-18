"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/components/ui/cn";
import { formatRupiah } from "@/features/sales/api";
import type { Dashboard } from "@/lib/types";

type Month = NonNullable<Dashboard["finance"]>["cashflow"][number];

/*
 * Kolom berkelompok: uang masuk vs uang keluar per bulan, satu sumbu Rupiah.
 * Warna = identitas seri (slot kategori 1 dan 2, lolos validasi CVD pada permukaan putih).
 * Oranye < 3:1 terhadap putih, jadi selalu ada legenda + tabel.
 */
const SERIES = [
  { key: "in", label: "Uang masuk", color: "#257de0" },
  { key: "out", label: "Uang keluar", color: "#f47230" },
] as const;

const monthName = new Intl.DateTimeFormat("id-ID", { month: "short" });
const monthLong = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" });
const toDate = (month: string) => new Date(`${month}-01T00:00:00`);

/** 14500000 -> "14,5 jt". */
export function compactRupiah(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  const fmt = (n: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(n);
  if (abs >= 1e9) return `${sign}${fmt(abs / 1e9)} M`;
  if (abs >= 1e6) return `${sign}${fmt(abs / 1e6)} jt`;
  if (abs >= 1e3) return `${sign}${fmt(abs / 1e3)} rb`;
  return `${sign}${fmt(abs)}`;
}

/** Langkah sumbu yang "bulat" (1, 2, 2,5, 5 × 10^n) sehingga 4 langkah menutup nilai terbesar. */
function niceStep(value: number): number {
  if (value <= 0) return 250_000;
  const raw = value / 4;
  const exp = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 2.5, 5, 10].find((step) => step * exp >= raw) ?? 10) * exp;
}

/** Lebar kontainer dalam piksel, agar teks SVG tidak ikut membesar/mengecil. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

const H = 180;
const TOP = 10;
const BAR = 20;
const GAP = 2;
const AXIS = 48;

export function CashflowChart({ data }: { data: Month[] }) {
  const [active, setActive] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const [box, measured] = useWidth<HTMLDivElement>();
  const step = niceStep(Math.max(...data.flatMap((m) => [Number(m.in), Number(m.out)])));
  const max = step * 4;
  const ticks = [0, 1, 2, 3, 4].map((t) => t * step);
  const width = Math.max(measured, 280);
  const band = (width - AXIS) / data.length;
  const y = (v: number) => TOP + H - (v / max) * H;
  const base = TOP + H;
  const hovered = active !== null ? data[active] : null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
        <ul className="flex gap-4 text-xs text-ink-muted" aria-label="Keterangan grafik">
          {SERIES.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
              {s.label}
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="cursor-pointer text-xs font-medium text-ink-muted hover:text-ink"
          aria-pressed={showTable}
          onClick={() => setShowTable((v) => !v)}
        >
          {showTable ? "Lihat grafik" : "Lihat tabel"}
        </button>
      </div>

      {showTable ? (
        <div className="overflow-x-auto px-5 py-4">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-muted">
                <th className="py-2 font-medium">Bulan</th>
                <th className="py-2 text-right font-medium">Masuk</th>
                <th className="py-2 text-right font-medium">Keluar</th>
                <th className="py-2 text-right font-medium">Selisih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((m) => (
                <tr key={m.month}>
                  <td className="py-2 text-ink">{monthLong.format(toDate(m.month))}</td>
                  <td className="py-2 text-right text-ink">{formatRupiah(m.in)}</td>
                  <td className="py-2 text-right text-ink">{formatRupiah(m.out)}</td>
                  <td className={cn("py-2 text-right font-medium", Number(m.net) < 0 ? "text-danger-600" : "text-ink")}>{formatRupiah(m.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={box} className="relative mx-5 mt-3 mb-4">
          <svg width={width} height={base + 24} className="block" role="img" aria-label="Uang masuk dan keluar per bulan">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={AXIS} x2={width} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth={1} />
                <text x={AXIS - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-[var(--color-ink-faint)] text-[11px] tabular-nums">
                  {compactRupiah(t)}
                </text>
              </g>
            ))}
            {data.map((m, i) => {
              const bar = Math.min(BAR, (band - 12 - GAP) / 2);
              const x0 = AXIS + i * band + (band - (bar * 2 + GAP)) / 2;
              return (
                <g key={m.month}>
                  {active === i && <rect x={AXIS + i * band + 2} y={TOP} width={band - 4} height={H} rx={6} fill="var(--color-panel)" />}
                  {SERIES.map((s, j) => {
                    const v = Number(m[s.key]);
                    const h = Math.max(v > 0 ? 2 : 0, base - y(v));
                    const x = x0 + j * (bar + GAP);
                    const r = Math.min(4, h, bar / 2);
                    // Ujung data membulat 4px, pangkal di garis dasar tetap persegi.
                    return h > 0 ? (
                      <path
                        key={s.key}
                        d={`M${x},${base} V${base - h + r} Q${x},${base - h} ${x + r},${base - h} H${x + bar - r} Q${x + bar},${base - h} ${x + bar},${base - h + r} V${base} Z`}
                        fill={s.color}
                      />
                    ) : null;
                  })}
                  <text x={AXIS + i * band + band / 2} y={base + 17} textAnchor="middle" className="fill-[var(--color-ink-muted)] text-[11px]">
                    {monthName.format(toDate(m.month))}
                  </text>
                  <rect
                    x={AXIS + i * band}
                    y={0}
                    width={band}
                    height={base + 24}
                    fill="transparent"
                    tabIndex={0}
                    role="button"
                    aria-label={`${monthLong.format(toDate(m.month))}: masuk ${formatRupiah(m.in)}, keluar ${formatRupiah(m.out)}, selisih ${formatRupiah(m.net)}`}
                    className="cursor-default outline-none"
                    onMouseEnter={() => setActive(i)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                  />
                </g>
              );
            })}
            <line x1={AXIS} x2={width} y1={base} y2={base} stroke="var(--color-line-strong)" strokeWidth={1} />
          </svg>

          {hovered && active !== null && (
            <div
              className="pointer-events-none absolute top-2 z-10 w-48 rounded-[var(--radius-control)] border border-line bg-surface p-3 text-xs shadow-[var(--shadow-overlay)]"
              style={{ left: Math.min(Math.max(0, AXIS + (active + 0.5) * band - 96), width - 192) }}
            >
              <p className="mb-1.5 font-semibold text-ink">{monthLong.format(toDate(hovered.month))}</p>
              {SERIES.map((s) => (
                <p key={s.key} className="flex items-center justify-between gap-2 text-ink-muted">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} aria-hidden />
                    {s.label}
                  </span>
                  <span className="text-ink tabular-nums">{formatRupiah(hovered[s.key])}</span>
                </p>
              ))}
              <p className="mt-1.5 flex justify-between border-t border-line pt-1.5 font-medium text-ink">
                <span>Selisih</span>
                <span className="tabular-nums">{formatRupiah(hovered.net)}</span>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
