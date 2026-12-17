# BurnerMail

Simple burner emails for your extra Cloudflare domains. Generate realistic disposable addresses in one click, read HTML or plain text messages in a live web inbox, copy extracted OTP codes, download R2-backed attachments, and optionally forward mail to your verified Gmail with automatic expiry from 10 minutes up to 30 days.

Live app: [burnermail.anaskhan.me](https://burnermail.anaskhan.me)
Project page & demo: [labs.anaskhan.me/burnermail](https://labs.anaskhan.me/burnermail/)
Demo video: [burnermail-demo.mp4](https://cdn.anaskhan.me/burnermail/burnermail-demo.mp4)

## Why I built it

If you already own a few extra domains on Cloudflare, you do not need a third-party disposable email service or a self-hosted SMTP server that lands in spam. Cloudflare Email Routing handles MX, SPF, DKIM, and ARC at the edge, and a single Cloudflare Worker with D1 and R2 turns every zone into a private multi-domain burner inbox.

## Architecture

Everything runs inside one Cloudflare Worker built with TanStack Start, React, Tailwind CSS, and shadcn/ui (Radix primitives):

- **Inbound Email Worker (`src/server/email-handler.ts`):** Parses raw MIME with `postal-mime`, extracts 4 to 8 digit OTP verification codes, stores messages in D1 (`burnermail-db`) and binary attachments in R2 (`burnermail-attachments`), forwards to verified destinations when enabled, rejects expired or burned aliases, and falls back to your existing domain catch-all for non-burner mail.
- **Scheduled Cleanup (`src/server/cron-handler.ts`):** Runs every 15 minutes to purge expired sessions, delete expired or burned alias messages and their R2 attachment objects in batches, and keep permanent alias tombstones so retired addresses are never reissued.
- **Instant Workspace UI (`src/components/InstantBar.tsx`, `src/components/MailWorkspace.tsx`):** Auto-generates a realistic Faker-based address on load, exposes domain, expiry, copy, new-address, forwarding, and admin controls directly in the top bar, and renders HTML emails inside a sandboxed iframe alongside plain text and attachment downloads.
- **Access & Admin Controls:** Google OAuth login with invite-only admin approval (self-service pending requests or pre-approved emails), per-user domain permissions, reserved local-part protection, and one-click Cloudflare zone sync.

## Self-hosting on Cloudflare

### 1. Provision Cloudflare resources

```bash
npm install
cf d1 create --name burnermail-db
cf r2 buckets create --name burnermail-attachments
```

Apply the database schema:

```bash
npx wrangler d1 execute burnermail-db --remote --file=migrations/0001_init.sql
```

### 2. Configure the Worker

Copy `cloudflare.config.example.ts` to `cloudflare.config.ts` and fill in your custom domain, `APP_URL`, `ADMIN_EMAIL`, `CF_ACCOUNT_ID`, and D1 database ID.

Create a local `.dev.vars` file (gitignored) with your runtime secrets:

```env
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
SESSION_SECRET=... # 64-char random hex
CF_API_TOKEN=...   # Scoped to Zone Read, Email Routing Rules Edit, Email Routing Addresses Edit
```

Set your Google OAuth redirect URI to `https://<your-domain>/api/auth/google/callback`.

### 3. Deploy and wire domains

```bash
cf deploy --secrets-file .dev.vars
```

Sign in as `ADMIN_EMAIL`, open **Admin -> Domains**, click **Sync from Cloudflare**, and click **Wire Email Worker** on each domain you want to use.

## License

MIT
