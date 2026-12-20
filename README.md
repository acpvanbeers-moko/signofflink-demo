# SignOffLink

Campaign approval and sign-off gatekeeper for small email/retention and paid-ad agencies.

Send one login-free magic link with a hard deadline, auto-reminders, and an immutable proof log. **$29/mo flat per agency — unlimited clients.**

## Run locally

```bash
npm install
npm run build
npm start
```

The app binds to `0.0.0.0:$PORT` (default `3000`). On startup it creates the SQLite database and seed data if they do not already exist.

## Render

- Runtime: Node
- Node version: `22.24.0` (from `.node-version`)
- Build command: `npm ci && npm run build`
- Start command: `npm start`
- Health check path: `/health`
- Environment variables: Render sets `PORT` automatically. Set `DATABASE_URL` to a Render Postgres connection string to keep waitlist sign-ups across restarts. Prefer the Internal Database URL on Render.

Free-tier filesystems are ephemeral, so demo campaigns reset on restart. Startup recreates the schema and sample campaigns. When `DATABASE_URL` is set, waitlist sign-ups are stored in Postgres and survive redeploys.

- Homepage + demo dashboard: `/`
- Live client demo: `/demo/live`
- Waitlist count (count only): `/api/waitlist/count`

SQLite data lives in `data/signofflink.db`. Uploaded previews live in `data/uploads/`.

## Demo flow

1. Open **Try Live Demo (5 sec)** to land on a Black Friday client magic link.
2. Approve or request changes. Opening the link writes `Opened by client` to the proof log.
3. Create a new request from the dashboard to mint your own shareable link.
4. Export the proof log as CSV or print / save PDF.
5. Join the early-access waitlist.

## Out of scope for v1

No user accounts, Stripe, pixel-pin annotations, or multi-stage enterprise workflows.
