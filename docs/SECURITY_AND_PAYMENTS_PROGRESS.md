# BonAgri — Security & Payments Progress (Checkpoint Register)

Companion document: `docs/SECURITY_AND_PAYMENTS_PLAN.md` (phases, decisions D1–D6).
Gates reference: `docs/CHECKPOINT_PLAN.md` §1 (universal gates).

**How to use this file**: after finishing each phase, update its row in §2
(`pending` → `done (commit)` + date) and fill in its §3 entry (what actually
shipped, gate numbers, live evidence, deviations). Never start phase N+1 with
phase N's row still `pending` — the register is the source of truth for where
work stands.

## 1. Universal gates (every checkpoint, in order)

```bash
# 1. API
cd api && npm run build && npm test && npm run lint

# 2. Web
cd web && npm run build && npm run lint && npm test

# 3. Schema changes only: regenerate + commit the client, new migration
cd api && npx prisma migrate dev --name <name>
git add api/src/generated/prisma prisma/migrations

# 4. Runtime acceptance (local dev DB; extend the smoke section for the phase)
bash scripts/runtime-smoke.sh

# 5. Commit + push — Conventional Commits, lowercase, imperative

# 6. Live verification against the deployed stack
curl -s https://bonagri-api.onrender.com/api/health   # database: connected
# + the phase's journey walkthrough on https://bonagri-web.onrender.com

# 7. Update THIS document (§2 row + §3 entry) before moving on
```

Baseline at plan time: **api 453 tests, web 81 tests** (re-verify each phase;
record actuals in §3).

## 2. Checkpoint register

| ID | Phase | Date | Status |
|---|---|---|---|
| HP1 | Buyer payment-method selection screen | 2026-11-14 | done (3ede15d, 2026-11-14) |
| HP2 | Admin 2FA (mandatory TOTP) + sign-in alerts | 2026-11-15 | done (518cf66, 2026-11-15) |
| HP3 | Step-up confirmation + admin audit trail | 2026-11-15 | done (9012021, 2026-11-16) |
| HP4 | Password reset / account recovery | 2026-11-16 | done (a04d649, 2026-11-17) |
| HP5 | Session hardening (refresh rotation, no storage token) | 2026-11-17 | done (16a07a6, 2026-11-17) |
| HP6 | Security hygiene + admin runbook | 2026-11-18 | done (657ce13, 2026-11-18) |
| C1 | Checkout UX split: cart → delivery → payment | 2026-11-18 | done (b2808a2, 2026-11-18) |
| F1 | Quote → checkout (agreed price → payment screen) | 2026-11-19 | done (b7730af, 2026-11-19) |
| F2 | Order-scoped messaging (buyer/supplier/transporter) | 2026-11-19 | done (3729916, 2026-11-19) |
| F3 | Payment-after-acceptance timing (optional) | 2026-11-24 | done (4bea579, 2026-11-24) |
| C2 | Product screen buy-now → checkout delivery | 2026-12-06 | done (10d9f0e, 2026-12-06) |
| F2b | Buyer My Orders unread badges (F2 follow-up) | 2026-12-08 | done (bda8001, 2026-12-08) |
| F2c | Dedicated order chat screen (F2 follow-up) | 2026-12-08 | done (0d42593, 2026-12-08) |
| F2d | Chat room restyle + delivery/read ticks (F2 follow-up) | 2026-12-08 | done (978ba2d, 2026-12-08) |
| F2e | Chat header affordances: shop link + dispute entry (F2 follow-up) | 2026-12-08 | done (0d9bb5b, 2026-12-08) |
| F2f | Chat bubbles-only rows + shop storefront modernisation | 2026-12-08 | done (7fbf354, 2820315, 2026-12-08) |
| F2g | Notifications screen + orders footer removal | 2026-12-08 | done (9ed2343, 2026-12-08) |
| F2h | Live checkpoint persistence + buyer order map | 2026-12-09 | done (aa1cbe1, 2026-12-09) |

Update the Status column (`pending` → `in progress` → `done (commit, date)`) as
work proceeds; a phase that stalls goes back to `pending` with a note in §3.
F-phases are product work added 2026-11-14 (plan §6); default order
**F1 → F2 → F3 after HP6** — reorder only by explicit user call.

## 3. Per-checkpoint log

Fill each entry when the phase lands. Template:

```
### HPn — <phase name>
**Status**: pending | in progress | done (<commit>, <date>)
**Shipped**: <what actually changed — schema/API/web, 3-6 bullets>
**Deviations from plan**: <none | what changed and why (cite plan decision)>
**Gates**: api build ✓/✗ · api lint ✓/✗ (notes) · api test <n> (<delta>) ·
  web build ✓/✗ · web lint ✓/✗ · web test <n> (<delta>) · smoke <section> <n> ✓/✗
**Live journey**: <deployed walkthrough evidence — key responses, UI states>
**Residue / follow-ups**: <leftovers, deferred items, known accepted issues>
```

---

### HP1 — Buyer payment-method selection screen
**Status**: done (3ede15d, 2026-11-14)
**Shipped**:
- `web/lib/payment-methods.ts` (new): method registry — `MANUAL_EFT` selectable,
  `PAYFAST`/`OZOW` honest "Coming soon" placeholders; `isSelectablePaymentMethod`
  guard rejects stale/unknown stored ids; `CHECKOUT_PAYMENT_METHOD_KEY` hand-off.
- `web/app/checkout/page.tsx`: "Payment method" card between the address picker
  and the per-supplier order preview; real radio for Manual EFT (default),
  `aria-disabled` tiles for the placeholders; sessionStorage persist on select
  **and** at place-time; success screen echoes `Payment method: Manual EFT`.
- `web/app/orders/[id]/page.tsx`: `checkoutMethod` read from the hand-off in the
  async loader; echo in the Payment section's no-payment branch (once a `Payment`
  row exists, CP11's "Manual EFT · …" line takes over).
- `web/tests/checkout-payment.test.mjs` (new, 4 source-assertion tests).
**Deviations from plan**: none (plan D1 — checkout API body unchanged, no
  migration; only one live method). One implementation bug found & fixed during
  the live journey: the default selection never fires `onChange`, so sessionStorage
  was never written — added a place-time `setItem(CHECKOUT_PAYMENT_METHOD_KEY, paymentMethod)`.
**Gates**: api build ✓ · api lint ✓ · api test 453 (unchanged, no api change) ·
  web build ✓ · web lint ✓ · web test 85 (+4) · smoke not run (no new endpoint;
  checkout API body untouched — smoke section unchanged)
**Live journey**: local dev stack (web :3001 / api :3000). Buyer login →
  `/checkout`: card at `Deliver to → Payment method → Your orders (1)`, radio
  `MANUAL_EFT` checked, 2 `aria-disabled` tiles with "Coming soon" badges; clicking
  both tiles leaves selection `MANUAL_EFT` (verified in DOM). Place order
  `BON-20261114-622918` (Fresh Tomatoes R18) without touching the radio → success
  screen echoes "Payment method: Manual EFT"; sessionStorage holds `MANUAL_EFT`;
  order detail `/orders/fec5d020…` Payment section echoes "Payment method: Manual
  EFT" above the EFT instructions. 0 console errors. Screenshot captured
  (payment card: EFT selected/green, Card + Instant EFT dashed "Coming soon").
**Residue / follow-ups**: PayFast/Ozow remain placeholders until a gateway phase;
  the checkout-time choice is not persisted server-side (per D1) — HP5/gateway
  work may revisit storing it on the order; two local test orders left in the dev
  DB (`BON-20261114-521092`, `BON-20261114-622918`) — acceptable residue, smoke
  not touched.

### HP2 — Admin 2FA (mandatory TOTP) + sign-in alerts
**Status**: done (518cf66, 2026-11-15)
**Shipped**:
- Migration `20261114052359_add_admin_2fa` + regenerated Prisma client:
  `twoFactorSecret/Enabled/EnabledAt/RecoveryCodes` on `User` plus single-use
  pre-auth columns `twoFactorPreAuthHash/Exp` (7 new User columns total).
- `api/src/auth/totp.ts` (new): dependency-free RFC 6238 TOTP — HMAC-SHA1,
  30s, 6 digits, ±1 step drift window, base32 secret gen; pinned by RFC 6238
  test vectors in `totp.spec.ts`.
- Auth service/controller: `POST /auth/2fa/{setup,enable,verify,disable}`
  (10/min each, `two-factor-setup.guard.ts` + 3 DTOs); pre-auth JWT on
  `sha256(JWT_SECRET + ":2fa-preauth")` with `jti`, 5-min TTL, single-use;
  ADMIN login never yields an access token pre-verification; enable issues 10
  recovery codes stored as SHA-256 hashes (single-use); disable accepts a TOTP
  code or a recovery code; `JwtAuthGuard` rejects pre-auth tokens on normal
  routes; `MailService.sendAdminLoginAlert` on every completed admin login.
- `web/app/login/page.tsx`: two-step login — password → 6-digit code with a
  "Use a recovery code instead" toggle → access token, or hand-off to
  `/admin/security` when enrolment is required.
- `web/app/admin/security/page.tsx` (new): enrolment wizard (QR via
  `qrcode.react@4.2.0` + manual key), codes-shown-once gate, ON status card,
  disable with password + code/recovery code, post-disable re-enrolment;
  `AuthGuard` `preAuthHandoff` mode; `saveAuth` clears the pre-auth token;
  Security nav entry.
- `scripts/runtime-smoke.sh` section **T** (T1–T6: enrol, verify, wrong code,
  recovery-code login, disable, re-enrol) + `admin_login`/`admin_totp`
  helpers caching `{secret, recoveryCodes}` in `.runtime-test/` (gitignored);
  `web/tests/admin-two-factor.test.mjs` (new, 7 tests).
