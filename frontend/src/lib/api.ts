import type { ApiResponse } from "@icmp/shared";

/**
 * Typed fetch wrapper. All calls go to /api/* which Next rewrites to the Express
 * backend (same-origin), so HttpOnly cookies flow automatically. On a 401 we try
 * a single silent refresh, then retry once.
 */

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string[]>;
  constructor(message: string, status: number, fieldErrors?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /** Skip the auto-refresh-retry (used by the refresh call itself). */
  _noRetry?: boolean;
}

/**
 * API base URL.
 * - Production / same-origin: empty string → calls hit `/api/*` (handled by the
 *   Next rewrite proxy, or by the same host serving both).
 * - Dev: set NEXT_PUBLIC_API_BASE_URL (e.g. http://localhost:4000) to call the
 *   Express backend DIRECTLY via CORS. This avoids the Turbopack dev rewrite
 *   proxy, which stalls on POST requests with a body.
 */
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

/** Build a full API URL (for direct links / fetch outside the api helper). */
export function apiUrl(path: string): string {
  return `${API_BASE}/api${path}`;
}

async function raw(path: string, options: RequestOptions = {}): Promise<Response> {
  const { body, _noRetry, headers, ...rest } = options;
  const isFormData = body instanceof FormData;
  return fetch(`${API_BASE}/api${path}`, {
    ...rest,
    credentials: "include",
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(headers ?? {}),
    },
    body: body == null ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
  });
}

async function parse<T>(res: Response): Promise<T> {
  const text = await res.text();
  const json = text ? (JSON.parse(text) as ApiResponse<T>) : ({ success: false, message: "Empty response" } as ApiResponse<T>);
  if (!res.ok || !json.success) {
    const msg = json.success ? "Request failed" : json.message;
    const errs = json.success ? undefined : json.errors;
    throw new ApiError(msg, res.status, errs);
  }
  return json.data;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let res = await raw(path, options);

  // Silent refresh on 401 (except for auth endpoints), then retry once.
  if (res.status === 401 && !options._noRetry && !path.startsWith("/auth/")) {
    const refreshed = await raw("/auth/refresh", { method: "POST", _noRetry: true });
    if (refreshed.ok) {
      res = await raw(path, { ...options, _noRetry: true });
    }
  }

  return parse<T>(res);
}

export const api = {
  get: <T>(path: string, opts?: RequestOptions) => apiFetch<T>(path, { ...opts, method: "GET" }),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    apiFetch<T>(path, { ...opts, method: "POST", body }),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    apiFetch<T>(path, { ...opts, method: "PATCH", body }),
  delete: <T>(path: string, opts?: RequestOptions) => apiFetch<T>(path, { ...opts, method: "DELETE" }),
};

/** Build a querystring from a params object (skips null/undefined/empty). */
export function qs(params: Record<string, unknown>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}
