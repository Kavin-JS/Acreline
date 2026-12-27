# Security notes

Read this before you put real people's documents on the site.

## What protects the admin area today

| Protection | How it works |
|---|---|
| Separate staff sign-in | Staff sign in at `/admin/login`. The public login refuses staff accounts, and nothing on the public site links to the staff page. |
| Password + authenticator code | Required for every staff sign-in. In production the server refuses staff accounts that have no authenticator set up. |
| Lockout, per network | 5 wrong passwords or codes from one network lock sign-in from that network for 30 minutes, so a stranger cannot lock the owner out from the owner's own network. A ceiling of 30 failures across all networks locks the account for everyone and alerts the owner. Counted in the database, so a restart does not reset it. |
| Rate limiting | Per network address and per account, on sign-in, registration, password reset, resend and the contact form. |
| Real visitor addresses | Behind a proxy the server uses the Nth address from the right of `X-Forwarded-For` (`TRUSTED_PROXY_HOPS`). Anything to its left is supplied by the visitor and is ignored, so limits and the allowlist cannot be spoofed. |
| Sign-in alerts | The owner is emailed on every staff sign-in and on lockouts. |
| Short staff sessions | 4 hours, then sign in again. Sessions use HTTP-only cookies and CSRF tokens. |
| Optional network allowlist | Set `ADMIN_ALLOWED_IPS` and the admin area works only from those addresses, even with the right password. |
| No account discovery | Registration gives the same reply whether or not an email is already registered. |
| Server-side authorization | Every admin request checks the role on the server. Tests check that applicants cannot read each other's data or reach the admin API, and that every admin action works. |
| Audit trail | The Security tab shows sign-ins, failures, exports, document opens and status changes, and the address the server sees for you. |
| Files | Private storage, content checks, size limits, never emailed, every download logged, no uploads to closed applications. |
| Safe production start | The live server refuses to start with example secrets, a local database, no email key, no file storage, a non-https site address or a placeholder alert email. It never pretends an email was sent. |
| Drafts | Saved application drafts are removed from the device when the user logs out. |

## What is NOT covered (be honest with yourself about these)

- **No professional security review has been done.** Before you accept real ownership documents, pay for a penetration test or at least a review by a security engineer.
- The in-memory rate limiter is per server instance. It is a first layer; the database lockout is the backstop.
- A visitor can still guess that `/admin/login` exists. That is normal: the page is protected by the controls above, not by being hidden. Use the allowlist if the owner works from fixed networks.
- A determined attacker using many networks can still force the all-networks lockout (a nuisance, not a break-in). The owner is alerted when it happens.
- Passwords are checked for length only (users 10+, staff 12+). They are not checked against breach lists.
- If the owner's phone or authenticator is lost there is no self-service recovery. Run `python -m app.scripts.create_admin` on the server to reissue it.

## Do this before launch

1. Set `APP_ENV=production`. The server will tell you, at startup, anything that is unsafe or missing.
2. Generate a fresh `MFA_ENCRYPTION_KEY` (`python -c "import secrets; print(secrets.token_urlsafe(48))"`). Never reuse a value that appeared in chat, email or screenshots, and never change it later. Create the production admin fresh so it gets a new authenticator secret.
3. Serve everything over HTTPS only. Put the site behind Cloudflare (free plan) for DDoS protection and bot filtering.
4. Edit `frontend/vercel.json`: replace `api.YOURDOMAIN.com` in the Content-Security-Policy with your real API address. The build fails on Vercel if you forget.
5. Set `TRUSTED_PROXY_HOPS` (1 on Render, 2 with Cloudflare in front). After deploying, sign in and open the Security tab: the address shown must be YOUR address, not an internal one starting `10.` or `172.`.
6. Turn on automatic database backups, and test one restore.
7. Keep the Supabase service key and the email API key only on the server. Rotate them if you ever suspect a leak.
8. Add `ADMIN_ALLOWED_IPS` if the owner works from fixed networks.
9. Use a password manager for the admin password, and keep a second copy of the authenticator setup in a safe place.

## If you think the admin account was misused

Change the admin password, create the account again (this issues a new authenticator secret), check the Security tab, and review exports and document opens for the period.
