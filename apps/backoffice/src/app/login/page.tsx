"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/form";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";

export default function LoginPage() {
  const { status, login } = useSession();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === "authenticated") router.replace("/dashboard");
  }, [status, router]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password);
      router.replace("/dashboard");
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "Tidak dapat terhubung ke server. Periksa koneksi internet Anda."));
    } finally {
      setSubmitting(false);
    }
  }

  const generalError =
    error && !error.field("email") && !error.field("password")
      ? error.status === 429
        ? "Terlalu banyak percobaan masuk. Tunggu satu menit lalu coba lagi."
        : error.message
      : null;

  return (
    <main className="relative flex flex-1 items-center justify-center px-4 py-12">
      <ThemeToggle className="absolute top-4 right-4" />
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-on-accent">IW</span>
          <span className="leading-tight">
            <span className="block font-semibold text-ink">InovasiWeb Hub</span>
            <span className="block text-xs text-ink-faint">One platform • multiple businesses</span>
          </span>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-ink">Masuk ke Backoffice</h1>
        <p className="mt-1.5 text-sm text-ink-muted">Kelola website dan operasional usaha Anda dari satu tempat.</p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4" noValidate>
          {generalError && <Alert tone="danger">{generalError}</Alert>}

          <Field label="Email" error={error?.field("email")}>
            {(props) => (
              <Input
                {...props}
                type="email"
                autoComplete="email"
                inputMode="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@usaha.com"
              />
            )}
          </Field>

          <Field label="Password" error={error?.field("password")}>
            {(props) => (
              <Input {...props} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            )}
          </Field>

          <Button type="submit" loading={submitting} className="w-full">
            Masuk
          </Button>
        </form>

        <p className="mt-8 text-xs text-ink-faint">Lupa password? Hubungi Owner usaha Anda atau admin platform.</p>
      </div>
    </main>
  );
}
