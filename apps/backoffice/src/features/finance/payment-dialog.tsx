"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { formatRupiah } from "@/features/sales/api";
import { ApiError } from "@/lib/api";
import { errorMessage, isoDate } from "@/lib/format";
import type { Invoice, Payment, PaymentMethod } from "@/lib/types";
import { FieldRow, MoreFields } from "@/components/ui/form-layout";
import { AccountSelect, defaultAccount } from "./account-select";
import { PAYMENT_METHODS, useAccounts } from "./api";
import { FileField, fileTooBig } from "./file-field";

/** Catat uang masuk untuk satu invoice. Jumlah awal = sisa tagihan. */
export function RecordPaymentDialog({ invoice, open, onClose }: { invoice: Invoice; open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Catat pembayaran" description={`${invoice.invoice_number} · sisa tagihan ${formatRupiah(invoice.balance)}`}>
      {open && <PaymentForm invoice={invoice} onDone={onClose} />}
    </Dialog>
  );
}

function PaymentForm({ invoice, onDone }: { invoice: Invoice; onDone: () => void }) {
  const toast = useToast();
  const accounts = useAccounts();
  const [form, setForm] = useState({
    amount: String(Number(invoice.balance)),
    payment_date: isoDate(new Date()),
    method: "transfer" as PaymentMethod,
    cash_account_id: null as number | null,
    income_account_id: null as number | null,
    reference: "",
    notes: "",
  });
  const [proof, setProof] = useState<File | null>(null);
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  // Nilai awal akun: transfer/QRIS ke bank, tunai ke kas.
  const cashAccount = form.cash_account_id ?? defaultAccount(accounts.data, "cash", form.method === "cash" ? /kas/i : /bank|rekening/i);
  const incomeAccount = form.income_account_id ?? defaultAccount(accounts.data, "income", /jasa/i);

  const save = useTenantMutation((api, body: FormData) => api.fetch<{ data: Payment }>("/backoffice/payments", { method: "POST", body }));
  const error = save.error instanceof ApiError ? save.error : null;
  const err = (field: string) => error?.field(field);

  const cashName = accounts.data?.find((a) => a.id === cashAccount)?.name;
  const incomeName = accounts.data?.find((a) => a.id === incomeAccount)?.name;
  const remaining = Number(invoice.balance);
  const amount = Number(form.amount || 0);
  const over = amount > remaining;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (fileTooBig(proof)) return;
    const body = new FormData();
    body.set("invoice_id", String(invoice.id));
    body.set("amount", form.amount);
    body.set("payment_date", form.payment_date);
    body.set("method", form.method);
    body.set("cash_account_id", String(cashAccount ?? ""));
    body.set("income_account_id", String(incomeAccount ?? ""));
    body.set("reference", form.reference.trim());
    body.set("notes", form.notes.trim());
    if (proof) body.set("proof", proof);

    save.mutate(body, {
      onSuccess: (result) => {
        const paidOff = amount >= remaining;
        toast.success(paidOff ? "Invoice lunas" : "Pembayaran dicatat", `${result.data.payment_number} · ${formatRupiah(result.data.amount)}`);
        onDone();
      },
      onError: (e) => toast.error("Pembayaran belum tersimpan", errorMessage(e)),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && error.status === 422 && Object.keys(error.errors).length === 0 && <p className="text-sm text-danger-600">{error.message}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Jumlah diterima (Rp)"
          error={err("amount") ?? (over ? `Melebihi sisa tagihan ${formatRupiah(remaining)}.` : undefined)}
          hint={amount > 0 ? formatRupiah(amount) : undefined}
        >
          {(p) => (
            <Input
              {...p}
              required
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              className="tabular-nums"
              value={form.amount}
              onChange={(e) => set("amount", e.target.value)}
            />
          )}
        </Field>
        <Field label="Tanggal diterima" error={err("payment_date")}>
          {(p) => (
            <Input {...p} required type="date" max={isoDate(new Date())} value={form.payment_date} onChange={(e) => set("payment_date", e.target.value)} />
          )}
        </Field>
        <Field label="Cara bayar" error={err("method")}>
          {(p) => (
            <Select {...p} value={form.method} onChange={(e) => setForm((f) => ({ ...f, method: e.target.value as PaymentMethod, cash_account_id: null }))}>
              {(Object.keys(PAYMENT_METHODS) as PaymentMethod[]).map((method) => (
                <option key={method} value={method}>
                  {PAYMENT_METHODS[method]}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <FileField label="Bukti bayar" hint="Opsional. Foto atau PDF, maksimal 10 MB." error={err("proof")} file={proof} onChange={setProof} />

      <MoreFields
        summary={[cashName && `masuk ke ${cashName}`, incomeName].filter(Boolean).join(" · ")}
        open={!!(err("cash_account_id") || err("income_account_id") || err("reference") || err("notes"))}
      >
        <FieldRow>
          <Field label="Masuk ke" error={err("cash_account_id")} hint="Kas atau rekening yang menerima uang.">
            {(p) => <AccountSelect {...p} required accounts={accounts.data} type="cash" value={cashAccount} onChange={(id) => set("cash_account_id", id)} />}
          </Field>
          <Field label="Jenis pemasukan" error={err("income_account_id")}>
            {(p) => (
              <AccountSelect {...p} required accounts={accounts.data} type="income" value={incomeAccount} onChange={(id) => set("income_account_id", id)} />
            )}
          </Field>
        </FieldRow>
        <Field label="No. referensi" optional error={err("reference")} hint="Misalnya nomor transfer.">
          {(p) => <Input {...p} maxLength={100} value={form.reference} onChange={(e) => set("reference", e.target.value)} />}
        </Field>
        <Field label="Catatan" optional error={err("notes")}>
          {(p) => <Textarea {...p} rows={2} maxLength={2000} value={form.notes} onChange={(e) => set("notes", e.target.value)} />}
        </Field>
      </MoreFields>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="ghost" onClick={onDone}>
          Batal
        </Button>
        <Button type="submit" loading={save.isPending} disabled={over || amount <= 0 || !cashAccount || !incomeAccount}>
          Simpan pembayaran
        </Button>
      </div>
    </form>
  );
}
