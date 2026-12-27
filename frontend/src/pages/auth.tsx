import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Alert, Check, Field } from "../components/ui";
import { Icon } from "../components/icons";

type Side = { tone: "ink" | "sand"; title: string; items: [string, string, string][] };
const Shell = ({ title, children, side, icon }: { title: string; children: React.ReactNode; side?: Side; icon?: string }) => (
  <div className={`mx-auto px-4 py-8 sm:py-12 ${side ? "grid max-w-5xl items-start gap-10 lg:grid-cols-2" : "max-w-md"}`}>
    <div className={side ? "mx-auto w-full max-w-md" : ""}>
      {icon && <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-ink text-paper"><Icon name={icon} size={24} /></span>}
      <h1 className="mb-5 text-2xl font-semibold sm:text-3xl">{title}</h1><div className="panel space-y-4">{children}</div>
    </div>
    {side && (
      <aside className={`hidden rounded-md p-8 lg:block ${side.tone === "ink" ? "bg-brand text-paper" : "bg-[#FBEFD5]"}`}>
        <h2 className={`text-2xl font-semibold ${side.tone === "ink" ? "!text-paper" : ""}`}>{side.title}</h2>
        <ul className="mt-6 space-y-5">{side.items.map(([i, t, d]) => (<li key={t} className="flex gap-4"><span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${side.tone === "ink" ? "bg-white/10 text-gold" : "bg-white text-ink"}`}><Icon name={i} /></span><div><p className="font-semibold">{t}</p><p className={`text-sm ${side.tone === "ink" ? "text-paper/80" : "text-slate-500"}`}>{d}</p></div></li>))}</ul>
      </aside>
    )}
  </div>
);

const REGISTER_SIDE: Side = { tone: "ink", title: "What your free account gives you", items: [
  ["search", "Track every inquiry", "See the status and every update in one place, with a reference number for each."],
  ["upload", "Add photos and papers privately", "Files are stored privately and only you and our staff can open them."],
  ["mail", "Hear from us at each step", "We email you when the status changes, so you never need to chase."]] };
const LOGIN_SIDE: Side = { tone: "sand", title: "Welcome back", items: [
  ["clock", "Pick up where you left off", "Check what has changed on your inquiries since you last visited."],
  ["file", "Add what we asked for", "If we need more information, you will see our message at the top of the application."],
  ["check", "Withdraw if plans change", "You can withdraw an inquiry yourself until we start discussing terms."]] };

export function Register() {
  const [f, setF] = useState({ full_name: "", email: "", phone: "", password: "", consent: false });
  const [err, setErr] = useState(""); const [done, setDone] = useState(false); const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((p) => ({ ...p, [k]: v }));
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try { await api("/auth/register", { body: f }); setDone(true); } catch (x) { setErr((x as ApiError).message); } finally { setBusy(false); }
  };
  if (done) return <Shell title="Check your email" icon="mail"><Alert kind="ok">If {f.email} can be registered, we have sent a link to finish creating the account. If you already have an account, the email will say so.</Alert></Shell>;
  return (
    <Shell title="Create your account" side={REGISTER_SIDE}>
      <form onSubmit={submit} className="space-y-4">
        {err && <Alert>{err}</Alert>}
        <Field label="Full name"><input className="input" required autoComplete="name" value={f.full_name} onChange={(e) => set("full_name", e.target.value)} /></Field>
        <Field label="Email"><input className="input" type="email" required autoComplete="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
        <Field label="Mobile number" hint="10-digit Indian mobile number"><input className="input" inputMode="tel" required autoComplete="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
        <Field label="Password" hint="At least 10 characters"><input className="input" type="password" minLength={10} required autoComplete="new-password" value={f.password} onChange={(e) => set("password", e.target.value)} /></Field>
        <Check checked={f.consent} onChange={(v) => set("consent", v)} label={<>I agree to the <Link className="underline" to="/privacy-policy" target="_blank">privacy policy</Link> and <Link className="underline" to="/terms" target="_blank">terms</Link>.</>} />
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
        <p className="text-sm">Already registered? <Link className="underline" to="/login">Log in</Link></p>
      </form>
    </Shell>
  );
}

export function Login() {
  const { login } = useAuth(); const nav = useNavigate(); const from = (useLocation().state as any)?.from as string | undefined;
  const [f, setF] = useState({ email: "", password: "", mfa: "" });
  const [needMfa, setNeedMfa] = useState(false); const [err, setErr] = useState(""); const [unverified, setUnverified] = useState(false);
  const [info, setInfo] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(""); setInfo(""); setUnverified(false); setBusy(true);
    try { const u = await login(f.email, f.password, f.mfa); nav(u.role === "ADMIN" ? "/admin" : from ?? "/dashboard", { replace: true }); }
    catch (x) {
      const a = x as ApiError;
      if (a.code === "mfa_required") setNeedMfa(true);
      else { setErr(a.message); if (a.code === "email_not_verified") setUnverified(true); }
    } finally { setBusy(false); }
  };
  const resend = async () => { await api("/auth/resend-verification", { body: { email: f.email } }); setInfo("If that account needs verification, a new email is on its way."); };
  return (
    <Shell title="Log in" side={LOGIN_SIDE}>
      <form onSubmit={submit} className="space-y-4">
        {err && <Alert>{err}</Alert>}{info && <Alert kind="ok">{info}</Alert>}
        {unverified && <button type="button" className="text-sm underline" onClick={resend}>Send the verification email again</button>}
        <Field label="Email"><input className="input" type="email" required autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Password"><input className="input" type="password" required autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        {needMfa && <Field label="Authenticator code" hint="6-digit code from your authenticator app"><input className="input" inputMode="numeric" autoFocus required maxLength={6} value={f.mfa} onChange={(e) => setF({ ...f, mfa: e.target.value })} /></Field>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
        <p className="text-sm"><Link className="underline" to="/forgot-password">Forgot your password?</Link> · <Link className="underline" to="/register">Create an account</Link></p>
      </form>
    </Shell>
  );
}

export function AdminLogin() {
  const { adminLogin } = useAuth(); const nav = useNavigate();
  const [f, setF] = useState({ email: "", password: "", code: "" }); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { const m = document.createElement("meta"); m.name = "robots"; m.content = "noindex,nofollow"; document.head.appendChild(m); return () => m.remove(); }, []);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try { await adminLogin(f.email, f.password, f.code); nav("/admin", { replace: true }); }
    catch (x) { const a = x as ApiError; setErr(a.code === "mfa_required" ? "Enter the 6-digit code from your authenticator app." : a.message); } finally { setBusy(false); }
  };
  return (
    <Shell title="Staff sign-in" icon="lock">
      <form onSubmit={submit} className="space-y-4">
        {err && <Alert>{err}</Alert>}
        <Field label="Email"><input className="input" type="email" required autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Password"><input className="input" type="password" required autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <Field label="Authenticator code" hint="The 6-digit code from your authenticator app"><input className="input tracking-widest" inputMode="numeric" required pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.replace(/\D/g, "") })} /></Field>
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Checking…" : "Sign in"}</button>
        <p className="text-xs text-slate-500">Authorised staff only. Every sign-in attempt is recorded.</p>
      </form>
    </Shell>
  );
}

export function VerifyEmail() {
  const [q] = useSearchParams(); const [msg, setMsg] = useState("Verifying…"); const [ok, setOk] = useState<boolean | null>(null);
  const ran = useRef(false);  // the link works once; React dev mode runs effects twice, and the 2nd call must not overwrite the result
  useEffect(() => {
    if (ran.current) return; ran.current = true;
    const token = q.get("token");
    if (!token) { setMsg("This link is missing its token. Use the link from your email."); setOk(false); return; }
    api("/auth/verify-email", { body: { token } }).then((r) => { setMsg(r.message); setOk(true); }).catch((e) => { setMsg(e.message); setOk(false); });
  }, []);
  return <Shell title="Email verification" icon="check"><Alert kind={ok === false ? "error" : ok ? "ok" : "info"}>{msg}</Alert>{ok && <Link className="btn-primary" to="/login">Log in</Link>}</Shell>;
}

export function Forgot() {
  const [email, setEmail] = useState(""); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const submit = async (e: FormEvent) => { e.preventDefault(); setErr(""); try { setMsg((await api("/auth/forgot-password", { body: { email } })).message); } catch (x) { setErr((x as ApiError).message); } };
  return (
    <Shell title="Reset your password" icon="key"><form onSubmit={submit} className="space-y-4">
      {err && <Alert>{err}</Alert>}{msg && <Alert kind="ok">{msg}</Alert>}
      <Field label="Email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <button className="btn-primary w-full">Send reset link</button></form></Shell>
  );
}

export function Reset() {
  const [q] = useSearchParams(); const [pw, setPw] = useState(""); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const submit = async (e: FormEvent) => { e.preventDefault(); setErr(""); try { setMsg((await api("/auth/reset-password", { body: { token: q.get("token") ?? "", password: pw } })).message); } catch (x) { setErr((x as ApiError).message); } };
  return (
    <Shell title="Choose a new password" icon="key">
      {msg ? <><Alert kind="ok">{msg}</Alert><Link className="btn-primary" to="/login">Log in</Link></> :
        <form onSubmit={submit} className="space-y-4">{err && <Alert>{err}</Alert>}
          <Field label="New password" hint="At least 10 characters"><input className="input" type="password" minLength={10} required autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <button className="btn-primary w-full">Save password</button></form>}
    </Shell>
  );
}
