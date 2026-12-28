import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { areaHint, day, inr, inrWords, STATES, STATUS_HELP, TYPE_LABEL, UNIT_LABEL } from "../lib/format";
import { Alert, Check, Field, Spinner, StatusBadge, edge } from "../components/ui";
import { EmptyPlot } from "../components/art";
import { Icon } from "../components/icons";
import { Details, Docs, Timeline, Uploader } from "../components/shared";

export function Dashboard() {
  const { user } = useAuth();
  const [apps, setApps] = useState<any[] | null>(null);
  useEffect(() => { api("/applications").then(setApps); }, []);
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-semibold sm:text-3xl">My applications</h1><p className="text-sm text-slate-500">Signed in as {user?.full_name}</p></div>
        {apps && apps.length > 0 && <div className="flex flex-wrap gap-2"><Link className="btn-primary" to="/dashboard/applications/new?type=LAND_SELL">Sell land</Link><Link className="btn-ghost" to="/dashboard/applications/new?type=LAND_LOAN">Loan against land</Link></div>}
      </div>
      {apps && apps.length > 0 && (() => {
        const need = apps.filter((a) => a.status === "MORE_INFORMATION_REQUIRED");
        const live = apps.filter((a) => !["REJECTED", "WITHDRAWN", "CLOSED", "COMPLETED"].includes(a.status)).length;
        return (<div className="mb-5 space-y-3">
          <div className="grid grid-cols-3 gap-2 sm:gap-3">{[["Inquiries", apps.length], ["Open", live], ["Need you", need.length]].map(([k, v]) => (<div key={k as string} className={`panel !p-3 text-center sm:!p-4 ${k === "Need you" && need.length ? "border-gold bg-gold/10" : ""}`}><p className="font-serif text-2xl font-semibold text-ink sm:text-3xl">{v}</p><p className="text-xs text-slate-500 sm:text-sm">{k}</p></div>))}</div>
          {need.map((a) => (<Link key={a.id} to={`/dashboard/applications/${a.id}`} className="flex items-center justify-between gap-3 rounded-md border border-gold bg-gold/10 p-4 hover:shadow-md"><span className="flex items-center gap-3 text-sm"><Icon name="mail" className="shrink-0 text-gold-dark" /><span><b>{a.application_number}</b> needs more information from you.</span></span><Icon name="arrow" className="shrink-0 text-ink" /></Link>))}
        </div>);
      })()}
      {!apps ? <Spinner /> : apps.length === 0 ? (
        <div className="panel flex flex-col items-center gap-4 py-10 text-center">
          <EmptyPlot className="h-auto w-56" />
          <div><h2 className="text-xl font-semibold">Nothing here yet</h2><p className="mx-auto mt-1 max-w-sm text-sm">Tell us about a plot you want to sell, or land you want to borrow against. It takes a few minutes and costs nothing.</p></div>
          <div className="flex flex-wrap justify-center gap-2"><Link className="btn-primary" to="/dashboard/applications/new?type=LAND_SELL">Sell land</Link><Link className="btn-ghost" to="/dashboard/applications/new?type=LAND_LOAN">Loan against land</Link></div>
        </div>
      ) : (
        <ul className="space-y-3">
          {apps.map((a) => (
            <li key={a.id}><Link to={`/dashboard/applications/${a.id}`} className={`panel block hover:shadow-md ${edge(a.status)}`}>
              <div className="flex flex-wrap items-start justify-between gap-2"><p className="font-serif text-lg font-semibold text-ink">{a.application_number}</p><StatusBadge status={a.status} /></div>
              <p className="mt-0.5 text-sm text-slate-500">{TYPE_LABEL[a.application_type]} · submitted {day(a.submitted_at)}</p>
              <p className="mt-2 text-sm font-medium">{[a.village, a.district, a.state].filter(Boolean).join(", ")}</p>
              <p className="text-sm">{a.land_area} {UNIT_LABEL[a.area_unit]} · {inr(a.amount)}</p>
              <p className="mt-2 border-t border-slate/10 pt-2 text-sm text-slate-500">{STATUS_HELP[a.status]}</p>
            </Link></li>
          ))}
        </ul>
      )}
    </div>
  );
}

