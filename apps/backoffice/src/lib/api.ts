const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors: Record<string, string[]> = {},
  ) {
    super(message);
  }

  /** Pesan error pertama untuk field tertentu (validasi 422). */
  field(name: string): string | undefined {
    return this.errors[name]?.[0];
  }
}

type ApiOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  /** Tenant aktif; dikirim sebagai X-Tenant-Id dan divalidasi oleh API. */
  tenantId?: number | null;
};

function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie.split("; ").find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split("=")[1]) : undefined;
}

/** Sanctum SPA: ambil cookie XSRF-TOKEN sebelum request yang mengubah data. */
async function ensureCsrfCookie(): Promise<void> {
  if (readCookie("XSRF-TOKEN")) return;
  await fetch(`${API_URL}/sanctum/csrf-cookie`, { credentials: "include" });
}

/**
 * Fetch wrapper untuk Backoffice API (/api/v1/...).
 * Mengirim cookie session Sanctum, X-XSRF-TOKEN, dan header tenant aktif.
 */
export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { tenantId, headers, body, method = "GET", ...init } = options;

  if (method !== "GET" && method !== "HEAD") {
    await ensureCsrfCookie();
  }

  const xsrf = readCookie("XSRF-TOKEN");
  // FormData (upload file): browser yang mengisi Content-Type beserta boundary.
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;

  const response = await fetch(`${API_URL}/api/v1${path}`, {
    ...init,
    method,
    credentials: "include",
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    headers: {
      Accept: "application/json",
      ...(isForm ? {} : { "Content-Type": "application/json" }),
      "X-Requested-With": "XMLHttpRequest",
      ...(xsrf ? { "X-XSRF-TOKEN": xsrf } : {}),
      ...(tenantId ? { "X-Tenant-Id": String(tenantId) } : {}),
      ...headers,
    },
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new ApiError(response.status, data.message ?? response.statusText, data.errors ?? {});
  }

  return response.status === 204 ? (undefined as T) : response.json();
}

export type Paginated<T> = {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
};
