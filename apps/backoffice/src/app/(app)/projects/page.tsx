"use client";

import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { ButtonLink } from "@/components/ui/button";
import { Alert, EmptyState, PageHeader } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { ListPanel, Pagination, rowNumber, SearchInput, SegmentedFilter } from "@/components/ui/list";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Table, Td, TdNo, Th, ThNo } from "@/components/ui/table";
import { formatRupiah, PROJECT_STATUS, useProjects } from "@/features/sales/api";
import { ProjectStatusBadge } from "@/features/sales/status";
import { errorMessage, formatDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Project, ProjectStatus } from "@/lib/types";

const filters: { value: "" | ProjectStatus; label: string }[] = [
  { value: "", label: "Semua" },
  ...(["approved", "in_progress", "on_hold", "completed", "cancelled", "draft"] as const).map((value) => ({ value, label: PROJECT_STATUS[value] })),
];

export default function ProjectsPage() {
  return (
    <RequirePermission permission="projects.view">
      <Projects />
    </RequirePermission>
  );
}

function schedule(project: Project): string {
  if (project.status === "completed" && project.actual_end_date) return `Selesai ${formatDate(project.actual_end_date)}`;
  if (project.start_date && project.target_end_date) return `${formatDate(project.start_date)} – ${formatDate(project.target_end_date)}`;
  if (project.start_date) return `Mulai ${formatDate(project.start_date)}`;
  if (project.target_end_date) return `Target ${formatDate(project.target_end_date)}`;
  return "Belum dijadwalkan";
}

function Projects() {
  const { can } = useSession();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | ProjectStatus>("");
  const [page, setPage] = useState(1);
  const projects = useProjects({ search: search.trim(), status, page });
  const rows = projects.data?.data ?? [];
  const filtered = search.trim() !== "" || status !== "";

  return (
    <>
      <PageHeader
        title="Proyek"
        actions={
          can("projects.create") && (
            <ButtonLink href="/projects/new">
              <Icon name="plus" />
              Tambah proyek
            </ButtonLink>
          )
        }
      />

      <ListPanel
        toolbar={
          <>
            <SearchInput
              label="Cari proyek"
              placeholder="Cari nomor, nama, lokasi, atau customer"
              value={search}
              onChange={(v) => (setSearch(v), setPage(1))}
            />
            <SegmentedFilter label="Status proyek" options={filters} value={status} onChange={(v) => (setStatus(v), setPage(1))} />
          </>
        }
      >
        {projects.isPending ? (
          <TableSkeleton cols={6} />
        ) : projects.isError ? (
          <div className="p-4">
            <Alert tone="danger">{errorMessage(projects.error)}</Alert>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={filtered ? "Tidak ada proyek yang cocok" : "Belum ada proyek"}
            description={filtered ? "Coba kata kunci atau status lain." : "Proyek bisa dibuat langsung, atau dari penawaran yang sudah disetujui customer."}
            action={
              !filtered &&
              can("projects.create") && (
                <ButtonLink href="/projects/new" variant="secondary">
                  <Icon name="plus" />
                  Tambah proyek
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
                    <ThNo />
                    <Th>Proyek</Th>
                    <Th>Customer</Th>
                    <Th>Jadwal</Th>
                    <Th className="text-right">Nilai kontrak</Th>
                    <Th>Status</Th>
                    <Th className="text-right">
                      <span className="sr-only">Aksi</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((project, i) => (
                    <tr key={project.id} className="hover:bg-panel/40">
                      <TdNo n={rowNumber(projects.data?.meta, i)} />
                      <Td>
                        <p className="line-clamp-1 font-medium text-ink">{project.name}</p>
                        <p className="text-xs text-ink-muted tabular-nums">{[project.project_number, project.location].filter(Boolean).join(" · ")}</p>
                      </Td>
                      <Td className="text-ink-muted">{project.customer?.name}</Td>
                      <Td className="whitespace-nowrap text-ink-muted">{schedule(project)}</Td>
                      <Td className="text-right font-medium whitespace-nowrap text-ink tabular-nums">{formatRupiah(project.contract_value)}</Td>
                      <Td>
                        <ProjectStatusBadge status={project.status} />
                      </Td>
                      <Td className="text-right">
                        <IconButton icon="edit" label={can("projects.update") ? "Ubah proyek" : "Lihat proyek"} href={`/projects/${project.id}`} />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>

            <ul className="divide-y divide-line md:hidden">
              {rows.map((project) => (
                <li key={project.id} className="space-y-2 px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="line-clamp-2 font-medium text-ink">{project.name}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {project.project_number} · {project.customer?.name}
                      </p>
                      <p className="text-xs text-ink-faint">{schedule(project)}</p>
                    </div>
                    <p className="shrink-0 font-medium text-ink tabular-nums">{formatRupiah(project.contract_value)}</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <ProjectStatusBadge status={project.status} />
                    <IconButton icon="edit" label={can("projects.update") ? "Ubah proyek" : "Lihat proyek"} href={`/projects/${project.id}`} />
                  </div>
                </li>
              ))}
            </ul>

            {projects.data && <Pagination meta={projects.data.meta} noun="proyek" onPage={setPage} />}
          </>
        )}
      </ListPanel>
    </>
  );
}
