"use client";

import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Dialog } from "@/components/ui/dialog";
import { Alert, Badge, EmptyState, PageHeader } from "@/components/ui/feedback";
import { Input } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { TableSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { useCategories, usePortfolios } from "@/features/website/api";
import { CategoryManagerDialog } from "@/features/website/categories";
import { MediaThumb } from "@/features/website/media";
import { errorMessage, formatDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Portfolio } from "@/lib/types";

export default function PortfolioPage() {
  return (
    <RequirePermission permission="portfolio.view">
      <Portfolios />
    </RequirePermission>
  );
}

function Portfolios() {
  const { can } = useSession();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [managing, setManaging] = useState(false);
  const [removing, setRemoving] = useState<Portfolio | null>(null);
  const [draft, setDraft] = useState<Portfolio[] | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const categories = useCategories("portfolio-categories");
  const portfolios = usePortfolios(search.trim(), categoryId);

  const rows = draft ?? portfolios.data ?? [];
  const filtered = search.trim() !== "" || categoryId !== null;
  const canReorder = can("portfolio.update") && !filtered && rows.length > 1;

  const reorder = useTenantMutation((api, ids: number[]) => api.fetch("/backoffice/portfolios/reorder", { method: "POST", body: { ids } }));

  function move(index: number, to: number) {
    if (to < 0 || to >= rows.length || to === index) return;
    const next = [...rows];
    const [item] = next.splice(index, 1);
    next.splice(to, 0, item);
    setDraft(next);
    reorder.mutate(
      next.map((p) => p.id),
      {
        onSuccess: () => toast.success("Urutan portofolio disimpan"),
        onError: (e) => toast.error("Urutan gagal disimpan", errorMessage(e)),
        onSettled: () => setDraft(null),
      },
    );
  }

  return (
    <>
      <PageHeader
        title="Portofolio"
        actions={
          <>
            <Button variant="secondary" onClick={() => setManaging(true)}>
              <Icon name="tag" />
              Kategori
            </Button>
            {can("portfolio.create") && (
              <ButtonLink href="/website/portfolio/new">
                <Icon name="plus" />
                Tambah portofolio
              </ButtonLink>
            )}
          </>
        }
      />

      <div className="rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-raised)]">
        <div className="space-y-3 border-b border-line p-3 sm:p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <label className="relative block w-full sm:max-w-sm">
              <span className="sr-only">Cari portofolio</span>
              <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-faint" />
              <Input type="search" placeholder="Cari judul, klien, atau lokasi" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </label>
            {canReorder && <p className="text-xs text-ink-muted">Geser baris atau pakai tombol panah untuk mengubah urutan.</p>}
          </div>
          {(categories.data?.length ?? 0) > 0 && (
            <div role="group" aria-label="Filter kategori" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
              {[{ id: null, name: "Semua" }, ...(categories.data ?? [])].map((c) => (
                <button
                  key={c.id ?? "all"}
                  type="button"
                  aria-pressed={categoryId === c.id}
                  onClick={() => setCategoryId(c.id)}
                  className={cn(
                    "h-8 shrink-0 cursor-pointer rounded-full border px-3 text-sm transition-colors max-sm:h-9",
                    categoryId === c.id ? "border-brand-500 bg-brand-50 font-medium text-brand-700" : "border-line text-ink-muted hover:bg-panel hover:text-ink",
                  )}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {portfolios.isPending ? (
          <TableSkeleton cols={4} />
        ) : portfolios.isError ? (
          <div className="p-4">
            <Alert tone="danger">{errorMessage(portfolios.error)}</Alert>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={filtered ? "Tidak ada portofolio yang cocok" : "Belum ada portofolio"}
            description={filtered ? "Coba kata kunci atau kategori lain." : "Tampilkan hasil kerja terbaik Anda lengkap dengan foto sebelum dan sesudah."}
            action={
              !filtered &&
              can("portfolio.create") && (
                <ButtonLink href="/website/portfolio/new" variant="secondary">
                  <Icon name="plus" />
                  Tambah portofolio
                </ButtonLink>
              )
            }
          />
        ) : (
          <ol className="divide-y divide-line">
            {rows.map((item, index) => (
              <li
                key={item.id}
                draggable={canReorder}
                onDragStart={() => setDragId(item.id)}
                onDragEnd={() => setDragId(null)}
                onDragOver={(e) => canReorder && e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = rows.findIndex((p) => p.id === dragId);
                  if (from >= 0) move(from, index);
                  setDragId(null);
                }}
                className={cn(
                  "flex flex-wrap items-center gap-3 px-3 py-3 transition-colors sm:flex-nowrap sm:px-4",
                  dragId === item.id && "bg-brand-50 opacity-60",
                  canReorder && "hover:bg-panel/40",
                )}
              >
                {canReorder && (
                  <span className="hidden cursor-grab text-ink-faint active:cursor-grabbing md:block" aria-hidden="true">
                    <Icon name="grip" className="h-4 w-4" />
                  </span>
                )}
                <div className="h-12 w-16 shrink-0 overflow-hidden rounded-[var(--radius-control)] border border-line bg-canvas">
                  {item.cover ? (
                    <MediaThumb media={item.cover} className="h-full w-full" />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-ink-faint">
                      <Icon name="grid" className="h-4 w-4" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="truncate font-medium text-ink">{item.title}</p>
                    {item.status === "published" ? <Badge tone="success">Tayang</Badge> : <Badge>Draf</Badge>}
                    {item.is_featured && <Badge tone="brand">Unggulan</Badge>}
                  </div>
                  <p className="truncate text-xs text-ink-muted">
                    {[item.category?.name ?? "Tanpa kategori", item.location, item.completed_at && formatDate(item.completed_at), `${item.gallery_count ?? 0} foto`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center max-sm:-mt-1 max-sm:basis-full max-sm:justify-end">
                  {canReorder && (
                    <>
                      <IconButton icon="arrowUp" label="Naikkan urutan" disabled={index === 0 || reorder.isPending} onClick={() => move(index, index - 1)} />
                      <IconButton icon="arrowDown" label="Turunkan urutan" disabled={index === rows.length - 1 || reorder.isPending} onClick={() => move(index, index + 1)} />
                    </>
                  )}
                  <IconButton icon="edit" label={can("portfolio.update") ? "Ubah portofolio" : "Lihat portofolio"} href={`/website/portfolio/${item.id}`} />
                  {can("portfolio.delete") && <IconButton icon="trash" tone="danger" label="Hapus portofolio" onClick={() => setRemoving(item)} />}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      <CategoryManagerDialog kind="portfolio-categories" open={managing} onClose={() => setManaging(false)} itemLabel="portofolio" canEdit={can("portfolio.update")} />
      <DeletePortfolioDialog portfolio={removing} onClose={() => setRemoving(null)} />
    </>
  );
}

function DeletePortfolioDialog({ portfolio, onClose }: { portfolio: Portfolio | null; onClose: () => void }) {
  const toast = useToast();
  const remove = useTenantMutation((api, id: number) => api.fetch(`/backoffice/portfolios/${id}`, { method: "DELETE" }));

  return (
    <Dialog
      open={portfolio !== null}
      onClose={onClose}
      title="Hapus portofolio ini?"
      description={portfolio?.title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            onClick={() =>
              portfolio &&
              remove.mutate(portfolio.id, {
                onSuccess: () => {
                  toast.success("Portofolio dihapus");
                  onClose();
                },
                onError: (e) => toast.error("Portofolio gagal dihapus", errorMessage(e)),
              })
            }
          >
            Hapus portofolio
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-muted">Portofolio hilang dari website. Foto di galeri tetap tersimpan di Media. Untuk menyembunyikan sementara, ubah statusnya menjadi Draf.</p>
    </Dialog>
  );
}
