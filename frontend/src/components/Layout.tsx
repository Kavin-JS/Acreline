import { Suspense, useEffect, useState } from "react";
import { Link, NavLink, Outlet, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { APP_NAME, COMPANY_ADDRESS, COMPANY_NAME, COMPANY_REG, CONTACT_EMAIL } from "../lib/api";
import { Spinner } from "./ui";

const link = ({ isActive }: { isActive: boolean }) => `px-2.5 py-1.5 text-sm ${isActive ? "font-semibold text-ink" : "text-slate hover:text-ink"}`;

const Mark = () => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect x="1" y="1" width="24" height="24" rx="3" fill="#0A1F33" /><path d="M1 17 L25 9" stroke="#F6F8FB" strokeWidth="1.5" /><path d="M13 1 L11 25" stroke="#F6F8FB" strokeWidth="1.5" /><polygon points="1,17 11.6,13.5 11,25 1,25" fill="#F2A93B" /></svg>
);
/** Shows /logo.svg if the owner has added one; otherwise the built-in mark and name. */
function Brand() {
  const [img, setImg] = useState(true);
  return img ? <img src="/logo.svg" alt={APP_NAME} className="h-8 w-auto" onError={() => setImg(false)} /> : <><Mark />{APP_NAME}</>;
}
const mlink = ({ isActive }: { isActive: boolean }) => `block border-b border-slate/10 px-1 py-3.5 text-base ${isActive ? "font-semibold text-ink" : ""}`;

const FooterCol = ({ title, links }: { title: string; links: [string, string][] }) => (
  <div><p className="text-sm font-semibold text-ink">{title}</p><ul className="mt-3 space-y-2 text-sm">{links.map(([to, t]) => <li key={to}><Link to={to} className="text-slate-500 hover:text-ink hover:underline">{t}</Link></li>)}</ul></div>
);

