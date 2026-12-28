import { FormEvent, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useParams, useSearchParams } from "react-router-dom";
import { api, apiUrl, ApiError, APP_NAME } from "../lib/api";
import { day, dt, inr, STATUSES, STATUS_LABEL, TYPE_LABEL, UNIT_LABEL } from "../lib/format";
import { Alert, Empty, Field, Spinner, StatusBadge, edge } from "../components/ui";
import { Details, Docs, Timeline } from "../components/shared";

const tab = ({ isActive }: { isActive: boolean }) => `rounded px-3 py-2 text-sm font-semibold ${isActive ? "bg-ink text-white" : "text-ink hover:bg-ink-100"}`;

export function AdminShell() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:py-8">
      <nav className="-mx-4 mb-5 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:mb-6 sm:px-0 [&>a]:shrink-0 [&>a]:whitespace-nowrap" aria-label="Admin"><NavLink end to="/admin" className={tab}>Overview</NavLink><NavLink to="/admin/applications" className={tab}>Applications</NavLink><NavLink to="/admin/follow-ups" className={tab}>Follow-ups</NavLink><NavLink to="/admin/referrals" className={tab}>Referrals</NavLink><NavLink to="/admin/users" className={tab}>Users</NavLink><NavLink to="/admin/security" className={tab}>Security</NavLink></nav>
      <Outlet />
    </div>
  );
}

/** Things the owner should know before spending time on a plot. */
const Flags = ({ a }: { a: any }) => { const f = [a.has_legal_dispute && "Legal dispute", a.has_existing_mortgage && "Existing mortgage"].filter(Boolean); return f.length ? <p className="mt-1 text-xs font-semibold text-red-700">{f.join(", ")}</p> : null; };
const PER_ACRE = ["ACRE", "HECTARE", "CENT"];