**Deviations from plan**: smoke section is **T**, not the plan's N, and runs
before the rate-limit section L; T0 opens with `sleep 61` so the shared login
bucket (15/min per IP) has drained, and T3/T4 assert distinct HTTP statuses
(429 vs 401) instead of just failure. `User` gained 2 more columns than the
plan sketched (the pre-auth hash/exp pair). `AuthGuard` needed a third
`preAuthHandoff` mode for the enrolment hand-off. Three product bugs found &
fixed during the live journey: (1) login branch guard now tests
`"preAuthToken" in data` (the setup reply omits `twoFactorRequired`);
(2) `clearAuth()` before the pre-auth hand-off (a stale buyer token made
AuthGuard bounce enrolment to `/`); (3) `setupRequestRef` memoisation —
StrictMode's dev double-invoke POSTed `/2fa/setup` twice and could desync the
displayed QR from the stored secret (every code would then be rejected); only
the post-disable re-enrol may mint a fresh secret directly. One journey-only
defect (not product): the injected TOTP used `sig[15]` as the truncation
offset — SHA-1 digests are 20 bytes, so the RFC offset byte is the *last*
digest byte (`sig[sig.length-1]`, as `totp.ts` and `admin_totp` both do);
the product code was correct throughout.
**Gates**: api build ✓ · api lint ✓ (4 warnings, 3 pre-existing) · api test
473 (+20: totp vectors + two-factor service/e2e suite) · web build ✓ ·
web lint ✓ · web test 92 (+7) · smoke `runtime-smoke.sh` exit 0, **21 flows**
(section T green, rate-limit intact after it)
**Live journey**: local dev stack (web :3001 / api :3000). Admin login →
enrolment wizard (exactly **1** `POST /2fa/setup` 201; DB secret verified
byte-identical to the displayed key) → TOTP enable **201** with in-page RFC
vector self-check passing → recovery-codes view (10 codes, shown once) →
tick → Continue → **"Two-factor authentication is ON"** → sign out → password
→ **2-step** code screen → recovery-code toggle (both directions) → fresh
TOTP **201** with access token → `/admin` dashboard. Screenshots shown for
every state; **0 console errors**. Sign-in alert email captured at
`.e2e/admin-login-alert.txt`. Recovery-codes state reconciled to
`.runtime-test/admin-2fa-state.json` (all 10 hashes verified against the DB).
**Residue / follow-ups**: Render/deployed-stack walkthrough for HP2 still
owed (HP1 note: re-check Render on HP2+); the seed admin is enrolled in the
dev DB — next smoke run consumes 1 of the 10 cached recovery codes (T6
asserts ≥9 remain); login rate-limit bucket stays shared per IP (accepted);
`.e2e/` + `.runtime-test/` artifacts stay gitignored.

### HP3 — Step-up confirmation + admin audit trail
**Status**: done (9012021, 2026-11-16)
**Shipped**: `AdminAuditLog` (+ migration `20261115170841_add_admin_audit_log`,
regenerated client committed) written in the **same transaction** as each
guarded mutation via `AdminAuditService.guarded`; `POST /auth/step-up`
(password-verified, 10/min, 5-min TTL, secret derived
`sha256(JWT_SECRET+":step-up")`, deliberately **not** single-use) with
`StepUpGuard` on **17** admin mutation routes (failures **403** +
`code:"STEP_UP_REQUIRED"`); `admin/verification/*` excluded (own trail per
plan D3). Read side: `GET /admin/audit` (actor/action filters, response also
returns the distinct `actions` list). Web: shared `StepUpProvider` mounted in
`/admin/layout.tsx` (inside AuthGuard, above AdminShell) — on 403+STEP_UP_REQUIRED
it silently retries with an in-memory token (ref only, expires 30s early) or
opens the password dialog (401/429 messages stay in the dialog; cancel returns
the original 403); token never persisted (test enforces no localStorage /
sessionStorage access); concurrent prompts share one waiter. **15** mutation
wraps across 7 pages (users 4, suppliers 1, transporters 1, categories 2,
banners 3, notifications 1, promotions 3); reads stay plain `fetch`;
security/verification/disputes/applications pages stay unwrapped (asserted).
New `/admin` nav entry **Audit** (`HistoryIcon`).
**Deviations from plan**: smoke section is **U**, not the plan's O — O1/8–O8/8
already belongs to CP16a's media flow (same N→T precedent as HP2); label
renames applied (`[O1/5..O5/5]→[U1/5..U5/5]`, `O_*→U_*`, `o-*.json→u-*.json`)
and the deviation is noted in the section comment. Guard failures are **403**
(not the plan's 428 — 428 Precondition Required is not a code the fetch layer
maps cleanly; 403 + machine `code` keeps the client check one branch). Extra
`[createdAt]` index on `AdminAuditLog` (feed sorts by time). `admin_step_up()`
smoke helper file-caches the token at `$LOG_DIR/admin-step-up.json` (refresh on
mtime > 4 min) — all 21 existing guarded mutation call sites now send
`-H "X-Step-Up: …"` (only `admin/verification/*` intentionally lack it).
Journey-only defect found & fixed in the live journey (web): after a failed
password the provider did `await requestPassword(message)` *and* the loop top
awaited a fresh waiter — the discarded await swallowed the next submitted
password and wedged the dialog at "Confirming..." forever (no POST ever left).
Fix: the error re-prompt is **not** awaited (the loop top awaits the same
waiter); the test now asserts `(?<!await )requestPassword\(message\);` +
`doesNotMatch(/await requestPassword\(message\)/)` so the regression cannot
return.
**Gates**: api build ✓ · api lint ✓ (4 pre-existing mail warnings) · api test
493 (+20: step-up service/guard specs + audit `guarded`/list service specs) ·
web build ✓ · web lint ✓ (1 pre-existing warning) · web test **100** (+8
`admin-step-up.test.mjs`: handshake contract, no-storage, throttle messages,
layout mount order, exact per-page wrap counts, exclusions, nav entry, audit
page) · smoke `runtime-smoke.sh` exit 0, section **U green U1/5–U5/5** (wrong
password 401 · missing header 403 STEP_UP_REQUIRED with no side effect ·
forged+expired rejected · valid step-up creates banner · `/admin/audit?action=BANNER_CREATE`
row with actor/target/metadata + filter · feed newest-first · token reuse ·
patch+delete under same step-up · `BANNER_DELETE` survives cleanup) with all
21 header edits green across A/P/NEAR/T/L/M.
**Live journey**: local dev stack (web :3001, api :3000 with mail capture).
Throwaway `hp3_journey_admin` (own constant password, never the `.env` seed
password) registered+verified via capture-file bridge → promoted ADMIN in DB →
login → mandatory enrolment (QR secret read from DOM, TOTP computed
client-side, **Enable 2FA** → recovery codes shown once → tick → Continue) →
`/admin/users` → Promote journey buyer to supplier → page confirm → **step-up
dialog** appeared (403 handshake) → wrong password → **"That password is not
correct."** stays in the dialog (screenshot) → correct password → dialog
closed → buyer row now **SUPPLIER** with profile "Journey Buyer Agri"
(network: two 401s → `POST /auth/step-up` **201** → replay succeeded) →
`/admin/audit` showed **USER PROMOTE SUPPLIER** row (actor
hp3_journey_admin, `16 Nov 2026, 06:02`, target `USER · 39949f6a…`, metadata
`to: SUPPLIER · from: BUYER`) → action filter narrowed to promote rows only
(banner rows dropped). **0 console errors** on the audit page. Screenshots
shown for 2FA enrolment + step-up dialog; remaining states DOM-verified (user
elected to skip captures when the desktop window was hidden).
**Residue / follow-ups**: journey fixture accounts + supplier profile deleted
after the journey (`AdminAuditLog.actor` cascade verified — 0 orphan rows),
capture files removed, dev servers stopped; HP3 Render/deployed-stack
walkthrough still owed with HP2's (HP1 note); headless capture dropped the
dialog's `backdrop-filter` layer, so the journey harness injected
`backdrop-filter: none` at runtime for the modal screenshots — product code
unchanged.

