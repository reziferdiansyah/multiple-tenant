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
import { formatPrice, useServices } from "@/features/website/api";
import { MediaThumb } from "@/features/website/media";
import { errorMessage, formatDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Service } from "@/lib/types";

export default function ServicesPage() {
  return (
    <RequirePermission permission="services.view">
      <Services />
    </RequirePermission>
  );
}

function Services() {
  const { can } = useSession();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [removing, setRemoving] = useState<Service | null>(null);
  const services = useServices(search.trim());
  /** Urutan lokal saat menggeser, agar tampilan langsung berubah sebelum API menjawab. */
  const [draft, setDraft] = useState<Service[] | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);

  const rows = draft ?? services.data ?? [];
  const canReorder = can("services.update") && search.trim() === "" && rows.length > 1;

  const reorder = useTenantMutation((api, ids: number[]) => api.fetch("/backoffice/services/reorder", { method: "POST", body: { ids } }));

  function commit(next: Service[]) {
    setDraft(next);
    reorder.mutate(
      next.map((s) => s.id),
      {
        onSuccess: () => toast.success("Urutan layanan disimpan"),
        onError: (e) => toast.error("Urutan gagal disimpan", errorMessage(e)),
        onSettled: () => setDraft(null),
      },
    );
  }

  function move(index: number, to: number) {
    if (to < 0 || to >= rows.length || to === index) return;
    const next = [...rows];
    const [item] = next.splice(index, 1);
    next.splice(to, 0, item);
    commit(next);
  }

  return (
    <>
      <PageHeader
        title="Layanan"
        description="Layanan yang ditawarkan usaha Anda. Hanya layanan berstatus Tayang yang muncul di website, sesuai urutan di sini."
        actions={
          can("services.create") && (
            <ButtonLink href="/website/services/new">
              <Icon name="plus" />
              Tambah layanan
            </ButtonLink>
          )
        }
      />

      <div className="rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-raised)]">
        <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
          <label className="relative block w-full sm:max-w-sm">
            <span className="sr-only">Cari layanan</span>
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <Input type="search" placeholder="Cari nama layanan" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </label>
          {canReorder && <p className="text-xs text-ink-muted">Geser baris atau pakai tombol panah untuk mengubah urutan.</p>}
        </div>

        {services.isPending ? (
          <TableSkeleton cols={4} />
        ) : services.isError ? (
          <div className="p-4">
            <Alert tone="danger">{errorMessage(services.error)}</Alert>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={search ? "Tidak ada layanan yang cocok" : "Belum ada layanan"}
            description={search ? "Coba kata kunci lain." : "Tambahkan layanan pertama, misalnya: Bor Sumur Dalam."}
            action={
              !search &&
              can("services.create") && (
                <ButtonLink href="/website/services/new" variant="secondary">
                  <Icon name="plus" />
                  Tambah layanan
                </ButtonLink>
              )
            }
          />
        ) : (
          <ol className="divide-y divide-line">
            {rows.map((service, index) => (
              <li
                key={service.id}
                draggable={canReorder}
                onDragStart={() => setDragId(service.id)}
                onDragEnd={() => setDragId(null)}
                onDragOver={(e) => canReorder && e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = rows.findIndex((s) => s.id === dragId);
                  if (from >= 0) move(from, index);
                  setDragId(null);
                }}
                className={cn("flex items-center gap-3 px-3 py-3 transition-colors sm:px-4", dragId === service.id && "bg-brand-50 opacity-60", canReorder && "hover:bg-panel/40")}
              >
                {canReorder && (
                  <span className="hidden cursor-grab text-ink-faint active:cursor-grabbing md:block" aria-hidden="true">
                    <Icon name="grip" className="h-4 w-4" />
                  </span>
                )}
                <div className="h-12 w-16 shrink-0 overflow-hidden rounded-[var(--radius-control)] border border-line bg-canvas">
                  {service.image ? (
                    <MediaThumb media={service.image} className="h-full w-full" />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-ink-faint">
                      <Icon name="briefcase" className="h-4 w-4" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="truncate font-medium text-ink">{service.name}</p>
                    {service.status === "published" ? <Badge tone="success">Tayang</Badge> : <Badge>Draf</Badge>}
                  </div>
                  <p className="truncate text-xs text-ink-muted">
                    /layanan/{service.slug}
                    {formatPrice(service) && <> · {formatPrice(service)}</>}
                    <span className="max-sm:hidden"> · diubah {formatDate(service.updated_at)}</span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center">
                  {canReorder && (
                    <>
                      <IconButton icon="arrowUp" label="Naikkan urutan" disabled={index === 0 || reorder.isPending} onClick={() => move(index, index - 1)} />
                      <IconButton
                        icon="arrowDown"
                        label="Turunkan urutan"
                        disabled={index === rows.length - 1 || reorder.isPending}
                        onClick={() => move(index, index + 1)}
                      />
                    </>
                  )}
                  <IconButton icon="edit" label={can("services.update") ? "Ubah layanan" : "Lihat layanan"} href={`/website/services/${service.id}`} />
                  {can("services.delete") && <IconButton icon="trash" tone="danger" label="Hapus layanan" onClick={() => setRemoving(service)} />}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      <DeleteServiceDialog service={removing} onClose={() => setRemoving(null)} />
    </>
  );
}

function DeleteServiceDialog({ service, onClose }: { service: Service | null; onClose: () => void }) {
  const toast = useToast();
  const remove = useTenantMutation((api, id: number) => api.fetch(`/backoffice/services/${id}`, { method: "DELETE" }));

  return (
    <Dialog
      open={service !== null}
      onClose={onClose}
      title="Hapus layanan ini?"
      description={service?.name}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            onClick={() =>
              service &&
              remove.mutate(service.id, {
                onSuccess: () => {
                  toast.success("Layanan dihapus");
                  onClose();
                },
                onError: (e) => toast.error("Layanan gagal dihapus", errorMessage(e)),
              })
            }
          >
            Hapus layanan
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-muted">Layanan akan hilang dari website. Jika hanya ingin menyembunyikan sementara, ubah statusnya menjadi Draf.</p>
    </Dialog>
  );
}
