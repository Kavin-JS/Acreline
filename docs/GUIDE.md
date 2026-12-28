# Acreline: full guide

**A secure web platform where landowners in India can offer their land for sale, or ask for a loan against it, and a single business owner reviews every submission in a private dashboard.**

Acreline is a lead-and-deal management system for one business owner who buys land and arranges loans against land. It is **not** an open marketplace and it does **not** approve or pay out loans automatically. A person reads every submission and decides what to do.

> **Status:** feature-complete for a first release and tested locally (automated backend tests, plus checks in a real browser on desktop and phone). It has **not** been deployed, and the email (Resend) and file storage (Supabase) connections have not been tested live. See [Before you launch](#before-you-launch).

---

## Contents
1. [The idea](#1-the-idea)
2. [What it does](#2-what-it-does)
3. [How an application moves through the system](#3-how-an-application-moves-through-the-system)
4. [Tech stack and architecture](#4-tech-stack-and-architecture)
5. [Project layout](#5-project-layout)
6. [Data model](#6-data-model)
7. [API overview](#7-api-overview)
8. [Run it on your computer](#8-run-it-on-your-computer)
9. [Configuration](#9-configuration)
10. [Deploy](#10-deploy)
11. [Security](#11-security)
12. [Testing](#12-testing)
13. [Customising](#13-customising)
14. [How the project was built: what we did](#14-how-the-project-was-built-what-we-did)
15. [Known limits and ideas for later](#15-known-limits-and-ideas-for-later)
16. [Before you launch](#before-you-launch)

---

## 1. The idea

### The problem
A land buyer and lender who receives inquiries by phone, WhatsApp and scattered emails loses leads, forgets follow-ups and has no record of who said what. Landowners, in turn, never know whether anyone has read their message.

### The solution
One website with two services:

| Service | What the landowner does | What the owner may do |
|---|---|---|
| **Sell land** | Describes the plot, ownership, legal papers and expected price | Buy it, refer it to an outside buyer, or decline |
| **Loan against land** | Describes the plot, the amount needed and the purpose | Lend directly (where legally permitted), refer to an outside lender, or decline |

Registration and applying are **free**. Every application is reviewed by the owner, who tracks it through to a decision.

### Business rules the system enforces
- Submitting an inquiry guarantees nothing: no purchase, no loan.
- Every application needs administrative review. The owner decides what to pursue.
- Sharing an applicant's details with an outside buyer or lender requires the applicant's **separate consent**, which is recorded. Referrals are blocked without it.
- Direct lending only where legally permitted. The site never calls itself a bank or lender of record.
- Ownership and legal validity are verified independently. An uploaded document is a starting point, not proof.
- A loan amount is never promised from the applicant's own estimate of the land's value.
- Sensitive IDs (Aadhaar, PAN, bank details) are deliberately **not** collected by the forms.

### Who uses it
- **Visitors** browse the public pages.
- **Applicants** register, submit inquiries, upload files, track status.
- **The owner (single administrator)** reviews and decides, in a separate staff area.

---

## 2. What it does

### Public website
Home (with a 3D land scene), Sell land, Loan against land, How it works, About, Contact (with a working form), Privacy policy, Terms, Register, Login, password reset, email verification, and a proper 404 page. Each page has its own layout and illustration. Real photos and a logo can be dropped in (see [Customising](#13-customising)).

### For applicants
- Register, verify email, log in, reset password.
- A **5-step application form** (location, land, ownership, price or loan, photos and consent) with live help: area in square feet, amounts in lakh/crore, and a side panel of tips that changes per step.
- **Draft saving:** progress is saved on the device and the form offers to resume it.
- Upload photos and documents (JPG, PNG, WebP, PDF; 10 MB each; up to 15 per application).
- A dashboard with every application, a colour-coded status and a plain-language explanation of what each status means.
- Message the owner about a specific application, withdraw an application (until talks begin), edit their profile, request correction or deletion of their data.

### For the owner (staff area)
- **Separate staff sign-in** at `/admin/login` (password plus authenticator code).
- **Overview:** what is waiting for review, a pipeline bar by status, new applications over the last 8 weeks, newest applications.
- **Applications:** list view and board view (a column per stage), search, filters, CSV export (protected against spreadsheet formula injection).
- **Application page:** full details, files with a document-check flag, and a **Decision panel** to move to the next stage, ask for more information, or **decline with a reason**. Plus internal notes (never shown to the applicant), a contact log, follow-ups with email reminders, and referrals to outside buyers or lenders (consent required).
- **Follow-ups** grouped as overdue, today and later. **Users** list (deactivate accounts). **Security** page: sign-ins, failed attempts, exports, document opens and status changes.

### Emails (queued, with retries)
Owner alert on every new application, applicant confirmation, status-change emails (including a courteous decline message), follow-up reminders, verification and reset links, contact-form messages, and security alerts for staff sign-ins and lockouts. Emails are written to an outbox table first, so a submission is never lost if the email provider is down.

---

## 3. How an application moves through the system

```
Applicant submits  ->  SUBMITTED  ->  UNDER_REVIEW  ->  (MORE_INFORMATION_REQUIRED)  ->  QUALIFIED
        ->  CONTACTED  ->  NEGOTIATION  ->  DUE_DILIGENCE  ->  APPROVED_FOR_NEXT_STAGE  ->  REFERRED / COMPLETED
Any stage may end in:  REJECTED ("Not proceeding")   WITHDRAWN (by the applicant)   CLOSED
```

- Every change is recorded in a status history (who, when, and the message).
- "Approved for next stage" is shown to applicants with a notice that it is **not** a loan approval or a binding offer.
- An applicant can withdraw only up to `CONTACTED`; after that they contact the owner.
- A declined application can be reopened by the owner.

---

## 4. Tech stack and architecture

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router; Three.js for the 3D hero (loaded on demand) |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy 2, Alembic (migrations) |
| Database | PostgreSQL in production; SQLite for local development |
| Passwords / MFA | Argon2 hashing; TOTP authenticator codes (pyotp), secrets encrypted at rest |
| Email | Resend (prints to the console when no key is set) |
| File storage | Private Supabase Storage (local folder when not configured) |
| Hosting plan | Vercel (frontend) and Render (backend) |

```
Browser (React)  --HTTPS-->  FastAPI  -->  PostgreSQL
                                |-->  Private file storage
                                |-->  Email outbox -> worker -> Resend
```

It is a **modular monolith**: one backend, one frontend, clear modules, no microservices. The email worker runs inside the API process.

Design choices worth knowing:
- One `applications` table serves both services; sale-specific and loan-specific fields live in their own tables.
- Documents never sit in the database; only their storage keys and metadata do. Every download goes through a permission check.
- All permissions are enforced on the server. Hiding a button in the page is never relied on.
- The frontend loads pages on demand, so the first load stays small (about 71 KB compressed).

---

## 5. Project layout

```
acreline/
├── README.md              This file
├── SECURITY.md            Security model and launch checklist
├── render.yaml            Backend deployment settings (Render)
├── backend/
│   ├── app/
│   │   ├── main.py            App setup, middleware, routers, health check
│   │   ├── config.py          All settings (read from environment variables)
│   │   ├── models.py          Database tables
│   │   ├── schemas.py         Request validation (Pydantic)
│   │   ├── security.py        Hashing, tokens, MFA, rate limiter
│   │   ├── deps.py            Login and role checks for every request
│   │   ├── worker.py          Background sender for queued email
│   │   ├── routers/           auth, users, applications, admin, contact
│   │   ├── services/          applications, emails, storage, serializers
│   │   └── scripts/           create_admin.py, dev_tools.py
│   ├── alembic/               Database migrations
│   ├── tests/test_flow.py     End-to-end tests
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── pages/             public, info, auth, user, admin
    │   ├── components/        layout, 3D scene, illustrations, motion, UI parts
    │   └── lib/               API client, auth, formatting helpers
    ├── public/                favicon, photos/ (add your own photos here)
    ├── vercel.json            Hosting rules and security headers
    └── .env.example
```

---

## 6. Data model

15 tables (created by Alembic migration `0001_initial_schema`):

| Group | Tables |
|---|---|
| Accounts | `users`, `user_sessions`, `auth_tokens` (single-use email-verification and password-reset tokens) |
| Applications | `applications`, `properties`, `land_sale_details`, `loan_details` |
| Files | `documents` |
| Owner's workflow | `application_status_history`, `admin_notes`, `contact_logs`, `follow_ups`, `referrals` |
| Communication and security | `email_outbox`, `audit_logs` |

Details: application numbers look like `LAND-2026-000128` (a database sequence, never `MAX+1`); money is stored as exact decimals; land area keeps the original unit and is also stored in square feet for comparison; supported units are acre, hectare, cent, ground, sq ft, sq m and sq yd (regional units like guntha and bigha are left out because their size differs by state).

---

## 7. API overview

37 endpoints under `/api/v1`. Interactive documentation is at `/docs` while running in development.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `/auth/verify-email`, `/auth/resend-verification`, `/auth/login`, `/auth/admin/login`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`; `GET /auth/me` |
| Applicant | `GET/PATCH /users/me`; `GET/POST /applications`; `GET /applications/{id}`; `POST /applications/{id}/documents`, `/applications/{id}/withdraw`; `GET /documents/{id}/download` |
| Public | `POST /contact`; `GET /health` |
| Admin | `GET /admin/dashboard`, `/admin/applications` (+ `/{id}`, `applications-export.csv`), `/admin/users`, `/admin/follow-ups`, `/admin/referrals`, `/admin/audit`; `PATCH /admin/applications/{id}/status`; `POST` notes, contacts, follow-ups and referrals; document verification and download; user activation |

---

## 8. Run it on your computer

You need **Python 3.11 or newer** and **Node.js 18 or newer** (22 recommended). No database, email account or storage account is needed locally: the app uses SQLite, prints emails in the terminal and stores files in a local folder.

### Terminal 1: backend
```bash
cd backend
python -m venv .venv
source .venv/bin/activate            # fish shell: source .venv/bin/activate.fish   |   Windows: .venv\Scripts\activate
pip install -r requirements.txt      # on very new Python versions: sed 's/==.*//' requirements.txt | grep -v psycopg > /tmp/req.txt && pip install -r /tmp/req.txt
python -m app.scripts.create_admin   # creates the owner account and prints an authenticator secret
uvicorn app.main:app --reload --port 8000
```
`create_admin` asks for an email and a password of at least 12 characters, then prints a setup key. Add it to an authenticator app (Google Authenticator, Authy, 1Password).

### Terminal 2: frontend
```bash
cd frontend
cp .env.example .env                 # Windows: copy .env.example .env
npm install
npm run dev
```

### Open it
- Public site: **http://localhost:5173**
- Staff sign-in: **http://localhost:5173/admin/login** (email, password, 6-digit code)

Use `localhost`, not `127.0.0.1`, otherwise login cookies are dropped.

### Trying it out
1. Click **Create account** and register. The verification link is printed in the backend terminal (or run the `verify` helper below).
2. Log in and send a land-sale or loan inquiry.
3. Sign in as the owner at `/admin/login` and review it.

### Helper commands (run from `backend/` with the virtual environment active)
```bash
python -m app.scripts.dev_tools users                    # list accounts and whether they are verified
python -m app.scripts.dev_tools verify you@example.com   # verify a user without the email link
python -m app.scripts.dev_tools code admin@example.com   # print the current admin 6-digit code
python -m app.scripts.create_admin                       # re-run to set a new admin password / new authenticator secret
```
When a login fails locally, the backend terminal prints the real reason on a line starting `[auth:dev]` (this detail is never shown in production).

### Troubleshooting
| Problem | Fix |
|---|---|
| Admin cannot sign in | The owner signs in at `/admin/login`, not the public Login page. Get the code with the `code` helper. |
| "Too many failed attempts" | Five wrong codes lock staff sign-in from that network for 30 minutes. Delete `backend/dev.db` and run `create_admin` again to reset locally. |
| Page cannot reach the server | Make sure the backend is running on port 8000 and `frontend/.env` has `VITE_API_BASE_URL=http://localhost:8000/api/v1`. |
| Logged in but sent back to login | You opened the site on `127.0.0.1`. Use `localhost`. |
| 3D hero missing | You see the flat map instead. That is normal if the system prefers reduced motion or WebGL is off. |
| Start completely fresh | Stop the backend, delete `backend/dev.db` and `backend/storage_local`. |

---

## 9. Configuration

### Backend (`backend/.env`; see `backend/.env.example`)
| Variable | Purpose |
|---|---|
| `APP_ENV` | `development` locally, `production` when live. In production the server **refuses to start** if the setup is unsafe or incomplete: example secrets, a SQLite database, no email key, no file storage, a non-https site address, or a placeholder alert email. It also requires admin MFA. |
| `APP_NAME` | Brand name used in emails |
| `DATABASE_URL` | PostgreSQL address in production (leave unset locally) |
| `MFA_ENCRYPTION_KEY` | A random string of at least 32 characters. Set it once and never change it (it encrypts the admin authenticator secrets). The live site refuses to start with the example value. |
| `FRONTEND_URL` | Exact site address (controls cross-origin access and email links) |
| `COOKIE_SAMESITE` | `lax` (use a shared parent domain, e.g. `example.in` and `api.example.in`) |
| `EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM`, `ADMIN_NOTIFICATION_EMAIL` | Resend key, sender, and where the owner's alerts go |
| `STORAGE_URL`, `STORAGE_SERVICE_KEY`, `STORAGE_BUCKET` | Private Supabase Storage |
| `ADMIN_ALLOWED_IPS` | Optional list of addresses allowed to use the admin area |
| `ADMIN_SESSION_HOURS`, `LOGIN_LOCKOUT_ATTEMPTS`, `LOGIN_LOCKOUT_MINUTES` | Staff session length, and how many failed attempts lock one network and for how long (defaults 4, 5, 30) |
| `LOGIN_GLOBAL_CEILING` | Failed staff sign-ins from ALL networks that lock the account for everyone (default 30) |
| `TRUSTED_PROXY_HOPS` | How many reverse proxies sit in front of the API: 0 locally, 1 on Render, 2 with Cloudflare + Render. Needed so rate limits and the allowlist see the real visitor address. |

### Frontend (`frontend/.env`; see `frontend/.env.example`)
| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Address of the backend API |
| `VITE_APP_NAME` | Brand name shown on the site |
| `VITE_CONTACT_EMAIL` | Contact email shown in the header, footer and contact page |
| `VITE_COMPANY_NAME`, `VITE_COMPANY_REG`, `VITE_COMPANY_ADDRESS` | Registered details shown in the top bar, footer and About page |
| `VITE_CONTACT_HOURS` | Optional opening hours on the contact page |

Never put secrets in frontend variables: anything starting with `VITE_` is public.

---

## 10. Deploy

1. **Database:** create a PostgreSQL database (Supabase or Render) and use its address as `DATABASE_URL`.
2. **Storage:** in Supabase create a **private** bucket named `property-documents`. Set `STORAGE_URL` and `STORAGE_SERVICE_KEY` (this key stays on the backend only).
3. **Email:** create a Resend account, verify your domain (SPF, DKIM, DMARC), and set `EMAIL_PROVIDER_API_KEY` and `EMAIL_FROM`.
4. **Backend on Render:** `render.yaml` is included. Set the variables from `backend/.env.example`. Database migrations run automatically on each deploy (`alembic upgrade head`). `TRUSTED_PROXY_HOPS` is preset to 1 (Render's load balancer); use 2 if Cloudflare is also in front. After the first deploy, sign in and open the **Security** page: it shows the address the server sees for you. If that is an internal address (starting `10.` or `172.`) the setting is wrong.
5. **Create the owner account:** from the Render shell run `python -m app.scripts.create_admin` and scan the printed key with an authenticator app. Use a **fresh** account in production, never one whose secret appeared in a chat or screenshot.
6. **Frontend on Vercel:** root folder `frontend/`. Set `VITE_API_BASE_URL=https://api.yourdomain.in/api/v1` and the other `VITE_*` values. Edit `frontend/vercel.json` and replace `api.YOURDOMAIN.com` in the Content-Security-Policy with your real API address. The build now **fails with a clear message** on Vercel if you forget, or if the address does not match `VITE_API_BASE_URL`, instead of deploying a site whose every API call is blocked.
7. **Use one site for both:** frontend on `yourdomain.in`, backend on `api.yourdomain.in`, so cookies are same-site and safe (`COOKIE_SAMESITE=lax`).
8. Set `FRONTEND_URL` on the backend to the exact frontend address.
9. Put the site behind Cloudflare (free plan is fine), turn on database backups, and test one restore.

---

## 11. Security

The short version (full details and the launch checklist are in [`SECURITY.md`](../SECURITY.md)):

- **Passwords** hashed with Argon2; sessions in HTTP-only cookies with request tokens against cross-site forgery.
- **Separate staff sign-in** at `/admin/login`; the public login refuses staff accounts and nothing on the public site links to it.
- **Password plus authenticator code** for staff, required in production.
- **Lockout** after repeated failures. It is counted **per network**, so a stranger cannot lock the real owner out from the owner's own network, plus a ceiling across all networks to stop distributed guessing. It is stored in the database, so a restart does not reset it. Sign-in, registration, password reset and the contact form are also rate limited.
- **Owner alerts** by email for every staff sign-in and for lockouts; staff sessions last 4 hours; an optional network allowlist for the admin area.
- **Real visitor addresses:** behind a proxy the server uses the Nth address from the right of `X-Forwarded-For` (N = `TRUSTED_PROXY_HOPS`). Anything to its left is supplied by the visitor and ignored, so the rate limits and the allowlist cannot be spoofed.
- **Registration does not reveal accounts:** the reply is identical whether or not an email is already registered; an existing owner is told by email instead.
- **Server-side permission checks** on every admin request. Tests confirm applicants cannot read each other's data or reach the admin API, and that every admin action works.
- **Files:** private storage, content checks (not just file names), size limits, never emailed, every download logged, and no uploads to closed applications.
- **Safe production start:** the server refuses to start live with example secrets, missing email or storage, or a local database, and it never pretends an email was sent when no email key is set.
- **Audit trail** visible to the owner on the Security page. Drafts of application forms are removed from the device when the user logs out.
- **Privacy:** separate recorded consent for sharing with outside parties; no Aadhaar, PAN or bank details collected.

**Honest limits:** no professional security review or penetration test has been done; the in-memory rate limiter is per server instance (the database lockout is the backstop); passwords are checked for length, not against breach lists. Get a review before accepting real ownership documents.

---

## 12. Testing

```bash
cd backend && pytest
```
Fifteen end-to-end tests cover: registration, email verification, submitting both application types, validation, isolation between users (one applicant cannot see another's data), document upload checks and permissions, admin access control, status history, internal notes hidden from applicants, the contact form and its spam trap, the weekly trend, the separate staff sign-in with lockout and owner alerts, the network allowlist, the audit trail, and the decline flow. Added after an independent code review:

- **Every admin action** (log a contact, notes, follow-ups, referrals, document checks, user deactivation, CSV export), because a duplicated schema once broke "Log a contact" without any test noticing.
- Registration replies that do not reveal existing accounts; a non-ASCII security header giving a refusal, not a server error.
- No uploads to closed applications; withdrawals recorded against the applicant in the audit log.
- The proxy-address logic (a forged `X-Forwarded-For` is ignored); lockout per network and the all-networks ceiling.
- Email claiming that never hands one email to two workers; the production-settings check; the daily submission cap.

The frontend is type-checked and built with `npm run build`, which on Vercel also checks that the security policy in `vercel.json` allows your API. The visual work (including the 3D scene, the phone layouts and the fallbacks) was checked in a real headless browser; there are no automated frontend tests yet.

---

## 13. Customising

| To change | Do this |
|---|---|
| Brand name | `VITE_APP_NAME` in `frontend/.env` and `APP_NAME` in `backend/.env` |
| Logo | Put `logo.svg` in `frontend/public/` (about 32 px high) |
| Photos | Add `hero.jpg`, `sell-land.jpg`, `loan.jpg`, `owner.jpg` to `frontend/public/photos/` (see the README there). They replace the drawings automatically. |
| Company details | `VITE_COMPANY_NAME`, `VITE_COMPANY_REG`, `VITE_COMPANY_ADDRESS` |
| Colours | `frontend/tailwind.config.js` (palette) and `frontend/src/index.css` (the `.bg-brand` colour and buttons) |
| Fonts | Swap the `@fontsource` packages in `frontend/src/main.tsx` and `tailwind.config.js` |
| Wording | Page text lives in `frontend/src/pages/` (public.tsx, info.tsx) |
| Remove the 3D hero | In `pages/public.tsx` replace `<HeroMap />` with `<ParcelMap className="block h-auto w-full" />` |
| Legal text | Replace the starter text in `Privacy` and `Terms` (in `pages/info.tsx`) with your lawyer's version |

---

## 14. How the project was built: what we did

### Phase 0: Requirements
We started from four documents: a product requirements document (PRD) and three planning notes describing the business (direct land purchase, direct lending where legal, referrals to outside buyers and lenders; one owner; India-wide; English; professional look; MFA for the owner). I reviewed them and flagged gaps: legal exposure on lending, schema gaps (draft status, tokens), and an optimistic timeline.

### Phase 1: The first complete build
- A FastAPI backend with 15-table PostgreSQL schema, Alembic migration, registration with email verification, login with sessions, password reset, and the two application types with exact validation (area units, Indian phone numbers, PIN codes, joint ownership).
- The owner's CRM: dashboard, search and filters, status workflow with history, internal notes, contact logs, follow-ups, referrals with consent, document access, CSV export.
- Email outbox with retries, private file storage with content checks, an audit log, and role-based permissions.
- A React + TypeScript frontend (public site, applicant dashboard, admin) and deployment files for Render and Vercel.
- Automated tests, including checks that one user cannot see another's data.

### Phase 2: Making it run on a real machine
The first local runs hit environment problems (a Linux shell that needs a different activation script, a protected system Python, and a mismatched Node package). We worked through them and added tools so local login problems are easy to diagnose: backend messages explaining why a login failed, a script to verify users and print admin codes, and a way to reset the admin password.

### Phase 3: First visual redesign
Feedback was that it did not look good and was not mobile-friendly. We introduced a visual language drawn from land records (a village survey sketch), a better palette and type, a mobile menu, 44-pixel tap targets, a step-by-step application form, plain-language status explanations, cards instead of tables on phones, and a clearer admin overview and application page. From this point, screens were checked in a real browser at phone and desktop sizes.

### Phase 4: 3D and scroll effects
A WebGL hero scene (extruded land plots, a glowing "Your land" plot, survey stones, a road) that responds to the mouse and flattens as you scroll, and a scroll-linked steps line. It loads separately, pauses when off-screen, is lighter on phones, and falls back to a flat map for visitors who prefer reduced motion or lack WebGL.

### Phase 5: Giving every page its own character
Feedback: the same image appeared everywhere and pages felt empty. We removed the repeated map, gave each page its own illustration and real content (document checklists, comparison table, FAQs, a journey timeline), replaced the sign-in side images with useful lists, added a working contact form (with a backend endpoint, rate limiting and a spam trap), a richer footer, and proper Privacy and Terms pages with a table of contents.

### Phase 6: Reducing the templated feel
Varied layouts (ruled lists, open columns, tables, statement lists) instead of repeated icon cards, a topographic texture, small plan drawings of land types, a 404 page, favicon, page titles, and loading skeletons.

### Phase 7: Filling PRD gaps and polish
A profile page; draft saving on the application form; live help for areas and money amounts; a board view and an 8-week trend chart for the owner; follow-ups grouped by urgency; branded HTML emails; on-demand page loading; a skip-to-content link; better colour contrast.

### Phase 8: Security hardening and the Decline option
Two concerns were raised: the admin could not clearly reject a proposal, and the admin area did not feel secure. We added a Decision panel (move forward, ask for information, decline with a reason and a courteous email), a **separate staff sign-in**, database-backed lockout, owner alerts, shorter staff sessions, an optional network allowlist, a Security page showing the audit trail, security headers, and `SECURITY.md`. We also added slots for real photos and a logo, and showed company details in the page chrome.

### Phase 9: Rebrand and new look
The working name changed twice: **LandConnect**, then **Cadastra**, then **Acreline** (easy to say and spell; it means the boundary line of an acre). Names were checked by web search: "Aurum Terra", "Landora" (a land-ownership game plus a regulator-warned forex firm), "Plotwise" (an existing Indian plot dealer) and "Acrova" were rejected because of existing use. The business phone number was removed from the site. The palette moved from green and gold to a navy-to-teal gradient with a saffron accent, the heading font changed to Playfair Display (with lining numerals), and every illustration, the 3D scene, the emails and the favicon were recoloured. Later the gradients were flattened to plain navy and saffron, the site moved to one typeface, Anek Latin, and the fade-in and tilt effects were removed.

---

### Phase 10: Independent code review and fixes
A reviewer read the code and reported real problems. Each was checked against the code before being fixed:

- **Broken "Log a contact" button (a bug I introduced):** adding the public contact form defined a second schema with the same name, which silently replaced the admin one. Fixed by renaming it, and a new test now exercises every admin action.
- **Verification page showed an error after succeeding** in development (React runs effects twice). Fixed with a guard, and checked in a real browser.
- **A deploy trap in `vercel.json`:** a forgotten placeholder would have blocked all API calls. The build now fails with a clear message instead.
- **The production secret check could be bypassed** by copying the example file, and `SECRET_KEY` was never actually used. The unused key was removed, and the server now refuses to start live with example secrets, a SQLite database, no email key, no file storage, or a placeholder alert email.
- **Missing email key failed silently in production** (emails were printed to the log and marked as sent). It now raises.
- **Spoofable visitor addresses:** `--forwarded-allow-ips="*"` could let a visitor forge the address used for rate limits and the allowlist. Replaced by a `TRUSTED_PROXY_HOPS` setting that takes the address from the right of `X-Forwarded-For`; the Security page shows what the server sees so you can verify it.
- **Registration revealed which emails exist.** The reply is now identical either way.
- **Anyone could lock the owner out** with five bad attempts. Lockout is now per network, with an all-networks ceiling.
- **Duplicate emails with several servers:** emails are now claimed with row locking and a lease.
- Smaller fixes: withdrawals now record the applicant in the audit log; uploads to closed applications are refused by the server and no longer block the event loop; the submission cap now means "per day" (10) with a lifetime limit (100) and a rate limit; drafts are removed from the device on logout; a non-ASCII security header gives a refusal instead of a server error; `.gitignore` now excludes `.venv/`.

---

## 15. Known limits and ideas for later

- **Not yet deployed;** Resend and Supabase have not been tested live, and `TRUSTED_PROXY_HOPS` has to be checked on the real host (the Security page shows the address the server sees).
- **Drafts** are saved on the device, not the server (they do not follow the user to another device, and attached files are not kept).
- **Districts** are typed in; a maintained state-and-district list could be added.
- **Frontend tests** are not automated yet.
- **Single administrator** by design; the data model leaves room for several admins, outside lender or buyer accounts, or branches later.
- **Ideas not built:** WhatsApp integration, map view of plots, automatic valuation, lead scoring, in-app notification centre, bulk status changes, calendar of follow-ups.
- **Regional languages** (for example Tamil) are not included; the site is English only.

---

## Before you launch

1. **Name:** "Acreline" was checked only by web search. Check it on IP India's public trademark search (financial services and real-estate classes), check company-name availability on the MCA website, and check the domains (`acreline.in`, `acreline.com`).
2. **Legal:** have a lawyer review lending, consumer-protection and data-protection obligations for your exact operating model. Replace the starter Privacy and Terms text, and confirm every statement in the FAQs is true for your business.
3. **Your real details:** company name and registration number, registered address, a logo, and four to six real photos (land, your office, the owner).
4. **Security:** follow the checklist in [`SECURITY.md`](../SECURITY.md): production settings, HTTPS, Cloudflare, backups, fresh secrets, the `vercel.json` address, and a professional security review.
5. **Dry run:** register, verify, submit, upload, change a status, and confirm every email arrives, in production, before announcing anything.
