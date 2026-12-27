export const API_BASE =
  (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000").replace(/\/+$/, "");

let tokenCache: { token: string; expiresAt: number } | null = null;

export async function getAuthToken(force = false): Promise<string | null> {
  if (!force && tokenCache && tokenCache.expiresAt > Date.now()) return tokenCache.token;
  try {
    const response = await fetch("/api/auth/token", { credentials: "include", cache: "no-store" });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data?.token) return null;
    tokenCache = { token: data.token, expiresAt: Date.now() + 10 * 60 * 1000 };
    return data.token as string;
  } catch {
    return null;
  }
}

export function clearAuthToken() {
  tokenCache = null;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = false, headers, ...rest } = options;

  async function send(token: string | null) {
    const finalHeaders = new Headers(headers);
    if (rest.body && !(rest.body instanceof FormData) && !finalHeaders.has("Content-Type")) {
      finalHeaders.set("Content-Type", "application/json");
    }
    if (token) finalHeaders.set("Authorization", `Bearer ${token}`);
    const response = await fetch(`${API_BASE}${path}`, {
      ...rest,
      headers: finalHeaders,
      cache: "no-store",
    });
    const text = await response.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { message: text };
    }
    return { response, data };
  }

  let token: string | null = null;
  if (auth) token = await getAuthToken();
  let { response, data } = await send(token);

  if (auth && response.status === 401) {
    clearAuthToken();
    const refreshed = await getAuthToken(true);
    if (refreshed && refreshed !== token) {
      token = refreshed;
      ({ response, data } = await send(token));
    }
  }

  if (!response.ok) {
    const message =
      (data as { message?: string })?.message || `Request failed with status ${response.status}`;
    if (response.status === 401) clearAuthToken();
    throw new Error(message);
  }
  return data as T;
}

export function buildQuery(params: Record<string, string | number | undefined | null>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  }
  const qs = query.toString();
  return qs ? `?${qs}` : "";
}

export async function uploadImage(file: File): Promise<string> {
  async function send(token: string) {
    const form = new FormData();
    form.append("image", file);
    const response = await fetch(`${API_BASE}/api/uploads/image`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    const data = (await response.json().catch(() => null)) as { url?: string; message?: string } | null;
    return { response, data };
  }

  let token = await getAuthToken();
  if (!token) throw new Error("Please log in to upload images");
  let result = await send(token);

  if (result.response.status === 401) {
    clearAuthToken();
    const refreshed = await getAuthToken(true);
    if (refreshed && refreshed !== token) {
      token = refreshed;
      result = await send(token);
    }
  }

  if (result.response.status === 401) clearAuthToken();
  if (!result.response.ok || !result.data?.url) {
    throw new Error(result.data?.message || "Image upload failed");
  }
  return result.data.url;
}