export function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate(); const loc = useLocation();
  const [open, setOpen] = useState(false); const [scrolled, setScrolled] = useState(false);
  useEffect(() => { const f = () => setScrolled(window.scrollY > 8); f(); window.addEventListener("scroll", f, { passive: true }); return () => window.removeEventListener("scroll", f); }, []);
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => {
    const p = loc.pathname, T: Record<string, string> = { "/": "Sell your land or borrow against it", "/sell-land": "Sell your land", "/loan-against-land": "Loan against land", "/how-it-works": "How it works", "/about": "About us", "/contact": "Contact", "/privacy-policy": "Privacy policy", "/terms": "Terms", "/login": "Log in", "/register": "Create account", "/verify-email": "Verify email", "/forgot-password": "Reset password", "/reset-password": "New password" };
    const t = T[p] ?? (p.startsWith("/dashboard/applications/new") ? "New inquiry" : p.startsWith("/dashboard") ? "My applications" : p.startsWith("/admin") ? "Admin" : "Page not found");
    document.title = p === "/" ? `${APP_NAME}: ${t.toLowerCase()}` : `${t} | ${APP_NAME}`;
  }, [loc.pathname]);
  const dash = user?.role === "ADMIN" ? "/admin" : "/dashboard";
  const staff = loc.pathname.startsWith("/admin");  // the owner works here: no marketing strip or footer
  const out = async () => { await logout(); nav("/"); };
  if (loc.pathname === "/admin/login") {  // staff page: no public navigation, no marketing footer
    return (
      <div className="flex min-h-screen flex-col">
        <header className="border-b border-slate/15 bg-white"><div className="mx-auto flex max-w-6xl items-center px-4 py-3"><span className="flex items-center gap-2 font-serif text-lg font-semibold text-ink"><Brand /></span></div></header>
        <main id="main" className="flex-1"><Suspense fallback={<Spinner />}><Outlet /></Suspense></main>
      </div>
    );
  }
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only z-50 rounded bg-ink px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
      {!staff && <div className="hidden bg-ink text-xs text-paper/90 md:block"><div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-1.5">
        <span>{COMPANY_NAME ? `${COMPANY_NAME}${COMPANY_REG ? ` · Reg. no. ${COMPANY_REG}` : ""}` : "Land acquisition and land-backed financing in India"}</span>
        {CONTACT_EMAIL && <a href={`mailto:${CONTACT_EMAIL}`} className="hover:underline">{CONTACT_EMAIL}</a>}
      </div></div>}
      <header className={`sticky top-0 z-30 border-b bg-white/95 backdrop-blur transition-shadow duration-300 ${scrolled ? "border-slate/15 shadow-md shadow-black/5" : "border-slate/15"}`}>
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5">
          <Link to="/" className="flex items-center gap-2 font-serif text-xl font-semibold text-ink"><Brand /></Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            <NavLink to="/sell-land" className={link}>Sell land</NavLink><NavLink to="/loan-against-land" className={link}>Loan against land</NavLink>
            <NavLink to="/how-it-works" className={link}>How it works</NavLink><NavLink to="/contact" className={link}>Contact</NavLink>
            {user ? (<><NavLink to={dash} className={link}>{user.role === "ADMIN" ? "Admin" : "My applications"}</NavLink>{user.role !== "ADMIN" && <NavLink to="/dashboard/profile" className={link}>Profile</NavLink>}<button className="btn-ghost ml-2" onClick={out}>Log out</button></>)
              : (<><NavLink to="/login" className={link}>Log in</NavLink><Link to="/register" className="btn-primary ml-2">Create account</Link></>)}
          </nav>
          <button className="btn-ghost !px-3 md:hidden" aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" stroke="currentColor" strokeWidth="2" strokeLinecap="round">{open ? <path d="M4 4l12 12M16 4L4 16" /> : <path d="M3 5h14M3 10h14M3 15h14" />}</svg>
          </button>
        </div>
        {open && (
          <nav id="mobile-menu" className="border-t border-slate/10 bg-white px-4 pb-4 md:hidden" aria-label="Main">
            <NavLink to="/sell-land" className={mlink}>Sell land</NavLink><NavLink to="/loan-against-land" className={mlink}>Loan against land</NavLink>
            <NavLink to="/how-it-works" className={mlink}>How it works</NavLink><NavLink to="/contact" className={mlink}>Contact</NavLink>
            {user ? (<><NavLink to={dash} className={mlink}>{user.role === "ADMIN" ? "Admin" : "My applications"}</NavLink>{user.role !== "ADMIN" && <NavLink to="/dashboard/profile" className={mlink}>Profile</NavLink>}<button className="btn-ghost mt-4 w-full" onClick={out}>Log out</button></>)
              : (<div className="mt-4 grid grid-cols-2 gap-2"><Link to="/login" className="btn-ghost">Log in</Link><Link to="/register" className="btn-primary">Create account</Link></div>)}
          </nav>
        )}
      </header>
      <main id="main" tabIndex={-1} className="flex-1 outline-none"><Suspense fallback={<Spinner />}><Outlet /></Suspense></main>
      {!staff && <footer className="border-t border-slate/15 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-4 py-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="col-span-2 lg:col-span-1"><Link to="/" className="flex items-center gap-2 font-serif text-lg font-semibold text-ink"><Brand /></Link><p className="mt-3 max-w-xs text-sm text-slate-500">We buy land and arrange loans against land. Every inquiry is reviewed by a person.</p>{(COMPANY_NAME || COMPANY_ADDRESS) && <p className="mt-3 max-w-xs text-xs text-slate-500">{COMPANY_NAME}{COMPANY_REG ? ` · Reg. no. ${COMPANY_REG}` : ""}{COMPANY_ADDRESS && <><br />{COMPANY_ADDRESS}</>}</p>}</div>
          <FooterCol title="Services" links={[["/sell-land", "Sell land"], ["/loan-against-land", "Loan against land"], ["/how-it-works", "How it works"]]} />
          <FooterCol title="Company" links={[["/about", "About us"], ["/contact", "Contact"], ["/login", "Log in"]]} />
          <FooterCol title="Legal" links={[["/privacy-policy", "Privacy policy"], ["/terms", "Terms"]]} />
        </div>
        <div className="border-t border-slate/10"><div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:justify-between"><p>An inquiry is not an offer to buy, a loan approval or a commitment to lend.</p>{CONTACT_EMAIL && <p>{CONTACT_EMAIL}</p>}</div></div>
      </footer>}
    </div>
  );
}

export function RequireAuth({ admin = false }: { admin?: boolean }) {
  const { user, loading } = useAuth(); const loc = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to={admin ? "/admin/login" : "/login"} replace state={{ from: loc.pathname + loc.search }} />;
  if (admin && user.role !== "ADMIN") return <Navigate to="/dashboard" replace />;
  if (!admin && user.role === "ADMIN") return <Navigate to="/admin" replace />;
  return <Outlet />;
}
