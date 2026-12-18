const dateFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });
const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function formatDate(value: string | null | undefined): string {
  return value ? dateFormatter.format(new Date(value)) : "—";
}

export function formatDateTime(value: string | null | undefined): string {
  return value ? dateTimeFormatter.format(new Date(value)) : "—";
}

/** Pesan error yang ramah untuk ditampilkan di atas form. */
export function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string" && error.message) {
    const status = (error as { status?: number }).status;
    if (status === 0) return "Tidak dapat terhubung ke server. Periksa koneksi internet Anda.";
    if (status === 403) return "Anda tidak punya izin untuk melakukan ini.";
    return error.message;
  }
  return "Terjadi kesalahan. Coba lagi.";
}

/** Inisial dua huruf untuk avatar usaha atau user: "Emod Bor" -> "EB". */
export function initialsOf(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/** Tanggal lokal YYYY-MM-DD (nilai input type="date"). */
export function isoDate(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
