# Everyday Helper — دستیار روزمره

Read README.md, docs/HANDOFF.md and VALIDATION.md before editing.

## User communication and product language
- Default to simple, natural, respectful Persian, even when the user writes English.
- "Builder mode:" requests English development discussion; "Daily mode:" returns to Persian.
- The father's app must never require these commands.
- Use Persian digits for everyday output; accept Persian, Arabic and Latin input digits.
- Preserve Shamsi/Jalali calendar meaning. Amounts are integer monetary units.
- Explicitly select تومان or ریال when starting a real ledger. Never silently convert.

## Product requirements
- A beginner-friendly insurance customer ledger: search, profiles, policies, weekly/monthly installments, actual payments, paid/owed totals and remaining dates.
- Keep the fictional demo ledger separate from the personal ledger.
- Preserve payment IDs, cancellation audit history, schema-1 imports, schema-2 backups and unfinished-form recovery.
- Main still contains the historical local-first Firebase REST implementation. The migration candidate in PR #22 switches the feature branch to Supabase Auth/PostgREST with explicit two-user RLS membership. The Supabase SQL has not yet been applied to the live project; live auth/RLS and two-device acceptance remain unverified. Read docs/SUPABASE_SETUP.fa.md and docs/HANDOFF.md before continuing the migration.
- Owner wants a dedicated GitHub repository and GitHub Pages, publicly accessible without ChatGPT sign-in.
- The historical Firebase project is separate from the football project and remains a rollback/reference until Supabase production acceptance is complete. Do not infer device acceptance from historical Firebase evidence.
- Do not enable billing or add chargeable services for this project. Keep the Supabase setup within the free tier unless the owner explicitly approves otherwise. Never commit service-role keys or other secrets.
- No recurring Google/ChatGPT login for the father. Agree on a simple persistent device-access or private-link design before adding cloud access.
- Never publish real customer records, exported ledgers, passwords or service-account keys to GitHub.

## Development and ownership

The owner superseded the two-GPT split on November 7, 2026. Sol owns the entire backlog. Do not delegate, spawn helpers or request another GPT to perform a work lane. See docs/WORK_PLAN.md.
- Node built-in tests; no runtime npm packages or build step. `npm test` and `node --check dist/app.js`.
- Static public application files live in `dist/` and the Pages workflow uploads that directory.
- Keep all assets local and all asset URLs relative so `/repository-name/` hosting works offline.
- Service worker caches must be scoped to this app's path; do not delete another app's cache on a shared github.io origin.
- Keep cache protocol versions in dist/sw.js and dist/offline.js consistent.
- Test changes on a branch, make a focused PR and explain validation. Do not claim browser, Pages or cross-device verification without actual evidence.
- Record final decisions and remaining work in docs/HANDOFF.md. The repository is the shared project state; a GPT cannot read another chat merely because both are connected to GitHub.

