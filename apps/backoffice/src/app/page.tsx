import { ApiStatus } from "./api-status";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 p-8">
      <h1 className="text-2xl font-semibold">Central Platform Backoffice</h1>
      <p className="text-sm text-neutral-600">
        Setup M0. Login, pemilih tenant, dan sidebar dinamis dikerjakan di M1.
      </p>
      <ApiStatus />
    </main>
  );
}
