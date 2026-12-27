import { ReactNode, useEffect, useRef, useState } from "react";

export function useReducedMotion() {
  const [r, setR] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)"); const f = () => setR(m.matches);
    m.addEventListener("change", f); return () => m.removeEventListener("change", f);
  }, []);
  return r;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Fades and lifts its children into view once they scroll on screen. */
export function Reveal({ children, delay = 0, tilt = false, className = "" }: { children: ReactNode; delay?: number; tilt?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null); const reduce = useReducedMotion(); const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el || reduce || !("IntersectionObserver" in window)) { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    io.observe(el); return () => io.disconnect();
  }, [reduce]);
  return <div ref={ref} className={`reveal ${tilt ? "reveal-tilt" : ""} ${on ? "is-in" : ""} ${className}`} style={{ transitionDelay: on ? `${delay}ms` : "0ms" }}>{children}</div>;
}

/** 3D hover tilt for mouse users. Does nothing on touch screens or with reduced motion. */
export function Tilt({ children, max = 6, className = "" }: { children: ReactNode; max?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null); const reduce = useReducedMotion();
  const move = (e: React.PointerEvent) => {
    const el = ref.current; if (!el || reduce || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5; const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg) translateZ(0)`;
  };
  const leave = () => { if (ref.current) ref.current.style.transform = ""; };
  return <div ref={ref} onPointerMove={move} onPointerLeave={leave} className={`transition-transform duration-200 ease-out will-change-transform ${className}`}>{children}</div>;
}

/** Moves its children slower than the page while the hero scrolls away. */
export function Parallax({ children, speed = 0.18, className = "" }: { children: ReactNode; speed?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null); const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current; if (!el || reduce) return; let raf = 0;
    const run = () => { raf = 0; const y = Math.min(window.scrollY, 900); el.style.transform = `translate3d(0, ${(y * speed).toFixed(1)}px, 0)`; el.style.opacity = String(1 - clamp(y / 700) * 0.7); };
    const on = () => { if (!raf) raf = requestAnimationFrame(run); };
    window.addEventListener("scroll", on, { passive: true }); run();
    return () => { window.removeEventListener("scroll", on); if (raf) cancelAnimationFrame(raf); };
  }, [reduce, speed]);
  return <div ref={ref} className={className}>{children}</div>;
}

/** Numbered steps with a gold line that fills as you scroll through them. */
export function Steps({ items }: { items: [string, string][] }) {
  const ref = useRef<HTMLOListElement>(null); const reduce = useReducedMotion(); const [p, setP] = useState(0);
  useEffect(() => {
    if (reduce) { setP(1); return; }
    let raf = 0;
    const run = () => { raf = 0; const el = ref.current; if (!el) return; const r = el.getBoundingClientRect(); const next = clamp((window.innerHeight * 0.72 - r.top) / r.height); setP((old) => (Math.abs(old - next) > 0.008 ? next : old)); };
    const on = () => { if (!raf) raf = requestAnimationFrame(run); };
    window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on); run();
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); if (raf) cancelAnimationFrame(raf); };
  }, [reduce]);
  return (
    <ol ref={ref} className="relative space-y-7">
      <span aria-hidden="true" className="absolute left-[17px] top-5 bottom-5 w-0.5 bg-slate/15" />
      <span aria-hidden="true" className="absolute left-[17px] top-5 w-0.5 bg-gold" style={{ height: `calc((100% - 2.5rem) * ${p})` }} />
      {items.map(([t, d], i) => {
        const active = p >= (i + 0.35) / items.length || reduce;
        return (
          <li key={t} className="relative flex gap-4">
            <span className={`z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 font-serif text-lg font-semibold transition-all duration-500 ${active ? "scale-100 border-ink bg-ink text-paper" : "scale-90 border-slate/25 bg-paper text-slate-500"}`}>{i + 1}</span>
            <div className={`transition-opacity duration-500 ${active ? "opacity-100" : "opacity-55"}`}><h3 className="text-lg font-semibold">{t}</h3><p className="mt-0.5 text-sm">{d}</p></div>
          </li>
        );
      })}
    </ol>
  );
}

const Stone = ({ on }: { on: boolean }) => (
  <svg width="30" height="38" viewBox="0 0 30 38" aria-hidden="true" className={`transition-all duration-500 ${on ? "scale-100" : "scale-90"}`}>
    <rect x="6" y="12" width="18" height="24" rx="4" fill={on ? "#0A1F33" : "#F6F8FB"} stroke={on ? "#0A1F33" : "#b9c0c4"} strokeWidth="2" />
    <path d="M6 18 a4 4 0 0 1 4-6 h10 a4 4 0 0 1 4 6z" fill={on ? "#F2A93B" : "#e5dcc6"} />
  </svg>
);

/** Zig-zag timeline of survey stones; the line fills with gold as you scroll. */
export function Journey({ items }: { items: { t: string; d: string; you: string; we: string }[] }) {
  const ref = useRef<HTMLOListElement>(null); const reduce = useReducedMotion(); const [p, setP] = useState(0);
  useEffect(() => {
    if (reduce) { setP(1); return; }
    let raf = 0;
    const run = () => { raf = 0; const el = ref.current; if (!el) return; const r = el.getBoundingClientRect(); const next = clamp((window.innerHeight * 0.7 - r.top) / r.height); setP((o) => (Math.abs(o - next) > 0.006 ? next : o)); };
    const on = () => { if (!raf) raf = requestAnimationFrame(run); };
    window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on); run();
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); if (raf) cancelAnimationFrame(raf); };
  }, [reduce]);
  return (
    <ol ref={ref} className="relative space-y-10 md:space-y-14">
      <span aria-hidden="true" className="absolute bottom-6 left-[15px] top-6 w-0.5 bg-slate/15 md:left-1/2 md:-translate-x-1/2" />
      <span aria-hidden="true" className="absolute left-[15px] top-6 w-0.5 bg-gold md:left-1/2 md:-translate-x-1/2" style={{ height: `calc((100% - 3rem) * ${p})` }} />
      {items.map((it, i) => {
        const on = reduce || p >= (i + 0.2) / items.length;
        return (
          <li key={it.t} className="relative pl-12 md:grid md:grid-cols-2 md:gap-20 md:pl-0">
            <span className="absolute left-0 top-0 z-10 md:left-1/2 md:-translate-x-1/2"><Stone on={on} /></span>
            <div className={`rounded-md border bg-white p-5 transition-all duration-500 ${on ? "border-slate/15 opacity-100" : "border-slate/10 opacity-60"} ${i % 2 === 0 ? "md:col-start-1" : "md:col-start-2"}`}>
              <p className="text-sm font-semibold text-gold-dark">Stage {i + 1}</p>
              <h3 className="mt-0.5 text-xl font-semibold">{it.t}</h3>
              <p className="mt-2 text-sm">{it.d}</p>
              <dl className="mt-3 space-y-1.5 border-t border-slate/10 pt-3 text-sm"><div className="flex gap-2"><dt className="w-10 shrink-0 font-semibold text-ink">You</dt><dd>{it.you}</dd></div><div className="flex gap-2"><dt className="w-10 shrink-0 font-semibold text-ink">We</dt><dd>{it.we}</dd></div></dl>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
