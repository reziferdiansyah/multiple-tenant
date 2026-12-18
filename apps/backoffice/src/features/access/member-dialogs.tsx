"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/feedback";
import { Checkbox, Field, Input, Select } from "@/components/ui/form";
import { ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import type { Member } from "@/lib/types";
import { useRoles, useTenantMutation } from "./api";

type MemberInput = { email: string; name: string; password: string; role_ids: number[]; status: Member["status"] };

/** Tambah anggota baru (member = "new") atau ubah peran/status anggota. */
export function MemberDialog({ member, onClose }: { member: Member | "new" | null; onClose: () => void }) {
  const isNew = member === "new";

  return (
    <Dialog
      open={member !== null}
      onClose={onClose}
      title={isNew ? "Tambah anggota" : "Ubah anggota"}
      description={
        isNew
          ? "Jika email sudah terdaftar (misalnya anggota usaha lain), akun yang sama dipakai dan password tidak perlu diisi."
          : member
            ? `${member.user.name} · ${member.user.email}`
            : undefined
      }
    >
      {member !== null && <MemberForm key={isNew ? "new" : member.id} member={isNew ? null : member} onDone={onClose} />}
    </Dialog>
  );
}

function MemberForm({ member, onDone }: { member: Member | null; onDone: () => void }) {
  const toast = useToast();
  const roles = useRoles();
  const [form, setForm] = useState<MemberInput>({
    email: "",
    name: "",
    password: "",
    role_ids: member?.roles.map((r) => r.id) ?? [],
    status: member?.status ?? "active",
  });

  const save = useTenantMutation((api, input: MemberInput) =>
    member
      ? api.fetch(`/backoffice/members/${member.id}`, { method: "PATCH", body: { role_ids: input.role_ids, status: input.status } })
      : api.fetch("/backoffice/members", {
          method: "POST",
          body: { email: input.email, name: input.name || null, password: input.password || null, role_ids: input.role_ids },
        }),
  );

  const error = save.error instanceof ApiError ? save.error : null;
  const generalError = save.isError && (!error || !Object.keys(error.errors).some((k) => ["email", "name", "password", "role_ids"].includes(k)))
    ? error?.field("member") ?? errorMessage(save.error)
    : null;

  function toggleRole(id: number) {
    setForm((f) => ({ ...f, role_ids: f.role_ids.includes(id) ? f.role_ids.filter((r) => r !== id) : [...f.role_ids, id] }));
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(form, {
          onSuccess: () => {
            toast.success(
              member ? "Perubahan anggota disimpan" : "Anggota ditambahkan",
              member ? `Peran dan status ${member.user.name} sudah diperbarui.` : `${form.name || form.email} sekarang bisa masuk ke usaha ini.`,
            );
            onDone();
          },
        });
      }}
    >
      {generalError && <Alert tone="danger">{generalError}</Alert>}

      {!member && (
        <>
          <Field label="Email" error={error?.field("email")}>
            {(p) => <Input {...p} type="email" autoComplete="off" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}
          </Field>
          <Field label="Nama lengkap" error={error?.field("name")} hint="Wajib untuk akun baru.">
            {(p) => <Input {...p} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
          </Field>
          <Field label="Password awal" error={error?.field("password")} hint="Minimal 8 karakter. Berikan ke anggota secara pribadi.">
            {(p) => <Input {...p} type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />}
          </Field>
        </>
      )}

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-ink">Peran</legend>
        <p className="text-xs text-ink-muted">Peran menentukan menu yang boleh dibuka. Bisa lebih dari satu.</p>
        {roles.isPending ? (
          <p className="text-sm text-ink-muted">Memuat peran…</p>
        ) : (
          <div className="space-y-2 rounded-[var(--radius-control)] border border-line p-3">
            {roles.data?.map((role) => (
              <Checkbox
                key={role.id}
                checked={form.role_ids.includes(role.id)}
                onChange={() => toggleRole(role.id)}
                label={role.name}
                description={role.is_owner ? "Akses penuh ke semua menu, termasuk mengatur tim." : `${role.permissions?.length ?? 0} hak akses`}
              />
            ))}
          </div>
        )}
        {(error?.field("role_ids") || error?.field("role_ids.0")) && (
          <p className="text-xs text-danger-600">{error?.field("role_ids") ?? error?.field("role_ids.0")}</p>
        )}
      </fieldset>

      {member && (
        <Field label="Status" hint="Anggota nonaktif tidak bisa membuka usaha ini, tetapi datanya tetap tersimpan.">
          {(p) => (
            <Select {...p} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Member["status"] })}>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </Select>
          )}
        </Field>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onDone}>
          Batal
        </Button>
        <Button type="submit" loading={save.isPending} disabled={form.role_ids.length === 0}>
          {member ? "Simpan perubahan" : "Tambah anggota"}
        </Button>
      </div>
    </form>
  );
}

export function RemoveMemberDialog({ member, onClose }: { member: Member | null; onClose: () => void }) {
  const toast = useToast();
  const remove = useTenantMutation((api, id: number) => api.fetch(`/backoffice/members/${id}`, { method: "DELETE" }));
  const error = remove.error instanceof ApiError ? remove.error.field("member") ?? remove.error.message : remove.isError ? errorMessage(remove.error) : null;

  return (
    <Dialog
      open={member !== null}
      onClose={() => {
        remove.reset();
        onClose();
      }}
      title="Keluarkan anggota?"
      description={member ? `${member.user.name} tidak akan bisa membuka usaha ini lagi. Akunnya tetap ada dan bisa ditambahkan kembali nanti.` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button variant="danger" loading={remove.isPending} onClick={() =>
              member &&
              remove.mutate(member.id, {
                onSuccess: () => {
                  toast.success("Anggota dikeluarkan", `${member.user.name} tidak bisa lagi membuka usaha ini.`);
                  onClose();
                },
              })
            }>
            Ya, keluarkan
          </Button>
        </>
      }
    >
      {error ? <Alert tone="danger">{error}</Alert> : <p className="text-sm text-ink-muted">Tindakan ini tercatat di log aktivitas.</p>}
    </Dialog>
  );
}