const blank = { state: "", district: "", taluk: "", village: "", pincode: "", landmark: "", survey_number: "", subdivision_number: "", land_area: "", area_unit: "ACRE", land_type: "AGRICULTURAL", ownership_type: "INDIVIDUAL", owner_count: 1, owners: [] as string[], road_access: false, water_availability: false, electricity_availability: false, estimated_market_value: "", has_existing_mortgage: false, has_legal_dispute: false,
  expected_selling_price: "", price_negotiable: true, ownership_document_available: false, patta_available: false, chitta_available: false, encumbrance_certificate_available: false, title_deed_available: false, additional_information: "",
  funding_route: "EITHER", required_loan_amount: "", loan_purpose: "", preferred_tenure_months: "", occupation: "", monthly_income_range: "", existing_loan_details: "",
  consent_data_processing: false, consent_external_sharing: false };

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (<section className="panel space-y-4"><h2 className="font-serif text-xl font-semibold text-ink">{title}</h2><div className="grid gap-4 sm:grid-cols-2">{children}</div></section>);
const num = (v: string) => (v === "" ? null : v);

const TIPS: Record<string, string[]> = {
  "0": ["Not sure of the taluk or village? Fill in what you know. State and district are enough to start.", "A PIN code helps us place the land."],
  "1": ["Survey numbers are often written like 142/3A, with the subdivision after the slash.", "If your records use guntha, kanal or bigha, note it in the comments. Their size differs by state.", "Your market-value estimate is only a guide for us."],
  "2": ["List every owner. With joint ownership, all owners usually need to agree to a sale or to pledge the land.", "Tick only the papers you actually have. You can send them later."],
  "3s": ["A realistic price helps us decide. You can mark it as negotiable.", "We never publish your price or details."],
  "3l": ["Your own estimate of the land’s value won’t set the loan amount. Valuation and title checks do.", "Choose “Either” if you are open to both routes."],
  "4": ["Photos of the boundary, the road and any water source help us most.", "Please don’t upload Aadhaar, PAN or bank details.", "You can add more files after you submit."],
};
const Tips = ({ step, loan }: { step: number; loan: boolean }) => (
  <aside className="hidden lg:block"><div className="sticky top-24 rounded-md border border-slate/15 border-l-4 border-l-gold bg-white p-5">
    <p className="flex items-center gap-2 font-serif text-lg font-semibold text-ink"><Icon name="eye" size={18} />Good to know</p>
    <ul className="mt-3 space-y-3 text-sm">{(TIPS[step === 3 ? (loan ? "3l" : "3s") : String(step)] ?? []).map((t) => <li key={t}>{t}</li>)}</ul>
    <p className="mt-4 border-t border-slate/10 pt-3 text-xs text-slate-500">Your progress is saved on this device as you go. Nothing is sent until you submit, and nothing is shared without your consent.</p>
  </div></aside>
);

