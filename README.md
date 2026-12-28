<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/dark/hero.svg">
    <img src=".github/readme/light/hero.svg" alt="Acreline: Landowners send in their land to sell it or borrow against it." width="100%">
  </picture>
</p>

I built Acreline as a freelance project for a client who buys land and arranges loans against it. He wanted one site where customers log in, enter their land details, and say whether they want to **sell the land** or **raise money against it**. Every submission is stored in a database. He goes through them in a private dashboard and contacts the customers himself.

It is not a marketplace, and it never approves a loan on its own. A person reads every submission.

**Status:** the first version is complete and tested on my machine. It is not deployed yet, and the email (Resend) and file storage (Supabase) connections have not been tried live.

![Acreline home page with a 3D map of land plots](docs/screenshots/home.png)

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/dark/stats.svg">
    <img src=".github/readme/light/stats.svg" alt="2 services: sell or loan; 5 step land form; 37 API endpoints; 15 end-to-end tests" width="100%">
  </picture>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/dark/card-1.svg">
    <img src=".github/readme/light/card-1.svg" alt="Two ways to apply: Sell the land, or ask for a loan against it. One account covers both." width="49%">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/dark/card-2.svg">
    <img src=".github/readme/light/card-2.svg" alt="One owner decides: Every submission is stored, and the owner reads it and calls the customer directly." width="49%">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/dark/card-3.svg">
    <img src=".github/readme/light/card-3.svg" alt="Status without calling: Customers see where their application is, in plain words." width="49%">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/dark/card-4.svg">
    <img src=".github/readme/light/card-4.svg" alt="Locked staff area: Separate sign-in with an authenticator code, lockouts and an audit trail." width="49%">
  </picture>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/dark/flow.svg">
    <img src=".github/readme/light/flow.svg" alt="From form to phone call: Customer login, then Land details, then Database, then Owner review, then Contact" width="100%">
  </picture>
</p>

<a id="screenshots"></a>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/dark/h-01.svg">
    <img src=".github/readme/light/h-01.svg" alt="Screenshots" width="100%">
  </picture>
</p>

The people and plots shown here are made up.

| Customer: my applications | Customer: land form |
|---|---|
| ![Customer dashboard with one application that needs more information](docs/screenshots/dashboard.png) | ![First step of the land form](docs/screenshots/apply.png) |
| **Owner: overview** | **Owner: one application** |
| ![Owner overview with the review queue and pipeline](docs/screenshots/admin.png) | ![Application page with land details and the decision panel](docs/screenshots/review.png) |

<a id="what-it-does"></a>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/dark/h-02.svg">
    <img src=".github/readme/light/h-02.svg" alt="What it does" width="100%">
  </picture>
</p>

**For customers**

- Register, verify the email address, log in and reset a password.
- Fill a 5-step form: location, land, ownership, price or loan amount, then photos and consent. Drafts are saved on the device.
- Upload photos and documents (JPG, PNG, WebP or PDF, 10 MB each).
- Follow the status of each application, see the owner's latest message at the top, or withdraw until talks begin.

**For the owner**

- See what is waiting, search and filter it, and export it to CSV.
- See legal disputes and existing mortgages flagged in the list, and the asking price per acre.
- Call, WhatsApp or email the customer from the application, then log what was said.
- Open an application, then move it forward, ask for more information, or decline it with a reason.
- Keep private notes, a contact log and follow-up reminders.
- Refer a customer to an outside buyer or lender, only if that customer agreed to it.

<a id="the-stack"></a>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/dark/h-03.svg">
    <img src=".github/readme/light/h-03.svg" alt="The stack" width="100%">
  </picture>
</p>

| Part | Tools |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Three.js |
| Backend | Python, FastAPI, SQLAlchemy 2, Alembic |
| Database | PostgreSQL in production, SQLite on a laptop |
| Sign-in | Argon2 password hashes, authenticator codes for the owner |
| Email and files | Resend, private Supabase Storage |
| Hosting plan | Vercel for the frontend, Render for the backend |

<a id="run-it"></a>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/dark/h-04.svg">
    <img src=".github/readme/light/h-04.svg" alt="Run it" width="100%">
  </picture>
</p>

You need Python 3.11 or newer and Node.js 18 or newer. Nothing else: locally it uses SQLite, prints emails in the terminal and keeps uploads in a folder.

Backend, in the first terminal:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate            # fish: source .venv/bin/activate.fish
pip install -r requirements.txt
python -m app.scripts.create_admin   # creates the owner account and prints an authenticator key
uvicorn app.main:app --reload --port 8000
```

Frontend, in the second:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open <http://localhost:5173>. The owner signs in at <http://localhost:5173/admin/login>. Use `localhost`, not `127.0.0.1`, or the login cookies are dropped.

Tests:

```bash
cd backend && pytest
```

<a id="files"></a>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/dark/h-05.svg">
    <img src=".github/readme/light/h-05.svg" alt="Files" width="100%">
  </picture>
</p>

| File | What it is |
|---|---|
| [`backend/app`](backend/app) | The API: sign-in, applications, admin, contact form, email queue |
| [`backend/tests/test_flow.py`](backend/tests/test_flow.py) | End-to-end tests |
| [`frontend/src/pages`](frontend/src/pages) | Public pages, customer dashboard and owner dashboard |
| [`docs/GUIDE.md`](docs/GUIDE.md) | The full guide: data model, API, settings, deployment, customising, build history |
| [`SECURITY.md`](SECURITY.md) | How the staff area is protected, and the checklist before launch |

<a id="known-limits"></a>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/dark/h-06.svg">
    <img src=".github/readme/light/h-06.svg" alt="Known limits" width="100%">
  </picture>
</p>

- No professional security review has been done. Get one before accepting real ownership documents.
- The frontend has no automated tests yet.
- There is one owner account, by design.
- The site is in English only.

---

<p align="center">
  Surveyed, fenced and coded by <a href="https://github.com/Kavin-JS">Kavin J S</a>. No land was harmed.<br>
  <a href="https://kavinjs.me">Portfolio</a> · <a href="https://www.linkedin.com/in/kavinjs/">LinkedIn</a> · <a href="https://leetcode.com/u/kavinjs/">LeetCode</a> · <a href="mailto:kavinjs.dev@gmail.com">Email</a>
</p>
