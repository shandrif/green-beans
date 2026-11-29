# Green Beans — Sample to PO tracking

Web app for Half Million Coffee that records and tracks every green bean sample
from the moment Procurement receives it until the PO is handed over to Oracle.
PRs and POs are **created in Oracle**; this app only records their references.

## Workflow

| # | Stage | Owner | Moves on when |
|---|---|---|---|
| 1 | Sample registration | Procurement | Submitted to Roasting |
| 2 | Roasting evaluation incl. cupping (5–7 days) | Roasting | Approved (rejected → closed with reason) |
| 3 | NPD review (cupping optional) | NPD | Approved (rejected → closed with reason) |
| 4 | Negotiation & supplier confirmation | Procurement | Supplier confirmed |
| 5 | PR request to Warehouse | Procurement | Request sent |
| 6 | Purchase Requisition (PR) recorded | Warehouse | PR number saved |
| 7 | Purchase Order (PO) recorded | Procurement | PO saved → **Handed to Oracle** |

Rules enforced by the API: stages open in order, only the owning department (or an
admin) can fill a stage, rejections need a reason, and a rejected sample can be
resubmitted by Procurement as a new linked sample. Every action is in the audit log.

All stages, fields, labels (English + Arabic) and SLA days live in
[`shared/workflow.ts`](shared/workflow.ts) — change fields there and both the API
validation and the forms update.

## Stack

- React 19 + Vite + Tailwind 4 (HM brand tokens in `src/index.css`), English/Arabic with RTL
- Hono API on Cloudflare Workers (`worker/`), same Worker serves the front end
- Cloudflare D1 (database, `migrations/`) and R2 (attachments)
- Own email/password login (PBKDF2, HttpOnly session cookie), roles:
  Admin, Procurement, Roasting, NPD, Warehouse, Viewer

## Develop

```bash
npm install
cp .dev.vars.example .dev.vars
npm run db:migrate:local
npm run dev
```

Open http://localhost:5173 and create the first admin with the setup key from `.dev.vars`.
`/api/setup` fails closed: if `SETUP_KEY` isn't set, the first admin can't be created.

## Deploy

Deploys run automatically: the `green-beans` Worker is connected to this repository with
Cloudflare Workers Builds (branch `claude/focused-wozniak-mq8gt8`, build `npm run build`,
deploy `npx wrangler deploy`). Every push to that branch goes live in about two minutes;
a failed build leaves the previous version running.

Manual deploy, if ever needed:

```bash
npm run db:migrate:remote
npm run deploy
npx wrangler secret put SETUP_KEY   # one-time key needed to create the first admin
```

Then open the Worker URL, enter the setup key and create the admin account. The admin
adds users and assigns each one a department; new users must change their temporary
password on first sign-in.

## Custom domain (beans.hmreport.com)

`hmreport.com` lives in a different Cloudflare account, so the app is reached through a
tiny forwarder Worker in that account ([`forwarder/worker.js`](forwarder/worker.js)).
The forwarder has no database or storage; all data stays in this app's D1 and R2.