### HP4 — Password reset / account recovery
**Status**: done (a04d649, 2026-11-17)
**Shipped**: `PasswordResetToken` (+ migration `20261117061407_add_password_reset_token`,
regenerated client committed) — only the **SHA-256 hash** of the token is
persisted, 30-minute TTL, single-use. `POST /auth/forgot-password` always
answers **202** with one fixed body for known, unknown, unverified and
mail-failing addresses (SMTP errors are logged, never surfaced — a 500 only
for registered addresses would be a live enumeration oracle), budgeted
**5/min**; mints a link only for existing accounts and burns any outstanding
older link first. `POST /auth/reset-password` `{token, password}` →
**bcrypt 12** + token `usedAt` in **one `$transaction`**; unknown / expired /
reused links share one generic `BadRequestException` (400); `status` and
`emailVerifiedAt` are untouched, so a reset can never un-suspend an account or
verify an email (the SUSPENDED login gate keeps holding). Refresh-token revoke
deliberately **skipped with a comment** pointing at HP5 (plan's own escape
clause — no refresh tokens exist yet). DTO `Length(64)` rejects junk tokens
before the lookup. Mail: `sendPasswordResetEmail` with its own
`E2E_RESET_CAPTURE_FILE` bridge (pattern of the verification/OTP/dispute
mails). Web: `/forgot-password` (one field, repeats the API's generic
sentence verbatim; 429 → wait message; "Use a different email" resets the
form), `/reset-password` (token read from the link's query string inside
`Suspense` like `/verify-email`, password + confirm matching register's
`MinLength(8)` rules, client-side mismatch check, **passwords cleared from
state the moment the API accepts them**, dead link → "Request a new reset
link" state, success → sign-in CTA), "Forgot password?" link on `/login`'s
password step only (not the 2FA code step).
**Deviations from plan**: smoke section is **W**, not the plan's P — P1/4–P4/4
plus PICKS/NEAR already own P (same collision precedent as N→T, O→U); Q stays
reserved for HP5. Design note: forgot-password mints links for accounts in
**any** status (response identical either way, and reset never touches
`status`), so recovery is possible without weakening the login gates — recorded
here because the plan only specified the "reset must not bypass SUSPENDED"
half.
**Gates**: api build ✓ · api lint ✓ (4 pre-existing mail warnings, no new
ones) · api test **501** (+8: no-enumeration/generic-error/hash-swap/token-burn
unit specs + forgot 5-min and reset 10-min throttle pins) · web build ✓ (both
routes prerendered) · web lint ✓ (0 errors; 1 pre-existing warning + 16
warnings from the uncommitted `web/android/` Capacitor build output — flat-config
ESLint does not read `.eslintignore`, so `android/` gets linted; not HP4's
doing, left to the owner) · web test **105** (+5 `password-reset.test.mjs`:
generic answer verbatim, token only in URL+body with no storage access,
register-matching rules + clear-on-success, dead-link/missing-token states,
login link placement) · smoke `runtime-smoke.sh` exit 0, section **W green
W1/8–W8/8** (dedicated account → hash recorded → 202 + captured link →
unknown address returns byte-identical message with **no link minted** →
429 on request 6 of 5/min → hash swapped + all token rows burned → old
password 401 / new password 201 → replay + unknown token share one generic
400) with the rest of the suite (U, L, mobile) still green.
**Live journey**: local dev stack (web :3001, api :3000, mail capture bridged
to `$TMPDIR`). Throwaway `hp4_journey_*` buyer registered + verified via the
capture bridge → `/login` → **"Forgot password?"** link → forgot form →
submitted an **unknown address** first: identical generic confirmation
(screenshot) and the capture file confirmed **no link minted** → real address:
same confirmation, link captured → opened `/reset-password?token=…` as the
email would → mismatched passwords → **"Passwords do not match"** stays in the
form (screenshot) → valid pair → **"Password updated."** (network:
`POST /api/auth/reset-password`) → replayed the same link → **"This reset
link is invalid or has expired"** + Request a new reset link (screenshot) →
old password → **"Invalid email or password"** → new password → landed on the
marketplace logged in. Console: **0 error-level messages on the final
document**; the only error-level line during the whole journey was Chromium's
automatic `Failed to load resource … 400` for the deliberately rejected
replay — a completed expected response, not a JS error.
**Residue / follow-ups**: journey account deleted after the run
(`PasswordResetToken` cascade verified 1 → 0), `$TMPDIR` capture files
removed, dev servers stopped; Render/deployed-stack walkthrough still owed
with HP2's/HP3's (HP1 note). Tooling note for future journeys: `browser.fill`
appends instead of replacing when the target React-controlled input is
already non-empty — reload the page and fill each field once from empty.

### HP5 — Session hardening (refresh rotation, no storage token)
**Status**: done (16a07a6, 2026-11-17)
**Shipped**:
- **API**: `RefreshToken` model (`tokenHash @unique`, `userId`, `expiresAt`,
  `revokedAt?`, `replacedByHash?`, `@@index([userId])`) + migration
  `20261117083909_add_refresh_token` (applied, generated client committed).
  New helpers `auth/refresh-cookie.ts` (HttpOnly; SameSite=Lax; Secure;
  Path=/api/auth cookie, `Max-Age` only when remembered, clear on logout) and
  `auth/token-ttl.ts` (`accessTtlSeconds()`, default 900s, env
  `ACCESS_TOKEN_TTL_SECONDS`); `JwtModule` signs with it.
- **API**: `POST /auth/refresh` rotates atomically (`updateMany` count check
  marks the used row revoked + `replacedByHash` chain); a **replayed** cookie
  walks the `replacedByHash` chain and revokes the whole family → 401
  (theft response kills the current leaf too). Expired/inactive/unverified
  sessions are revoked then 401. `POST /auth/logout` is idempotent
  `{ok:true}` + clears the cookie. Login/verify-2fa/enable-2fa return the
  cookie via `@Res({passthrough:true})` and `withRefreshCookie` strips it from
  the JSON body (shape unchanged). Remember-me is derived from the row
  (`expiresAt - createdAt` ≈ 30d → persistent cookie, else 12h session
  cookie) — no schema column, per plan. `reset-password` revokes all of the
  user's refresh rows **in the same `$transaction`** (replacing HP4's
  HP5-pointing comment). `main.ts` CORS is a deduped
  `CORS_ORIGIN ∪ WEB_BASE_URL` allowlist with `credentials: true` (both envs
  verified single-origin, no trailing slash — shape only, values not printed).
- **Web**: `lib/auth.ts` rewritten — access token lives in a module variable
  only; `saveAuth`/`getAccessToken` keep their signatures and purge any
  legacy storage token (adopt-once cutover); `bonagri_remember_me` stays as a
  non-secret session hint. `clearAuth` fires `POST /auth/logout`
  (credentials include) only when a session existed. `ensureSession()` is a
  single-flight cookie refresh; `window.fetch` is patched once (HMR-safe via
  `__bonagriHp5`) to refresh + replay exactly once on 401, with a
  `NO_REFRESH_PATHS` deny-list (login/refresh/logout/register/forgot/reset/
  resend/verify-email/2fa*/step-up) so legitimate auth 401s pass through.
  Module-load kicks `void ensureSession()`; `fetchCurrentUser` restores first
  (guest short-circuit spends no request).
- **Web wiring**: login + 2fa/verify + enrolment fetches gained
  `credentials: "include"` + `rememberMe` bodies; `product-rail` picks guard
  now `await ensureSession()` (guest still renders empty without a doomed 401).
- **Tests**: new `api/src/auth/auth.refresh.spec.ts` (11: rotation,
  family-revoke on replay, expiry, logout idempotency, login cookie attrs,
  attribute pinning), `auth.service.spec` reset-revokes case,
  `two-factor.spec` refreshToken mock; new `web/tests/session-refresh.test.mjs`
  (7 contract tests: memory-only token, single-flight refresh, deny-list,
  dead-cookie clear, logout-with-hadSession, hard-reload restore, credentials
  wiring). `jest.setTimeout(15_000)` added to `auth.service.spec` (bcrypt
  cost-12 reset tests flaked under extreme machine load; assertions unchanged).
- **Smoke section Q** (after L, before M — L3's `sleep 65` resets the login
  bucket so Q's two logins fit; CP13 comment updated): cookie attrs + JWT
  TTL=900s decode, rotation, replay→family revoked (live leaf dies), logout
  `Max-Age=0` + dead cookie, cookie-only 401s.
**Deviations from plan**: remember-me persistence derived from row
`expiresAt - createdAt` instead of a dedicated column (plan §G5 schema
allows it; keeps the migration minimal); access TTL configurable via env
(default 900s) rather than hardcoded.
**Gates**: api build ✓, api test **513/513** ✓, api lint ✓ (4 pre-existing
mail warnings), web build ✓, web test **112/112** ✓, web lint ✓ (0 errors,
17 warnings = HP4 baseline: 1 pre-existing + 16 from uncommitted
`web/android/`), full `runtime-smoke.sh` **exit 0** (Q1/5–Q5/5 green, W/L/M
still green, 0 `❌`).
**Live journey**: browser journey on dev stack (`ACCESS_TOKEN_TTL_SECONDS=5`
simulates 15-min expiry) with the seeded buyer — fresh login leaves
`localStorage`/`sessionStorage` token **null** and `document.cookie` empty
(HttpOnly invisible); hard reload restores the session
(`POST /auth/refresh` 200 → `/auth/me` 200, header shows the buyer); silent
refresh on expiry shows the exact chain `401 → POST /auth/refresh 200
(+53ms) → replayed GET /auth/me 200 (+100ms)`; logout → `POST /auth/logout`
200 + cookie-clearing `Set-Cookie`, then a page-JS refresh probe answers
**401** (revoked server-side) with storage fully cleared. Console: **0
JS/uncaught errors**; the only 2 error-level lines are the deliberate 401
resource entries created for the proof above.
**Residue / follow-ups**: screenshot skipped (desktop window not visible to
the tool); journey tab closed, both dev servers stopped (3000/3001 free),
`$TMPDIR` smoke log removed, journey used the seeded buyer (no DB rows to
delete). Render/deployed-stack walkthrough still owed with HP2–HP4's. Tool
quirks for future journeys: `browser.click` hits `UnknownVizError`/60s
timeouts — drive real handlers via in-page `btn.click()` in `evaluate`;
`browser.evaluate` takes `script`; `browser.wait` supports only
`load|text|textGone`; the Code Mode runtime has no `setTimeout` (wait via
separate calls); background shells need
`export PATH="/usr/local/bin:$PATH"` (missing PATH → smoke exit 127).

### HP6 — Security hygiene + admin runbook
**Status**: done (657ce13, 2026-11-18)
**Shipped**:
- **API**: `src/security.ts` — `resolveCorsOrigins` (deduped `CORS_ORIGIN ∪
  WEB_BASE_URL`, no trailing slash) + `applySecurity(app)` (helmet v8 + CORS),
  called from `main.ts` right after trust-proxy so unit/e2e tests assert the
  exact wiring production serves (e2e boots AppModule without `main.ts`).
  Helmet: JSON-only CSP (`useDefaults:false` → `script-src 'none'`,
  `object-src 'none'`, `base-uri 'none'`), `crossOriginResourcePolicy:
  cross-origin`, HSTS `max-age=15552000` (host-only), `xFrameOptions:
  {action:"deny"}`; X-Powered-By stripped by helmet's **default** (the
  `xPoweredBy:false` option disables removal — investigated, not used).
- **Web**: `next.config.ts` `headers()` on `/:path*` — enforcing
  `Content-Security-Policy` (started report-only per plan, flipped after
  pass A), HSTS `max-age=15552000; includeSubDomains`, `X-Frame-Options:
  DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy:
  strict-origin-when-cross-origin`, `Permissions-Policy:
  geolocation=(self), camera=(), microphone=(), payment=()`. CSP pins:
  `img-src` cloudinary + OSM tiles + `blob:` + broad `https:` (see
  deviations), `connect-src` API origin + `api.cloudinary.com` +
  `nominatim.openstreetmap.org` + `router.project-osrm.org`, `script-src
  'self' 'unsafe-inline'` in production.
- **Tests**: `api/src/security.spec.ts` (8 — exact header set incl. the
  pinned HSTS value, allowlist echo + credentials, foreign GET/preflight
  show **no** `Access-Control-Allow-Origin`, allowlisted preflight passes)
  and `web/tests/security-headers.test.mjs` (5 — imports `next.config.ts`
  directly with `NODE_ENV=production` + pinned
  `NEXT_PUBLIC_API_BASE_URL`, so it pins the policy `next build` ships:
  exact header keys, enforcing-CSP, per-directive origin pins, no
  `unsafe-eval`).
