import { FormEvent, ReactNode, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { api, ApiError, APP_NAME, COMPANY_ADDRESS, COMPANY_NAME, COMPANY_REG, CONTACT_EMAIL, CONTACT_HOURS } from "../lib/api";
import { STATUS_HELP, STATUS_LABEL } from "../lib/format";
import { Alert, Field, StatusBadge } from "../components/ui";
import { Icon, IconTile } from "../components/icons";
import { Faq } from "../components/Faq";
import { Contours, DeedScene, FieldsScene, LostStone, RoadScene, SealMark } from "../components/art";
import { Journey, Reveal } from "../components/motion";
import { Photo } from "../components/Photo";

const TONE = { sand: "bg-[#FBEFD5]", ink: "bg-brand text-paper", field: "bg-field" } as const;

function Hero({ tone, title, lead, actions, art }: { tone: keyof typeof TONE; title: string; lead: string; actions?: ReactNode; art?: ReactNode }) {
  const dark = tone === "ink";
  return (
    <section className={`${TONE[tone]} relative overflow-hidden`}>
      <Contours stroke={dark ? "#F6F8FB" : "#0A1F33"} opacity={dark ? 0.07 : 0.09} />
      <div className={`relative mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 sm:py-14 ${art ? "lg:grid-cols-[1fr_1fr] lg:gap-14" : ""}`}>
        <div>
          <Reveal><h1 className={`max-w-xl text-balance text-[2rem] font-semibold leading-[1.12] sm:text-5xl ${dark ? "!text-paper" : ""}`}>{title}</h1></Reveal>
          <Reveal delay={100}><p className={`mt-5 max-w-lg text-base sm:text-lg ${dark ? "text-paper/85" : ""}`}>{lead}</p></Reveal>
          {actions && <Reveal delay={200}><div className="mt-7 flex flex-col gap-3 sm:flex-row">{actions}</div></Reveal>}
        </div>
        {art && <Reveal delay={150}>{art}</Reveal>}
      </div>
    </section>
  );
}

const Section = ({ title, intro, children, id }: { title: string; intro?: string; children: ReactNode; id?: string }) => (
  <section id={id} className="mx-auto max-w-6xl scroll-mt-20 px-4 py-10 sm:py-14">
    <Reveal><h2 className="text-2xl font-semibold sm:text-3xl">{title}</h2>{intro && <p className="mt-2 max-w-2xl">{intro}</p>}</Reveal>
    <div className="mt-7">{children}</div>
  </section>
);

const CtaBand = ({ type, label, text }: { type: string; label: string; text: string }) => (
  <section className="mx-auto max-w-6xl px-4 pb-14">
    <Reveal><div className="relative flex flex-col items-start justify-between gap-5 overflow-hidden rounded-md bg-brand p-6 text-paper sm:flex-row sm:items-center sm:p-8">
      <Contours stroke="#F6F8FB" opacity={0.08} dx={-120} />
      <div className="relative"><h2 className="text-2xl font-semibold !text-paper">{text}</h2><p className="mt-1 text-paper/80">It takes a few minutes and costs nothing.</p></div>
      <Link to={`/dashboard/applications/new?type=${type}`} className="btn-gold relative shrink-0 sm:px-6">{label}</Link>
    </div></Reveal>
  </section>
);

const Card = ({ icon, title, children, tone = "light" }: { icon: string; title: string; children: ReactNode; tone?: "ink" | "gold" | "light" }) => (
  <div className="panel flex h-full gap-4 sm:block"><IconTile name={icon} tone={tone} /><div><h3 className="text-lg font-semibold sm:mt-4">{title}</h3><div className="mt-1 text-sm leading-relaxed sm:mt-1.5">{children}</div></div></div>
);

const Grid = ({ cols = 3, children }: { cols?: 2 | 3 | 4; children: ReactNode }) => (
  <div className={`grid gap-4 sm:grid-cols-2 ${cols === 3 ? "lg:grid-cols-3" : cols === 4 ? "lg:grid-cols-4" : ""}`}>{children}</div>
);

/* ---- Layout patterns, each used for a different kind of content ---- */
function RuledList({ items, notice = false }: { items: [string, string, string][]; notice?: boolean }) {
  return (
    <ul className={`divide-y divide-slate/15 overflow-hidden rounded-md border border-slate/15 bg-white ${notice ? "border-l-4 border-l-gold" : ""}`}>
      {items.map(([icon, t, d], i) => (
        <li key={t}><Reveal delay={i * 50}><div className="grid gap-1 px-4 py-4 sm:grid-cols-[minmax(0,16rem)_1fr] sm:items-baseline sm:gap-8 sm:px-6">
          <h3 className="flex items-center gap-3 text-lg font-semibold"><Icon name={icon} size={20} className="shrink-0 text-gold-dark" />{t}</h3>
          <p className="text-sm leading-relaxed">{d}</p>
        </div></Reveal></li>
      ))}
    </ul>
  );
}

function OpenColumns({ items }: { items: [string, string, string][] }) {
  return (
    <div className="grid gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
      {items.map(([icon, t, d], i) => (
        <Reveal key={t} delay={i * 70} className={`lg:border-l lg:border-slate/20 lg:pl-6 ${i === 0 ? "lg:border-l-0 lg:pl-0" : ""}`}>
          <Icon name={icon} size={28} className="text-gold-dark" /><h3 className="mt-3 text-lg font-semibold">{t}</h3><p className="mt-1 max-w-[16rem] text-sm leading-relaxed">{d}</p>
        </Reveal>
      ))}
    </div>
  );
}

const ROUTES = ["Directly from us", "An external lender", "Either"];
const ROWS: [string, string[]][] = [
  ["Who lends", ["Us", "A third-party lender", "Whichever fits your plot and need"]],
  ["When it applies", ["Only where we are legally permitted to lend", "When a lender is a better fit", "You leave the choice to us"]],
  ["Details shared outside?", ["No", "Only after you separately agree", "Only if the external route is used, and only after you agree"]],
  ["You choose on the form", ["Directly from us only", "An external lender only", "Either us or an external lender"]],
];
function Compare() {
  return (
    <>
      <div className="hidden overflow-hidden rounded-md border border-slate/15 bg-white md:block">
        <table className="w-full text-left text-sm">
          <thead><tr className="bg-ink text-paper"><th className="px-5 py-3"><span className="sr-only">Question</span></th>{ROUTES.map((r) => <th key={r} className="px-5 py-3 font-serif text-base font-semibold">{r}</th>)}</tr></thead>
          <tbody>{ROWS.map(([q, v], i) => (<tr key={q} className={i % 2 ? "bg-paper/70" : ""}><th scope="row" className="w-48 px-5 py-4 font-semibold text-ink">{q}</th>{v.map((c) => <td key={c} className="px-5 py-4 align-top">{c}</td>)}</tr>))}</tbody>
        </table>
      </div>
      <div className="space-y-4 md:hidden">
        {ROUTES.map((r, ci) => (
          <div key={r} className="overflow-hidden rounded-md border border-slate/15 bg-white"><h3 className="bg-ink px-4 py-3 font-semibold !text-paper">{r}</h3>
            <dl className="divide-y divide-slate/10">{ROWS.map(([q, v]) => (<div key={q} className="px-4 py-3"><dt className="text-xs font-semibold text-slate-500">{q}</dt><dd className="mt-0.5 text-sm">{v[ci]}</dd></div>))}</dl></div>
        ))}
      </div>
    </>
  );
}

function Manifesto({ items }: { items: [string, string][] }) {
  return (
    <ol className="border-b border-slate/20">
      {items.map(([t, d], i) => (
        <li key={t} className="border-t border-slate/20"><Reveal delay={i * 60}><div className="grid gap-2 py-6 md:grid-cols-[1.1fr_1fr] md:gap-12 md:py-8"><h3 className="text-2xl font-semibold sm:text-3xl">{t}</h3><p className="max-w-md self-center">{d}</p></div></Reveal></li>
      ))}
    </ol>
  );
}

export const NotFound = () => (
  <section className="mx-auto grid max-w-5xl items-center gap-8 px-4 py-14 md:grid-cols-2">
    <div><h1 className="text-3xl font-semibold sm:text-4xl">We can’t find that page.</h1><p className="mt-3">The link may be old, or the address may have a typo. Your applications are safe.</p>
      <div className="mt-6 flex flex-wrap gap-3"><Link to="/" className="btn-primary">Back to home</Link><Link to="/dashboard" className="btn-ghost">My applications</Link></div></div>
    <LostStone className="block h-auto w-full rounded-md" />
  </section>
);

/* ---------------------------------------------------------------- Sell land */
export const SellLand = () => (
  <>
    <Hero tone="sand" title="Sell your land to us"
      lead="Send your property details and we will tell you whether we want to proceed. Nothing is binding until ownership is verified and terms are agreed."
      actions={<><Link to="/dashboard/applications/new?type=LAND_SELL" className="btn-primary sm:px-6">Start a land-sale inquiry</Link><a href="#ready" className="btn-ghost sm:px-6">What to keep ready</a></>}
      art={<Photo name="sell-land" alt="Agricultural land" className="block aspect-[14/10] w-full rounded-md object-cover shadow-xl shadow-black/10" fallback={<FieldsScene className="block h-auto w-full rounded-md shadow-xl shadow-black/10" />} />} />
    <Section id="ready" title="Keep these ready" intro="You don’t need all of them to start. Send what you have and tell us what you don’t.">
      <RuledList items={[
        ["file", "Patta", "The record of ownership issued by the revenue department."],
        ["file", "Chitta", "An extract showing the land’s details and classification."],
        ["file", "Encumbrance certificate (EC)", "Shows registered mortgages or transfers on the land."],
        ["file", "Title or sale deed", "The document by which you became the owner."],
        ["file", "Survey sketch (FMB)", "A drawing of the plot’s boundaries from the survey records."],
        ["eye", "Photos", "A few clear pictures of the land, the road access and the boundaries."],
      ]} />
      <p className="mt-4 text-sm text-slate-500">Names differ by state. For example, Maharashtra uses a 7/12 extract and Karnataka uses an RTC. Send whatever your state calls them.</p>
    </Section>
    <section className="bg-field/60"><Section title="What we look at">
      <OpenColumns items={[["pin", "Location and access", "Where the plot is, and how a vehicle reaches it."], ["shield", "Clear ownership", "Whose name the land is in, and whether anything is pending against it."], ["size", "Size and shape", "The area, and whether the plot is usable as it is."], ["tag", "Your price", "What you expect, and whether there is room to talk."]]} />
    </Section></section>
    <Section title="What we never ask for in the form">
      <div className="panel flex flex-col gap-4 sm:flex-row sm:items-center"><IconTile name="lock" tone="gold" /><p className="max-w-3xl">Please don’t send Aadhaar or PAN numbers, bank details or passwords through the inquiry form. If we decide to go ahead, we will tell you how to share sensitive documents safely.</p></div>
    </Section>
    <Section title="Questions people ask">
      <Faq items={[
        ["Does it cost anything to apply?", "No. Registering and sending an inquiry are free."],
        ["Do you promise to buy my land?", "No. Every inquiry is reviewed and we may decline. Nothing is binding until ownership is verified and terms are agreed."],
        ["What if the land has several owners?", "That is fine. List every owner on the form. In general, all owners need to agree to a sale."],
        ["What if there is a loan or a dispute on the land?", "Tell us on the form. It doesn’t automatically rule you out, but we need to know before we can consider the plot."],
        ["How long until I hear back?", "We can’t promise a fixed time because every plot is different. You get a confirmation straight away and an email whenever the status changes."],
        ["Can I change my mind?", "Yes. You can withdraw from your account until we start discussing terms. After that, please contact us."],
      ]} />
    </Section>
    <CtaBand type="LAND_SELL" label="Start a land-sale inquiry" text="Ready to tell us about your plot?" />
  </>
);

/* ------------------------------------------------------------ Loan against land */
export const LoanLand = () => (
  <>
    <Hero tone="ink" title="Borrow against your land"
      lead="Describe the property and the amount you need. We will tell you whether we can help and who would provide the funds."
      actions={<><Link to="/dashboard/applications/new?type=LAND_LOAN" className="btn-gold sm:px-6">Start a loan inquiry</Link><a href="#know" className="btn border border-paper/40 text-paper hover:bg-white/10 sm:px-6">Good to know first</a></>}
      art={<Photo name="loan" alt="Our office" className="block aspect-[14/10] w-full rounded-md object-cover shadow-xl shadow-black/20" fallback={<DeedScene className="block h-auto w-full" />} />} />
    <Section title="Who may fund the loan" intro="You choose your preference on the form. You can change your mind later.">
      <Compare />
    </Section>
    <section className="bg-field/60"><Section title="What we look at">
      <OpenColumns items={[["tag", "Valuation", "What the land is worth. Your own estimate does not set the loan amount."], ["shield", "Clear title", "That the land is yours to pledge, with no dispute attached."], ["file", "Existing loans", "Any mortgage or borrowing already secured on the land."], ["check", "Repayment", "Whether the repayments fit your income."]]} />
    </Section></section>
    <Section id="know" title="Good to know before you apply" intro="Plain words, before you decide anything.">
      <RuledList notice items={[
        ["file", "An inquiry is not a mortgage", "Nothing is secured on your land until formal documents are signed. Sending an inquiry commits you to nothing."],
        ["lock", "Security means security", "A loan secured on land lets the lender enforce that security if the loan isn’t repaid. Read every document before you sign."],
        ["tag", "No rates quoted online", "Terms depend on the property, the route and your situation. We discuss them with you after the review."],
        ["clock", "Take your time", "You can withdraw online until we start discussing terms. After that, contact us."],
      ]} />
    </Section>
    <Section title="Questions people ask">
      <Faq items={[
        ["Will you lend to me directly?", "Only where we are legally permitted to lend. If that route isn’t available, we may introduce you to an external lender, and only with your consent."],
        ["How much can I borrow?", "It depends on valuation, title checks and lending rules, so we can’t say in advance. Your own estimate of the land’s value does not decide it."],
        ["Do I have to sell my land?", "No sale is involved. The land stays yours but is held as security for the loan until it is repaid, under written documents."],
        ["What papers will I need?", "Usually the same as for a sale: ownership papers, the encumbrance certificate and a survey sketch. We ask for them only when needed."],
        ["Does applying cost anything?", "Registering and sending an inquiry are free."],
      ]} />
    </Section>
    <CtaBand type="LAND_LOAN" label="Start a loan inquiry" text="Ready to tell us what you need?" />
  </>
);

/* ------------------------------------------------------------------ How it works */
const STAGES = [
  { t: "Create your account", d: "Registration is free. We verify your email so only you can see your applications.", you: "Register and click the link we email you.", we: "Keep your details private and your applications separate from everyone else’s." },
  { t: "Send your inquiry", d: "Choose a land sale or a loan against land. The form has five short steps and photos are optional.", you: "Fill in what you know. Skip what you don’t.", we: "Give you a reference number the moment you submit." },
  { t: "We review", d: "Your inquiry shows as Under review. If we need more, it changes to More information required, with a message.", you: "Watch your dashboard or your email.", we: "Read every inquiry ourselves and decide whether it suits us." },
  { t: "We talk", d: "If we are interested, we contact you and discuss terms. Nothing is agreed on the first call.", you: "Ask anything. Take your time.", we: "Call you and keep a record of what was discussed." },
  { t: "We verify", d: "Ownership, documents and valuation are checked independently before any deal. This can take a while.", you: "Provide documents when we ask, through the safe route we give you.", we: "Check titles and records ourselves rather than relying on copies." },
  { t: "We decide", d: "We proceed, introduce you to an external buyer or lender (only with your consent), or decline.", you: "Decide whether to go ahead.", we: "Tell you the outcome and keep you informed at every status change." },
];
const SHOWN = ["SUBMITTED", "UNDER_REVIEW", "MORE_INFORMATION_REQUIRED", "CONTACTED", "NEGOTIATION", "DUE_DILIGENCE", "APPROVED_FOR_NEXT_STAGE", "REFERRED", "REJECTED", "WITHDRAWN"];

export const HowItWorks = () => (
  <>
    <Hero tone="field" title="How the process works" lead="Six stages, from your first form to our decision. Your dashboard shows where you are, and we email you at every status change." art={<RoadScene className="block h-auto w-full rounded-md shadow-xl shadow-black/10" />} />
    <section className="mx-auto max-w-5xl px-4 py-10 sm:py-14"><Journey items={STAGES} /></section>
    <section className="bg-field/60"><Section title="What each status means" intro="These are the labels you will see on your dashboard.">
      <div className="grid gap-3 md:grid-cols-2">
        {SHOWN.map((s) => (<div key={s} className="panel flex items-start gap-3 !p-4"><div className="w-44 shrink-0"><StatusBadge status={s} /></div><p className="text-sm">{STATUS_HELP[s]}</p></div>))}
      </div>
    </Section></section>
    <Section title="Common questions">
      <Faq items={[
        ["Can I send more than one inquiry?", "Yes. Each plot or request gets its own reference number and its own status."],
        ["Who sees my documents?", "Only you and our authorised staff. They are stored privately, never attached to emails, and every download is logged."],
        ["Does “Approved for next stage” mean I have a loan?", "No. It means we want to continue talking and verifying. It is not a loan approval or a binding offer to buy."],
        ["What if I don’t hear back?", "Check your dashboard for the latest status, then contact us with your reference number."],
      ]} />
    </Section>
    <section className="mx-auto max-w-6xl px-4 pb-14"><Reveal><div className="flex flex-col items-start justify-between gap-5 rounded-md bg-brand p-6 text-paper sm:flex-row sm:items-center sm:p-8"><h2 className="text-2xl font-semibold !text-paper">Ready to begin?</h2><div className="flex flex-col gap-3 sm:flex-row"><Link to="/dashboard/applications/new?type=LAND_SELL" className="btn-gold">Sell land</Link><Link to="/dashboard/applications/new?type=LAND_LOAN" className="btn border border-paper/40 text-paper hover:bg-white/10">Loan against land</Link></div></div></Reveal></section>
  </>
);

/* ------------------------------------------------------------------------ About */
export const About = () => (
  <>
    <Hero tone="sand" title={`About ${APP_NAME}`}
      lead="We buy land and arrange loans against land. This website lets landowners send their property details in a structured form, so that every submission is reviewed and answered."
      art={<div className="mx-auto w-full max-w-xs"><Photo name="owner" alt="The owner" className="block aspect-[4/5] w-full rounded-md object-cover shadow-xl shadow-black/10" fallback={<SealMark name={APP_NAME} className="block h-auto w-full drop-shadow-md" />} /></div>} />
    <Section title="How we work">
      <Manifesto items={[["We read every inquiry.", "A person looks at each one. There is no auto-reject, and no inquiry disappears into a mailbox."], ["We verify before we deal.", "Titles and records are checked independently. A document you upload is a starting point, not proof."], ["We keep your papers private.", "Documents are stored privately, never sent by email, and every download is logged."], ["We don’t pressure.", "You can withdraw until we begin talking terms, and you decide who your details are shared with."]]} />
    </Section>
    <section className="bg-field/60"><Section title="Company details">
      {COMPANY_NAME || COMPANY_REG || COMPANY_ADDRESS ? (
        <dl className="panel grid gap-4 sm:grid-cols-3">
          {COMPANY_NAME && <div><dt className="text-sm text-slate-500">Registered name</dt><dd className="font-semibold">{COMPANY_NAME}</dd></div>}
          {COMPANY_REG && <div><dt className="text-sm text-slate-500">Registration number</dt><dd className="font-semibold">{COMPANY_REG}</dd></div>}
          {COMPANY_ADDRESS && <div><dt className="text-sm text-slate-500">Registered address</dt><dd className="font-semibold">{COMPANY_ADDRESS}</dd></div>}
        </dl>
      ) : <Alert kind="info">Add the company’s registered name, registration number and address here before launch, by setting <code>VITE_COMPANY_NAME</code>, <code>VITE_COMPANY_REG</code> and <code>VITE_COMPANY_ADDRESS</code> in <code>frontend/.env</code>. Include any licence numbers that apply to lending.</Alert>}
    </Section></section>
    <section className="mx-auto max-w-6xl px-4 py-14"><Reveal><div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center"><h2 className="text-2xl font-semibold">Questions before you apply?</h2><Link to="/contact" className="btn-primary">Contact us</Link></div></Reveal></section>
  </>
);

/* ---------------------------------------------------------------------- Contact */
export function Contact() {
  const [sp] = useSearchParams(); const { user } = useAuth();
  const [f, setF] = useState({ name: "", email: "", phone: "", reference: sp.get("ref") ?? "", message: sp.get("topic") === "delete" ? "I would like my account and personal information corrected or deleted. " : "", website: "" });
  useEffect(() => { if (user) setF((p) => ({ ...p, name: p.name || user.full_name, email: p.email || user.email })); }, [user]);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle"); const [err, setErr] = useState("");
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(""); setState("busy");
    try { await api("/contact", { body: { ...f, phone: f.phone || null, reference: f.reference || null, website: f.website || null } }); setState("done"); }
    catch (x) { setErr((x as ApiError).message); setState("idle"); }
  };
  return (
    <>
      <Hero tone="field" title="Contact us" lead="For anything about an existing application, include its reference number so we can find it quickly." />
      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:py-14 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4">
          <a href={`mailto:${CONTACT_EMAIL}`} className="panel flex items-center gap-4 hover:shadow-md"><IconTile name="mail" tone="gold" /><span><span className="block text-sm text-slate-500">Email</span><span className="break-all font-semibold text-ink">{CONTACT_EMAIL}</span></span></a>
          {CONTACT_HOURS && <div className="panel flex items-center gap-4"><IconTile name="clock" tone="gold" /><span><span className="block text-sm text-slate-500">Hours</span><span className="font-semibold">{CONTACT_HOURS}</span></span></div>}
          <div className="panel flex gap-4 border-l-4 border-l-gold"><IconTile name="file" tone="light" /><p className="text-sm">Already applied? Your reference looks like <b className="whitespace-nowrap">LAND-2026-000128</b>. You’ll find it in your confirmation email and on your dashboard.</p></div>
        </div>
        <div className="panel !p-5 sm:!p-7">
          {state === "done" ? (<div className="space-y-3 py-6 text-center"><Icon name="check" size={40} className="mx-auto text-ink" /><h2 className="text-2xl font-semibold">Message sent</h2><p>Thank you. We have your message and will reply by email or phone.</p><button className="btn-ghost" onClick={() => { setState("idle"); setF({ name: "", email: "", phone: "", reference: "", message: "", website: "" }); }}>Send another</button></div>) : (
            <form onSubmit={submit} className="space-y-4">
              <h2 className="text-2xl font-semibold">Send a message</h2>
              {err && <Alert>{err}</Alert>}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Your name"><input className="input" required minLength={2} autoComplete="name" value={f.name} onChange={(e) => set("name", e.target.value)} /></Field>
                <Field label="Email"><input className="input" type="email" required autoComplete="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
                <Field label="Mobile (optional)"><input className="input" inputMode="tel" autoComplete="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
                <Field label="Application reference (optional)"><input className="input" placeholder="LAND-2026-000128" value={f.reference} onChange={(e) => set("reference", e.target.value)} /></Field>
              </div>
              <Field label="Your message"><textarea className="input" rows={5} required minLength={10} value={f.message} onChange={(e) => set("message", e.target.value)} /></Field>
              <div className="absolute -left-[9999px]" aria-hidden="true"><label>Leave this empty<input tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => set("website", e.target.value)} /></label></div>
              <p className="text-xs text-slate-500">Please don’t include Aadhaar, PAN or bank details in your message.</p>
              <button className="btn-primary w-full sm:w-auto sm:px-8" disabled={state === "busy"}>{state === "busy" ? "Sending…" : "Send message"}</button>
            </form>
          )}
        </div>
      </section>
    </>
  );
}