export function NewApplication() {
  const [q] = useSearchParams(); const nav = useNavigate();
  const [type, setType] = useState(q.get("type") === "LAND_LOAN" ? "LAND_LOAN" : "LAND_SELL");
  const [f, setF] = useState(blank); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const files = useRef<HTMLInputElement>(null); const top = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0); const box = useRef<HTMLDivElement>(null);
  const LAST = 4; const stepNames = ["Location", "The land", "Ownership", type === "LAND_LOAN" ? "The loan" : "Your price", "Photos and submit"];
  const stepValid = () => { const els = box.current?.querySelectorAll<HTMLInputElement>(`[data-step="${step}"] input, [data-step="${step}"] select, [data-step="${step}"] textarea`) ?? []; for (const el of Array.from(els)) if (!el.reportValidity()) return false; return true; };
  const go = (n: number) => { setStep(n); top.current?.scrollIntoView({ behavior: "smooth" }); };
  const next = () => { if (stepValid()) go(step + 1); };
  const { user } = useAuth(); const draftKey = `lp-draft-${user?.id ?? "x"}`;
  const [draft, setDraft] = useState<any>(() => { try { const r = localStorage.getItem(draftKey); return r ? JSON.parse(r) : null; } catch { return null; } });
  const [decided, setDecided] = useState(!draft); const [savedAt, setSavedAt] = useState<number | null>(null);
  useEffect(() => {
    if (!decided || JSON.stringify(f) === JSON.stringify(blank)) return;
    const t = setTimeout(() => { try { localStorage.setItem(draftKey, JSON.stringify({ f: { ...f, consent_data_processing: false, consent_external_sharing: false }, step, type, at: Date.now() })); setSavedAt(Date.now()); } catch { /* storage unavailable */ } }, 700);
    return () => clearTimeout(t);
  }, [f, step, type, decided]);
  const resume = () => { setF({ ...blank, ...draft.f }); setStep(draft.step ?? 0); setType(draft.type ?? "LAND_SELL"); setDraft(null); setDecided(true); };
  const discard = () => { try { localStorage.removeItem(draftKey); } catch { /* ignore */ } setDraft(null); setDecided(true); };
  const set = (k: string, v: any) => setF((p) => ({ ...p, [k]: v }));
  const text = (k: keyof typeof blank, props: any = {}) => <input className="input" value={f[k] as string} onChange={(e) => set(k, e.target.value)} {...props} />;
  const loan = type === "LAND_LOAN"; const minOwners = f.ownership_type === "JOINT" ? 2 : 1; const needExternal = loan && f.funding_route !== "DIRECT";

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    const property = { state: f.state, district: f.district, taluk: f.taluk || null, village: f.village || null, pincode: f.pincode || null, landmark: f.landmark || null, survey_number: f.survey_number || null, subdivision_number: f.subdivision_number || null,
      land_area: f.land_area, area_unit: f.area_unit, land_type: f.land_type, ownership_type: f.ownership_type, owner_count: Number(f.owner_count) || 1,
      owners: f.owners.filter((n) => n.trim()).map((name) => ({ name })), road_access: f.road_access, water_availability: f.water_availability, electricity_availability: f.electricity_availability,
      estimated_market_value: num(f.estimated_market_value), has_existing_mortgage: f.has_existing_mortgage, has_legal_dispute: f.has_legal_dispute };
    const body: any = { application_type: type, property, consent_data_processing: f.consent_data_processing, consent_external_sharing: needExternal && f.consent_external_sharing };
    if (loan) body.loan = { funding_route: f.funding_route, required_loan_amount: f.required_loan_amount, loan_purpose: f.loan_purpose, preferred_tenure_months: f.preferred_tenure_months ? Number(f.preferred_tenure_months) : null, occupation: f.occupation || null, monthly_income_range: f.monthly_income_range || null, existing_loan_details: f.existing_loan_details || null, ownership_document_available: f.ownership_document_available, additional_information: f.additional_information || null };
    else body.sale = { expected_selling_price: f.expected_selling_price, price_negotiable: f.price_negotiable, ownership_document_available: f.ownership_document_available, patta_available: f.patta_available, chitta_available: f.chitta_available, encumbrance_certificate_available: f.encumbrance_certificate_available, title_deed_available: f.title_deed_available, additional_information: f.additional_information || null };
    try {
      const r = await api("/applications", { body });
      const failed: string[] = [];
      for (const file of Array.from(files.current?.files ?? [])) {
        const form = new FormData(); form.append("document_type", file.type === "application/pdf" ? "OTHER" : "PHOTO"); form.append("file", file);
        try { await api(`/applications/${r.id}/documents`, { form }); } catch (x) { failed.push(`${file.name}: ${(x as ApiError).message}`); }
      }
      try { localStorage.removeItem(draftKey); } catch { /* ignore */ }
      nav(`/dashboard/applications/${r.id}?submitted=1`, { state: { failed } });
    } catch (x) { setErr((x as ApiError).message); setBusy(false); top.current?.scrollIntoView({ behavior: "smooth" }); }
  };

  return (
    <form onSubmit={(e) => { if (step < LAST) { e.preventDefault(); next(); } else submit(e); }} className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-5">
      <div ref={top} className="scroll-mt-20"><h1 className="text-2xl font-semibold sm:text-3xl">{loan ? "Loan against land inquiry" : "Land-sale inquiry"}</h1>
        <div className="mt-3 inline-flex rounded border border-ink/30 bg-white p-0.5" role="tablist">
          {[["LAND_SELL", "I want to sell"], ["LAND_LOAN", "I want a loan"]].map(([v, l]) => <button key={v} type="button" role="tab" aria-selected={type === v} onClick={() => setType(v)} className={`rounded px-3 py-1.5 text-sm font-semibold ${type === v ? "bg-ink text-white" : "text-ink"}`}>{l}</button>)}
        </div></div>
      {draft && !decided && (
        <div className="flex flex-col gap-3 rounded-md border border-gold bg-gold/10 p-4 sm:flex-row sm:items-center sm:justify-between" role="status">
          <p className="text-sm"><b>You have an unfinished inquiry</b> from {new Date(draft.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}. Files are not saved, so you will need to attach them again.</p>
          <div className="flex shrink-0 gap-2"><button type="button" className="btn-primary" onClick={resume}>Resume</button><button type="button" className="btn-ghost" onClick={discard}>Start over</button></div>
        </div>
      )}
      <div aria-label={`Step ${step + 1} of 5: ${stepNames[step]}`}>
        <p className="mb-2 text-sm font-semibold">Step {step + 1} of 5: <span className="text-ink">{stepNames[step]}</span>{savedAt && <span className="ml-3 text-xs font-normal text-slate-500">Draft saved on this device</span>}</p>
        <div className="flex gap-1.5" aria-hidden="true">{stepNames.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-gold" : "bg-slate/15"}`} />)}</div>
      </div>
      {err && <Alert>{err}</Alert>}
      <div ref={box} className="space-y-5">
      <div data-step="0" hidden={step !== 0}><Section title="Where is the land?">
        <Field label="State or union territory"><select className="input" required value={f.state} onChange={(e) => set("state", e.target.value)}><option value="">Select…</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="District"><>{text("district", { required: true })}</></Field>
        <Field label="Taluk / tehsil / sub-district"><>{text("taluk")}</></Field>
        <Field label="Village or locality"><>{text("village")}</></Field>
        <Field label="PIN code"><>{text("pincode", { inputMode: "numeric", maxLength: 6, pattern: "[1-9][0-9]{5}" })}</></Field>
        <Field label="Landmark or directions"><>{text("landmark")}</></Field>
      </Section></div>
      <div data-step="1" hidden={step !== 1}><Section title="About the land">
        <Field label="Survey / plot number"><>{text("survey_number")}</></Field>
        <Field label="Subdivision number"><>{text("subdivision_number")}</></Field>
        <Field label="Total area" hint={areaHint(f.land_area, f.area_unit)}><>{text("land_area", { required: true, inputMode: "decimal", pattern: "[0-9]*\\.?[0-9]+" })}</></Field>
        <Field label="Unit" hint="Regional units like guntha or bigha vary by state. Convert to one of these or give the size in the comments."><select className="input" value={f.area_unit} onChange={(e) => set("area_unit", e.target.value)}>{Object.entries(UNIT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Land type"><select className="input" value={f.land_type} onChange={(e) => set("land_type", e.target.value)}>{["AGRICULTURAL", "RESIDENTIAL", "COMMERCIAL", "INDUSTRIAL", "OTHER"].map((v) => <option key={v} value={v}>{v[0] + v.slice(1).toLowerCase()}</option>)}</select></Field>
        <Field label="Estimated market value (₹)" hint={inrWords(f.estimated_market_value) || "Your own estimate. It does not set the loan amount."}><>{text("estimated_market_value", { inputMode: "decimal" })}</></Field>
        <div className="space-y-2 sm:col-span-2"><p className="label">Facilities</p><div className="flex flex-wrap gap-4"><Check label="Road access" checked={f.road_access} onChange={(v) => set("road_access", v)} /><Check label="Water available" checked={f.water_availability} onChange={(v) => set("water_availability", v)} /><Check label="Electricity available" checked={f.electricity_availability} onChange={(v) => set("electricity_availability", v)} /></div></div>
      </Section></div>
      <div data-step="2" hidden={step !== 2}><Section title="Ownership and legal status">
        <Field label="Ownership"><select className="input" value={f.ownership_type} onChange={(e) => { const v = e.target.value; setF((p) => ({ ...p, ownership_type: v, owner_count: v === "JOINT" ? Math.max(2, p.owner_count) : p.owner_count })); }}>{["INDIVIDUAL", "JOINT", "INHERITED", "OTHER"].map((v) => <option key={v} value={v}>{v[0] + v.slice(1).toLowerCase()}</option>)}</select></Field>
        <Field label="Number of owners"><input className="input" type="number" min={minOwners} max={10} value={f.owner_count} onChange={(e) => { const n = Math.max(minOwners, Math.min(10, Number(e.target.value) || 1)); setF((p) => ({ ...p, owner_count: n, owners: p.owners.slice(0, n) })); }} /></Field>
        {Array.from({ length: f.owner_count }).map((_, i) => <Field key={i} label={`Owner ${i + 1} name`}><input className="input" value={f.owners[i] ?? ""} onChange={(e) => { const o = [...f.owners]; o[i] = e.target.value; set("owners", o); }} /></Field>)}
        <div className="space-y-2 sm:col-span-2"><p className="label">Which of these do you have?</p><div className="flex flex-wrap gap-4">
          <Check label="Ownership documents" checked={f.ownership_document_available} onChange={(v) => set("ownership_document_available", v)} />
          {!loan && <><Check label="Patta" checked={f.patta_available} onChange={(v) => set("patta_available", v)} /><Check label="Chitta" checked={f.chitta_available} onChange={(v) => set("chitta_available", v)} /><Check label="Encumbrance certificate" checked={f.encumbrance_certificate_available} onChange={(v) => set("encumbrance_certificate_available", v)} /><Check label="Title deed" checked={f.title_deed_available} onChange={(v) => set("title_deed_available", v)} /></>}</div></div>
        <div className="flex flex-wrap gap-4 sm:col-span-2"><Check label="The land has an existing mortgage or loan" checked={f.has_existing_mortgage} onChange={(v) => set("has_existing_mortgage", v)} /><Check label="The land has a legal dispute" checked={f.has_legal_dispute} onChange={(v) => set("has_legal_dispute", v)} /></div>
      </Section></div>
      <div data-step="3" hidden={step !== 3}>{!loan ? (
        <Section title="Your price"><Field label="Expected selling price (₹)" hint={inrWords(f.expected_selling_price)}><>{text("expected_selling_price", { required: true, inputMode: "decimal" })}</></Field><div className="flex items-end"><Check label="The price is negotiable" checked={f.price_negotiable} onChange={(v) => set("price_negotiable", v)} /></div></Section>
      ) : (
        <Section title="The loan you need">
          <Field label="Amount needed (₹)" hint={inrWords(f.required_loan_amount)}><>{text("required_loan_amount", { required: true, inputMode: "decimal" })}</></Field>
          <Field label="Preferred repayment period (months)"><>{text("preferred_tenure_months", { type: "number", min: 1, max: 600 })}</></Field>
          <div className="sm:col-span-2"><Field label="What is the loan for?"><>{text("loan_purpose", { required: true })}</></Field></div>
          <Field label="Occupation"><>{text("occupation")}</></Field>
          <Field label="Monthly income"><select className="input" value={f.monthly_income_range} onChange={(e) => set("monthly_income_range", e.target.value)}><option value="">Prefer not to say</option>{["Below ₹25,000", "₹25,000 – ₹50,000", "₹50,000 – ₹1,00,000", "Above ₹1,00,000"].map((v) => <option key={v}>{v}</option>)}</select></Field>
          <div className="sm:col-span-2"><Field label="Existing loans against this land or other borrowing"><textarea className="input" rows={2} value={f.existing_loan_details} onChange={(e) => set("existing_loan_details", e.target.value)} /></Field></div>
          <div className="sm:col-span-2"><Field label="Who may fund this loan?"><select className="input" value={f.funding_route} onChange={(e) => set("funding_route", e.target.value)}><option value="EITHER">Either us or an external lender</option><option value="DIRECT">Directly from us only</option><option value="EXTERNAL">An external lender only</option></select></Field></div>
        </Section>
      )}</div>
      <div data-step="4" hidden={step !== 4}><Section title="Photos and comments">
        <div className="sm:col-span-2"><Field label="Land photos or documents (optional)" hint="JPG, PNG, WebP or PDF, up to 10 MB each. You can add more later. Do not upload Aadhaar, PAN or bank details."><input ref={files} type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" className="text-sm" /></Field></div>
        <div className="sm:col-span-2"><Field label="Anything else we should know?"><textarea className="input" rows={3} value={f.additional_information} onChange={(e) => set("additional_information", e.target.value)} /></Field></div>
      </Section>
      <div className="panel mt-5 space-y-3">
        <Check checked={f.consent_data_processing} onChange={(v) => set("consent_data_processing", v)} label="I confirm the information is accurate and I agree that you may store it and contact me about this inquiry." />
        {needExternal && <Check checked={f.consent_external_sharing} onChange={(v) => set("consent_external_sharing", v)} label="I agree that you may share my details with an external lender to consider this loan." />}
        <p className="text-sm text-slate-500">An inquiry is not an offer to buy, a loan approval or a commitment to lend.</p>
        <button className="btn-primary" disabled={busy || !f.consent_data_processing || (needExternal && !f.consent_external_sharing)}>{busy ? "Submitting…" : "Submit inquiry"}</button>
      </div></div>
      </div>
      <div className="flex justify-between gap-3">
        <button type="button" className="btn-ghost" onClick={() => go(step - 1)} style={{ visibility: step === 0 ? "hidden" : "visible" }}>Back</button>
        {step < LAST && <button type="button" className="btn-primary px-8" onClick={next}>Next</button>}
      </div>
      </div>
      <Tips step={step} loan={loan} />
    </form>
  );
}

export function ApplicationDetail() {
  const { id } = useParams(); const [q] = useSearchParams(); const failed: string[] = useLocation().state?.failed ?? [];
  const [a, setA] = useState<any>(null); const [err, setErr] = useState("");
  const load = () => api(`/applications/${id}`).then(setA).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [id]);
  const withdraw = async () => { if (!confirm("Withdraw this application? You will not be able to undo this.")) return; try { setA(await api(`/applications/${id}/withdraw`, { body: {} })); } catch (x) { setErr((x as ApiError).message); } };
  if (err && !a) return <div className="mx-auto max-w-3xl px-4 py-10"><Alert>{err}</Alert></div>;
  if (!a) return <Spinner />;
  const open = !["WITHDRAWN", "CLOSED", "REJECTED", "COMPLETED"].includes(a.status);
  const message = ["SUBMITTED", "WITHDRAWN"].includes(a.status) ? null : [...a.history].reverse().find((h: any) => h.new_status === a.status)?.remarks;
  const canWithdraw = ["SUBMITTED", "UNDER_REVIEW", "MORE_INFORMATION_REQUIRED", "QUALIFIED", "CONTACTED"].includes(a.status);
  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:py-10">
      <Link to="/dashboard" className="text-sm underline">← All applications</Link>
      {q.get("submitted") && <Alert kind="ok">Received. Your reference number is {a.application_number}. We have emailed a confirmation.</Alert>}
      {failed.length > 0 && <Alert>Your inquiry was saved, but these files were not uploaded. Add them again under Files. {failed.join("; ")}</Alert>}
      {err && <Alert>{err}</Alert>}
      <div className={`panel ${edge(a.status)}`}>
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-semibold sm:text-3xl">{a.application_number}</h1><p className="text-sm text-slate-500">{TYPE_LABEL[a.application_type]} · submitted {day(a.submitted_at)}</p></div><StatusBadge status={a.status} /></div>
        {message ? <div className="mt-3 rounded bg-paper p-3"><p className="text-sm text-slate-500">Our message to you</p><p className="mt-0.5 whitespace-pre-wrap font-medium text-ink">{message}</p></div> : <p className="mt-3 rounded bg-paper p-3 text-sm">{STATUS_HELP[a.status]}</p>}
        {a.status === "MORE_INFORMATION_REQUIRED" && <div className="mt-3 flex flex-wrap gap-2"><a href="#files" className="btn-primary">Add files</a><Link className="btn-ghost" to={`/contact?ref=${a.application_number}`}>Reply with a message</Link></div>}
      </div>
      <Details a={a} />
      <div className="grid gap-4 md:grid-cols-2">
        <section id="files" className="panel scroll-mt-20"><h2 className="mb-2 text-lg font-semibold">Files</h2><Docs docs={a.documents} />{open && <Uploader appId={a.id} onDone={load} />}</section>
        <section className="panel"><h2 className="mb-3 text-lg font-semibold">Progress</h2><Timeline history={a.history} /></section>
      </div>
      <div className="flex flex-wrap gap-3"><Link className="btn-primary" to={`/contact?ref=${a.application_number}`}>Message us about this</Link>{canWithdraw && <button className="btn-ghost" onClick={withdraw}>Withdraw this application</button>}</div>
    </div>
  );
}


export function Profile() {
  const { user, refresh } = useAuth();
  const [f, setF] = useState({ full_name: user?.full_name ?? "", phone: user?.phone ?? "" });
  const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault(); setMsg(""); setErr(""); setBusy(true);
    try { await api("/users/me", { method: "PATCH", body: f }); await refresh(); setMsg("Your details are saved."); } catch (x) { setErr((x as ApiError).message); } finally { setBusy(false); }
  };
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:py-10">
      <div><h1 className="text-2xl font-semibold sm:text-3xl">Your profile</h1><p className="text-sm text-slate-500">We use these details to contact you about your inquiries.</p></div>
      <form onSubmit={save} className="panel space-y-4">
        {msg && <Alert kind="ok">{msg}</Alert>}{err && <Alert>{err}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name"><input className="input" required minLength={2} autoComplete="name" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
          <Field label="Mobile number" hint="10-digit Indian mobile number"><input className="input" inputMode="tel" required autoComplete="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        </div>
        <Field label="Email" hint="Your email is your login and can’t be changed here. Contact us if it needs to change."><input className="input bg-paper" disabled value={user?.email ?? ""} /></Field>
        <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
      </form>
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="panel"><h2 className="flex items-center gap-2 text-lg font-semibold"><Icon name="key" size={20} className="text-gold-dark" />Password</h2><p className="mt-1 text-sm">To change your password, we email you a secure link.</p><Link to="/forgot-password" className="btn-ghost mt-3">Email me a reset link</Link></section>
        <section className="panel"><h2 className="flex items-center gap-2 text-lg font-semibold"><Icon name="lock" size={20} className="text-gold-dark" />Your data</h2><p className="mt-1 text-sm">You can ask us to correct or delete your personal information at any time.</p><Link to="/contact?topic=delete" className="btn-ghost mt-3">Ask us about my data</Link></section>
      </div>
    </div>
  );
}
