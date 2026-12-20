# Supabase production release — December 20, 2026

The owner explicitly authorized switching the original GitHub Pages site to Supabase. PR [#22](https://github.com/nikahanghojjati-oss/-daftar-insurance-ledger/pull/22) is the reviewed production candidate, branch `supabase-migration-prep`, head `a3c4f05db4773e2cbddc25e3f3f64b9a8fb65cad` at the time of validation. The branch preserves the static HTML/CSS/JS app, Persian RTL interface, local-first/offline behavior, and the existing Pages URL. Firebase modules remain in source as rollback/reference; the application cloud adapter is Supabase.

Live project `csrgqwiwzprhkknehtvm` is ACTIVE_HEALTHY in `us-east-1`. The three ledger tables have RLS enabled. The ledger `daftar-main-ledger` has schema version 2 and currency `rial`. The two owner-supplied Auth UUIDs have been verified in `auth.users` and added to `ledger_members`. Live counts at release preparation: one ledger metadata row, two members, zero customer records. No customer data was migrated or inserted.

Security verification: direct INSERT/UPDATE privileges on `ledger_customers` are false for both anon and authenticated; anon cannot call the save RPC or the platform RLS event-trigger function; authenticated can call the member-checked compare-and-set `daftar_save_customer` RPC. A synthetic authorized-member write succeeded inside a transaction and was rolled back; a synthetic non-member write was denied with `DAFTAR_NOT_A_MEMBER`. CI on the candidate head passed all three workflows: Pages/source tests, Chromium browser sync/backup acceptance, and Firebase regression. CI browser transport is synthetic; it does not prove a real login on the owner's devices.

Outstanding acceptance: real email/password sign-in through the deployed app on both devices, local backup and merge review on each device, actual two-device synchronization/offline-payment/conflict/recovery checks, and reachability from Iran. The user must perform those physical-device checks; do not claim they have passed. The organization is on Supabase Free. Supabase documents leaked-password protection as Pro-and-above only, so this advisory is expected on the current plan; do not upgrade or add billing without explicit owner approval. Use strong, unique passwords for both accounts. The SECURITY DEFINER warning for `daftar_save_customer` is expected for the member-checked RPC: execution is revoked from PUBLIC and anon, and granted only to authenticated users. Keep independent JSON backups. No zero-data-loss guarantee.

Owner instructions: open the existing Pages URL, use the dedicated Supabase account on each device, select **ریال** only for a new/empty local ledger, download a JSON backup first, inspect the merge preview, and explicitly confirm the connection. If the local ledger is already in تومان or the preview shows a currency mismatch, stop and do not convert or overwrite. The app must never upload the demo ledger.

Setup guide: [SUPABASE_SETUP.fa.md](SUPABASE_SETUP.fa.md). Live SQL migration history is already applied; do not re-run bootstrap statements. PR #22 was squash-merged as `4f398317f5f312936c2e1c07c724f9bbcf3d542d`. GitHub Pages deployment run #94 succeeded and reported the existing Pages URL as its environment URL.


---

# Daftar: handoff for the next GPT

## Three selectable appearances — November 7, 2026

Owner selected all three reference designs, switchable inside Settings. Implemented device-only preference `daftar.appearance.v1`: 1 Daybook (large today panel), 2 Agenda (date-led rows and paid/owed summary), 3 Desk (today task list). Settings is a labeled top-bar button and linked from Backup. Layouts share existing exact-day dues, ledger and profile/payment routes. Preference changes do not call ledger commit or sync and never migrate data. No new runtime dependencies, remote assets or generated decoration. Local font retained. Cache v21 includes the two new presentation files. Exact public Pages navigation uses the complete verified cached shell immediately; private hosting remains network-first and clock requests bypass the worker. Atomic update installation and path-scoped cache cleanup remain intact.

Application candidate `3151bf8c8d8fc0ab02001054814056ddc0982bad` in PR #21 passes 81 local Node checks, syntax and diff checks. CI Node/source run 42402397994, browser run 42402397966 and Firebase emulator run 42402397961 all pass. Browser acceptance covers all choices, reload persistence, keyboard radios, unchanged ledger bytes, draft recovery, an actual fictional receipt, cached offline reload at 4x CPU and 15 phone/desktop layout combinations. Five cached offline meaningful Home renders took 154, 151, 155, 157 and 156 ms on the runner at 4x CPU throttling. This is a controlled browser observation, not an A20 hardware benchmark or cloud sync timing. The browser workflow also passes two-account intercepted-REST synchronization and default six-installment/manual-date checks. No browser page errors. Screenshots and JSON artifact from this exact candidate were downloaded and inspected, including paired source/implementation comparisons and all three Settings choices visible above the phone navigation. Visual QA adaptations and fixes are documented in design-qa.md. Local Chromium itself could not launch because this executor refused its Unix socket; browser evidence comes from CI. No production records or Firebase rules changed. Actual Galaxy A20 hardware, father sign-in and physical-device sync remain NOT CHECKED. Preserve independent JSON backups.

## Installment wording clarification — November 7, 2026

During the Home work, owner confirmed the intended default timing (first = issuance + 1 Jalali month + 15 days, then monthly from the first due date, up to six regular installments) and asked to stop labeling the saved policy only as monthly. The form option now explicitly starts with 1 month + 15 days, 2 months + 15 days; each editable installment and each saved profile row/card shows its actual calendar interval from issuance alongside the exact Persian date. For a saved policy, issuance is derived only from its existing down-payment schedule entry; legacy policies without one do not invent an issuance date. Custom dates display their actual interval, not a hard-coded default. No stored schedules, receipts or generation logic changed. A calendar month plus 15 days must not be described as universally 45 fixed days.

Browser acceptance includes creating and saving a six-installment policy issued 1404/12/05, checking all six issuance offsets, a manual date correction and mobile layout. Final application candidate 79dacd7c41adc6b61e6246e69cb4869eec4d4702 passed all three workflows: Node/source 42397738225, Chromium 42397738469 and Firebase emulator 42397738218. Downloaded phone policy screenshot and result JSON were inspected. Subsequent release-note changes affect documentation only. Manual date and amount editing remains available both before save and through the existing saved-schedule editor; total-preservation and receipt/history protections remain intact.

## Home daily dues — November 7, 2026

Owner requested prominent today/tomorrow installments on Home without crowding it. A single two-column section now precedes the larger account statistics. Each button shows the Persian day/date, open-installment count and remaining amount; today's warm highlight is stronger than tomorrow's. Tapping opens the corresponding exact-day filter in Dues, where both filters are also available. Totals use all pending dueItems, not the four-row preview, and exclude paid installments while preserving partial balances. Existing Tehran clock refresh controls day rollover. No customer lists were added to this section, no storage/sync or accounting calculations changed. Cache v20 supplies the updated assets.

Local 78/78 Node checks pass. Local Chromium launch was attempted and refused by the executor's socket restriction; the added fictional-record browser acceptance must pass in CI before publication. It checks totals despite older overdue items, partial/paid installments, navigation, view-only record preservation, a payment and reload, Tehran midnight while offline, empty/rial states and phone/desktop widths. See the latest VALIDATION entry for release results.

Initial Chromium acceptance passed in run 42397205664; downloaded phone/desktop screenshots were inspected. Final phone styling aligns both currency labels on their own line; the test clock is paused for deterministic midnight coverage. Require final-head CI before merge.

## Shared access activated — November 7, 2026, 12:30 PM ET

After the owner's GitHub sign-in approval, manual publish run 42396610260 succeeded on main commit 8044851ae6a957d8124ddfc4bb7be58a5d7c7155. Firebase readback matched the exact reviewed source (SHA-256 c24f634377c94656335cb074bd74e476cb9f61162e12d6c2ecb8553e3e241f9b). Both approved account UIDs now have production permission to the original ledger. This supersedes the publication-pending notes below. Actual father sign-in and physical-device payment synchronization remain NOT CHECKED.

## Shared account access — November 7, 2026

Owner supplied the father's Auth UID `OrAHVtSfEGXWBSqswGdr74O3CO62` and delegated the account arrangement with preservation of data as the priority. Selected arrangement: two explicit authorized sign-ins share the original ledger `i6VYpbhc1Iaf0qNjILLRnwhvISR2`. This is not a per-user ledger feature. Existing customer paths, currency, queues, receipts and backups stay in place. Do not rename the ledger to the father's UID or reset browser storage.

Candidate client separates authentication identity (`authUid`) from fixed ledger identity (`owner`), preserves old owner sessions and validates token refresh against the original signed-in identity. Candidate rules grant only those two UIDs access to the original path, retaining metadata immutability, document size limits, deny-by-default paths and hard-delete denial. Cache v19 supplies the updated modules. No production customer reads or writes are needed for this access update.

Publication and emulator/browser results are recorded in the latest VALIDATION.md entry. A merged rules file does not publish Firebase rules: the existing manual rules-control workflow must run `publish` on reviewed main and read back an exact match. Do not say the father's access is active without that evidence. Real dad sign-in, phone persistence and physical-device payment exchange remain NOT CHECKED. Independent downloaded backups remain necessary; synchronization is not versioned backup and zero data loss cannot be guaranteed.

## Current summary — November 7, 2026

The owner canceled all work splitting. Sol owns the whole project without helper agents; use [WORK_PLAN.md](WORK_PLAN.md). Draft PR #16 is closed and superseded by reliability PR #17.

Firebase REST sync is implemented and UID-scoped rules were historically owner-approved and published. The owner screenshot shows one recorded successful online check. Persistent access and payment exchange between the actual physical devices remain NOT CHECKED. Do not reuse older browser-local-only paragraphs below as the current summary.

Backup revision now tracks portable business records and retained history, ignoring transport-only updates. The backup screen has one online status and expandable help. Cache v18 includes these changes; open PR #15 still targets v17 and needs rebasing before future integration. No schema, monetary/date calculations, production records or Firebase rules were changed.

73 Node checks, four Firestore emulator groups and the two-context Chromium acceptance scenario passed on the application candidate `a150293c457beb74292e149cfb48773ccf117368`. See the latest VALIDATION.md entry for evidence and limitations.

## Start here
Read AGENTS.md, README.md and VALIDATION.md. This repository is the standalone source for the Persian insurance ledger built for the owner's father. Work only in this project, not the owner's football game repository.

## Source provenance
Recovered from the owner's existing Sites source, commit `05f411c6d4db805d7c1654a13cdb93215f9c2984` (published Sites version 6).
Existing public prototype: https://daftar-insurance-nik-2026.nika-harvard.chatgpt.site
Dedicated repository: https://github.com/nikahanghojjati-oss/-daftar-insurance-ledger
The exact repository name begins with a hyphen: `-daftar-insurance-ledger`. GitHub Pages is live at https://nikahanghojjati-oss.github.io/-daftar-insurance-ledger/ (deployment and HTTP 200 verified on 2026-11-02 ET).

## Implemented
- Farsi RTL, Shamsi dates, mixed numeral input, bundled Vazirmatn OFL font.
- Customer and policy search/profiles; weekly or anchored Jalali-monthly installments.
- Exact integer sums, actual down payments, partial/advance/full receipts, consistent totals.
- Duplicate-payment confirmation, stable payment-operation IDs, reversible cancellation with history.
- Draft recovery, separate demo/personal ledgers, JSON backup/restore preview.
- Offline app shell, font and styles; complete-cache readiness handshake; bounded errors and retry.
- Schema 2 with schema-1 migration. See tests for arithmetic/calendar/data validation.

## Data architecture — current limitation
`localStorage` holds the ledger per origin and browser profile. Cache Storage holds application assets, not a shared database. Incognito is separate and temporary. Reconnecting to the internet does not upload ledger records. No cloud client, database rules or cloud sync exists in this snapshot.

Moving from the chatgpt.site origin to github.io does NOT transfer localStorage automatically. Export from the old app before migration and import into the new origin. Restore replaces the personal ledger, so retain a backup and do not silently overwrite an existing ledger. No real customer exports belong in this repository.

## Firebase state
Project name: Daftar Insurance Ledger. Project ID: `daftar-insurance-ledger`.
The creation dialog reported "Your Firebase project is ready". Gemini and Google Analytics were disabled. The project overview, Spark/billing state, Firestore database, authorized domains and Authentication provider setup were not subsequently verified. No Firebase SDK configuration or credentials were retrieved. Verify these facts before integration.
The other Firebase project belongs to an unrelated game and must remain separate.

## Owner's next objective
Local-first use with reliable cloud reconciliation and the same confirmed data on the father's devices; a very simple access experience, no account-creation flow or recurring Google login. Firebase Spark only; remain within no-cost quotas. The owner has requested GitHub Pages for this project, superseding the earlier Firebase Hosting recommendation.

## Next work
1. Verify the source import in the dedicated repository, enable Settings > Pages > GitHub Actions if needed, and verify the Pages deployment and actual URL.
2. Verify the Firebase project's Spark plan and provision only the needed free products.
3. Design cloud synchronization before enabling it: durable pending operation queue, stable receipt IDs, server acknowledgments, merge/conflict handling for multiple offline devices, explicit failed/pending/synced status, and retained correction history.
4. Treat an anonymous Firebase identity as device-specific. It alone does not connect two devices to one ledger. Implement and test the chosen shared-ledger access/recovery design.
5. Keep downloadable backups; cloud sync is not a versioned backup system.
6. Test two isolated browser profiles: offline receipt, reconnect, second-device refresh, repeated sync, simultaneous edits, canceled receipt, interrupted queue and recovery. Never advertise cloud saving before acknowledgement.

## Collaboration
Use small branches and PRs. A second GPT can read this public repository; editing requires the owner's GitHub connector/Codex repository access. The GitHub Pages URL displays the application; the repository URL exposes the code and handoff. Do not give a general public ledger-write rule to solve access errors.

## Date and installment change (branch feature/date-installments-sync)
- Today's date is computed for Tehran at each render, every 30 seconds while open, on focus/pageshow/visibility return, and after reconnect. A fresh same-origin HTTP Date header (HEAD, nonce, no-store; service worker bypass) corrects device-clock skew online. Offline cannot know authoritative time if the device clock is wrong; the UI labels this state. Tests cover the Tehran midnight boundary and online skew.
- New plans default to installment payment, up to six regular payments: a positive initial amount on policy start, then first due one Jalali month plus 15 calendar days after start (Esfand 5 → Farvardin 20), followed by anchored monthly payments. Owner sets the actual down-payment percent/amount and can edit the first date, frequency, every date and every amount. No interest; integer remainder in last installment. Cash pays full price immediately. Existing saved schedules can be revised with audit history, retaining receipts and total. Older policies and schema-1/2 backups remain readable.
- **Firebase cloud sync is not live**. See [FIREBASE_SYNC_PLAN.md](FIREBASE_SYNC_PLAN.md) for the exact console setup, access design, low-read protocol and acceptance gate. The owner must provide verified configuration from the existing Firebase project; the available browser session is a Google sign-in wall, not the owner's Safari console.

## Firebase rules-only GitHub control plane (setup pending)
The owner uses a Chromebook, so the desktop browser extension is unavailable in this session. A separate service account with **only** `roles/firebaserules.admin` can be stored as the encrypted repository secret `FIREBASE_RULES_SERVICE_ACCOUNT_JSON`. See [FIREBASE_OWNER_SETUP.fa.md](FIREBASE_OWNER_SETUP.fa.md) for exact owner steps. The manual workflow `.github/workflows/firebase-rules-control.yml` is fixed to `main`, the dedicated repository and project `daftar-insurance-ledger`; operation `verify` tests Rules API access without mutation. Operation `publish` refuses the `SETUP_BLOCKED` deny-all placeholder until UID-scoped production rules, emulator proof and client sync exist. The workflow never runs on PR code or changes billing/Auth/Firestore records. Do not ask for or reveal the JSON key. No successful provider verification or cloud sync has happened yet.


## Chrome continuation — 2026-11-02 ET (latest state)

Verified through the owner's Chrome extension: Spark no-cost plan; empty `(default)` Firestore database at `me-central2`; live deny-all client rules; existing `Daftar GitHub Pages` web app; one dedicated Email/Password Auth user now exists. Email/Password was enabled in this session. Workflow run 41564719054 successfully verified the rules-only secret, without publishing rules or touching records. No service-account JSON or account password was read.

This branch adds a dependency-free REST sync client, one customer per document, an atomic business-data/pending-queue local save, stable-ID three-way merge, explicit conflict review with retained originals, update-time write preconditions, server readback acknowledgements, persistent device authentication, backup-first join preview, and emulator security tests. Public Firebase config belongs in `dist/firebase-config.js`; passwords and service-account keys never do. The sign-in screen explicitly asks the owner to retain access on this private device. There is no recurring Google login, credential-bearing URL or public write rule.

`firestore.sync.rules` is the reviewed candidate; `firestore.rules` deliberately remains deny-all and blocked from publication. Do not enable customer access until security-rule emulator tests pass and the owner confirms the exact access change. The candidate permits only the dedicated Auth UID to its own ledger and bounded customer documents. It denies everyone else, metadata changes, hard deletes and other paths. JSON payload semantics are validated by the client; the rules protect identity, path, envelope and size, not the internal JSON business schema.

Synchronization occurs at startup, focus/visibility return, reconnect, explicit retry and local save. It does not continuously stream updates while two devices stay open. Local edits fetch only pending customer documents, then conditionally write and server-read them; full pulls occur at open/focus/reconnect/manual sync. No minute polling. Last-online-check time is historical, not a promise another device has no newer edits. Session request/read limits bound repeated work.

Initial connection requires an explicit backup and preview. A nonempty local ledger is combined with cloud data, never replaced. Different stable IDs remain separate even when names match. Same-field changes and invalid combined balances produce conflicts. The whole-customer resolution screen retains both originals in decision history and downloadable backups. Restore-as-replacement and currency changes are refused after connecting. The father can be signed in once by the owner on each device. Clearing browser storage requires sign-in and connection review again.

Validation and remaining gates are recorded in VALIDATION.md. Live two-device acceptance, physical phone/offline checks, and migration of real records have NOT been performed. Never claim them from the in-memory tests alone.

Firestore emulator CI passed on run 41568147086: all three owner/anonymous/other-user authorization test groups passed, plus all 52 Node checks. Live rules still deny-all; no production customer records were created.

The complete REST transport test passed in run 41568951641 (four emulator groups); 54 local checks now pass, including 19 sync checks. Single-document commits put the update-time precondition in the JSON body. HTTP 400 FAILED_PRECONDITION also triggers reread/reconciliation. Both original customer versions are retained in the synced customer syncResolutions archive after an explicit resolution, so review history is portable across devices. Backups with unresolved originals reinstate the review requirement when connected again.


## Rules activation and professional interface — 2026-11-02 ET

The owner explicitly approved publishing the staged UID-scoped rules. They were published through Chrome in the dedicated Firebase project; the console shows an active published revision at 10:14 PM ET, with no unpublished changes. `firestore.rules` now matches the reviewed `firestore.sync.rules` exactly. The manual rules publisher refuses any source that differs from that reviewed candidate. Account sign-in on the ledger, live two-device acceptance, and migration remain pending; no real customer records were uploaded.

The visual update adds a slate navigation rail, warm-white workspace, teal balance emphasis, stronger typography, clearer table/status hierarchy, refined payment and backup forms, and responsive mobile navigation. All fonts and assets remain local. The application stays on the same GitHub Pages URL and retains its ledger storage keys, schema, amounts, date calculations and sync protocol. `dist/professional.css` is the final visual layer. Shell cache v9 includes that stylesheet.

Published interface checked through Chrome at the normal 1920px desktop viewport and a temporary 390×844 phone viewport. Dashboard, customer profile, and payment dialog render; no browser errors were captured. The page has no horizontal overflow at either width. A phone secondary-card currency label was clipped and is corrected by moving its unit to a separate line and allowing long amounts to wrap. Shell cache v10 carries the correction. No receipt was saved during visual QA.


## Father's phone target — supplied by owner

Samsung Galaxy A20, SM-A205F/DS; physical panel 720×1560 pixels, portrait, 6.4 inches. These are physical pixels, not an observed CSS viewport. The targeted UI uses a conservative 360 CSS-pixel width and must work at both 360×780 and reduced-height 360×660, plus a 360×480 form viewport. Actual Android display/font scaling and browser controls remain device-dependent; do not claim physical-device verification.

The focused UI patch preserves desktop styles and all business/storage/sync behavior. At widths ≤400px it compacts summary spacing, enlarges relevant text and tap targets, presents customer rows as readable name/balance/status cards, and gives insurance/payment forms one column and a scrollable dialog in short viewports. Shell cache v11 includes it. No real records or credentials were used for UI verification.

## Recurring default interval correction

The owner clarified that EVERY installment, not only the first, should default to one Jalali month plus 15 calendar days. New policies now use `month-plus-15` by default. Starting from the previous generated due date, add one Persian calendar month (clamping its day to the destination month's end), then add 15 calendar days. This is a calendar rule, not a fixed 45-day duration. The new form option is «هر ۱ ماه شمسی و ۱۵ روز (پیش‌فرض)», and the saved policy heading names the interval correctly. Explicit monthly/weekly choices and existing saved dates remain unchanged. Custom dates and amounts still work. The ledger validator and backup reader accept the new frequency alongside existing values. Cache v12 ships the new code.

57 Node checks pass. New coverage verifies the full recurring date sequence across Persian New Year, non-leap Esfand clamping, custom first dates, exact amounts, backup round trips, and unchanged explicit monthly/weekly behavior. A new policy starting 1404/12/05 defaults to regular due dates 1405/01/20, 1405/03/04, 1405/04/19, 1405/06/03, 1405/07/18.

## Owner clarification — first due + 1 Jalali month + 15 days, subsequent due monthly (2026-11-03 ET)

This decision supersedes the previous "every installment month-plus-15" default in the historical section above. The user's final intended rule is: first regular installment one Jalali month and 15 calendar days after policy issuance; each later regular installment exactly one Jalali calendar month after the first, maintaining the first due-day anchor. For an issuance on 1404/12/05 with five regular installments: 1405/01/20, 1405/02/20, 1405/03/20, 1405/04/20, 1405/05/20. This is represented by the existing `monthly` schedule branch with the existing `firstInsuranceDue()` initial date. Set it as both makePolicy's default and the form's explicitly selected option. Preserve manual first-date/individual-date/amount editing, explicit `month-plus-15` recurrence for existing policies and user choice, explicit weekly cadence, and persisted schedules without regenerating them. Offline shell cache version v13. No Firebase code, credentials, Firestore rules, schema or saved customer records changed by this adjustment. Firebase production sign-in and two-device sync still require live acceptance testing.


## 2026-11-03 owner login failure / bug fix

Owner reports Firebase one-time sign-in fails even after password reset; screenshot from iPhone in-app ChatGPT browser shows the generic red error. A source audit found deterministic diagnostic bugs: the form swallowed all errors from `sync.signIn()`, and `FirebaseRest.request()` favored generic `error.status` over the useful `error.message`, hiding root cause. Also a successful login followed by Firestore join failure was incorrectly reported as failed login. The fix provides bounded Farsi errors by category, separates authentication from join, never exposes passwords/tokens/email in error output, and changes offline shell cache to v14. Login-error unit tests were added. A single fake-account-only production Identity Toolkit smoke test (GitHub Actions run 41756762287) returned HTTP 400 INVALID_LOGIN_CREDENTIALS and all 62 tests passed; it was deleted before merge. This confirms the public API key/project auth endpoint responds from CI, NOT the actual owner's credentials, UID, referrer rules or iOS browser behavior. Never assume login is repaired until a real owner sign-in succeeds. Owner next action: open the GitHub Pages URL in Safari/Chrome outside ChatGPT, compare entered email against Firebase Authentication → Users and exact dedicated UID from public config, and report the new displayed error code only. Never ask for a password, never change rules or create a replacement Auth account casually. Cloud sync remains pending real-world acceptance.


## iOS Safari Firebase networking incident — 2026-11-03 ET

Owner reports new actionable error `NETWORK_UNAVAILABLE` on iPhone, after password reset, while using an interface labeled Safari. A top-left `Back to ChatGPT` link on iOS is **not** proof the owner is using an embedded browser; it may appear when returning from standalone Safari. Avoid telling owner that Safari is not Safari. The Auth REST client fails in the fetch transport (or CORS/preflight), before Firebase returns any credential-specific error; this is not evidence their password is wrong.

A GitHub Actions runner already successfully reached the production Firebase Identity Toolkit API with dummy credentials using the public configured key and received HTTP 400 `INVALID_LOGIN_CREDENTIALS` (run 41756762287), so the public API key/backend works from that environment. It does not prove the request succeeds over owner's iPhone 5G/Wi-Fi or the owner account UID.

This branch adds a **user-triggered diagnostic** to the actual sign-in dialog, shown only after network/response failures. The diagnostic checks: (a) GitHub Pages HEAD online with SW clock-probe bypass, (b) Identity Toolkit host GET in no-CORS mode to measure network reachability, (c) full Firebase password-sign-in API POST using only `daftar-connectivity-check@example.invalid` plus a made-up nonsecret password (expected 400 invalid credentials), never the user's typed email/password. It returns a stable result: `SITE_... | GOOGLE_... | AUTH_...` plus Persian instructions. No Firestore writes, real user sign-ins, token output or sensitive data. The test is run only by tapping «بررسی اتصال Firebase بدون رمز». Local/offline shell cache bumped to v15. Browser-origin/CORS/content blocking, iCloud Private Relay, DNS, carrier and network/VPN policies remain plausible but **unconfirmed** until the owner's phone-specific result is obtained. If site OK but Google not reachable, compare Wi-Fi vs cellular and content blockers; if Google reachable but Auth POST fails, inspect browser network/filtering; if Auth reachable, credential-specific sign-in can be attempted again. Never turn off Firebase security rules, change billing, publish a credential or create a new Auth account as a workaround. Preserve all customer records and offline queue.

## Safari sign-in root-cause fix — 2026-11-03 ET

Owner ran the independent device-specific network probe and reported **SITE_OK | GOOGLE_REACHABLE | AUTH_REACHABLE** on the same iPhone that consistently showed NETWORK_UNAVAILABLE in the login form. The newer login screen and its diagnostic button are now visible, so the main app also loaded the updated assets. Comparing request paths exposed a deterministic browser API usage bug: the real login client used `fetcher=globalThis.fetch` in `FirebaseRest`, then called `this.fetcher(url,options)`. Native browser fetch may reject a receiver other than Window/WorkerGlobalScope (`TypeError: Illegal invocation`), and the existing catch incorrectly surfaced the error as `NETWORK_UNAVAILABLE`. The independent probe invoked its fetcher as a plain function and succeeded. Fix: wrap the default in `(...args)=>globalThis.fetch(...args)`, which invokes fetch on globalThis with the correct browser receiver. Keep injected fake fetchers unchanged. Add a receiver-check regression test simulating Safari's native fetch brand-check; update shell cache to v16. This is a strong code-level explanation, but do not claim actual owner sign-in success until the user retries on device. No Firebase configuration/rules, credentials, local records or schema changed. Owner should refresh the live app after GitHub Pages deployment and retry once, then report whether the preview appears or whether a new error code appears. Do NOT delete Safari data.



## Fourth selectable appearance — Papyrus ledger — December 20, 2026

The owner requested an additional, fourth selectable look resembling an old papyrus ledger book while retaining phone readability. Added `papyrus` as a new appearance ID and **دفتر پاپیروس** as its Persian option. It layers restrained parchment tones, a quiet page/spine treatment, readable dark ink, olive primary actions, warm paper panels and a one-column due summary on the existing shared app components. It is not a separate app or data mode. The previous three appearances and Daybook default remain intact.

Preference remains device-local in `daftar.appearance.v1`; no Supabase/database/auth/RLS/customer/backup/accounting logic changed. No remote imagery, added fonts or runtime packages. Service-worker cache version v24 carries the new styles and option. PR #24 head `2801ba93d0d6cbcac1255d02ec6ce3ce137d2ad5` passed all three CI workflows: Pages/source `50665232022`, Chromium browser `50665232027`, and Firebase regression `50665232024`. Browser coverage verifies four appearances at 360px phone widths (780/660/480px heights), 768px tablet and 1280px desktop, no horizontal overflow, persistent choice, unchanged ledger bytes, draft recovery, a fictional receipt, and offline reopen. Five cached Home renders under 4× CPU throttling took 127/122/118/122/116ms on the runner. These are CI browser results, not actual handset measurements. Father's physical-device and Iran network acceptance remains separate.