/* ---------------------------------------------------------- Privacy and terms */
function Doc({ title, updated, sections }: { title: string; updated: string; sections: [string, ReactNode][] }) {
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <h1 className="text-3xl font-semibold sm:text-4xl">{title}</h1><p className="mt-1 text-sm text-slate-500">Last updated {updated}</p>
      <div className="mt-5"><Alert kind="info">This is starter text. Replace it with the version approved by your company’s legal adviser before launch.</Alert></div>
      <div className="mt-8 grid gap-10 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Contents" className="lg:sticky lg:top-24 lg:self-start"><p className="mb-2 text-sm font-semibold text-slate-500">On this page</p>
          <ol className="space-y-1 text-sm">{sections.map(([t], i) => (<li key={t}><a href={`#${slug(t)}`} className="block rounded px-2 py-1.5 hover:bg-ink-100 hover:text-ink">{i + 1}. {t}</a></li>))}</ol></nav>
        <div className="max-w-2xl space-y-8">
          {sections.map(([t, body], i) => (<section key={t} id={slug(t)} className="scroll-mt-24"><h2 className="text-xl font-semibold sm:text-2xl">{i + 1}. {t}</h2><div className="mt-2 space-y-3 leading-relaxed [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">{body}</div></section>))}
        </div>
      </div>
    </div>
  );
}

