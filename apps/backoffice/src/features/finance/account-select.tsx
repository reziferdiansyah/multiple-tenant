"use client";

import { Select } from "@/components/ui/form";
import type { Account, AccountType } from "@/lib/types";
import { accountLabel } from "./api";

/**
 * Pilihan akun satu jenis. Akun nonaktif disembunyikan, kecuali yang sedang terpilih
 * (data lama tetap terbaca).
 */
export function AccountSelect({
  accounts,
  type,
  value,
  onChange,
  placeholder,
  ...props
}: {
  accounts: Account[] | undefined;
  type: AccountType;
  value: number | null;
  onChange: (id: number | null) => void;
  placeholder?: string;
} & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "value" | "onChange">) {
  const options = (accounts ?? []).filter((account) => account.type === type && (account.is_active || account.id === value));
  return (
    <Select {...props} value={value ?? ""} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((account) => (
        <option key={account.id} value={account.id}>
          {accountLabel(account)}
          {!account.is_active ? " (nonaktif)" : ""}
        </option>
      ))}
    </Select>
  );
}

/** Akun bawaan pertama yang aktif, untuk nilai awal form. */
export function defaultAccount(accounts: Account[] | undefined, type: AccountType, preferName?: RegExp): number | null {
  const options = (accounts ?? []).filter((account) => account.type === type && account.is_active);
  return (preferName ? options.find((account) => preferName.test(account.name)) : undefined)?.id ?? options[0]?.id ?? null;
}
