const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5301").replace(
  /\/$/,
  "",
);

/** Token stored after sign-in; failure triage also reads this key. */
export const ACCESS_TOKEN_STORAGE_KEY = "releaseforge.accessToken";

const DEMO_EMAIL = process.env.NEXT_PUBLIC_DEMO_EMAIL ?? "sarah.wilson@releaseforge.io";
const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "Releaseforge#2026";

let loginPromise: Promise<string> | null = null;

function readToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
}

async function signIn(): Promise<string> {
  loginPromise ??= (async () => {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: DEMO_EMAIL, password: DEMO_PASSWORD }),
    });

    if (!response.ok) throw new Error("Unable to sign in to the ReleaseForge API.");

    const data = (await response.json()) as { token: string };
    window.localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, data.token);
    return data.token;
  })().finally(() => {
    loginPromise = null;
  });

  return loginPromise;
}

async function accessToken(): Promise<string> {
  if (typeof window === "undefined") return "";
  return readToken() ?? (await signIn());
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function isApiError(error: unknown, status?: number): error is ApiError {
  return error instanceof ApiError && (status === undefined || error.status === status);
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      message?: string;
      Message?: string;
      title?: string;
      errors?: Record<string, string[]>;
    };
    const validation = body.errors
      ? Object.values(body.errors).flat().join(" ")
      : "";
    return validation || body.message || body.Message || body.title || `Request failed (${response.status}).`;
  } catch {
    return `Request failed (${response.status}).`;
  }
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
  retried = false,
): Promise<T> {
  const token = await accessToken();
  const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(init?.body && !isFormData ? { "Content-Type": "application/json" } : {}),
    ...((init?.headers as Record<string, string> | undefined) ?? {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });

  if (response.status === 401 && !retried) {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
    }
    return apiFetch<T>(path, init, true);
  }

  if (!response.ok) throw new ApiError(await readErrorMessage(response), response.status);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function apiGet<T>(path: string): Promise<T> {
  return apiFetch<T>(path);
}

export function apiPost<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, { method: "POST", body: JSON.stringify(body) });
}

export function apiPut<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, { method: "PUT", body: JSON.stringify(body) });
}

export function apiDelete(path: string): Promise<void> {
  return apiFetch<void>(path, { method: "DELETE" });
}

export function apiPostForm<T>(path: string, form: FormData): Promise<T> {
  return apiFetch<T>(path, { method: "POST", body: form });
}

/** Fetches a protected file with the bearer token and returns its bytes. */
export async function apiDownload(path: string): Promise<Blob> {
  const token = await accessToken();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!response.ok) throw new ApiError(`Download failed (${response.status}).`, response.status);
  return response.blob();
}