const AppTable = ({ items }: { items: any[] }) => (
  <>
    <ul className="space-y-3 md:hidden">{items.map((a) => (
      <li key={a.id}><Link to={`/admin/applications/${a.id}`} className="panel block hover:shadow-md">
        <div className="flex items-start justify-between gap-2"><p className="font-semibold text-ink">{a.application_number}</p><StatusBadge status={a.status} /></div>
        <p className="mt-1 text-sm">{a.user.full_name} · {a.user.phone}</p>
        <p className="text-sm text-slate-500">{[a.village, a.district, a.state].filter(Boolean).join(", ")}</p>
        <p className="mt-1 text-sm">{TYPE_LABEL[a.application_type]} · {a.land_area} {UNIT_LABEL[a.area_unit]} · {inr(a.amount)}</p>
        <p className="text-xs text-slate-500">{day(a.submitted_at)}</p><Flags a={a} /></Link></li>))}</ul>
    <div className="hidden overflow-x-auto rounded-md border border-slate/15 bg-white md:block"><table className="w-full text-left text-sm">
      <thead className="border-b border-slate/15 bg-paper text-slate-500"><tr>{["Reference", "Type", "Applicant", "Location", "Area", "Amount", "Status", "Submitted"].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
      <tbody>{items.map((a) => (
        <tr key={a.id} className="border-b border-slate/10 last:border-0 hover:bg-paper/60">
          <td className="px-3 py-2"><Link className="whitespace-nowrap font-semibold text-ink underline" to={`/admin/applications/${a.id}`}>{a.application_number}</Link></td>
          <td className="px-3 py-2">{TYPE_LABEL[a.application_type]}</td><td className="px-3 py-2">{a.user.full_name}<br /><span className="text-xs text-slate-500">{a.user.phone}</span></td>
          <td className="px-3 py-2">{[a.village, a.district].filter(Boolean).join(", ")}<br /><span className="text-xs text-slate-500">{a.state}</span></td>
          <td className="px-3 py-2">{a.land_area} {UNIT_LABEL[a.area_unit]}</td><td className="px-3 py-2">{inr(a.amount)}</td><td className="px-3 py-2"><StatusBadge status={a.status} /><Flags a={a} /></td><td className="whitespace-nowrap px-3 py-2">{day(a.submitted_at)}</td>
        </tr>))}</tbody></table></div>
  </>
);

const BAR: Record<string, string> = {
  SUBMITTED: "bg-slate/40", UNDER_REVIEW: "bg-blue-500", MORE_INFORMATION_REQUIRED: "bg-amber-400", QUALIFIED: "bg-emerald-500", CONTACTED: "bg-sky-500",
  NEGOTIATION: "bg-indigo-500", DUE_DILIGENCE: "bg-indigo-700", APPROVED_FOR_NEXT_STAGE: "bg-emerald-700", REFERRED: "bg-purple-500",
  COMPLETED: "bg-ink", REJECTED: "bg-red-400", WITHDRAWN: "bg-slate/25", CLOSED: "bg-slate/20",
};

export function AdminOverview() {
  const [d, setD] = useState<any>(null);
  useEffect(() => { api("/admin/dashboard").then(setD); }, []);
  if (!d) return <Spinner />;
  const present = STATUSES.filter((s) => d.by_status[s]);
  const Line = ({ k, v, to, warn }: { k: string; v: number; to: string; warn?: boolean }) => (
    <Link to={to} className="flex items-center justify-between border-b border-slate/10 py-3 last:border-0 hover:text-ink"><span>{k}</span><span className={`font-serif text-xl font-semibold ${warn ? "text-red-700" : "text-ink"}`}>{v}</span></Link>
  );
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold sm:text-3xl">Overview</h1>
      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Link to="/admin/applications?view=board" className="flex flex-col justify-between rounded-md bg-brand p-6 text-paper sm:p-8">
          <div><p className="text-paper/80">Waiting for your review</p><p className="mt-1 font-serif text-6xl font-semibold leading-none text-paper">{d.pending_review}</p></div>
          <span className="mt-8 inline-block self-start border-b-2 border-gold pb-0.5 font-semibold">{d.pending_review ? "Open the queue" : "Nothing waiting"}</span>
        </Link>
        <div className="panel !py-2"><Line k="Land-sale inquiries" v={d.by_type.LAND_SELL ?? 0} to="/admin/applications?type=LAND_SELL" /><Line k="Loan inquiries" v={d.by_type.LAND_LOAN ?? 0} to="/admin/applications?type=LAND_LOAN" /><Line k="Follow-ups due" v={d.follow_ups_due} to="/admin/follow-ups" warn={d.follow_ups_due > 0} /><Line k="Registered users" v={d.users} to="/admin/users" /></div>
      </div>
      {d.total > 0 && (
        <section className="panel">
          <h2 className="mb-3 text-lg font-semibold">Pipeline <span className="text-sm font-normal text-slate-500">· {d.total} applications</span></h2>
          <div className="flex h-4 overflow-hidden rounded-full bg-slate/10" role="img" aria-label="Applications by status">{present.map((s) => <Link key={s} to={`/admin/applications?status=${s}`} title={`${STATUS_LABEL[s]}: ${d.by_status[s]}`} style={{ flex: d.by_status[s] }} className={`${BAR[s]} border-r border-white last:border-0`} />)}</div>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">{present.map((s) => <li key={s}><Link to={`/admin/applications?status=${s}`} className="flex items-center gap-2 hover:underline"><span className={`h-3 w-3 rounded-sm ${BAR[s]}`} />{STATUS_LABEL[s]} <b>{d.by_status[s]}</b></Link></li>)}</ul>
        </section>
      )}
      {d.weekly && d.total > 0 && (
        <section className="panel">
          <h2 className="text-lg font-semibold">New applications, last 8 weeks</h2>
          <p className="sr-only">{d.weekly.map((w: any) => `week of ${day(w.week_start)}: ${w.count}`).join("; ")}</p>
          <div className="mt-5 flex h-36 items-end gap-2" aria-hidden="true">
            {d.weekly.map((w: any, i: number) => { const max = Math.max(1, ...d.weekly.map((x: any) => x.count)); return (
              <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1"><span className="text-xs font-semibold text-ink">{w.count || ""}</span><div className={`w-full rounded-t ${i === 7 ? "bg-gold" : "bg-ink/70"}`} style={{ height: `${Math.max(3, (w.count / max) * 88)}%` }} /></div>); })}
          </div>
          <div className="mt-1 flex gap-2 text-center text-[11px] text-slate-500" aria-hidden="true">{d.weekly.map((w: any, i: number) => <span key={i} className="flex-1">{new Date(w.week_start).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>)}</div>
        </section>
      )}
      <section><h2 className="mb-3 text-xl font-semibold">Newest applications</h2>{d.recent.length ? <AppTable items={d.recent} /> : <div className="panel"><Empty>No applications yet.</Empty></div>}</section>
    </div>
  );
}

const BOARD_COLS = ["SUBMITTED", "UNDER_REVIEW", "MORE_INFORMATION_REQUIRED", "QUALIFIED", "CONTACTED", "NEGOTIATION", "DUE_DILIGENCE", "APPROVED_FOR_NEXT_STAGE", "REFERRED"];
const FINISHED = ["COMPLETED", "REJECTED", "WITHDRAWN", "CLOSED"];
function Board({ items }: { items: any[] }) {
  const groups: [string, string[]][] = [...BOARD_COLS.map((c) => [c, [c]] as [string, string[]]), ["FINISHED", FINISHED]];
  return (
    <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
      {groups.map(([key, sts]) => {
        const list = items.filter((a) => sts.includes(a.status));
        return (
          <section key={key} className="w-60 shrink-0 snap-start rounded-md bg-field/70 p-2">
            <h3 className="flex items-center justify-between px-2 py-2 text-sm font-semibold"><span>{key === "FINISHED" ? "Finished" : STATUS_LABEL[key]}</span><span className="rounded-full bg-white px-2 text-xs">{list.length}</span></h3>
            <ul className="space-y-2">
              {list.map((a) => (
                <li key={a.id}><Link to={`/admin/applications/${a.id}`} className={`block rounded-md border border-slate/15 bg-white p-3 text-sm hover:shadow-md ${edge(a.status)}`}>
                  <p className="font-semibold text-ink">{a.application_number}</p><p>{a.user.full_name}</p>
                  <p className="text-xs text-slate-500">{[a.village, a.district].filter(Boolean).join(", ")}</p>
                  <p className="mt-1 text-xs">{TYPE_LABEL[a.application_type]} · {inr(a.amount)}</p><Flags a={a} />
                  {key === "FINISHED" && <div className="mt-1"><StatusBadge status={a.status} /></div>}
                </Link></li>
              ))}
              {!list.length && <li className="px-2 py-4 text-center text-xs text-slate-500">Empty</li>}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function AdminApplications() {
  const [sp, setSp] = useSearchParams(); const [data, setData] = useState<any>(null); const [q, setQ] = useState(sp.get("q") ?? "");
  const qs = sp.toString();
  const board = sp.get("view") === "board";
  useEffect(() => { setData(null); api(`/admin/applications?${qs}${board ? "&page_size=100" : ""}`).then(setData); }, [qs]);
  const upd = (k: string, v: string) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); n.delete("page"); setSp(n); };
  const page = Number(sp.get("page") ?? 1); const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3"><h1 className="text-2xl font-semibold sm:text-3xl">Applications</h1><div className="flex gap-2"><div className="inline-flex rounded border border-ink/30 bg-white p-0.5" role="group" aria-label="View">{[["", "List"], ["board", "Board"]].map(([v, l]) => <button key={l} type="button" aria-pressed={board === (v === "board")} onClick={() => upd("view", v)} className={`min-h-[36px] rounded px-3 text-sm font-semibold ${board === (v === "board") ? "bg-ink text-white" : "text-ink"}`}>{l}</button>)}</div><a className="btn-ghost" href={apiUrl(`/admin/applications-export.csv?${qs}`)}>Export CSV</a></div></div>
      <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(e) => { e.preventDefault(); upd("q", q); }}>
        <input className="input lg:col-span-2" placeholder="Search name, phone, email, reference, village" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" aria-label="Type" value={sp.get("type") ?? ""} onChange={(e) => upd("type", e.target.value)}><option value="">All types</option><option value="LAND_SELL">Land sale</option><option value="LAND_LOAN">Loan against land</option></select>
        <select className="input" aria-label="Status" value={sp.get("status") ?? ""} onChange={(e) => upd("status", e.target.value)}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
        <input className="input" placeholder="State" aria-label="State" defaultValue={sp.get("state") ?? ""} onBlur={(e) => upd("state", e.target.value.trim())} />
      </form>
      {!data ? <Spinner /> : data.items.length ? (board ? <><Board items={data.items} />{data.total > data.items.length && <p className="text-center text-sm text-slate-500">Showing the newest {data.items.length} of {data.total}. Use the filters to narrow it down.</p>}</> : <AppTable items={data.items} />) : <div className="panel"><Empty>No applications match these filters.</Empty></div>}
      {data && !board && pages > 1 && <div className="flex items-center justify-center gap-3 text-sm"><button className="btn-ghost" disabled={page <= 1} onClick={() => upd("page", String(page - 1))}>Previous</button>Page {page} of {pages}<button className="btn-ghost" disabled={page >= pages} onClick={() => upd("page", String(page + 1))}>Next</button></div>}
    </div>
  );
}

const REASONS = ["Does not fit what we are looking for", "Ownership or title could not be established", "Outside the areas we work in", "Price expectation does not match", "Not eligible for financing on this property", "Other"];

export function AdminApplication() {
  const { id } = useParams(); const [a, setA] = useState<any>(null); const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const [st, setSt] = useState({ status: "", remarks: "", notify_user: true }); const [tabKey, setTabKey] = useState("activity");
  const [dec, setDec] = useState<null | "REJECTED" | "MORE_INFORMATION_REQUIRED" | "APPROVED_FOR_NEXT_STAGE">(null);
  const [reason, setReason] = useState(REASONS[0]); const [dnote, setDnote] = useState(""); const [dnotify, setDnotify] = useState(true);
  const [note, setNote] = useState(""); const [contact, setContact] = useState({ contact_method: "PHONE", summary: "" });
  const [fu, setFu] = useState({ reminder_at: "", description: "" }); const [ref, setRef] = useState({ referral_type: "BUYER", partner_name: "", partner_contact: "", notes: "" });
  const put = (r: any) => { setA(r); setSt((s) => ({ ...s, status: r.status, remarks: "" })); };
  const load = () => api(`/admin/applications/${id}`).then(put).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [id]);
  const run = (fn: () => Promise<any>, after?: () => void) => async (e?: FormEvent) => { e?.preventDefault(); setErr(""); setOk(""); try { const r = await fn(); if (r?.id) put(r); else await load(); setOk("Saved."); after?.(); } catch (x) { setErr((x as ApiError).message); } };
  if (!a) return err ? <Alert>{err}</Alert> : <Spinner />;
  const p = a.property;
  const reached = (contact_method: string) => { setContact((c) => ({ ...c, contact_method })); setTabKey("activity"); };  // the log form is ready when they come back
  const check = [p.has_legal_dispute && "The applicant reports a legal dispute.", p.has_existing_mortgage && "The land has an existing mortgage or loan.", !(a.sale ?? a.loan)?.ownership_document_available && "They have not said they hold ownership documents.", p.owner_count > 1 && `There are ${p.owner_count} owners. All of them usually need to agree.`].filter(Boolean);
  const rate = a.sale && p.area_sqft ? `${inr(PER_ACRE.includes(p.area_unit) ? a.amount / p.area_sqft * 43560 : a.amount / p.area_sqft)} per ${PER_ACRE.includes(p.area_unit) ? "acre" : "sq ft"}` : null;
  const base = `/admin/applications/${id}`;
  const finished = ["COMPLETED", "REJECTED", "WITHDRAWN", "CLOSED"].includes(a.status);
  const decide = run(() => api(`${base}/status`, { method: "PATCH", body: { status: dec, remarks: dec === "REJECTED" ? (dnote ? `${reason}: ${dnote}` : reason) : dnote, notify_user: dnotify } }), () => { setDec(null); setDnote(""); });
  const tabs: [string, string, number][] = [["activity", "Activity", a.contacts.length], ["notes", "Notes", a.notes.length], ["followups", "Follow-ups", a.follow_ups.filter((f: any) => !f.completed_at).length], ["referrals", "Referrals", a.referrals.length]];
  return (
    <div className="space-y-5">
      <Link to="/admin/applications" className="text-sm underline">← All applications</Link>
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-semibold sm:text-3xl">{a.application_number}</h1><p className="text-sm text-slate-500">{TYPE_LABEL[a.application_type]} · submitted {dt(a.submitted_at)}</p></div><StatusBadge status={a.status} /></div>
      {err && <Alert>{err}</Alert>}{ok && <Alert kind="ok">{ok}</Alert>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div className="min-w-0 space-y-5">
          <Details a={a} admin stack />
          <section className="panel"><h2 className="mb-2 text-lg font-semibold">Files</h2><Docs docs={a.documents} admin onChange={load} /><p className="mt-2 text-xs text-slate-500">An uploaded document does not prove ownership. Verify titles independently.</p></section>
        </div>
        <aside className="order-first space-y-4 lg:order-none">
          <section className="panel space-y-3">
            <div><p className="text-xs text-slate-500">Applicant</p><p className="text-lg font-semibold text-ink">{a.user.full_name}</p><p className="break-all text-sm">{a.user.email}</p></div>
            <div><p className="text-xl font-semibold text-ink">{inr(a.amount)}</p><p className="text-sm">{a.sale ? `Asking price${rate ? `, ${rate}` : ""}` : "Loan requested"}</p></div>
            <div className="grid grid-cols-2 gap-2"><a className="btn-primary col-span-2" href={`tel:+91${a.user.phone}`} onClick={() => reached("PHONE")}>Call {a.user.phone}</a><a className="btn-ghost" target="_blank" rel="noreferrer" href={`https://wa.me/91${a.user.phone}?text=${encodeURIComponent(`Hello, this is ${APP_NAME} about your application ${a.application_number}.`)}`} onClick={() => reached("WHATSAPP")}>WhatsApp</a><a className="btn-ghost" href={`mailto:${a.user.email}?subject=${encodeURIComponent(a.application_number)}`} onClick={() => reached("EMAIL")}>Email</a></div>
            <p className="text-xs text-slate-500">Consent to share externally: <b className="text-slate">{a.external_sharing_consent_at ? dt(a.external_sharing_consent_at) : "not given"}</b></p>
          </section>
          {check.length > 0 && <section className="panel border-l-4 border-l-red-500"><h2 className="text-lg font-semibold">Check first</h2><ul className="mt-1 space-y-1 text-sm">{check.map((c) => <li key={c as string}>{c}</li>)}</ul></section>}
          <section className="panel">
            <h2 className="mb-1 text-lg font-semibold">Decision</h2>
            {finished ? <p className="text-sm">This application is <b>{STATUS_LABEL[a.status].toLowerCase()}</b>. To reopen it, use “Other status changes” below.</p> : !dec ? (
              <div className="mt-3 grid gap-2">
                <button className="btn-primary" onClick={() => setDec("APPROVED_FOR_NEXT_STAGE")}>Move to next stage</button>
                <button className="btn-ghost" onClick={() => setDec("MORE_INFORMATION_REQUIRED")}>Ask for more information</button>
                <button className="btn border border-red-300 bg-white text-red-800 hover:bg-red-50" onClick={() => setDec("REJECTED")}>Decline this application</button>
              </div>
            ) : (
              <form onSubmit={decide} className="mt-3 space-y-3">
                <p className={`text-sm font-semibold ${dec === "REJECTED" ? "text-red-800" : "text-ink"}`}>{dec === "REJECTED" ? "Decline this application" : dec === "MORE_INFORMATION_REQUIRED" ? "Ask for more information" : "Move to the next stage"}</p>
                {dec === "REJECTED" && <select className="input" aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select>}
                <textarea className="input" rows={3} aria-label="Message" required={dec === "MORE_INFORMATION_REQUIRED"} placeholder={dec === "MORE_INFORMATION_REQUIRED" ? "What do you need from the applicant? (they will see this)" : dec === "REJECTED" ? "Optional note to the applicant" : "Optional message to the applicant"} value={dnote} onChange={(e) => setDnote(e.target.value)} />
                <label className="flex gap-2 text-sm"><input type="checkbox" className="accent-ink" checked={dnotify} onChange={(e) => setDnotify(e.target.checked)} />Email the applicant</label>
                {dec === "REJECTED" && <p className="text-xs text-slate-500">The applicant will see “Not proceeding” and your reason. You can reopen it later if you change your mind.</p>}
                {dec === "APPROVED_FOR_NEXT_STAGE" && a.application_type === "LAND_LOAN" && <p className="text-xs text-slate-500">Shown to the applicant with a notice that this is not a loan approval.</p>}
                <div className="flex gap-2"><button className={`btn flex-1 text-white ${dec === "REJECTED" ? "bg-red-700 hover:bg-red-800" : "bg-ink hover:bg-ink-700"}`}>{dec === "REJECTED" ? "Confirm decline" : "Confirm"}</button><button type="button" className="btn-ghost" onClick={() => setDec(null)}>Cancel</button></div>
              </form>
            )}
          </section>
          <section className="panel">
            <h2 className="mb-3 text-lg font-semibold">Other status changes</h2>
            <form onSubmit={run(() => api(`${base}/status`, { method: "PATCH", body: st }))} className="space-y-3">
              <select className="input" aria-label="New status" value={st.status} onChange={(e) => setSt({ ...st, status: e.target.value })}>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
              <input className="input" aria-label="Message to the applicant" placeholder="Message to applicant (they see it)" value={st.remarks} onChange={(e) => setSt({ ...st, remarks: e.target.value })} />
              <label className="flex gap-2 text-sm"><input type="checkbox" className="accent-ink" checked={st.notify_user} onChange={(e) => setSt({ ...st, notify_user: e.target.checked })} />Email the applicant</label>
              <button className="btn-primary w-full" disabled={st.status === a.status}>Update status</button>
              {a.application_type === "LAND_LOAN" && <p className="text-xs text-slate-500">“Approved for next stage” is shown with a notice that it is not a loan approval.</p>}
            </form>
          </section>
          <section className="panel !p-0">
            <div className="flex overflow-x-auto border-b border-slate/15 px-2" role="tablist">{tabs.map(([k, label, n]) => <button key={k} role="tab" aria-selected={tabKey === k} onClick={() => setTabKey(k)} className={`shrink-0 border-b-2 px-3 py-3 text-sm font-semibold ${tabKey === k ? "border-gold text-ink" : "border-transparent text-slate-500"}`}>{label}{n > 0 && <span className="ml-1.5 rounded-full bg-ink-100 px-1.5 text-xs text-ink">{n}</span>}</button>)}</div>
            <div className="space-y-3 p-4">
              {tabKey === "activity" && (<>
                <form onSubmit={run(() => api(`${base}/contacts`, { body: contact }), () => setContact({ ...contact, summary: "" }))} className="space-y-2">
                  <p className="text-sm font-semibold">Log a contact</p>
                  <input className="input" placeholder="What was discussed" aria-label="Summary" required value={contact.summary} onChange={(e) => setContact({ ...contact, summary: e.target.value })} />
                  <div className="grid grid-cols-2 gap-2"><select className="input" aria-label="Method" value={contact.contact_method} onChange={(e) => setContact({ ...contact, contact_method: e.target.value })}>{["PHONE", "EMAIL", "WHATSAPP", "IN_PERSON", "OTHER"].map((m) => <option key={m} value={m}>{m.replace("_", " ").toLowerCase()}</option>)}</select><button className="btn-primary">Log contact</button></div>
                </form>
                {a.contacts.map((c: any) => <div key={c.id} className="rounded bg-paper p-2 text-sm"><b>{c.contact_method.replace("_", " ").toLowerCase()}</b>: {c.summary}<span className="block text-xs text-slate-500">{dt(c.contacted_at)}</span></div>)}
                <p className="pt-2 text-sm font-semibold">Status history</p><Timeline history={a.history} />
              </>)}
              {tabKey === "notes" && (<>
                <p className="text-xs text-slate-500">Internal. The applicant never sees these.</p>
                <form onSubmit={run(() => api(`${base}/notes`, { body: { note } }), () => setNote(""))} className="flex flex-wrap gap-2"><input className="input min-w-0 flex-1" placeholder="Add a note" aria-label="Note" required value={note} onChange={(e) => setNote(e.target.value)} /><button className="btn-primary">Add</button></form>
                {a.notes.map((n: any) => <div key={n.id} className="rounded bg-paper p-2 text-sm">{n.note}<span className="block text-xs text-slate-500">{dt(n.created_at)}</span></div>)}
              </>)}
              {tabKey === "followups" && (<>
                <form onSubmit={run(() => api(`${base}/follow-ups`, { body: { ...fu, reminder_at: new Date(fu.reminder_at).toISOString() } }), () => setFu({ reminder_at: "", description: "" }))} className="space-y-2"><input type="datetime-local" required className="input" aria-label="Remind at" value={fu.reminder_at} onChange={(e) => setFu({ ...fu, reminder_at: e.target.value })} /><div className="flex flex-wrap gap-2"><input className="input min-w-0 flex-1" placeholder="What to do" aria-label="Description" required value={fu.description} onChange={(e) => setFu({ ...fu, description: e.target.value })} /><button className="btn-primary">Schedule</button></div></form>
                {a.follow_ups.map((f: any) => <div key={f.id} className="flex items-center justify-between gap-2 rounded bg-paper p-2 text-sm"><span className={f.completed_at ? "text-slate-500 line-through" : ""}>{f.description}<span className="block text-xs text-slate-500">{dt(f.reminder_at)}</span></span>{!f.completed_at && <button className="btn-ghost !min-h-0 py-1" onClick={run(() => api(`/admin/follow-ups/${f.id}/complete`, { body: {} }))}>Done</button>}</div>)}
              </>)}
              {tabKey === "referrals" && (<>
                {!a.external_sharing_consent_at ? <p className="text-sm text-slate-500">The applicant has not agreed to share their details externally, so referrals are disabled.</p> :
                  <form onSubmit={run(() => api(`${base}/referrals`, { body: { ...ref, partner_contact: ref.partner_contact || null, notes: ref.notes || null } }), () => setRef({ ...ref, partner_name: "", partner_contact: "", notes: "" }))} className="space-y-2">
                    <div className="flex flex-wrap gap-2"><select className="input w-full sm:w-28" aria-label="Referral type" value={ref.referral_type} onChange={(e) => setRef({ ...ref, referral_type: e.target.value })}><option value="BUYER">Buyer</option><option value="LENDER">Lender</option></select><input className="input min-w-0 flex-1" placeholder="Partner name" aria-label="Partner name" required minLength={2} value={ref.partner_name} onChange={(e) => setRef({ ...ref, partner_name: e.target.value })} /></div>
                    <div className="flex flex-wrap gap-2"><input className="input min-w-0 flex-1" placeholder="Partner contact" aria-label="Partner contact" value={ref.partner_contact} onChange={(e) => setRef({ ...ref, partner_contact: e.target.value })} /><button className="btn-primary">Record</button></div></form>}
                {a.referrals.map((r: any) => <div key={r.id} className="flex items-center justify-between gap-2 rounded bg-paper p-2 text-sm"><span><b>{r.partner_name}</b> ({r.referral_type.toLowerCase()})<span className="block text-xs text-slate-500">consent {dt(r.consent_recorded_at)}</span></span>
                  <select className="input w-auto !min-h-0 py-1" aria-label="Referral status" value={r.referral_status} onChange={(e) => run(() => api(`/admin/referrals/${r.id}`, { method: "PATCH", body: { referral_status: e.target.value } }))()}>{["PENDING", "SENT", "ACCEPTED", "DECLINED", "COMPLETED"].map((s) => <option key={s}>{s}</option>)}</select></div>)}
              </>)}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

export function AdminFollowUps() {
  const [rows, setRows] = useState<any[] | null>(null);
  const load = () => api("/admin/follow-ups").then(setRows);
  useEffect(() => { load(); }, []);
  if (!rows) return <Spinner />;
  const endToday = new Date(); endToday.setHours(23, 59, 59, 999);
  const when = (f: any) => new Date(f.reminder_at.endsWith("Z") || f.reminder_at.includes("+") ? f.reminder_at : f.reminder_at + "Z");
  const groups: [string, string, any[]][] = [
    ["Overdue", "border-l-red-500", rows.filter((f) => f.overdue)],
    ["Today", "border-l-gold", rows.filter((f) => !f.overdue && when(f) <= endToday)],
    ["Later", "border-l-slate/30", rows.filter((f) => !f.overdue && when(f) > endToday)],
  ];
  return (
    <div className="space-y-6"><h1 className="text-2xl font-semibold sm:text-3xl">Follow-ups</h1>
      {rows.length === 0 ? <div className="panel"><Empty>Nothing scheduled. Add follow-ups from an application.</Empty></div> : groups.filter(([, , l]) => l.length).map(([title, edgeCls, list]) => (
        <section key={title}><h2 className="mb-2 flex items-center gap-2 text-lg font-semibold">{title}<span className="rounded-full bg-ink-100 px-2 text-xs text-ink">{list.length}</span></h2>
          <ul className="space-y-2">{list.map((f) => (
            <li key={f.id} className={`panel flex flex-wrap items-center justify-between gap-3 border-l-4 ${edgeCls}`}>
              <div><Link className="font-semibold text-ink underline" to={`/admin/applications/${f.application_id}`}>{f.application_number}</Link><p className="text-sm">{f.description}</p><p className="text-xs text-slate-500">{dt(f.reminder_at)}</p></div>
              <button className="btn-ghost" onClick={async () => { await api(`/admin/follow-ups/${f.id}/complete`, { body: {} }); load(); }}>Mark done</button></li>))}</ul></section>
      ))}
    </div>
  );
}

export function AdminReferrals() {
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => { api("/admin/referrals").then(setRows); }, []);
  if (!rows) return <Spinner />;
  return (
    <div className="space-y-4"><h1 className="text-2xl font-semibold sm:text-3xl">External referrals</h1>
      {rows.length === 0 ? <div className="panel"><Empty>No referrals recorded yet.</Empty></div> : <div className="overflow-x-auto rounded-lg border border-slate/15 bg-white"><table className="w-full text-left text-sm"><thead className="border-b bg-paper text-slate-500"><tr>{["Application", "Type", "Partner", "Status", "Created"].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id} className="border-b border-slate/10 last:border-0"><td className="px-3 py-2"><Link className="text-ink underline" to={`/admin/applications/${r.application_id}`}>{r.application_number}</Link></td><td className="px-3 py-2">{r.referral_type.toLowerCase()}</td><td className="px-3 py-2">{r.partner_name}</td><td className="px-3 py-2">{r.referral_status.toLowerCase()}</td><td className="px-3 py-2">{day(r.created_at)}</td></tr>)}</tbody></table></div>}
    </div>
  );
}

export function AdminUsers() {
  const [rows, setRows] = useState<any[] | null>(null); const [q, setQ] = useState(""); const [err, setErr] = useState("");
  const load = () => api(`/admin/users?q=${encodeURIComponent(q)}`).then(setRows);
  useEffect(() => { load(); }, []);
  const toggle = async (u: any) => { setErr(""); try { await api(`/admin/users/${u.id}`, { method: "PATCH", body: { is_active: !u.is_active } }); load(); } catch (x) { setErr((x as ApiError).message); } };
  return (
    <div className="space-y-4"><h1 className="text-2xl font-semibold sm:text-3xl">Registered users</h1>{err && <Alert>{err}</Alert>}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); load(); }}><input className="input max-w-sm" placeholder="Search name, email or phone" aria-label="Search users" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn-ghost">Search</button></form>
      {!rows ? <Spinner /> : <div className="overflow-x-auto rounded-lg border border-slate/15 bg-white"><table className="w-full min-w-[680px] text-left text-sm"><thead className="border-b bg-paper text-slate-500"><tr>{["Name", "Email", "Phone", "Applications", "Joined", ""].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
        <tbody>{rows.map((u) => <tr key={u.id} className="border-b border-slate/10 last:border-0"><td className="px-3 py-2">{u.full_name}{u.role === "ADMIN" && " (admin)"}</td><td className="px-3 py-2">{u.email}{!u.email_verified && <span className="ml-1 text-xs text-amber-700">unverified</span>}</td><td className="px-3 py-2">{u.phone}</td><td className="px-3 py-2">{u.applications}</td><td className="px-3 py-2">{day(u.created_at)}</td><td className="px-3 py-2 text-right">{u.role !== "ADMIN" && <button className="btn-ghost py-1" onClick={() => toggle(u)}>{u.is_active ? "Deactivate" : "Reactivate"}</button>}</td></tr>)}</tbody></table></div>}
    </div>
  );
}


const EVENT: Record<string, string> = {
  "login.success": "Signed in", "login.failed": "Failed sign-in", "admin.ip_blocked": "Blocked: network not allowed",
  "application.viewed": "Opened an application", "application.status_changed": "Changed a status", "document.downloaded": "Opened a document",
  "applications.exported": "Exported applications", "note.added": "Added a note", "contact.logged": "Logged a contact", "referral.created": "Created a referral",
  "user.active_changed": "Changed a user", "document.verification_changed": "Changed document check", "followup.created": "Scheduled a follow-up",
  "user.registered": "New account", "user.password_reset": "Password reset", "application.submitted": "Application submitted", "document.uploaded": "Document uploaded",
};
export function AdminSecurity() {
  const [d, setD] = useState<any>(null);
  useEffect(() => { api("/admin/audit?limit=150").then(setD); }, []);
  if (!d) return <Spinner />;
  const bad = (a: string) => a === "login.failed" || a === "admin.ip_blocked";
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-semibold sm:text-3xl">Security</h1><p className="text-sm text-slate-500">Everything sensitive that happens in the system is recorded here, newest first.</p></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={`panel ${d.failed_24h ? "border-l-4 border-l-red-500" : ""}`}><p className="text-sm text-slate-500">Failed sign-ins, last 24 hours</p><p className={`font-serif text-3xl font-semibold ${d.failed_24h ? "text-red-700" : "text-ink"}`}>{d.failed_24h}</p></div>
        <div className="panel"><p className="text-sm text-slate-500">Staff sign-ins, last 24 hours</p><p className="font-serif text-3xl font-semibold text-ink">{d.admin_logins_24h}</p><p className="text-xs text-slate-500">You are emailed for each one. If you did not sign in, change your password and authenticator at once.</p></div>
      </div>
      <p className="rounded-md border border-slate/15 bg-white p-3 text-sm">The server sees your network address as <b>{d.your_ip}</b>. This is the address the staff allowlist checks and the lockout counts. If it shows an internal address (for example one starting 10. or 172.) instead of yours, the proxy setting <code>TRUSTED_PROXY_HOPS</code> is wrong.</p>
      <div className="overflow-x-auto rounded-md border border-slate/15 bg-white"><table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b bg-paper text-slate-500"><tr>{["When", "Event", "Who", "Network"].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
        <tbody>{d.items.map((e: any) => (
          <tr key={e.id} className={`border-b border-slate/10 last:border-0 ${bad(e.action) ? "bg-red-50" : ""}`}>
            <td className="whitespace-nowrap px-3 py-2">{dt(e.created_at)}</td>
            <td className={`px-3 py-2 ${bad(e.action) ? "font-semibold text-red-800" : ""}`}>{EVENT[e.action] ?? e.action}{e.admin && e.action.startsWith("login") ? " (staff)" : ""}</td>
            <td className="px-3 py-2">{e.actor ?? e.target ?? "Unknown"}</td><td className="px-3 py-2 text-slate-500">{e.ip ?? "-"}</td></tr>))}</tbody></table></div>
    </div>
  );
}