- **Docs**: `docs/ADMIN_ONBOARDING.md` — env-gated seed gates, mandatory
  2FA enrolment, 10 single-use recovery codes (usable at `2fa/verify` and
  admin-only `2fa/disable`), 30-min password reset that revokes refresh
  sessions, the env-gated DB reset ladder for "both TOTP device and codes
  lost" (`ADMIN_2FA_RESET_APPROVED=yes`, SELECT-first, psql with `DB_URL`
  read from `.env` and never echoed; production refuses the seed, so the
  SQL path is the production path), the 17-action audit list + weekly
  review cadence, and a sign-off checklist.
- **Smoke section X** (after mobile M, before cleanup): X1 web headers
  (enforcing CSP asserted, report-only rejected, pinned HSTS), X2 API
  helmet headers with X-Powered-By gone, X3 CORS echo of `$WEB_URL` with
  credentials, X4 foreign-origin rejection for simple + preflight (asserts
  **ACAO absence only** — the `cors` package still sends
  `Access-Control-Allow-Credentials`/`allow-headers` for disallowed
  origins), X5 health answers 15/15 rapid requests unthrottled.
- **Smoke sleep guard**: the script now re-execs itself under
  `caffeinate -is` (no-op without the command). Two runs died in macOS
  deep sleep mid-suite — the pause blew past HP5's 15-minute access token
  between two adjacent curls and surfaced as a false 401 at step 11b.
**Deviations from plan**:
- CSP is enforcing (plan: "start report-only, tighten after a browser
  pass" — that sequence was executed: pass A report-only → flipped → pass
  B enforcing, both green).
- `script-src` carries `'unsafe-eval'` **in dev only**: pass B caught
  React's development build calling `eval()` under enforcement; the
  production branch stays `'self' 'unsafe-inline'`.
- `img-src` keeps a broad `https:` allowance because the promotion form
  accepts a *pasted* external image URL (documented in the config comment)
  — pinning alone would break that field.
