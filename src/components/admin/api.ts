"use client";

/** Small fetch wrapper for the admin API. Throws an Error with the server's message on failure. */
export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(url, {
    method: opts.method || "GET",
    headers: opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && typeof window !== "undefined") {
    window.location.href = `/admin/login?next=${encodeURIComponent(window.location.pathname)}`;
  }
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data as T;
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

export const fmtDate = (d?: string | Date) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "";

export const statusTone: Record<string, string> = {
  Active: "ea-b-green",
  Lead: "ea-b-blue",
  Inactive: "ea-b-grey",
  Draft: "ea-b-grey",
  Sent: "ea-b-blue",
  "Partially Paid": "ea-b-amber",
  Paid: "ea-b-green",
  Cancelled: "ea-b-red",
};
