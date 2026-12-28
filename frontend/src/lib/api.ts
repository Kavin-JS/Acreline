const BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";
export const APP_NAME = import.meta.env.VITE_APP_NAME ?? "Acreline";
const email: string = import.meta.env.VITE_CONTACT_EMAIL ?? "";
export const CONTACT_EMAIL = email.endsWith("@yourdomain.com") ? "" : email; // never show the .env.example placeholder

let csrf = "";
export const setCsrf = (t: string) => { csrf = t; };

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message); }
}

function messageFrom(body: any): { message: string; code?: string } {
  const d = body?.detail;
  if (typeof d === "string") return { message: d };
  if (Array.isArray(d)) return { message: d.map((e: any) => `${(e.loc || []).slice(1).join(" › ")}: ${String(e.msg).replace("Value error, ", "")}`).join("; ") };
  if (d?.message) return { message: d.message, code: d.code };
  return { message: "Something went wrong. Please try again." };
}

export async function api<T = any>(path: string, opts: { method?: string; body?: any; form?: FormData } = {}): Promise<T> {
  const method = opts.method ?? (opts.body || opts.form ? "POST" : "GET");
  const headers: Record<string, string> = {};
  if (method !== "GET") headers["X-CSRF-Token"] = csrf;
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(opts.body); }
  let res: Response;
  try { res = await fetch(BASE + path, { method, headers, body, credentials: "include" }); }
  catch { throw new ApiError(0, "Cannot reach the server. Check your connection and try again."); }
  const data = await res.json().catch(() => null);
  if (!res.ok) { const m = messageFrom(data); throw new ApiError(res.status, m.message, m.code); }
  return data as T;
}

export const apiUrl = (p: string) => BASE + p;
export const COMPANY_NAME = import.meta.env.VITE_COMPANY_NAME ?? "";
export const COMPANY_REG = import.meta.env.VITE_COMPANY_REG ?? "";
export const COMPANY_ADDRESS = import.meta.env.VITE_COMPANY_ADDRESS ?? "";
export const CONTACT_HOURS = import.meta.env.VITE_CONTACT_HOURS ?? "";
