import { ReactNode } from "react";
import { STATUS_LABEL } from "../lib/format";

const TONE: Record<string, string> = {
  SUBMITTED: "bg-slate/10 text-slate", UNDER_REVIEW: "bg-blue-100 text-blue-900", MORE_INFORMATION_REQUIRED: "bg-amber-100 text-amber-900",
  QUALIFIED: "bg-ink-100 text-ink", CONTACTED: "bg-blue-100 text-blue-900", NEGOTIATION: "bg-indigo-100 text-indigo-900",
  DUE_DILIGENCE: "bg-indigo-100 text-indigo-900", APPROVED_FOR_NEXT_STAGE: "bg-ink-100 text-ink", REFERRED: "bg-purple-100 text-purple-900",
  COMPLETED: "bg-ink text-white", REJECTED: "bg-red-100 text-red-900", WITHDRAWN: "bg-slate/10 text-slate-500", CLOSED: "bg-slate/10 text-slate-500",
};
export const StatusBadge = ({ status }: { status: string }) => (
  <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[status] ?? ""}`}>{STATUS_LABEL[status] ?? status}</span>
);

export const Alert = ({ kind = "error", children }: { kind?: "error" | "ok" | "info"; children: ReactNode }) => (
  <div role={kind === "error" ? "alert" : "status"} className={`rounded border px-3 py-2 text-sm ${kind === "error" ? "border-red-300 bg-red-50 text-red-900" : kind === "ok" ? "border-ink/30 bg-ink-100 text-ink" : "border-gold/50 bg-gold/10 text-slate"}`}>{children}</div>
);

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="block"><span className="label">{label}</span>{children}{hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}</label>
);

export const Check = ({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-ink" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span>{label}</span></label>
);

export const Spinner = () => (
  <div className="mx-auto max-w-5xl animate-pulse space-y-3 px-4 py-8" role="status" aria-label="Loading">
    <div className="h-8 w-1/3 rounded bg-slate/10" /><div className="h-24 rounded-md bg-slate/10" /><div className="h-24 rounded-md bg-slate/[0.07]" /><div className="h-24 rounded-md bg-slate/[0.05]" />
  </div>
);
export const Empty = ({ children }: { children: ReactNode }) => <p className="py-8 text-center text-sm text-slate-500">{children}</p>;
export const Row = ({ k, v }: { k: string; v: ReactNode }) => (
  <div className="flex justify-between gap-4 border-b border-slate/10 py-1.5 text-sm last:border-0"><dt className="text-slate-500">{k}</dt><dd className="text-right font-medium">{v ?? "—"}</dd></div>
);
export const yn = (v: boolean | null | undefined) => v == null ? "Not stated" : v ? "Yes" : "No";

const EDGE: Record<string, string> = {
  SUBMITTED: "border-l-slate/40", UNDER_REVIEW: "border-l-blue-500", MORE_INFORMATION_REQUIRED: "border-l-amber-500", QUALIFIED: "border-l-emerald-600",
  CONTACTED: "border-l-blue-500", NEGOTIATION: "border-l-indigo-500", DUE_DILIGENCE: "border-l-indigo-500", APPROVED_FOR_NEXT_STAGE: "border-l-emerald-600",
  REFERRED: "border-l-purple-500", COMPLETED: "border-l-ink", REJECTED: "border-l-red-400", WITHDRAWN: "border-l-slate/25", CLOSED: "border-l-slate/25",
};
export const edge = (status: string) => `border-l-4 ${EDGE[status] ?? "border-l-slate/30"}`;
