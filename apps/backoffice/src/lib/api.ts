const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

type ApiOptions = RequestInit & {
  /** Tenant aktif; dikirim sebagai X-Tenant-Id dan divalidasi oleh API (M1). */
  tenantId?: number | string;
};

/**
 * Fetch wrapper untuk Backoffice API (/api/v1/...).
 * Mengirim cookie Sanctum (credentials: include) dan header tenant aktif.
 */
export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { tenantId, headers, ...init } = options;

  const response = await fetch(`${API_URL}/api/v1${path}`, {
    ...init,
    credentials: "include",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
      ...(tenantId !== undefined ? { "X-Tenant-Id": String(tenantId) } : {}),
      ...headers,
    },
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(response.status, body.message ?? response.statusText, body.errors);
  }

  return response.status === 204 ? (undefined as T) : response.json();
}
