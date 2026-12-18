"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button, ButtonLink } from "@/components/ui/button";
import { Alert, PageHeader } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { FieldRow, FormActions, FormLayout, FormSection, MoreFields } from "@/components/ui/form-layout";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { AccountSelect, defaultAccount } from "@/features/finance/account-select";
import { useAccounts, useExpense } from "@/features/finance/api";
import { FileField, fileTooBig } from "@/features/finance/file-field";
import { formatRupiah, useProjects } from "@/features/sales/api";
import { ConfirmDialog } from "@/features/sales/confirm";
import { EditorSkeleton } from "@/features/sales/document";
import { ApiError } from "@/lib/api";
import { errorMessage, isoDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { Expense } from "@/lib/types";

/** /expenses/new (opsional ?project=ID) untuk mencatat, /expenses/{id} untuk melihat atau mengubah. */
export default function ExpenseEditorPage() {
  return (
    <RequirePermission permission="expenses.view">
      <Suspense fallback={<EditorSkeleton />}>
        <ExpenseLoader />
      </Suspense>
    </RequirePermission>
  );
}

function ExpenseLoader() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const isNew = params.id === "new";
  const expense = useExpense(isNew ? null : Number(params.id));
  const accounts = useAccounts();

  if ((!isNew && expense.isPending) || accounts.isPending) return <EditorSkeleton />;
  if (expense.isError) return <Alert tone="danger">{errorMessage(expense.error)}</Alert>;

  const presetProject = isNew && search.get("project") ? Number(search.get("project")) : null;
  return <ExpenseForm key={expense.data?.id ?? "new"} expense={isNew ? null : expense.data!} presetProject={presetProject} />;
}

type Form = {
  expense_date: string;
  amount: string;
  account_id: number | null;
  cash_account_id: number | null;
  project_id: number | null;
  description: string;
  paid_to: string;
  notes: string;
};

