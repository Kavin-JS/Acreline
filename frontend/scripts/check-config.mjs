// Runs before every build. On Vercel (or with CHECK_DEPLOY_CONFIG=1) it stops the build if the security policy in
// vercel.json would block the API, instead of letting the site deploy and silently fail for every visitor.
import { readFileSync } from "node:fs";

if (!process.env.VERCEL && process.env.CHECK_DEPLOY_CONFIG !== "1") process.exit(0); // local builds are not checked

const fail = (msg) => { console.error(`\n  DEPLOY CONFIG ERROR: ${msg}\n`); process.exit(1); };
const cfg = JSON.parse(readFileSync(process.env.VERCEL_JSON ?? "vercel.json", "utf8"));
const csp = (cfg.headers ?? []).flatMap((h) => h.headers ?? []).find((h) => h.key === "Content-Security-Policy")?.value ?? "";
if (!csp) fail("vercel.json has no Content-Security-Policy header.");
if (/YOURDOMAIN/i.test(csp)) fail('vercel.json still contains the placeholder "api.YOURDOMAIN.com". Replace it with your real API address, or the browser will block every call to the API.');

const api = process.env.VITE_API_BASE_URL;
if (!api) fail("VITE_API_BASE_URL is not set in the Vercel project settings.");
let origin;
try { origin = new URL(api).origin; } catch { fail(`VITE_API_BASE_URL (${api}) is not a valid address.`); }
if (/localhost|127\.0\.0\.1/.test(origin)) fail(`VITE_API_BASE_URL points at ${origin}, which only exists on your own computer.`);
const connect = csp.split(";").map((x) => x.trim()).find((x) => x.startsWith("connect-src")) ?? "";
if (!connect.split(/\s+/).includes(origin)) fail(`The connect-src rule in vercel.json does not allow ${origin}. Add it, or the browser will block the API.`);
console.log(`Deploy config OK: the security policy allows the API at ${origin}`);
