"use client";

import { useState } from "react";
import { RequirePermission } from "@/components/layout/require-permission";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Dialog } from "@/components/ui/dialog";
import { Alert, Badge, Card, CardHeader, PageHeader } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useTenantMutation } from "@/features/access/api";
import { ACCOUNT_TYPES, useAccounts } from "@/features/finance/api";
import { formatRupiah } from "@/features/sales/api";
import { ConfirmDialog } from "@/features/sales/confirm";
import { ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import type { Account, AccountType } from "@/lib/types";

const TYPES: AccountType[] = ["cash", "income", "expense"];
const ICONS = { cash: "wallet", income: "arrowDownLeft", expense: "receipt" } as const;

export default function AccountsPage() {
  return (
    <RequirePermission permission="accounts.manage">
      <Accounts />
    </RequirePermission>
  );
}

function Accounts() {
  const accounts = useAccounts();
  const toast = useToast();
  const [editing, setEditing] = useState<{ type: AccountType; account: Account | null } | null>(null);
  const [removing, setRemoving] = useState<Account | null>(null);

  const toggle = useTenantMutation((api, account: Account) =>
    api.fetch(`/backoffice/accounts/${account.id}`, { method: "PATCH", body: { is_active: !account.is_active } }),
  );
  const remove = useTenantMutation((api, id: number) => api.fetch(`/backoffice/accounts/${id}`, { method: "DELETE" }));

  return (
    <>
      <PageHeader title="Daftar Akun" />

      {accounts.isPending ? (
        <div className="grid gap-5 xl:grid-cols-3">
          {TYPES.map((t) => (
            <Skeleton key={t} className="h-72 w-full" />
          ))}
        </div>
      ) : accounts.isError ? (
        <Alert tone="danger">{errorMessage(accounts.error)}</Alert>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-3">
          {TYPES.map((type) => {
            const list = accounts.data.filter((a) => a.type === type);
            const total = type === "cash" ? list.reduce((sum, a) => sum + Number(a.balance ?? 0), 0) : null;
            return (
              <Card key={type}>
                <CardHeader
                  title={ACCOUNT_TYPES[type].label}
                  icon={ICONS[type]}
                  description={ACCOUNT_TYPES[type].hint}
                  actions={
                    <Button variant="secondary" size="sm" onClick={() => setEditing({ type, account: null })}>
                      <Icon name="plus" />
                      Tambah
                    </Button>
                  }
                />
                <ul className="divide-y divide-line">
                  {list.map((account) => (
                    <li key={account.id} className={cn("flex items-center gap-3 px-5 py-3", !account.is_active && "opacity-60")}>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-x-2 text-sm font-medium text-ink">
                          {account.code && <span className="font-normal text-ink-faint tabular-nums">{account.code}</span>}
                          {account.name}
                          {!account.is_active && <Badge>Nonaktif</Badge>}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {account.description ?? (account.usage_count ? `Dipakai ${account.usage_count} transaksi` : "Belum dipakai")}
                        </p>
                      </div>
                      {account.balance !== undefined && (
                        <p className={cn("text-sm font-medium tabular-nums", Number(account.balance) < 0 ? "text-danger-600" : "text-ink")}>
                          {formatRupiah(account.balance)}
                        </p>
                      )}
                      <div className="flex shrink-0">
                        <IconButton icon="edit" label={`Ubah ${account.name}`} onClick={() => setEditing({ type, account })} />
                        <IconButton
                          icon="power"
                          label={account.is_active ? `Nonaktifkan ${account.name}` : `Aktifkan ${account.name}`}
                          onClick={() =>
                            toggle.mutate(account, {
                              onSuccess: () =>
                                toast.success(
                                  account.is_active ? "Akun dinonaktifkan" : "Akun diaktifkan",
                                  account.is_active ? "Tidak muncul lagi di pilihan saat mencatat." : undefined,
                                ),
                              onError: (e) => toast.error("Gagal mengubah akun", errorMessage(e)),
                            })
                          }
                        />
                        {!account.is_default && !account.usage_count && (
                          <IconButton icon="trash" tone="danger" label={`Hapus ${account.name}`} onClick={() => setRemoving(account)} />
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                {total !== null && (
                  <div className="flex items-baseline justify-between border-t border-line px-5 py-3 text-sm">
                    <span className="text-ink-muted">Total saldo</span>
                    <span className="font-semibold text-ink tabular-nums">{formatRupiah(total)}</span>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <p className="mt-5 max-w-2xl text-xs leading-relaxed text-ink-muted">
        Saldo kas & bank = saldo awal + pembayaran yang masuk − pengeluaran yang dibayar dari akun itu. Akun bawaan dan akun yang sudah dipakai tidak bisa
        dihapus; nonaktifkan saja agar tidak muncul di pilihan.
      </p>

      <AccountDialog state={editing} onClose={() => setEditing(null)} />

      <ConfirmDialog
        open={removing !== null}
        title="Hapus akun ini?"
        description={removing?.name}
        confirmLabel="Hapus akun"
        tone="danger"
        loading={remove.isPending}
        onClose={() => setRemoving(null)}
        onConfirm={() =>
          removing &&
          remove.mutate(removing.id, {
            onSuccess: () => {
              toast.success("Akun dihapus");
              setRemoving(null);
            },
            onError: (e) => toast.error("Akun gagal dihapus", errorMessage(e)),
          })
        }
      />
    </>
  );
}

function AccountDialog({ state, onClose }: { state: { type: AccountType; account: Account | null } | null; onClose: () => void }) {
  const type = state?.type ?? "expense";
  const account = state?.account ?? null;
  return (
    <Dialog
      open={state !== null}
      onClose={onClose}
      title={account ? `Ubah ${account.name}` : `Tambah akun ${ACCOUNT_TYPES[type].label.toLowerCase()}`}
      description={ACCOUNT_TYPES[type].hint}
    >
      {state && <AccountForm key={account?.id ?? type} type={type} account={account} onDone={onClose} />}
    </Dialog>
  );
}

function AccountForm({ type, account, onDone }: { type: AccountType; account: Account | null; onDone: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState({
    name: account?.name ?? "",
    code: account?.code ?? "",
    description: account?.description ?? "",
    opening_balance: account && Number(account.opening_balance) !== 0 ? String(Number(account.opening_balance)) : "",
  });
  const set = <K extends keyof typeof form>(key: K, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const save = useTenantMutation((api, f: typeof form) => {
    const body = {
      name: f.name.trim(),
      code: f.code.trim() || null,
      description: f.description.trim() || null,
      ...(type === "cash" ? { opening_balance: f.opening_balance.trim() || 0 } : {}),
    };
    return account
      ? api.fetch(`/backoffice/accounts/${account.id}`, { method: "PATCH", body })
      : api.fetch("/backoffice/accounts", { method: "POST", body: { ...body, type } });
  });
  const error = save.error instanceof ApiError ? save.error : null;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(form, {
          onSuccess: () => {
            toast.success(account ? "Akun disimpan" : "Akun ditambahkan", form.name);
            onDone();
          },
          onError: (e) =>
            toast.error("Akun belum tersimpan", e instanceof ApiError && e.status === 422 ? "Periksa kembali isian yang ditandai merah." : errorMessage(e)),
        });
      }}
    >
      <Field label="Nama akun" error={error?.field("name")}>
        {(p) => (
          <Input
            {...p}
            required
            autoFocus
            maxLength={100}
            placeholder={type === "cash" ? "Contoh: Rekening BRI" : type === "income" ? "Contoh: Jasa Servis Pompa" : "Contoh: Oli Mesin"}
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Kode" error={error?.field("code")} hint="Opsional, contoh 5-110.">
          {(p) => <Input {...p} maxLength={20} value={form.code} onChange={(e) => set("code", e.target.value)} />}
        </Field>
        {type === "cash" && (
          <Field label="Saldo awal (Rp)" error={error?.field("opening_balance")} hint="Uang yang sudah ada sebelum mulai mencatat.">
            {(p) => (
              <Input
                {...p}
                type="number"
                inputMode="decimal"
                step="any"
                className="tabular-nums"
                value={form.opening_balance}
                onChange={(e) => set("opening_balance", e.target.value)}
              />
            )}
          </Field>
        )}
      </div>
      <Field label="Keterangan" error={error?.field("description")} hint={type === "cash" ? "Contoh: nomor rekening dan atas nama." : undefined}>
        {(p) => <Input {...p} maxLength={255} value={form.description} onChange={(e) => set("description", e.target.value)} />}
      </Field>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="ghost" onClick={onDone}>
          Batal
        </Button>
        <Button type="submit" loading={save.isPending}>
          {account ? "Simpan" : "Tambah akun"}
        </Button>
      </div>
    </form>
  );
}
