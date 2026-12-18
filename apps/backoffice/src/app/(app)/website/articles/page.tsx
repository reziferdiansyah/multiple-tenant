"use client";

import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Dialog } from "@/components/ui/dialog";
import { Alert, EmptyState, PageHeader } from "@/components/ui/feedback";
import { Input } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Table, Td, Th } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { useArticles } from "@/features/website/api";
import { ArticleStatusBadge } from "@/features/website/article-status";
import { CategoryManagerDialog } from "@/features/website/categories";
import { MediaThumb } from "@/features/website/media";
import { errorMessage, formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Article, ArticleDisplayStatus } from "@/lib/types";

const filters: { value: "" | ArticleDisplayStatus; label: string }[] = [
  { value: "", label: "Semua" },
  { value: "published", label: "Tayang" },
  { value: "scheduled", label: "Terjadwal" },
  { value: "draft", label: "Draf" },
];

export default function ArticlesPage() {
  return (
    <RequirePermission permission="articles.view">
      <Articles />
    </RequirePermission>
  );
}

function Articles() {
  const { can } = useSession();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | ArticleDisplayStatus>("");
  const [page, setPage] = useState(1);
  const [managing, setManaging] = useState(false);
  const [removing, setRemoving] = useState<Article | null>(null);
  const articles = useArticles(search.trim(), status, page);
  const rows = articles.data?.data ?? [];
  const meta = articles.data?.meta;
  const filtered = search.trim() !== "" || status !== "";

  return (
    <>
      <PageHeader
        title="Artikel"
        actions={
          <>
            <Button variant="secondary" onClick={() => setManaging(true)}>
              <Icon name="tag" />
              Kategori
            </Button>
            {can("articles.create") && (
              <ButtonLink href="/website/articles/new">
                <Icon name="plus" />
                Tulis artikel
              </ButtonLink>
            )}
          </>
        }
      />

      <div className="rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-raised)]">
        <div className="flex flex-col gap-3 border-b border-line p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
          <label className="relative block w-full sm:max-w-sm">
            <span className="sr-only">Cari artikel</span>
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <Input
              type="search"
              placeholder="Cari judul artikel"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </label>
          <div role="group" aria-label="Status artikel" className="inline-flex rounded-[var(--radius-control)] border border-line bg-canvas p-0.5">
            {filters.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={status === f.value}
                onClick={() => {
                  setStatus(f.value);
                  setPage(1);
                }}
                className={cn(
                  "h-8 flex-1 cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-3 text-sm transition-colors max-sm:h-9",
                  status === f.value ? "bg-surface font-medium text-ink shadow-[var(--shadow-raised)]" : "text-ink-muted hover:text-ink",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {articles.isPending ? (
          <TableSkeleton cols={4} />
        ) : articles.isError ? (
          <div className="p-4">
            <Alert tone="danger">{errorMessage(articles.error)}</Alert>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={filtered ? "Tidak ada artikel yang cocok" : "Belum ada artikel"}
            description={filtered ? "Coba kata kunci atau status lain." : "Artikel tips dan berita membantu website Anda mudah ditemukan di Google."}
            action={
              !filtered &&
              can("articles.create") && (
                <ButtonLink href="/website/articles/new" variant="secondary">
                  <Icon name="plus" />
                  Tulis artikel
                </ButtonLink>
              )
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <thead>
                  <tr>
                    <Th>Judul</Th>
                    <Th>Kategori</Th>
                    <Th>Status</Th>
                    <Th>Jadwal / tayang</Th>
                    <Th className="text-right">
                      <span className="sr-only">Aksi</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((article) => (
                    <tr key={article.id} className="hover:bg-panel/40">
                      <Td>
                        <div className="flex items-center gap-3">
                          <Cover article={article} />
                          <div className="min-w-0">
                            <p className="line-clamp-1 font-medium text-ink">{article.title}</p>
                            <p className="text-xs text-ink-muted">
                              {article.author?.name ?? "Tanpa penulis"} · {article.reading_minutes} menit baca
                            </p>
                          </div>
                        </div>
                      </Td>
                      <Td className="text-ink-muted">{article.category?.name ?? "—"}</Td>
                      <Td>
                        <ArticleStatusBadge status={article.display_status} />
                      </Td>
                      <Td className="whitespace-nowrap text-ink-muted">{article.published_at ? formatDateTime(article.published_at) : "—"}</Td>
                      <Td className="text-right">
                        <Actions article={article} onRemove={setRemoving} />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>

            <ul className="divide-y divide-line md:hidden">
              {rows.map((article) => (
                <li key={article.id} className="space-y-2 px-4 py-3.5">
                  <div className="flex items-start gap-3">
                    <Cover article={article} />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 font-medium text-ink">{article.title}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {[article.category?.name, article.published_at && formatDateTime(article.published_at)].filter(Boolean).join(" · ") || "Belum dijadwalkan"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <ArticleStatusBadge status={article.display_status} />
                    <Actions article={article} onRemove={setRemoving} />
                  </div>
                </li>
              ))}
            </ul>

            {meta && meta.last_page > 1 && (
              <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-ink-muted">
                <span className="tabular-nums">
                  Halaman {meta.current_page} dari {meta.last_page} · {meta.total} artikel
                </span>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    Sebelumnya
                  </Button>
                  <Button variant="secondary" size="sm" disabled={page >= meta.last_page} onClick={() => setPage((p) => p + 1)}>
                    Berikutnya
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <CategoryManagerDialog kind="article-categories" open={managing} onClose={() => setManaging(false)} itemLabel="artikel" canEdit={can("articles.update")} />
      <DeleteArticleDialog article={removing} onClose={() => setRemoving(null)} />
    </>
  );
}

function Cover({ article }: { article: Article }) {
  return (
    <div className="h-11 w-14 shrink-0 overflow-hidden rounded-[var(--radius-control)] border border-line bg-canvas">
      {article.cover ? (
        <MediaThumb media={article.cover} className="h-full w-full" />
      ) : (
        <div className="grid h-full w-full place-items-center text-ink-faint">
          <Icon name="fileText" className="h-4 w-4" />
        </div>
      )}
    </div>
  );
}

function Actions({ article, onRemove }: { article: Article; onRemove: (article: Article) => void }) {
  const { can } = useSession();
  return (
    <div className="inline-flex items-center">
      <IconButton icon="edit" label={can("articles.update") ? "Ubah artikel" : "Lihat artikel"} href={`/website/articles/${article.id}`} />
      {can("articles.delete") && <IconButton icon="trash" tone="danger" label="Hapus artikel" onClick={() => onRemove(article)} />}
    </div>
  );
}

function DeleteArticleDialog({ article, onClose }: { article: Article | null; onClose: () => void }) {
  const toast = useToast();
  const remove = useTenantMutation((api, id: number) => api.fetch(`/backoffice/articles/${id}`, { method: "DELETE" }));

  return (
    <Dialog
      open={article !== null}
      onClose={onClose}
      title="Hapus artikel ini?"
      description={article?.title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            onClick={() =>
              article &&
              remove.mutate(article.id, {
                onSuccess: () => {
                  toast.success("Artikel dihapus");
                  onClose();
                },
                onError: (e) => toast.error("Artikel gagal dihapus", errorMessage(e)),
              })
            }
          >
            Hapus artikel
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-muted">Artikel hilang dari website. Untuk menyembunyikan sementara, ubah statusnya menjadi Draf.</p>
    </Dialog>
  );
}
