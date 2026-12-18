"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type Status = "checking" | "ok" | "error";

export function ApiStatus() {
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    apiFetch<{ status: string }>("/health")
      .then((res) => setStatus(res.status === "ok" ? "ok" : "error"))
      .catch(() => setStatus("error"));
  }, []);

  const label = {
    checking: "Memeriksa koneksi API…",
    ok: "API terhubung",
    error: "API tidak dapat dihubungi — pastikan apps/api berjalan",
  }[status];

  const color = {
    checking: "bg-neutral-400",
    ok: "bg-green-600",
    error: "bg-red-600",
  }[status];

  return (
    <p className="flex items-center gap-2 text-sm" role="status">
      <span className={`inline-block h-2 w-2 rounded-full ${color}`} aria-hidden />
      {label}
    </p>
  );
}
