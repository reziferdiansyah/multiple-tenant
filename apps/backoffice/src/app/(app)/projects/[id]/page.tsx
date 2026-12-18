"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button, ButtonLink } from "@/components/ui/button";
import { Alert, Card, PageHeader } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { FieldRow, FormActions, FormLayout, FormSection, MoreFields } from "@/components/ui/form-layout";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { ProjectFinanceCard } from "@/features/finance/project-finance";
import { formatRupiah, PROJECT_STATUS, useProject } from "@/features/sales/api";
import { ConfirmDialog } from "@/features/sales/confirm";
import { CustomerPicker } from "@/features/sales/customer-picker";
import { ProjectStatusBadge } from "@/features/sales/status";
import { ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Customer, Project, ProjectStatus } from "@/lib/types";

/** /projects/new untuk menambah, /projects/{id} untuk melihat dan mengubah. */
export default function ProjectEditorPage() {
  return (
    <RequirePermission permission="projects.view">
      <ProjectLoader />
    </RequirePermission>
  );
}

function ProjectLoader() {
  const params = useParams<{ id: string }>();
  const isNew = params.id === "new";
  const project = useProject(isNew ? null : Number(params.id));

  if (!isNew && project.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-7 w-64" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }
  if (project.isError) return <Alert tone="danger">{errorMessage(project.error)}</Alert>;

  return <ProjectEditor key={project.data?.id ?? "new"} project={isNew ? null : project.data!} />;
}

const STATUS_HINT: Record<ProjectStatus, string> = {
  draft: "Masih direncanakan, belum pasti dikerjakan.",
  approved: "Sudah disepakati customer, menunggu mulai dikerjakan.",
  in_progress: "Sedang dikerjakan di lokasi.",
  on_hold: "Terhenti sementara, misalnya menunggu cuaca atau izin.",
  completed: "Pekerjaan sudah selesai dan diserahkan.",
  cancelled: "Tidak jadi dikerjakan.",
};

type Form = {
  customer: (Pick<Customer, "id" | "customer_number" | "name"> & Partial<Customer>) | null;
  name: string;
  location: string;
  description: string;
  start_date: string;
  target_end_date: string;
  actual_end_date: string;
  status: ProjectStatus;
  contract_value: string;
  notes: string;
};

function ProjectEditor({ project }: { project: Project | null }) {
  const router = useRouter();
  const toast = useToast();
  const { can } = useSession();
  const readOnly = !can(project ? "projects.update" : "projects.create");
  const fromQuotation = project?.quotation_id != null;
  const [removing, setRemoving] = useState(false);

  const [form, setForm] = useState<Form>({
    customer: project?.customer ?? null,
    name: project?.name ?? "",
    location: project?.location ?? "",
    description: project?.description ?? "",
    start_date: project?.start_date ?? "",
    target_end_date: project?.target_end_date ?? "",
    actual_end_date: project?.actual_end_date ?? "",
    status: project?.status ?? "approved",
    contract_value: project ? String(Number(project.contract_value)) : "",
    notes: project?.notes ?? "",
  });
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = useTenantMutation((api, f: Form) => {
    const text = (v: string) => v.trim() || null;
    const body = {
      customer_id: f.customer?.id ?? null,
      name: f.name.trim(),
      location: text(f.location),
      description: text(f.description),
      start_date: f.start_date || null,
      target_end_date: f.target_end_date || null,
      actual_end_date: f.actual_end_date || null,
      status: f.status,
      contract_value: f.contract_value.trim() || 0,
      notes: text(f.notes),
    };
    return project
      ? api.fetch<{ data: Project }>(`/backoffice/projects/${project.id}`, { method: "PATCH", body })
      : api.fetch<{ data: Project }>("/backoffice/projects", { method: "POST", body });
  });
  const remove = useTenantMutation((api, id: number) => api.fetch(`/backoffice/projects/${id}`, { method: "DELETE" }));
  const error = save.error instanceof ApiError ? save.error : null;
  const err = (field: string) => error?.field(field);
  const moreFilled = !!(project?.description || project?.notes);

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(form, {
            onSuccess: (result) => {
              toast.success(project ? "Perubahan proyek disimpan" : "Proyek ditambahkan", result.data.project_number);
              if (!project) router.replace(`/projects/${result.data.id}`);
              else setForm((f) => ({ ...f, actual_end_date: result.data.actual_end_date ?? "" }));
            },
            onError: (e) =>
              toast.error("Proyek belum tersimpan", e instanceof ApiError && e.status === 422 ? "Periksa kembali isian yang ditandai merah." : errorMessage(e)),
          });
        }}
      >
        <PageHeader title={project ? project.name : "Tambah proyek"} backHref="/projects" badge={project && <ProjectStatusBadge status={project.status} />} />

        <FormLayout
          aside={
            project && (
              <>
                {project.quotation && (
                  <Card>
                    <div className="px-5 py-4 text-sm">
                      <p className="text-xs font-medium text-ink-muted">Dari penawaran</p>
                      <Link href={`/quotations/${project.quotation.id}`} className="mt-1 inline-block font-medium text-ink hover:underline">
                        {project.quotation.quotation_number}
                      </Link>
                      <p className="text-ink-muted tabular-nums">{formatRupiah(project.quotation.total)}</p>
                    </div>
                  </Card>
                )}
                <ProjectFinanceCard project={project} />
              </>
            )
          }
        >
          <fieldset disabled={readOnly} className="min-w-0 space-y-5">
            <FormSection>
              <div>
                <CustomerPicker
                  value={form.customer}
                  onChange={(c) => set("customer", c)}
                  error={err("customer_id")}
                  disabled={readOnly || fromQuotation}
                  canCreate={can("customers.create")}
                />
                {fromQuotation && <p className="mt-1.5 text-xs text-ink-muted">Customer mengikuti penawaran asal.</p>}
              </div>
              <Field label="Nama proyek" error={err("name")}>
                {(p) => (
                  <Input
                    {...p}
                    required
                    maxLength={200}
                    placeholder="Sumur bor 80 meter rumah Pak Budi"
                    value={form.name}
                    onChange={(e) => set("name", e.target.value)}
                  />
                )}
              </Field>
              <FieldRow>
                <Field
                  label="Nilai kontrak (Rp)"
                  error={err("contract_value")}
                  hint={form.contract_value ? formatRupiah(form.contract_value) : "Harga yang disepakati dengan customer."}
                >
                  {(p) => (
                    <Input
                      {...p}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      placeholder="0"
                      className="tabular-nums"
                      value={form.contract_value}
                      onChange={(e) => set("contract_value", e.target.value)}
                    />
                  )}
                </Field>
                <Field label="Status" error={err("status")} hint={STATUS_HINT[form.status]}>
                  {(p) => (
                    <Select {...p} value={form.status} onChange={(e) => set("status", e.target.value as ProjectStatus)}>
                      {(Object.keys(PROJECT_STATUS) as ProjectStatus[]).map((s) => (
                        <option key={s} value={s}>
                          {PROJECT_STATUS[s]}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              </FieldRow>
              <Field label="Lokasi" optional error={err("location")}>
                {(p) => (
                  <Input
                    {...p}
                    maxLength={255}
                    placeholder="Alamat atau patokan lokasi"
                    value={form.location}
                    onChange={(e) => set("location", e.target.value)}
                  />
                )}
              </Field>
              <FieldRow>
                <Field label="Mulai" optional error={err("start_date")}>
                  {(p) => <Input {...p} type="date" value={form.start_date} onChange={(e) => set("start_date", e.target.value)} />}
                </Field>
                <Field label="Target selesai" optional error={err("target_end_date")}>
                  {(p) => (
                    <Input
                      {...p}
                      type="date"
                      min={form.start_date || undefined}
                      value={form.target_end_date}
                      onChange={(e) => set("target_end_date", e.target.value)}
                    />
                  )}
                </Field>
              </FieldRow>
              {(form.status === "completed" || form.actual_end_date) && (
                <Field label="Selesai pada" error={err("actual_end_date")} hint="Terisi otomatis saat status Selesai.">
                  {(p) => <Input {...p} type="date" value={form.actual_end_date} onChange={(e) => set("actual_end_date", e.target.value)} />}
                </Field>
              )}

              <MoreFields summary="lingkup pekerjaan, catatan internal" open={moreFilled || !!err("description") || !!err("notes")}>
                <Field label="Lingkup pekerjaan" error={err("description")}>
                  {(p) => <Textarea {...p} rows={4} maxLength={5000} value={form.description} onChange={(e) => set("description", e.target.value)} />}
                </Field>
                <Field label="Catatan internal" error={err("notes")} hint="Tidak dibagikan ke customer.">
                  {(p) => <Textarea {...p} rows={3} maxLength={5000} value={form.notes} onChange={(e) => set("notes", e.target.value)} />}
                </Field>
              </MoreFields>
            </FormSection>
          </fieldset>

          {!readOnly && (
            <FormActions>
              <Button type="submit" loading={save.isPending}>
                {project ? "Simpan perubahan" : "Simpan proyek"}
              </Button>
              <ButtonLink href="/projects" variant="ghost">
                Batal
              </ButtonLink>
              {project && can("projects.delete") && (
                <Button variant="dangerGhost" className="ml-auto" onClick={() => setRemoving(true)}>
                  Hapus proyek
                </Button>
              )}
            </FormActions>
          )}
        </FormLayout>
      </form>

      {project && (
        <ConfirmDialog
          open={removing}
          title="Hapus proyek ini?"
          description={`${project.project_number} · ${project.name}`}
          confirmLabel="Hapus proyek"
          tone="danger"
          loading={remove.isPending}
          onClose={() => setRemoving(false)}
          onConfirm={() =>
            remove.mutate(project.id, {
              onSuccess: () => {
                toast.success("Proyek dihapus");
                router.replace("/projects");
              },
              onError: (e) => toast.error("Proyek gagal dihapus", errorMessage(e)),
            })
          }
        >
          <p className="text-sm text-ink-muted">Jika proyek hanya batal, ubah statusnya menjadi Batal agar riwayatnya tetap ada.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