- helmet v8 chosen for the API (plan: "helmet if not double-handled by the
  proxy — investigate first"): API and web each serve their own headers on
  their own origin, no proxy double-handling.
**Gates**: api build ✓, **521/521** ✓, lint ✓ (4 pre-existing `mail`
warnings); web build ✓, **117/117** ✓, lint ✓ (0 errors, 17 baseline
warnings); full `scripts/runtime-smoke.sh` **exit 0** with section X green.
**Live journey**: pass A (report-only) — marketplace images (external
unsplash, 0 broken) with 0 violations, login 201 → `/auth/me` 200, cart →
checkout → order `BON-20261118-293637` (Manual EFT, PENDING), invoice page
renders with its Print button, 0 JS errors; pass B (enforcing, hard
reload) — invoice + full checkout render (PAYMENT METHOD region, SUMMARY,
YOUR ORDERS, Place button, images), **0 console errors, 0 CSP
violations**; every console 401 accounted for as the HP5 refresh chain
(401 → refresh 200 → replayed 200).
**Residue / follow-ups**:
- nonce-based CSP would remove `'unsafe-inline'` from `script-src` (needs
  Next middleware) — recorded, not in scope.
- `img-src https:` broadening (above) — tighten if the promotion form
  moves to upload-only.
- Render/deployed-stack walkthrough still owed (carried from HP2–HP4).
- Screenshot capture blocked ("needs a visible desktop window") — same
  quirk as HP5; results shown via DOM/console assertions instead.

### C1 — Checkout UX split: cart → delivery → payment
**Status**: done (b2808a2, 2026-11-18)
**Shipped**:
- **New `/checkout/delivery` page** (`web/app/checkout/delivery/page.tsx`):
  owns the whole WHERE concern — address radio select (3 seeded addresses),
  the map pin sheet (`LocationPicker` → `PATCH /api/addresses/:id {lat,lng}`,
  badge flips to "Location confirmed"), and the optional delivery-instructions
  textarea (`#delivery-notes`). Guards: empty cart bounces to a "Your cart is
  empty" card with a Back-to-cart link; pin status stays **informational**
  (never blocks the flow — the API's `NEEDS LOCATION CONFIRMATION` gate is
  not re-imposed); deep links with no draft fall back to the default address.
- **Shared stepper** (`web/components/checkout/stepper.tsx`): Cart →
  Delivery → Payment on all three screens; completed steps are links
  (step back to edit), current step carries `aria-current="step"`, future
  steps are inert.
- **Draft hand-off** (`web/lib/checkout-draft.ts`): `CHECKOUT_NOTES_KEY` +
  new `CHECKOUT_ADDRESS_KEY` in sessionStorage with read/write/clear
  helpers (SSR-guarded); `clearCheckoutDraft()` runs after successful
  placement. The `CHECKOUT_NOTES_KEY` constant moved out of cart-screen into
  this module.
- **Cart screen slimmed** (`components/mobile/cart-screen.tsx`, −196 lines):
  line items + BILL DETAILS only; Deliver-to block, notes textarea, pin
  sheet, `LocationPicker`/`authHeaders` imports and the `addresses` prop are
  gone; CTA is now *Continue to delivery* → `/checkout/delivery`; stepper
  added. Shell (`home-shell.tsx`) drops the matching props and the orphaned
  `refreshAddresses()`; the cart drawer's `onCheckout` also routes to the
  delivery step.
- **Checkout slimmed** (`app/checkout/page.tsx`): address radios and the
  notes textarea are replaced by a **read-only** DELIVER TO summary (label,
  recipient, pin badge) with a *Change* link → `/checkout/delivery`; HP1
  payment card + YOUR ORDERS + SUMMARY untouched; back-fallback is now
  `/checkout/delivery`; `placeOrders` reads the notes draft at call time and
  clears both drafts after success. **API body unchanged**
  (`{deliveryAddressId, notes}`).
- **Tests**: new `web/tests/checkout-flow.test.mjs` (5 — per-screen
  ownership, draft write/read/clear wiring, stepper registry, both entry
  points start at delivery); `cart-drawer.test.mjs` updated (2 pins asserted
  the old `router.push("/checkout")` routes → now assert the delivery-step
  entry, with C1 context in comments); HP1 `checkout-payment.test.mjs`
  unchanged and still green (the delivery *echo* keeps the `Deliver to`
  heading before the payment card).
- **Smoke**: section I4 now asserts **both** `/checkout` and
  `/checkout/delivery` return 200; plus a Q2 race fix (see deviations).
**Deviations from plan**:
- Plan's guard wording ("delivery step requires a confirmed location where
  the API requires one") was interpreted as: keep today's informational
  badge, **do not** hard-block — the existing checkout never blocked on the
  pin either (badge-only), so C1 preserves behaviour rather than tightening
  it.
- Product-detail quick-order flow (`handleStartOrder` in home-shell) still
  posts straight to `/api/orders` with its own address prompt — out of C1
  scope (separate surface from the cart→delivery→checkout split).
  **Closed by C2 (2026-12-06)**: routed through the split, panel removed.
- Deep-link fallback: `/checkout` with no draft picks the default address
  (recorded in the load effect) instead of emptying the summary.
- **Smoke Q2 race fix** (pre-existing HP5 flake, exposed by a fast run):
  login and refresh landing in the same wall-clock second made the
  second-granularity `iat` JWTs byte-identical → false "did not mint a
  fresh access token". Added a documented `sleep 1` before the Q2 refresh;
  `floor(t+1) ≠ floor(t)` makes the inequality deterministic. (The earlier
  `ACCESS_TOKEN_TTL_SECONDS` stretch idea remains rejected — section Q pins
  900s.)
**Gates**: api build ✓, **521/521** ✓, lint ✓ (4 pre-existing mail
warnings); web build ✓ (route `/checkout/delivery` present), **122/122**
✓ (5 new checkout-flow + 2 updated cart-drawer pins), lint ✓ (0 errors, 17
baseline warnings); full `scripts/runtime-smoke.sh` **exit 0** (I4 checks
both routes; Q1–Q5 green after the race fix; 0 failures).
**Live journey** (local dev, 0 JS/uncaught console errors throughout):
login 201 → `/cart` shows stepper `1 CART | 2 DELIVERY | 3 PAYMENT`, items +
BILL DETAILS only, no delivery UI, CTA *Continue to delivery* →
`/checkout/delivery` (3 address radios, delivery-location section,
`#delivery-notes`, no payment UI) → typed instructions → `/checkout` (step 3
PAYMENT; headings DELIVER TO → PAYMENT METHOD → YOUR ORDERS (1) → SUMMARY;
*Change* → `/checkout/delivery`; 0 textareas, 0 address radios; both drafts
in sessionStorage) → Change round-trip restored address **and** notes →
placed order **BON-20261118-125811** (Manual EFT echo, PENDING) → drafts
cleared → notes verified **server-side** via `GET /api/orders`
(`'Gate 4 — leave at the packhouse, call on arrival'`) → empty-cart guard on
`/checkout/delivery` (stepper still visible, Back-to-cart link) → 4×401s
all accounted as the HP5 refresh chain (refresh 200 → replayed 200) → HP6
headers re-verified on the new route (enforcing CSP, XFO DENY, nosniff,
Referrer-Policy, Permissions-Policy, HSTS `max-age=15552000;
includeSubDomains`, 0 report-only).
**Residue / follow-ups**:
- Screenshot capture blocked ("needs a visible desktop window") — same
  quirk as HP5/HP6; journey evidenced via DOM/console assertions.
- Render/deployed-stack walkthrough still owed (carried from HP2–HP4).
- ~~Consider routing the product-detail quick-order flow through the split~~
  — **done as C2 (2026-12-06)**.

### F1 — Quote → checkout (agreed price → payment screen)
**Status**: done (b7730af, 2026-11-19)
**Shipped**:
- **Schema**: migration `20261118223000_add_quote_product_and_order_link` —
  `RequestResponse.productId` (FK → Product, nullable so legacy quotes keep
  working) and `orderId` (FK → Order, `SET NULL`, unique index); regenerated
  Prisma client committed under `api/src/generated/prisma/`.
- **API quote creation** (`requests.service.ts respond()`): a supplier's
  response must now be backed by their **own ACTIVE product** — `productId`
  required on the DTO (`@IsUUID()`), ownership + status validated server-side;
  the public `product` relation (name/unit/price) is returned with each quote.
- **API conversion**: new `POST /api/product-requests/responses/:id/checkout
  {deliveryAddressId, notes}` — `@UseGuards(JwtAuthGuard, RolesGuard)` +
  `@Roles("BUYER")`; ACCEPTED-only; creates **one** order at `quotedPrice` ×
  `request.quantity` with `deliveryFee = 0`, reserves inventory, and claims
  the quote race-safely via guarded `updateMany where orderId: null` (double
  convert → 409); returns `{orderCount, orders[]}`. Legacy null-`productId`
  quotes → 409 (cannot be converted).
- **Web**: `lib/checkout-draft.ts` gained quote-draft helpers (sessionStorage
  `bonagri_checkout_quote`, cleared by cart entry points); `/requests` shows a
  *Proceed to checkout* CTA on ACCEPTED product-backed quotes plus a terminal
  *Ordered* chip once claimed; `/supplier/demand` respond form gained the
  product picker and *My responses* shows an *ORDER PLACED* chip;
  `/checkout/delivery` and `/checkout` render quote branches ("charged at the
  agreed quote price, not the catalog price", `25 kg × R7,25 (agreed price)`).
- **Tests**: new `web/tests/quote-checkout.test.mjs` (6) + 1 allowlist entry
  in `supplier-dashboard.test.mjs`; new smoke section **Y** (7 steps) and 4
  existing H-section respond bodies patched with the now-required `productId`.
**Deviations from plan**:
- **Ownership-before-preconditions ordering** in `checkoutResponse()`:
  quote ownership is checked **first** (flat 404 "Quote not found") before the
  phone/address gates, so a stranger never learns whether the quote exists or
  which precondition failed — the section spec pins foreign quote → 404 even
  with `phoneVerifiedAt: null`.
- Smoke section letter **Y** (A–X already taken), placed right after CP17
  (the buyer must be phone-verified by then) and before the CART section.
- The smoke script starts/stops the dev servers itself and refuses to run if
  :3000/:3001 are already serving ("stop that server before running the
  smoke") — kill dev servers before launching it.
**Gates**: api build ✓, **531/531** ✓ (+10), lint ✓ (4 pre-existing mail
warnings); web build ✓, **128/128** ✓ (+6 quote-checkout, +1 allowlist pin),
lint ✓ (0 errors, 17 baseline warnings); full `scripts/runtime-smoke.sh`
**exit 0** — section **Y green Y1/7–Y7/7** (agreed price 9.75 × 40 = R390
with fee 0; double-convert 409; unaccepted 409; foreign flat-404; supplier
403 / anon 401), all pre-existing sections green.
**Live journey** (local dev, 0 JS/uncaught console errors; every 401 accounted
as the HP5 refresh chain — 2× `POST /auth/refresh` 200 → all replays 200):
buyer posted demand "Journey Quote Demand" (25 kg → Tzaneen) → supplier
responded through the product picker (Fresh Tomatoes, **R7.25/kg**) → buyer
*Accept* → **ACCEPTED** + *Proceed to checkout* (draft: response
`4275e332…`, 25 kg @ 7.25) → `/checkout/delivery` shows "YOUR QUOTE ORDER …
Total: R 181,25 — charged at the agreed quote price, not the catalog price"
→ `/checkout` shows "25 kg × R7,25 (agreed price) R181.25" → placed
**BON-20261119-125105, R181.25, Manual EFT** (catalog price would be R450) →
server-side verified via psql: order PENDING, subtotal 181.25, deliveryFee
0.00, unit 7.25 × 25, response ACCEPTED with `orderId` claimed → `PATCH`
accept 200, conversion `POST …/checkout` **201** → buyer card shows the
terminal **Ordered** chip (no Proceed CTA); supplier *My responses* shows
**Fresh Tomatoes + ORDER PLACED**.
**Residue / follow-ups**:
- Pre-existing cosmetic (surfaced during this journey, present before F1):
  the buyer `/requests` badge `View responses (N)` always renders **(0)**
  because `getMine()` never returns `_count` (the public `listOpen` does).
  Small API fix + test when picked up.
- Screenshot capture blocked ("needs a visible desktop window") — carried
  from HP5/HP6; journey evidenced via DOM/console/network assertions.
- Render/deployed-stack walkthrough still owed (carried from HP2–HP4).
- Nonce CSP + `img-src` tightening carried from HP6; product-detail
  quick-order flow still outside the cart/quote checkout split (C1 note) —
  **closed by C2 (2026-12-06)**.

### F2 — Order-scoped messaging (buyer/supplier/transporter)
**Status**: done (3729916, 2026-11-19)
**Shipped**:
- **Schema**: migration `20261119085503_add_order_messages` — `OrderMessage`
  (one thread per order: `orderId` FK, `senderId`, `body` text, `createdAt`)
  and `OrderThreadRead` (per-participant read cursor, unique on
  `orderId`+`userId`); regenerated Prisma client committed under
  `api/src/generated/prisma/`.
- **API** (`api/src/messages/`, `MessagesModule` in `app.module.ts`): the
  participant matrix mirrors order detail — buyer, owning supplier and the
  assigned transporter get a writable thread (transporter only once its job is
  claimed), admin gets read-only (`readOnly: true`); everyone else gets the
  flat **404 "Order not found"** (no existence leak). Routes:
  `GET/POST /api/orders/:orderId/messages`, `POST …/messages/read`
  (cursor upsert → `@HttpCode(200)`), `GET /api/messages/unread` (bulk badge
  feed: `{counts: {orderId: n}}`, admin always `{}`). Rate limits: sends
  30/min, reads 60/min, bulk 30/min (per-route `@Throttle`, CP13 base bucket
  underneath).
- **Notifications**: `notifications.service.ts onOrderMessage()` — a new
  message pings the *other* participants as in-app rows only (no email).
- **Web**: `components/messages/order-thread.tsx` (polling thread composer,
  4s refetch while open, auto mark-read on view) +
  `components/messages/use-message-unreads.ts` (30s bulk-unread hook with
  badge counts); mounted on the buyer order detail (`/orders/[id]`), the
  supplier order cards (`/supplier/orders`, "Messages N" button) and the
  transporter detail sheet (`/transport`, "Messages N").
- **Tests**: new `web/tests/order-messaging.test.mjs` (7) + new API unit spec
  `messages.service.spec.ts` (participant matrix, foreign 404, admin
  read-only, unread cursor semantics) and smoke section **Z** (8 steps).
**Deviations from plan**:
- `ParseUUIDPipe` on `:orderId` params (house style; malformed ids 400 before
  the service).
- No pre-order inquiry room — messaging exists only for placed orders (plan's
  MVP scope; product-detail chat stays out).
- Message ping = in-app notification rows only; no email digest (plan MVP).
- Smoke section **Z** placed after M (transport flow) and before CP15a, so the
  buyer/supplier/transporter accounts behind `$ACCESS_TOKEN`/`$SUPPLIER_TOKEN`/
  `$M_TOKEN` still hold their roles (A2 re-roles the buyer later) — buyer +
  supplier tokens are re-minted in Z1 for the 15-minute TTL, admin via
  `admin_login` in Z6, foreign buyer re-logins in Z5.
- `POST …/messages/read` returns **200** (`@HttpCode(HttpStatus.OK)`) —
  action-POST, not a creation; house style (auth.controller).
- Z8 bursts **32** sends (not 30) so the 429 cannot depend on earlier sends
  still sitting inside their window.
**Gates**: api build ✓, **549/549** ✓ (+18), lint ✓ (4 pre-existing mail
warnings); web build ✓, **135/135** ✓ (+7 order-messaging), lint ✓ (0 errors,
17 baseline warnings); full `scripts/runtime-smoke.sh` **exit 0** — section
**Z green Z1/8–Z8/8** (buyer↔supplier exchange + unread/mark-read; transporter
joins during OUT_FOR_DELIVERY; foreign 404 with no-leak + no-write checks and
anon 401; admin GET 200 `readOnly:true` + POST 403; bulk unread buyer counts
/ admin `"counts":{}`; 32-send burst 429s while reads stay 200), all
pre-existing sections green.
**Live journey** (local dev, 0 uncaught JS errors across 3 tabs; every 401
accounted as the HP5 refresh chain — buyer tab 2× on order fetch and supplier
tab 1× on messages GET, all recovered and polling continued):
order `0d0b15ee-d9cc-4cbb-a173-ffad315ebf4d` / **BON-20261119-652267**
(OUT_FOR_DELIVERY, picked-up, transporter claimed) — buyer sent "Browser
journey: can you confirm the delivery window?" (POST 201, GET polling 200 /
OPTIONS 204, zero 4xx in message traffic) → supplier's card badge showed
**Messages 1**, replied from the thread → reply arrived on the buyer tab via
4s polling **without refresh**, display names resolving to business names
(BonAgri Farm / Mosa Hauliers / E2E Buyer) → transporter detail sheet badge
**Messages 4**, driver posted from the sheet → buyer received it → staged
supplier follow-up showed `unreadCount 1` → opening the thread dropped it to
**0** and the supplier's bulk feed dropped the order afterward (mark-read
cycle proven live).
**Residue / follow-ups**:
- Screenshot capture blocked ("needs a visible desktop window") — carried
  from HP5/HP6/F1; journey evidenced via DOM/console/network assertions.
- HP5 one-session-per-browser surfaced again in the journey: a tab whose
  15-min token expires refreshes into whatever account the shared refresh
  cookie currently holds (observed: buyer tab rotated to the transporter) —
  expected, but worth a multi-account UX note later.
- Media attachments, read receipts and WebSocket push explicitly out (plan
  MVP); revisit after F3.


### F3 — Payment-after-acceptance timing (optional)
**Status**: done (4bea579, 2026-11-24)
**Shipped**:
- **API hard gate** (`orders.service.ts`): `recordPayment` rejects
  `PENDING`/`CANCELLED` with 409 "EFT payment can only be recorded after the
  supplier accepts the order" — agree → then pay is enforced server-side.
  Recording stays open past acceptance (late evidence is fine); the payment
  row remains evidence only and never moves the order status.
- **Notification**: the CONFIRMED buyer ping now prompts the payment —
  "…Record your EFT reference on the order page so they can verify it…" —
  so the buyer learns the sequence at the exact moment it opens.
- **Buyer surfaces**: the order page gains `isPayable()` (not
  `PENDING`/`CANCELLED`) gating the record form; while PENDING the Payment
  section explains the sequence ("The supplier accepts your order first —
  once it is confirmed, pay by EFT…"); the My Orders card's Pay EFT /
  Re-record EFT entry uses the same gate; the awaiting-check copy is now
  "Nothing else is needed from you."
- **Smoke section J resequenced** (accept → pay → verify): fresh order
  PENDING/no-payment/no-invoice asserts → early record **409** → supplier
  confirms → invoice-on-acceptance assert → record → duplicate **409** →
  order stays CONFIRMED → verify PAID + paidAt → payment-received
  notification → PROCESSING transition keeps PAID → re-verify/re-record
  **409** → guard matrix (anon 401/401, vendor 403, buyer 403, foreign 404,
  no-payment 409) + record-on-PENDING **409** + buyer cancel + record-on-
  CANCELLED **409** → invoice route 200.
- **Tests**: api 549 → **551** (+2: pre-acceptance 409, cancelled 409; the
  old non-pending test flipped to the new gate and a late-evidence test was
  added), web 135 → **136** (+1 `checkout-payment` F3 gate test pinning both
  buyer surfaces). Plan §F3 annotated with the decision.

**Deviations from plan**: chose the **hard gate** over UX-only (user call,
2026-11-20, plan §F3 annotated). Implemented as "reject `PENDING`/
`CANCELLED`" rather than "require `CONFIRMED`" so late/after-the-fact
evidence recording still works on fulfilled orders — deliberate.
**Gates**: api build ✓, lint ✓ (4 pre-existing mail warnings), **551/551**
✓; web build ✓, lint ✓ (0 errors, 17 baseline warnings), **136/136** ✓;
`bash -n` ✓; full `scripts/runtime-smoke.sh` **exit 0** with section J green
(5th run — environment saga in §4).
**Live journey**: fresh order `BON-20261124-197195` placed in the browser →
PENDING showed the guidance copy only (no record input, no button) →
supplier accepted → buyer recorded `EFT-JOURNEY-778899` (AWAITING CHECK,
new copy) → supplier verified → buyer saw "PAID VIA EFT · Verified
24 Nov 2026, 07:58" with the invoice link; server confirms payment `PAID`
with `paidAt`, order stays `CONFIRMED`; notifications "Order … confirmed"
+ "Payment received for order …" both present. Sequential logins with a
real logout between each (HP5 one-session-per-browser). Console: **0
uncaught JS errors**; the only network errors are 2×401 on a cold
order-page load — dev StrictMode double-mount fetching before the HP5
session hydration completes, pre-existing and self-healing (page renders
on retry). Screenshot captured — the old visible-window blocker no longer
applies.
**Residue / follow-ups**: the cold-load 401s above could be silenced by
awaiting session hydration before the first fetch (pre-existing, untouched
by F3); buyer `/requests` response-count badge always 0 (pre-existing);
Render/deployed-stack walkthrough still owed (HP2–HP4); nonce CSP +
`img-src` tightening (product-detail quick-order flow closed out by C2).

---

### C2 — Product screen buy-now → checkout delivery
**Status**: done (10d9f0e, 2026-12-06)
**Shipped**:
- `web/components/marketplace/home-shell.tsx`: the product screen loses its
  ~295-line **"Delivery address"** panel — address list, inline add form and the
  `addressesLoading` / `addressError` / `showAddressForm` / `savingAddress` /
  `addressForm` / `orderSuccess` state with it. Address selection is the delivery
  step's job (C1), not the product page's.
- `handleStartOrder` (one-tap `POST /api/orders`) → **`handleBuyNow`**: sign-in
  guard → `POST /api/cart/items` → `loadCart()` → `clearCheckoutQuote()` →
  `router.push("/checkout/delivery")`. CTA reads "Buy now" / "Taking you to
  checkout...".
- Guests get `promptSignIn("order this product")` instead of an address form
  whose submit would 401.
- Header **"Deliver to"** chip kept — a site-wide `Link href="/addresses"`, not
  address collection on the product page.
- `web/tests/checkout-flow.test.mjs`: **+2** source-contract tests — the
  checkout hand-off (no `Delivery address`, no `handleStartOrder`, no
  `deliveryAddressId:`, no `"Start order"`; plus `handleBuyNow`,
  `clearCheckoutQuote(); router.push("/checkout/delivery")`,
  `promptSignIn("order this product")`) and the sign-in-sheet hoist.
**Deviations from plan**: the routing decision is the user's explicit
"Buy now → checkout" call (no silent default address). Three findings worth
recording:
- **`POST /api/orders` stays.** The endpoint and its smoke coverage
  (`scripts/runtime-smoke.sh`, section I5) are untouched — only the web UI
  stopped calling it.
- **Bug found & fixed during live verification** (`10d9f0e`): `SignInSheet` was
  rendered only in the main return, *after* the product screen's early return,
  so it never mounted on that view — `promptSignIn()` set state that nothing
  drew and guest **Buy now dead-ended with no feedback**. The reviews "Sign in"
  button shared the same dead path. Fixed by hoisting the element above the
  early return and mounting it from both returns (one construction, two mounts).
- **Latent lint error exposed** by the panel removal: once the component shrank
  past the analysis bailout, `void loadOrders()` surfaced a
  `react-hooks/set-state-in-effect` error. Deferred out of the effect body with
  `window.setTimeout(..., 0)` + cleanup. (A derived `ordersLoaded` refactor was
  built and **reverted** — it silently changed refresh behaviour.)
**Gates**: api build ✓ · api lint ✓ (4 pre-existing mail warnings) · api test
**551** (unchanged — web-only change) · web build ✓ · web lint ✓ (0 errors, 17
baseline warnings) · web test **138** (+1) · smoke ✅ **full run green**
(2026-12-08 — every section, after the readiness budget was raised to 240s).
**Live journey**:
- *Deployed (Render, guest)*: `/products/:id` renders **no** "Delivery address"
  section and no "Start order"; **Buy now** present; **0 console errors**
  (product/reviews/facets GETs all 200). **Buy now** → sign-in sheet
  **"Sign in to order this product"** (scroll-lock on, no POST — correct for a
  guest); reviews **Sign in** → "Sign in to rate this product" (was dead).
- *Local dev stack (buyer `buyer@bonagri.co.za`)*: product screen clean as
  above; **Buy now** → `POST /api/cart/items` **201** → `GET /api/cart` **200**
  → **`/checkout/delivery`** showing `1 CART | 2 DELIVERY | 3 PAYMENT`,
  "Where should we drop it off?", **3 address radios**, *Manage addresses*;
  **0 console errors**. Over-stock attempt → **400** with the API message
  **"Only 2 head available"** surfaced inline and no navigation (correct).
**Residue / follow-ups**:
- Cold-load **401**s on `/api/auth/me` + `/api/cart` on a fresh page load —
  pre-existing HP5 session-hydration race (the token lives in a module variable,
  so each load must re-mint via `/api/auth/refresh`); **self-healing** (later
  calls 200 with data), not introduced by C2. Clicking Buy now before hydration
  completes correctly takes the sign-in branch.
- React **duplicate-key warnings** on the delivery address list (pre-existing,
  warning-level, untouched by C2).
- Buyer `/requests` badge always 0; nonce CSP + `img-src` tightening;
  HP2–HP4 deployed-stack walkthrough still owed.

### F2b — Buyer My Orders unread badges (F2 follow-up)
**Status**: done (bda8001, 2026-12-08)
**Shipped**:
- `web/components/marketplace/home-shell.tsx`: every My Orders card gains the
  collapsed `OrderThread` under a dashed divider (the same placement the
  supplier order cards already use), fed by `unreadMessages[order.id] ?? 0` —
  a buyer can now see there is a reply without opening the order detail.
- `web/components/messages/use-message-unreads.ts`: the bulk badge hook takes
  an `enabled` flag (default `true`, so the supplier/transport callers are
  unchanged); the buyer shell passes `Boolean(currentUser)` so a signed-out
  marketplace never polls `/api/messages/unread` into a 401 every 30s.
- `web/tests/order-messaging.test.mjs`: **+2** contract tests — buyer cards
  wire the badge feed and gate it on a signed-in session; the disabled path
  keeps every existing caller enabled.
**Deviations from plan**: none — F2 shipped the API plus the supplier and
transporter surfaces; this closes the buyer discoverability gap (previously
the only unread badge a buyer could see was inside the order detail itself).
**Gates**: api build ✓ · api lint ✓ (4 pre-existing mail warnings) · api test
**551** (unchanged — web-only change) · web build ✓ · web lint ✓ (0 errors, 17
baseline warnings) · web test **140** (+2) · smoke ✅ full run green
(2026-12-08, incl. section Z messaging).
**Live journey** (local stack, buyer `buyer@bonagri.co.za`):
- My Orders card for `BON-20261124-197195` showed **`Messages 1`**; clicking it
  opened the thread inline — supplier message ("BonAgri Farm …") with
  timestamp and composer; **0 console errors**.
- The open thread posted `POST …/messages/read` and the badge cleared on the
  next 30s feed tick once the cursor was genuinely ahead; **0 console errors**
  throughout.
- **Guest gate**: signed out → `/orders` bounced to the sign-in guard; the
  guest marketplace home (shell mounted, no session) made **0**
  `/api/messages/unread` requests across a full 35s tick window — the
  `enabled` flag holds; **0 console errors**.
**Residue / follow-ups**:
- Still open from the F2 review: no pre-order (product) chat; no aggregated
  buyer "messages" inbox (badges are per-order-card only); dispute screens
  don't embed the thread; admin stays read-only; polling-only MVP.
- Dev-seeding trap: a psql-inserted message written with a SAST local
  timestamp sat ~2h "ahead" of the API's UTC writes and read as permanently
  unread (badge never cleared) — data-only, not a product bug.

### F2c — Dedicated order chat screen (F2 follow-up)
**Status**: done (0d42593, 2026-12-08)
**Shipped**:
- `web/components/messages/chat-screen.tsx` (new): the full-screen chat
  room — back arrow (history-aware, with a role-home fallback for cold
  deep links), counterpart avatar + name header with the order number
  underneath, date separators (Today/Yesterday/date), per-sender avatars,
  emerald/white bubbles with timestamps, a fixed composer bar, and the
  admin read-only notice. Same polling contract as the panel it replaces
  (4s tick, the three F2 routes only, self-clearing unread cursor,
  text-only 2000-char body).
- `web/components/messages/chat-link.tsx` (new): the single
  "Messages (n)" entry point every order surface renders, so wording and
  badge never drift between them.
- `web/app/orders/[id]/chat/page.tsx` (new): the route, AuthGuard-wrapped
  — buyer, supplier, agro dealer and transporter all land here; admin is
  read-only inside the room itself.
- Rewired call sites: buyer My Orders cards, buyer order detail (its
  Messages section), supplier order queue, transporter detail sheet — all
  four now link instead of embedding the panel;
  `components/messages/order-thread.tsx` **deleted** (fully replaced).
- `web/tests/order-messaging.test.mjs`: rewritten to the new contract —
  the poll/send/read-only contracts now assert the chat screen, plus new
  assertions for the guarded route, the shared link, and that **no**
  surface still references `OrderThread`.
**Deviations from plan**: none — the user chose the dedicated chat page
over the full-screen overlay and the inline-restyle options.
**Gates**: api build ✓ · api lint ✓ (4 pre-existing mail warnings) · api test
**551** (unchanged — web-only change) · web build ✓ · web lint ✓ (0 errors, 17
baseline warnings) · web test **143** (+3) · smoke ✅ full run green
(2026-12-08, incl. the new **Z9** chat-route check).
**Live journey** (local stack, buyer account — partly user-driven):
- My Orders badge `Messages 2` → click → `/orders/<id>/chat` opened the
  room: TODAY separator, "BF" avatars, supplier bubbles with timestamps,
  header with back arrow + `BON-20261124-197195`, fixed composer —
  **0 console errors**.
- A message was sent live through the composer and rendered as a
  right-aligned emerald bubble; opening the room posted `messages/read`
  and the list badge cleared on the next feed tick (DB cursor verified
  ahead of the last message); back returned to My Orders — **0 console
  errors** throughout.
- The user also opened a second order's chat unaided (`aa0f02b0…` → 200) —
  deep links and the cold-start back fallback hold.
**Residue / follow-ups**:
- The F2 open items stand unchanged (no pre-order chat, no aggregated
  inbox, dispute screens don't embed the room, polling-only MVP) — the
  screen changes where the thread lives, not what it is.
- Header counterpart names derive from messages already in the thread; an
  empty thread shows the order number + a chat glyph instead.
- Back uses history when the tab has internal entries; a cold deep link
  falls back to the viewer's role home (`ROLE_HOME`), defaulting to `/`.

---

### F2d — Chat room restyle + delivery/read ticks (F2 follow-up)
**Status**: done (978ba2d, 2026-12-08)
**Shipped**:
- Visual restyle of `web/components/messages/chat-screen.tsx` (`1d2a525`,
  reviewed first): WhatsApp-style room — gradient emerald header avatar
  with a live-refresh pill, message-run grouping (avatar, sender name and
  pointed corner only on a run's first bubble), frosted date separators,
  soft-shadow bubbles on a tinted background, icon-only circular send
  button with an accessible name; every glyph from the shared Hugeicons
  set (no inline SVG left in the screen).
- F2d ticks (`978ba2d`): new `OrderThreadRead.lastFetchedAt` column
  (migration `20261208132201_add_thread_last_fetched_at`, generated client
  committed) — pulling the thread is the delivery signal. `GET /messages`
  advances the caller's delivery cursor (a bare poll seeds an **epoch**
  read row, so it can never fake a read) and computes per-message
  `delivered`/`read` against the OTHER participants: delivered = every
  counterpart's client pulled the thread at/after the message (open-room
  poll **or** the 30s bulk badge feed), read = every counterpart's
  `lastReadAt` passed it. Admin observers get no tick state at all.
- Ticks UI: own bubbles render ✓ → ✓✓ (white) → ✓✓ in WhatsApp read blue
  `#53bdeb` beside the timestamp; incoming bubbles stay tickless; the
  timestamp remains the accessible text (ticks are `aria-hidden`).
- Tests: api **551 → 558** (+7: tick matrix incl. the missing-cursor and
  admin cases, epoch-seed fetch semantics, bulk-feed delivery advance);
  web **143 → 145** (+1 restyle a11y/grouping contract, +1 tick contract).
- Smoke: Z3 now pins the single-tick state (transporter hasn't pulled the
  thread yet); Z4 sweeps all three states — supplier reply
  **delivered+read**, buyer opener **delivered+read**, driver message
  **delivered-unread** (the grey double).
**Deviations from plan**: plan §F2 listed read receipts as explicitly out
of scope; the user called them in as F2d ("message evidences … like
WhatsApp"). Built on the existing per-participant cursor — still
polling-only, still no per-message state.
**Gates**: api build ✓ · api lint ✓ (4 pre-existing mail warnings) · api
test **558** (+7) · web build ✓ · web lint ✓ (0 errors, 17 baseline
warnings) · web test **145** (+2) · smoke ✅ full run exit 0 (2026-12-08,
Z3/Z4 tick assertions green).
**Live journey** (local stack, two tabs):
- Buyer's room showed a lone ✓ on both own messages → the supplier opened
  the same thread in a second tab → within one 4s poll both flipped to
  the blue double tick (their pull + the room's auto mark-read); the
  supplier's own messages read blue from the buyer's earlier read;
  incoming rows stayed tickless — **0 console errors** on both tabs.
- A direct curl against the live API confirmed the raw payload carries
  `delivered`/`read` per message before any UI work.
**Residue / follow-ups**:
- While a counterpart keeps the room open, delivered → read collapses
  quickly (F2's auto-read on open *is* the read signal by design); the
  grey delivered-unread state shows when they are away — the smoke pins
  it deterministically.
- "All participants" semantics: a transporter assigned after a message
  joins its tick set retroactively — their first open flips that history
  at once.

---

### F2e — Chat header affordances: shop link + dispute entry (F2 follow-up)
**Status**: done (0d9bb5b, 2026-12-08)
**Shipped**:
- Thread payload gains `supplierId`: the distinct supplier ids behind the
  order are already resolved for participant fan-out, so the payload now
  echoes the id when there is exactly **one** (an unambiguous storefront);
  a shared multi-supplier order and the admin observer both get `null`.
- Chat header action bar (participants only — `thread && !thread.readOnly`
  hides it from the read-only admin): a "View shop" chip to
  `/shops/[supplierId]` when the payload carries one, and a "Report a
  problem" chip to `/orders/[id]?report=1`.
- The order detail page reads `?report=1` on mount (async path — the
  `react-hooks/set-state-in-effect` rule rejects a synchronous flip) and
  opens the existing dispute form. No new dispute logic: the section's
  own gates (buyer + `OUT_FOR_DELIVERY`/`DELIVERED`, or an existing
  dispute) decide whether the form ever renders; other viewers and
  ineligible statuses simply ignore the flag.
- New shared glyph `FlagIcon` (`Flag02Icon`); `StoreIcon` already
  existed — no inline SVG added.
- Tests: api **558 → 561** (+3: single-supplier id, multi-supplier null,
  admin null); web **145 → 146** (+1 contract covering both chips, the
  readonly gate, the glyphs and the deep link). Smoke: Z2 pins the
  buyer's payload `supplierId` as a UUID, Z6 pins the admin's as `null`.
**Deviations from plan**: none — this was the approved follow-up to F2d.
**Gates**: api build ✓ · api lint ✓ (4 pre-existing mail warnings) · api
test **561** (+3) · web build ✓ · web lint ✓ (0 errors, 17 baseline
warnings) · web test **146** (+1) · smoke ✅ full run exit 0 (2026-12-08,
Z2/Z6 shop-id assertions green).
**Live journey** (local stack):
- Buyer's chat room shows both chips under the header → "View shop"
  opens the supplier storefront (`/shops/c6f6226d-…`, "BonAgri Farm",
  BUSINESS VERIFIED) → back → "Report a problem" lands on
  `…?report=1`; on a DELIVERED order the dispute form opens straight
  away (reason select, description, Submit dispute). On a CONFIRMED
  order the flag is correctly ignored — no dispute section exists yet.
- The supplier's tab sees the same two chips; **0 console errors**
  throughout (the only network noise was the known cold-load 401
  refresh residue).
**Residue / follow-ups**:
- "Report a problem" is meaningful for buyers (they open disputes);
  suppliers/transporters land on the order detail where their dispute
  surface is status-only — a role-specific label could refine this.
- The chip bar hides from admins entirely; if observers ever need a
  storefront shortcut it can be re-added without the dispute chip.

---

## 4. Running notes

Cross-phase observations (baseline drift, decisions confirmed mid-flight,
environment issues). Newest first.

- 2026-12-09 — F2h done (`aa1cbe1`); baselines api **561 → 564** (+3
  `checkpoints.service.spec.ts` cases for the new `since` filter), web
  **151 → 153** (+2 contracts in `tests/delivery-tracking.test.mjs`).
  Gates: api build/test/lint ✓, web test/lint/build ✓, full smoke exit 0
  (N6 gained three `since` assertions: epoch → full ledger, future → `[]`,
  malformed → 400). The transport overlay now streams evidence: GPS fixes
  are throttled into `IN_TRANSIT` checkpoint rows (first fix immediate,
  then ≥100m/3s or ≥30m/60s; DELIVERED/FAILED never ping; fire-and-forget)
  using the existing `POST /deliveries/:id/checkpoints` — no API write
  changes, and the ledger stays append-only. `GET` gained an optional
  validated `since` (ISO 8601 → `recordedAt > t`, malformed → 400,
  audience check still first) so the buyer's new order-page map polls
  incrementally (15s while ASSIGNED/PICKED_UP/IN_TRANSIT, one load for
  terminal states). The map (new `components/orders/delivery-map.tsx`)
  shows the destination pin (GPS pin else city centre), the travelled
  trail and the transporter's last position, with an honest feed caption
  (live / recorded / unavailable). `LiveMap` gained a `courierTitle` prop
  (buyer says "Transporter's position"). **Live end-to-end verified with
  stubbed geolocation**: transporter overlay → 4×201 pings (throttle
  correctly refused a sub-3s duplicate; `IMPOSSIBLE_SPEED` flagged the
  synthetic jump — flag-never-block working), buyer order page showed
  "Live — … 4 positions" with `since=` polls all 200, and a DELIVERED
  order showed "Positions recorded for this delivery · 7 positions" with
  no polling; 0 console errors throughout (only the known cold-load 401
  residue on first paint).

- 2026-12-08 — F2g done (`9ed2343`); baselines web **149 → 151** (+2
  contracts in the new `tests/notifications-screen.test.mjs`; the
  cart-drawer test's handler slice now ends at `onNotifications`), api
  unchanged (**561**). Frontend-only: web build ✓ (new `/notifications`
  route), lint ✓ (0 errors, 17 baseline warnings), full smoke exit 0.
  The header bell no longer toggles an inline dropdown — both header
  variants (the shared `AppHeader` and the marketing header) navigate to
  `/notifications`, a session-guarded screen (any signed-in role; the
  API is JWT-only and self-scoped) with a back affordance and the
  existing `NotificationsPanel` full-page; the panel keeps its inline
  use in settings. All `notificationsOpen` state and both dropdown
  blocks were deleted. `SiteFooter` now bails out for `view === "orders"`
  so the orders screen renders only its own components (the two render
  call sites are untouched, so the buyer-desktop placement contract
  still holds). Live journey verified with 0 console errors: `/orders`
  shows zero `<footer>` elements, bell → `/notifications` (live "3
  unread" list) → Back → `/orders`.

- 2026-12-08 — F2f style pass done (`7fbf354` chat rows, `2820315` shop
  screen); baselines web **146 → 149** (+1 bubbles-only contract, new
  `tests/shop-storefront.test.mjs` with 2 contracts), api unchanged
  (**561**). Frontend-only: web build ✓, lint ✓ (0 errors, 17 baseline
  warnings), full smoke exit 0. The message stream no longer renders the
  per-run avatar circle beside receiver bubbles (rows are bubble-only;
  the header counterpart avatar and the in-bubble sender-name label
  stay). The `/shops/[id]` screen was rebuilt around an emerald gradient
  banner with the profile card overlapping it, a listings/rating/tenure
  stat strip (review-weighted `avgRating`, omitted when a shop has no
  reviews) and richer cards (category chip, star ratings, low-stock
  pill, hover lift + arrow affordance). Note: the web `next dev`
  Turbopack worker panicked once mid-session (known upstream
  `turbo-tasks` internal error, not app code) — a clean restart fixed it.

- 2026-12-08 — F2e done (`0d9bb5b`); baselines api **558 → 561** (+3
  thread-payload shop-id tests), web **145 → 146** (+1 header-bar
  contract), no migration. One lint lesson: opening the dispute form
  from the `?report=1` flag had to move into the `fetchCurrentUser`
  `.then` — a synchronous `setState` in an effect body trips
  `react-hooks/set-state-in-effect` (0 errors kept). Environment: a
  machine restart took Postgres down mid-run (smoke failed fast with
  P1001 at step 1/12; `brew services list` showed it back a moment
  later and the rerun passed clean) and killed both dev servers twice —
  restarts were free of any code impact.

- 2026-12-08 — F2d done (`978ba2d`, restyle `1d2a525`); baselines api
  **551 → 558** (+7 messages tick tests), web **143 → 145** (+2). One
  migration (`20261208132201_add_thread_last_fetched_at`; the committed
  generated client was regenerated with an explicit `prisma generate` —
  `migrate dev` alone did not refresh it). Read receipts, explicitly out
  of F2, came in on an explicit user call: delivered = every counterpart
  pulled the thread (room poll or bulk feed), read = every counterpart's
  read cursor passed it — both derived from the existing per-participant
  row, so no per-message state and no realtime infra. Full smoke exit 0
  with the new Z3/Z4 tick assertions; a live two-tab demo flipped ✓ →
  ✓✓ blue with 0 console errors. No API route, CORS or security changes.

- 2026-12-08 — F2c done (`0d42593`); baselines api **551** (unchanged), web
  **140 → 143** (+3 order-messaging contract tests). The inline `OrderThread`
  panel was replaced by a dedicated chat screen (`/orders/[id]/chat`) behind
  a shared `ChatLink` on all four surfaces; the smoke gained **Z9** (chat
  route → 200) and passed end-to-end on its first run. The live walkthrough
  was user-driven — badge → room → send → back ran with 0 console errors.
  No API changes.

- 2026-12-08 — C2 smoke resolved + F2b done (`bda8001`); baselines api
  **551** (unchanged), web **138 → 140** (+2 order-messaging contract tests).
  Full runtime smoke passed **end-to-end** on the first attempt after the API
  readiness budget was raised **120s → 240s** — a cold `nest --watch` compile
  exceeded 120s under machine load ~400, the third documented instance of this
  false "API did not become ready" (script comment updated to match the
  60→120 precedent). Two earlier full `npm test` runs failed on *different*
  suites under the same load (550/551 each) and passed 551/551 on a clean
  rerun with every suite green in isolation — same CPU-starvation lesson F3
  recorded; the API was untouched by both C2 and F2b.

- 2026-11-24 — F3 done (`4bea579`); baselines api 549 → **551** (+2
  recordPayment gate), web 135 → **136** (+1 checkout-payment F3). Smoke
  section **J** resequenced to accept → pay → verify. Environment: five runs
  were needed — (1) run 1 failed A2 with a 429 because the whole pre-A suite
  finished inside one 15-minute login window on a fast machine → added an
  **A0** `sleep 61` before section A (same discipline T0/L already use);
  (2) runs 2 and 4 died on transient `createOrder` 500s (P2003
  `OrderItem_orderId_fkey`, then P2028 "Unable to start a transaction") in
  code untouched by F3 — root cause was the **machine thrashing swap** (load
  390–432, ~1.5 GB/10 s page churn from one Chrome renderer running since
  Tuesday and holding 1.9 GB); killing it dropped load 390 → 12 and the next
  run passed clean; (3) run 3 failed API startup because a cold `nest
  --watch` compile exceeded the 60 s readiness budget for the second time →
  budget raised to **120 s**. Lesson: when smoke failures hop between
  unrelated sections, check `vm.loadavg` + `vm.swapusage` before suspecting
  the code.
- 2026-11-19 — F2 done (`3729916`); baselines api 531 → **549** (+18
  messages), web 128 → **135** (+7 order-messaging). New smoke section **Z**
  (8 steps) sits after M and before CP15a — before A2 re-roles the main
  buyer — and re-mints buyer/supplier/foreign/admin tokens for the 15-minute
  TTL. Lessons: (1) action-POSTs need explicit `@HttpCode(HttpStatus.OK)` —
  `POST …/messages/read` defaulted to 201 and failed Z3 until coded to 200;
  (2) first smoke run died at API startup because `nest start --watch`'s
  initial compile took 71s (cold disk after parallel gates) vs the script's
  60s readiness budget — rerun on a quiet machine passed, no code change;
  (3) never run api `npm test` in parallel with the web build — 5 auth tests
  time out from CPU starvation (171s vs 50s) but pass 549/549 alone.
- 2026-11-19 — F1 done (`b7730af`); baselines api 521 → **531** (+10
  checkout), web 122 → **128** (+6 quote-checkout, +1 allowlist). Deviations
  now pinned: ownership is checked **before** preconditions in
  `checkoutResponse()` (foreign quote → flat 404, no precondition hint), and
  the new smoke section is **Y** (A–X taken) placed after CP17 so the buyer is
  phone-verified for the conversion steps; 4 existing H-section respond
  bodies needed the now-required `productId`. Environment: the smoke
  start/stops the dev servers itself and refuses to run while :3000/:3001 are
  serving — kill dev servers first. Found pre-existing during the journey:
  buyer `/requests` response-count badge always shows (0) (`getMine()` omits
  `_count`) — recorded as residue, not fixed in F1.
- 2026-11-18 — C1 done (`b2808a2`); web test baseline 117 → **122** (+5
  checkout-flow, 2 cart-drawer pins reworded), api unchanged **521**. New
  smoke lesson: HP5 section Q2 false-failed when login+refresh landed in the
  same wall-clock second (second-granularity `iat` → byte-identical JWTs) —
  fixed with a documented `sleep 1`, not by weakening the assertion. Smoke
  also carries the `caffeinate -is` re-exec from HP6 (no sleep stalls this
  run).
- 2026-11-18 — HP6 done (`657ce13`); test baselines api 513 → **521** (+8
  security), web 112 → **117** (+5 security-headers). Two smoke runs died
  **not** from code: macOS entered deep sleep mid-suite (confirmed in
  `pmset -g log`) and the pause expired HP5's 15-minute access token between
  two adjacent curls → false 401 at step 11b. `runtime-smoke.sh` now re-execs
  under `caffeinate -is`; a healthy run takes ~4 min, well inside the TTL.
  Also: an `ACCESS_TOKEN_TTL_SECONDS` stretch breaks section Q, which pins
  900s — don't "fix" the smoke that way.
- 2026-11-15 — HP2 done (`518cf66`); test baselines drift api 453 → **473**
  (+20: totp vectors + two-factor suite), web 85 → **92** (+7 admin-2fa
  source assertions). Smoke grew to **21 flows** (new section T). Local dev
  stack used for the journey; Render re-check still owed.
- 2026-11-14 — Product review outcome: added **F1–F3** (quote→checkout,
  order-scoped messaging, payment-after-acceptance option) to plan §6 + this
  register after answering the payment-timing/chat questions from code (EFT is
  recordable only while PENDING today; quotes dead-end; no messaging tables
  exist). Decision: catalog checkout stays instant — chat is coordination, not
  a paywall. Execution order unchanged: **HP2 → … → HP6, then F1 → F2 → F3**.
- 2026-11-14 — HP1 done (`3ede15d`); web test baseline drifts 81 → **85** (+4
  checkout-payment). API untouched (453 unchanged). Dev servers used for the
  live journey, not the deployed stack — HP2+ journeys should re-check Render.
- 2026-11-14 — Plan written; both documents committed; HP1 not yet started.
