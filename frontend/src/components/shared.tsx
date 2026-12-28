import { useRef, useState } from "react";
import { api, apiUrl, ApiError } from "../lib/api";
import { dt, STATUS_LABEL, UNIT_LABEL, inr } from "../lib/format";
import { Alert, Row, StatusBadge, yn } from "./ui";

export const DOC_TYPES: Record<string, string> = { PHOTO: "Land photo", OWNERSHIP_DOCUMENT: "Ownership document", PATTA_CHITTA: "Patta / Chitta", ENCUMBRANCE_CERTIFICATE: "Encumbrance certificate", TITLE_DEED: "Title deed", OTHER: "Other" };

export function Timeline({ history }: { history: any[] }) {
  return (
    <ol className="space-y-3 border-l-2 border-gold/60 pl-4">
      {[...history].reverse().map((h, i) => (
        <li key={i}><StatusBadge status={h.new_status} /><span className="ml-2 text-xs text-slate-500">{dt(h.changed_at)}</span>
          {h.remarks && <p className="mt-1 text-sm">{h.remarks}</p>}</li>
      ))}
    </ol>
  );
}

export function Docs({ docs, admin = false, onChange }: { docs: any[]; admin?: boolean; onChange?: () => void }) {
  const base = admin ? "/admin/documents/" : "/documents/";
  const verify = async (id: string, verification_status: string) => { await api(`/admin/documents/${id}`, { method: "PATCH", body: { verification_status } }); onChange?.(); };
  if (!docs.length) return <p className="text-sm text-slate-500">No files attached.</p>;
  return (
    <ul className="divide-y divide-slate/10">
      {docs.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
          <span><a className="font-medium text-ink underline" href={apiUrl(`${base}${d.id}/download`)} target="_blank" rel="noreferrer">{d.filename}</a> <span className="text-slate-500">· {DOC_TYPES[d.document_type]} · {(d.size / 1024).toFixed(0)} KB</span></span>
          {admin ? (
            <select aria-label="Verification status" className="input w-auto py-1" value={d.verification_status} onChange={(e) => verify(d.id, e.target.value)}>
              {["PENDING", "UNDER_REVIEW", "VERIFIED", "REJECTED"].map((s) => <option key={s} value={s}>{s.replace("_", " ").toLowerCase()}</option>)}
            </select>
          ) : <span className="text-xs text-slate-500">{d.verification_status === "VERIFIED" ? "Checked by us" : "Received"}</span>}
        </li>
      ))}
    </ul>
  );
}

export function Uploader({ appId, onDone }: { appId: string; onDone: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [type, setType] = useState("PHOTO"); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const go = async () => {
    const files = Array.from(ref.current?.files ?? []);
    if (!files.length) { setErr("Choose at least one file."); return; }
    setBusy(true); setErr("");
    try {
      for (const file of files) { const form = new FormData(); form.append("document_type", type); form.append("file", file); await api(`/applications/${appId}/documents`, { form }); }
      if (ref.current) ref.current.value = ""; onDone();
    } catch (x) { setErr((x as ApiError).message); onDone(); } finally { setBusy(false); }
  };
  return (
    <div className="mt-3 space-y-2">
      {err && <Alert>{err}</Alert>}
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="File type" className="input w-auto" value={type} onChange={(e) => setType(e.target.value)}>{Object.entries(DOC_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input ref={ref} type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" className="text-sm" aria-label="Files" />
        <button className="btn-ghost" onClick={go} disabled={busy}>{busy ? "Uploading…" : "Upload"}</button>
      </div>
      <p className="text-xs text-slate-500">JPG, PNG, WebP or PDF, up to 10 MB each. Do not upload Aadhaar, PAN or bank details.</p>
    </div>
  );
}

export function Details({ a, stack = false }: { a: any; admin?: boolean; stack?: boolean }) {
  const p = a.property;
  return (
    <div className={`grid gap-4 ${stack ? "" : "md:grid-cols-2"}`}>
      <section className="panel"><h2 className="mb-2 text-lg font-semibold">Property</h2><dl>
        <Row k="Location" v={[p.village, p.taluk, p.district, p.state, p.pincode].filter(Boolean).join(", ")} />
        <Row k="Landmark" v={p.landmark} /><Row k="Survey / subdivision" v={[p.survey_number, p.subdivision_number].filter(Boolean).join(" / ") || null} />
        <Row k="Area" v={`${p.land_area} ${UNIT_LABEL[p.area_unit]} (${Math.round(p.area_sqft).toLocaleString("en-IN")} sq ft)`} />
        <Row k="Land type" v={p.land_type.toLowerCase()} /><Row k="Ownership" v={`${p.ownership_type.toLowerCase()}, ${p.owner_count} ${p.owner_count === 1 ? "owner" : "owners"}`} />
        {p.owners?.length > 0 && <Row k="Owner names" v={p.owners.map((o: any) => o.name).join(", ")} />}
        <Row k="Road access" v={yn(p.road_access)} /><Row k="Water" v={yn(p.water_availability)} /><Row k="Electricity" v={yn(p.electricity_availability)} />
        <Row k="Estimated market value" v={inr(p.estimated_market_value)} /><Row k="Existing mortgage" v={yn(p.has_existing_mortgage)} /><Row k="Legal dispute" v={yn(p.has_legal_dispute)} />
      </dl></section>
      <section className="panel">
        {a.sale && (<><h2 className="mb-2 text-lg font-semibold">Sale details</h2><dl>
          <Row k="Expected price" v={inr(a.sale.expected_selling_price)} /><Row k="Negotiable" v={yn(a.sale.price_negotiable)} />
          <Row k="Ownership documents" v={yn(a.sale.ownership_document_available)} /><Row k="Patta" v={yn(a.sale.patta_available)} /><Row k="Chitta" v={yn(a.sale.chitta_available)} />
          <Row k="Encumbrance certificate" v={yn(a.sale.encumbrance_certificate_available)} /><Row k="Title deed" v={yn(a.sale.title_deed_available)} /><Row k="Comments" v={a.sale.additional_information} />
        </dl></>)}
        {a.loan && (<><h2 className="mb-2 text-lg font-semibold">Loan details</h2><dl>
          <Row k="Funding preference" v={{ DIRECT: "Directly from us", EXTERNAL: "External lender", EITHER: "Either" }[a.loan.funding_route as string]} />
          <Row k="Amount requested" v={inr(a.loan.required_loan_amount)} /><Row k="Purpose" v={a.loan.loan_purpose} />
          <Row k="Preferred tenure" v={a.loan.preferred_tenure_months ? `${a.loan.preferred_tenure_months} months` : null} />
          <Row k="Occupation" v={a.loan.occupation} /><Row k="Monthly income" v={a.loan.monthly_income_range} /><Row k="Existing loans" v={a.loan.existing_loan_details} />
          <Row k="Ownership documents" v={yn(a.loan.ownership_document_available)} /><Row k="Comments" v={a.loan.additional_information} />
        </dl></>)}
      </section>
    </div>
  );
}
export { STATUS_LABEL };