export const Privacy = () => (
  <Doc title="Privacy policy" updated="at launch" sections={[
    ["What we collect", <ul key="a"><li>Your name, email address and mobile number.</li><li>The property details you submit.</li><li>Photos and documents you choose to upload.</li><li>Records of our messages and calls with you about your inquiry.</li></ul>],
    ["Why we collect it", <p key="a">To review your inquiry, contact you, verify the property and, if we proceed, complete a transaction.</p>],
    ["Who can see it", <p key="a">You, and our authorised staff. Documents are stored privately and are never attached to emails. Staff access to documents is logged.</p>],
    ["Sharing with others", <p key="a">We do not share your details with an external buyer or lender unless you give separate consent on the application form. You will see exactly who we shared them with in our records.</p>],
    ["How long we keep it", <p key="a">As long as needed for the purposes above, or as the law requires. Tell us if you want something removed.</p>],
    ["Your choices", <p key="a">You can ask us to correct or delete your personal information by writing to {CONTACT_EMAIL}. You can withdraw an inquiry from your account at any time before negotiation begins.</p>],
    ["Cookies", <p key="a">We use one session cookie to keep you logged in. We do not use advertising or tracking cookies.</p>],
    ["Please don’t send", <p key="a">Do not submit Aadhaar or PAN numbers, bank details or passwords through this website. If we need sensitive documents, we will tell you how to share them safely.</p>],
  ]} />
);

export const Terms = () => (
  <Doc title="Terms and conditions" updated="at launch" sections={[
    ["Using this website", <p key="a">Registering and sending an inquiry are free. Please give accurate information and only deal with property you are entitled to deal with.</p>],
    ["Inquiries are not offers", <p key="a">Submitting an inquiry does not guarantee a purchase, a loan or any financial assistance. Every inquiry is reviewed, and we may decline it without giving a reason.</p>],
    ["Verification", <p key="a">We verify ownership and legal validity independently before any transaction. Documents you upload do not by themselves prove ownership.</p>],
    ["Loans", <ul key="a"><li>We lend only where we are legally permitted to.</li><li>We may introduce you to an external lender, but only with your separate consent.</li><li>A status such as “Approved for next stage” is not a loan approval.</li><li>Nothing is secured on your land until formal documents are signed.</li></ul>],
    ["Withdrawing", <p key="a">You can withdraw an inquiry from your account until we begin discussing terms. After that, please contact us.</p>],
    ["Contact", <p key="a">Questions about these terms: {CONTACT_EMAIL}.</p>],
  ]} />
);
