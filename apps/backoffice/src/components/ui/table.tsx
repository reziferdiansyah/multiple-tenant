import { cn } from "./cn";

export function Table({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">{children}</table>
    </div>
  );
}

export function Th({ children, className }: { children?: React.ReactNode; className?: string }) {
  return (
    <th scope="col" className={cn("border-b border-line bg-panel/60 px-5 py-2.5 text-xs font-medium text-ink-muted", className)}>
      {children}
    </th>
  );
}

export function Td({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <td className={cn("border-b border-line px-5 py-3 align-middle text-ink", className)}>{children}</td>;
}

/** Kolom nomor urut: sama di setiap tabel daftar. */
export function ThNo() {
  return <Th className="w-14 pr-0 text-right">No</Th>;
}

export function TdNo({ n }: { n: number }) {
  return <Td className="w-14 pr-0 text-right text-ink-faint tabular-nums">{n}</Td>;
}
