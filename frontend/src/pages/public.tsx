import { Link } from "react-router-dom";
import { Alert, StatusBadge } from "../components/ui";
import { STATUS_HELP } from "../lib/format";
import HeroMap from "../components/HeroMap";
import { Photo } from "../components/Photo";
import { Faq } from "../components/Faq";
import { Contours, PlanAgri, PlanCommercial, PlanHome, PlanIndustrial } from "../components/art";
import { Parallax, Reveal, Steps, Tilt } from "../components/motion";

const TYPES: [JSX.Element, string, string][] = [
  [<PlanAgri key="a" />, "Agricultural", "Farmland, orchards, dry and wet land."],
  [<PlanHome key="h" />, "Residential", "House sites and layouts."],
  [<PlanCommercial key="c" />, "Commercial", "Plots on main roads and in town."],
  [<PlanIndustrial key="i" />, "Industrial", "Land for workshops, sheds and factories."],
];

const FACTS = ["No fee to apply", "Ownership is verified before any transaction", "Documents are stored privately"];

export function Home() {
  return (
    <div>
      <section className="relative overflow-hidden bg-brand text-paper">
        <Contours stroke="#F6F8FB" opacity={0.07} dx={170} />
        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 py-9 sm:py-14 lg:grid-cols-[1fr_1.1fr] lg:gap-10 lg:py-16">
          <Parallax>
            <Reveal><h1 className="text-balance text-[2.15rem] font-semibold leading-[1.1] text-paper sm:text-5xl lg:text-[3.5rem]">Sell your land, or raise funds against it.</h1></Reveal>
            <Reveal delay={120}><p className="mt-5 max-w-lg text-base text-paper/85 sm:text-lg">Submit your property details online. Our team reviews every submission and contacts you directly if we can proceed.</p></Reveal>
            <Reveal delay={220}><div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link to="/dashboard/applications/new?type=LAND_SELL" className="btn-gold sm:px-6">Sell my land</Link>
              <Link to="/dashboard/applications/new?type=LAND_LOAN" className="btn border border-paper/40 text-paper hover:bg-white/10 sm:px-6">Borrow against my land</Link>
            </div></Reveal>
            <Reveal delay={320}><ul className="mt-7 space-y-1.5 text-sm text-paper/80">{FACTS.map((f) => (<li key={f} className="flex items-center gap-2"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="shrink-0"><path d="M2 7.5l3 3 7-7" fill="none" stroke="#F2A93B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>{f}</li>))}</ul></Reveal>
          </Parallax>
          <Photo name="hero" alt="Farmland" className="block aspect-[560/440] w-full rounded-md object-cover shadow-xl shadow-black/20" fallback={<HeroMap />} />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <Reveal><h2 className="text-2xl font-semibold sm:text-3xl">Two ways we can help</h2></Reveal>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Reveal className="h-full"><Tilt className="h-full"><Link to="/sell-land" className="flex h-full flex-col rounded-md border-2 border-ink bg-brand p-6 text-paper sm:p-8">
            <h3 className="text-2xl font-semibold text-paper">Sell your land</h3>
            <p className="mt-3 text-paper/85">Share the location, size, ownership papers and the price you expect. If the plot suits us, we call you to discuss a purchase.</p>
            <span className="mt-auto inline-block self-start border-b-2 border-gold pt-6 pb-0.5 font-semibold">How selling works</span>
          </Link></Tilt></Reveal>
          <Reveal delay={140} className="h-full"><Tilt className="h-full"><Link to="/loan-against-land" className="flex h-full flex-col rounded-md border-2 border-ink bg-white p-6 sm:p-8">
            <h3 className="text-2xl font-semibold">Borrow against your land</h3>
            <p className="mt-3">Need funds but want to keep the land? Tell us about the plot and the amount. We may lend directly or introduce an external lender, with your consent.</p>
            <span className="mt-auto inline-block self-start border-b-2 border-gold pt-6 pb-0.5 font-semibold text-ink">How borrowing works</span>
          </Link></Tilt></Reveal>
        </div>
      </section>

      <section className="border-y border-slate/10 bg-field/60">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:py-16 lg:grid-cols-2 lg:gap-16">
          <div>
            <Reveal><h2 className="text-2xl font-semibold sm:text-3xl">What happens after you apply</h2></Reveal>
            <div className="mt-8"><Steps items={[["You apply", "Create a free account and fill in the form. Add photos or papers if you have them."],
              ["You get a reference", "An email with your reference number arrives straight away."],
              ["We review", "We read every inquiry. You can follow its status in your account."],
              ["We call you", "If we want to go ahead, we contact you. Ownership and documents are always verified first."]]} /></div>
          </div>
          <div>
            <Reveal><p className="mb-2 text-sm font-semibold text-slate-500">Your application record (example)</p></Reveal>
            <Reveal tilt delay={80}><Tilt max={4}><div className="panel space-y-4 shadow-lg shadow-black/5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><p className="font-serif text-xl font-semibold text-ink">LAND-2026-000128</p><p className="text-sm text-slate-500">Land sale · Melur, Madurai · 2.5 acres</p></div>
                <StatusBadge status="CONTACTED" />
              </div>
              <p className="rounded bg-paper p-3 text-sm">{STATUS_HELP.CONTACTED}</p>
              <ol className="space-y-3 border-l-2 border-gold/60 pl-4 text-sm">
                {[["CONTACTED", "We called you on Monday."], ["UNDER_REVIEW", "We are reviewing your survey details."], ["SUBMITTED", "Application submitted."]].map(([s, m]) => (<li key={s}><StatusBadge status={s} /><p className="mt-1">{m}</p></li>))}
              </ol>
            </div></Tilt></Reveal>
            <Reveal delay={160}><p className="mt-4 text-sm text-slate-500">An inquiry is not an offer to buy, a loan approval or a promise to lend. Any purchase or loan depends on verification of ownership, valuation and legal documentation.</p></Reveal>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <Reveal><h2 className="text-2xl font-semibold sm:text-3xl">Land we hear about</h2><p className="mt-2 max-w-2xl">Send us any of these, anywhere in India. We look at each plot on its own merits.</p></Reveal>
        <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {TYPES.map(([art, t, d], i) => (
            <Reveal key={t} delay={i * 70}><figure><div className="overflow-hidden rounded-md border border-slate/15 bg-white">{art}</div><figcaption className="mt-3"><p className="font-serif text-lg font-semibold text-ink">{t}</p><p className="text-sm">{d}</p></figcaption></figure></Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 pb-12 sm:pb-16">
        <Reveal><h2 className="text-2xl font-semibold sm:text-3xl">Quick answers</h2></Reveal>
        <div className="mt-6"><Faq items={[
          ["Does it cost anything?", "No. Registering and sending an inquiry are free."],
          ["Will you definitely buy or lend?", "No. Every inquiry is reviewed and we may decline. Nothing is binding until ownership is verified and terms are agreed."],
          ["Is my information safe?", "Documents are stored privately and never sent by email. We share your details with an outside buyer or lender only if you agree, separately, on the form."],
          ["Which areas do you cover?", "Anywhere in India. Send the details and we decide case by case."],
        ]} /></div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14">
        <Reveal><div className="relative flex flex-col items-start justify-between gap-5 overflow-hidden rounded-md bg-brand p-6 text-paper sm:flex-row sm:items-center sm:p-10">
          <Contours stroke="#F6F8FB" opacity={0.08} dx={-120} />
          <div className="relative"><h2 className="text-2xl font-semibold !text-paper sm:text-3xl">Tell us about your land.</h2><p className="mt-1 text-paper/80">It takes a few minutes and costs nothing.</p></div>
          <div className="relative flex flex-col gap-3 sm:flex-row"><Link to="/dashboard/applications/new?type=LAND_SELL" className="btn-gold sm:px-6">Sell my land</Link><Link to="/dashboard/applications/new?type=LAND_LOAN" className="btn border border-paper/40 text-paper hover:bg-white/10 sm:px-6">Borrow against my land</Link></div>
        </div></Reveal>
      </section>
    </div>
  );
}