function ExpenseForm({ expense, presetProject }: { expense: Expense | null; presetProject: number | null }) {
  const router = useRouter();
  const toast = useToast();
  const { can } = useSession();
  const accounts = useAccounts();
  const projects = useProjects({ perPage: 100 }, can("projects.view"));
  const readOnly = !can(expense ? "expenses.update" : "expenses.create");
  const [removing, setRemoving] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [removeCurrent, setRemoveCurrent] = useState(false);

  const [form, setForm] = useState<Form>(() => ({
    expense_date: expense?.expense_date ?? isoDate(new Date()),
    amount: expense ? String(Number(expense.amount)) : "",
    account_id: expense?.account_id ?? null,
    cash_account_id: expense?.cash_account_id ?? defaultAccount(accounts.data, "cash", /kas/i),
    project_id: expense?.project_id ?? presetProject,
    description: expense?.description ?? "",
    paid_to: expense?.paid_to ?? "",
    notes: expense?.notes ?? "",
  }));
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const projectOptions = (projects.data?.data ?? []).filter((p) => !["cancelled", "draft"].includes(p.status) || p.id === form.project_id);

  const save = useTenantMutation((api, body: FormData) =>
    expense
      ? api.fetch<{ data: Expense }>(`/backoffice/expenses/${expense.id}`, { method: "POST", body })
      : api.fetch<{ data: Expense }>("/backoffice/expenses", { method: "POST", body }),
  );
  const remove = useTenantMutation((api, id: number) => api.fetch(`/backoffice/expenses/${id}`, { method: "DELETE" }));
  const error = save.error instanceof ApiError ? save.error : null;
  const err = (field: string) => error?.field(field);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (fileTooBig(file)) return;
    const body = new FormData();
    if (expense) body.set("_method", "PATCH");
    body.set("expense_date", form.expense_date);
    body.set("amount", form.amount);
    body.set("account_id", String(form.account_id ?? ""));
    body.set("cash_account_id", String(form.cash_account_id ?? ""));
    body.set("project_id", String(form.project_id ?? ""));
    body.set("description", form.description.trim());
    body.set("paid_to", form.paid_to.trim());
    body.set("notes", form.notes.trim());
    if (file) body.set("attachment", file);
    else if (removeCurrent) body.set("remove_attachment", "1");

    save.mutate(body, {
      onSuccess: (result) => {
        toast.success(expense ? "Pengeluaran disimpan" : "Pengeluaran dicatat", `${result.data.expense_number} · ${formatRupiah(result.data.amount)}`);
        if (expense) {
          setFile(null);
          setRemoveCurrent(false);
        } else {
          router.replace(presetProject ? `/expenses?project=${presetProject}` : "/expenses");
        }
      },
      onError: (e) =>
        toast.error("Pengeluaran belum tersimpan", e instanceof ApiError && e.status === 422 ? "Periksa kembali isian yang ditandai merah." : errorMessage(e)),
    });
  }

  const amount = Number(form.amount || 0);
  const cashName = accounts.data?.find((a) => a.id === form.cash_account_id)?.name;

  return (
    <>
      <form onSubmit={submit}>
        <PageHeader
          title={expense ? expense.expense_number : "Catat pengeluaran"}
          backHref={presetProject ? `/expenses?project=${presetProject}` : "/expenses"}
        />

        <FormLayout>
          <fieldset disabled={readOnly} className="min-w-0">
            <FormSection>
              <FieldRow>
                <Field label="Jumlah (Rp)" error={err("amount")} hint={amount > 0 ? formatRupiah(amount) : undefined}>
                  {(p) => (
                    <Input
                      {...p}
                      required
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      placeholder="0"
                      className="tabular-nums"
                      value={form.amount}
                      onChange={(e) => set("amount", e.target.value)}
                    />
                  )}
                </Field>
                <Field label="Tanggal" error={err("expense_date")}>
                  {(p) => (
                    <Input
                      {...p}
                      required
                      type="date"
                      max={isoDate(new Date())}
                      value={form.expense_date}
                      onChange={(e) => set("expense_date", e.target.value)}
                    />
                  )}
                </Field>
              </FieldRow>
              <Field label="Untuk apa?" error={err("description")}>
                {(p) => (
                  <Input
                    {...p}
                    required
                    maxLength={255}
                    placeholder="Solar mesin bor, upah 3 pekerja hari Senin"
                    value={form.description}
                    onChange={(e) => set("description", e.target.value)}
                  />
                )}
              </Field>
              <FieldRow>
                <Field label="Pos biaya" error={err("account_id")}>
                  {(p) => (
                    <AccountSelect
                      {...p}
                      required
                      accounts={accounts.data}
                      type="expense"
                      placeholder="Pilih pos biaya"
                      value={form.account_id}
                      onChange={(id) => set("account_id", id)}
                    />
                  )}
                </Field>
                {can("projects.view") && (projectOptions.length > 0 || form.project_id) ? (
                  <Field label="Untuk proyek" optional error={err("project_id")}>
                    {(p) => (
                      <Select {...p} value={form.project_id ?? ""} onChange={(e) => set("project_id", e.target.value ? Number(e.target.value) : null)}>
                        <option value="">Bukan untuk proyek</option>
                        {projectOptions.map((project) => (
                          <option key={project.id} value={project.id}>
                            {project.name}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                ) : null}
              </FieldRow>
              <FileField
                label="Foto nota"
                hint="Opsional. Foto atau PDF, maksimal 10 MB."
                error={err("attachment")}
                file={file}
                current={removeCurrent ? null : expense?.attachment}
                onChange={setFile}
                onRemoveCurrent={() => setRemoveCurrent(true)}
                disabled={readOnly}
              />

              <MoreFields
                summary={[cashName && `dibayar dari ${cashName}`, form.paid_to.trim() && `ke ${form.paid_to.trim()}`].filter(Boolean).join(" · ")}
                open={!!(err("cash_account_id") || err("paid_to") || err("notes")) || !!expense?.notes}
              >
                <FieldRow>
                  <Field label="Dibayar dari" error={err("cash_account_id")} hint="Saldo kas/bank ini akan berkurang.">
                    {(p) => (
                      <AccountSelect
                        {...p}
                        required
                        accounts={accounts.data}
                        type="cash"
                        value={form.cash_account_id}
                        onChange={(id) => set("cash_account_id", id)}
                      />
                    )}
                  </Field>
                  <Field label="Dibayar ke" optional error={err("paid_to")}>
                    {(p) => (
                      <Input
                        {...p}
                        maxLength={150}
                        placeholder="Toko, SPBU, atau nama pekerja"
                        value={form.paid_to}
                        onChange={(e) => set("paid_to", e.target.value)}
                      />
                    )}
                  </Field>
                </FieldRow>
                <Field label="Catatan" optional error={err("notes")}>
                  {(p) => <Textarea {...p} rows={2} maxLength={2000} value={form.notes} onChange={(e) => set("notes", e.target.value)} />}
                </Field>
              </MoreFields>
            </FormSection>
          </fieldset>

          {!readOnly && (
            <FormActions>
              <Button type="submit" loading={save.isPending}>
                {expense ? "Simpan perubahan" : "Simpan pengeluaran"}
              </Button>
              <ButtonLink href={presetProject ? `/expenses?project=${presetProject}` : "/expenses"} variant="ghost">
                Batal
              </ButtonLink>
              {expense && can("expenses.delete") && (
                <Button variant="dangerGhost" className="ml-auto" onClick={() => setRemoving(true)}>
                  Hapus
                </Button>
              )}
            </FormActions>
          )}
        </FormLayout>
      </form>

      {expense && (
        <ConfirmDialog
          open={removing}
          title="Hapus pengeluaran ini?"
          description={`${expense.expense_number} · ${expense.description} · ${formatRupiah(expense.amount)}`}
          confirmLabel="Hapus pengeluaran"
          tone="danger"
          loading={remove.isPending}
          onClose={() => setRemoving(false)}
          onConfirm={() =>
            remove.mutate(expense.id, {
              onSuccess: () => {
                toast.success("Pengeluaran dihapus");
                router.replace("/expenses");
              },
              onError: (e) => toast.error("Pengeluaran gagal dihapus", errorMessage(e)),
            })
          }
        />
      )}
    </>
  );
}
