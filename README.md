# Janam Foundation — జనం ఫౌండేషన్

A complete non-profit foundation website with backend and admin dashboard.
**Zero external dependencies** — Node.js built-in modules only (`http`, `fs`, `path`, `crypto`). No build step.

> ⚠️ **GitHub Pages cannot run this backend.** GitHub Pages only hosts static files, so member approval, login and admin will not work there. Deploy this repo to a Node.js host (Render, Railway, a VPS, etc.) — see [Deployment](#deployment).

## Run locally

Requires Node.js >= 18.

```bash
npm start          # runs server.js on PORT env or 3000
```

Then open http://localhost:3000

Data is stored in `data/db.json`, auto-created and seeded on first run (gitignored — it contains password hashes and member data, never commit it).

## Seeded accounts

| Account | Username / Email | Password |
|---|---|---|
| **Admin** | `admin` | Set via `ADMIN_PASSWORD` env var before first run, otherwise a random password is printed once in the server console on first start |
| Sample member 1 (Pending) | `sample1@example.com` | `Sample@123` |
| Sample member 2 (Pending) | `sample2@example.com` | `Sample@123` |

> 🔐 **Admin password:** start with `ADMIN_PASSWORD=your-strong-password npm start` on first run, or copy the random password printed in the console. Change it after first login: Member Sign In → Admin Sign In → Settings → Change admin password. The sample members exist so you can try the approval flow; delete them from Admin → Members when done.

Admin sign-in: **Member Sign In → Admin Sign In**, or the **Admin** link in the footer.

## Features

**Public site** (single-page app, responsive)
- Home page in Telugu (జనం ఫౌండేషన్): hero, about preview, causes, how donations help, gallery preview, volunteer band
- About, Our Causes (Education, Healthcare, Food), How We Help — English
- Gallery with category filters
- Contact form (saved, readable in admin)
- Donate pledge form (saved in admin; **no payment gateway** — pledges are for follow-up until Razorpay/UPI etc. is integrated)
- Member Register + Sign In

**Members**
- Register → status **Pending**; only **Approved** members can sign in
- Pending / Rejected / Suspended members get a clear message
- Every login attempt is recorded (email, timestamp, success/failure, reason)
- Passwords hashed with `crypto.scrypt` + per-user salt, never stored in plain text
- HttpOnly session cookie auth

**Admin**
- Dashboard stats (members by status, login attempts, messages, pledges, pledge total)
- Members: search, view details, **Approve / Reject / Suspend / Reactivate / Delete** (with confirmation)
- Login Activity: all attempts + per-member last login, login count and history
- Website Content: edit hero, about, causes (English + Telugu) and contact details — reflected on public pages
- Gallery: add by image URL, edit caption/category, delete (URL-only; no file upload)
- Contact messages and donation pledges lists
- Settings: change admin password

## API summary

Public:
- `GET /api/content` · `GET /api/gallery`
- `POST /api/register` · `POST /api/login` · `POST /api/logout` · `GET /api/me`
- `POST /api/contact` · `POST /api/donate`

Admin (requires admin session cookie):
- `POST /api/admin/login` · `POST /api/admin/logout`
- `GET /api/admin/stats`
- `GET /api/admin/members?search=` · `GET /api/admin/members/:id`
- `PATCH /api/admin/members/:id/status` `{status}` · `DELETE /api/admin/members/:id`
- `GET /api/admin/members/:id/logins` · `GET /api/admin/login-activity`
- `PUT /api/admin/content`
- `POST /api/admin/gallery` · `PUT /api/admin/gallery/:id` · `DELETE /api/admin/gallery/:id`
- `GET /api/admin/messages` · `GET /api/admin/pledges`
- `POST /api/admin/change-password`

## Deployment

The app needs a host that runs Node.js and keeps a persistent disk for `data/db.json`
(on hosts with ephemeral filesystems, attach a persistent volume/disk mounted at `data/`,
or data resets on redeploy).

**Render**
1. New → Web Service → connect this repo.
2. Build command: *(leave empty)* · Start command: `npm start`
3. Add a Persistent Disk mounted at `/opt/render/project/src/data` (paid plans) so `db.json` survives deploys.
4. `PORT` is provided automatically.

**Railway**
1. New Project → Deploy from GitHub repo.
2. Start command: `npm start` (auto-detected).
3. Add a Volume mounted at `/app/data` for persistence.

**VPS (Ubuntu example)**
```bash
git clone <your-repo-url> janam-foundation
cd janam-foundation
PORT=3000 npm start        # or use pm2 / systemd to keep it running
```
Put Nginx/Caddy in front for HTTPS (recommended — session cookies should travel over TLS).

## Project structure

```
server.js           # HTTP server, REST API, auth, seeding (Node built-ins only)
public/index.html   # Entire frontend: public site + member + admin (inline CSS/JS)
data/db.json        # Auto-created database (gitignored)
package.json        # npm start, no dependencies
```

## Notes / limitations

- No online payment collection yet (donation pledges only).
- No email password reset — admin assists members manually.
- Gallery images are added by URL (no upload).
- Sessions are in-memory: restarting the server signs everyone out.
- Contact email/phone/address are placeholders until edited in Admin → Website Content.
