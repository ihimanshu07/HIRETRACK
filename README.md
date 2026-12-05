# HireTrack

A job application tracker. A Kanban board for every application, follow-up
reminders with a daily email digest, analytics that show where applications
stop rather than how many you sent, read-only share links, CSV export, and a
deterministic Resume Match score that explains its own arithmetic.

All nine build phases are complete. See [Build phases](#build-phases).

## Stack

| Concern    | Choice                                                      |
| ---------- | ----------------------------------------------------------- |
| Framework  | Next.js 16 (App Router) + React 19, TypeScript              |
| Styling    | Tailwind CSS 4 + shadcn/ui (Radix primitives, neutral base) |
| Database   | PostgreSQL (Neon in production) via Prisma 7                |
| Auth       | NextAuth v5 / Auth.js (email+password and Google OAuth)     |
| Validation | Zod 4 + React Hook Form                                     |
| Drag       | dnd-kit (pointer and keyboard sensors)                      |
| Charts     | Hand-built SVG and CSS, no chart library                    |
| Mail       | Nodemailer over SMTP, Vercel Cron as the trigger            |
| Tests      | Vitest (units) + Playwright (end to end)                    |
| Hosting    | Vercel (app) + Neon (database)                              |

Pinned deliberately:

- npm's `latest` tag for `prisma` points at an 8.0 release candidate, so the
  CLI and client are pinned to **7.10.1**, the current stable line.
- `next-auth` is **5.0.0-beta.32**. v4 is still the `latest` tag but does not
  fit the App Router; the beta declares support for Next 16 and React 19 and is
  the version the Auth.js docs describe.
- `overrides.effect` pins a patched transitive dependency of the Prisma CLI.
  Without it `npm audit` reports a high-severity ReDoS advisory whose
  "official" fix is a downgrade to Prisma 6.

## Getting started

### 1. Install

```bash
npm install
```

`postinstall` runs `prisma generate`, which writes the Prisma client to
`generated/` (git-ignored, rebuilt on every install and on Vercel).

### 2. Point at a database

```bash
cp .env.example .env
```

Then set `DATABASE_URL`. Any Postgres 14+ works. Two common options:

**Neon (production-shaped).** Use the **pooled** host for `DATABASE_URL` and
add the **direct** host as `DIRECT_URL` — Prisma Migrate runs DDL and cannot
use a transaction pooler.

```ini
DATABASE_URL="postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/hiretrack?sslmode=require"
DIRECT_URL="postgresql://user:pass@ep-xxx.region.aws.neon.tech/hiretrack?sslmode=require"
```

**Local Postgres in Docker.** One endpoint, so leave `DIRECT_URL` unset.

```bash
docker run -d --name hiretrack-pg \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=hiretrack \
  -p 55432:5432 postgres:17-alpine
```

```ini
DATABASE_URL="postgresql://postgres:postgres@localhost:55432/hiretrack"
```

### 3. Set an auth secret

```bash
npx auth secret            # writes AUTH_SECRET to .env
```

Google sign-in is optional: with `AUTH_GOOGLE_ID`/`AUTH_GOOGLE_SECRET` unset
the button is not rendered and email/password works on its own. To enable it,
create an OAuth client at
[Google Cloud credentials](https://console.cloud.google.com/apis/credentials)
with redirect URI `http://localhost:3000/api/auth/callback/google` (and the
production equivalent), then set both variables.

### 4. Migrate and seed

```bash
npm run db:migrate   # apply migrations (creates them in development)
npm run db:seed      # 30 realistic applications for demo@hiretrack.dev
npm run dev
```

Then open <http://localhost:3000>, sign in as the demo account below, and
check <http://localhost:3000/api/health> to confirm the database connection.

### Seeded accounts

| Account               | Password   | Purpose                                            |
| --------------------- | ---------- | -------------------------------------------------- |
| `demo@hiretrack.dev`  | `demo1234` | 30 applications, contacts, reminders, a share link |
| `other@hiretrack.dev` | —          | 2 applications; exists to test tenant isolation    |

Override the demo password with `SEED_DEMO_PASSWORD`. The seed deletes and
recreates both accounts, so it is safe to re-run; it never touches other rows.

The fixture is tuned so every stage and every chart has data, which makes its
conversion rates look friendlier than a real search of only 30 applications.

## Scripts

| Script                     | What it does                                           |
| -------------------------- | ------------------------------------------------------ |
| `npm run dev`              | Dev server (Turbopack)                                 |
| `npm run build`            | Production build                                       |
| `npm run typecheck`        | `next typegen` then `tsc --noEmit`                     |
| `npm run lint`             | ESLint (flat config)                                   |
| `npm test`                 | Vitest unit suite, once                                |
| `npm run test:watch`       | Vitest in watch mode                                   |
| `npm run test:e2e`         | Playwright end-to-end suite                            |
| `npm run test:e2e:ui`      | Playwright's UI mode                                   |
| `npm run test:e2e:install` | Download the browser Playwright needs                  |
| `npm run db:migrate`       | `prisma migrate dev` — create and apply a migration    |
| `npm run db:deploy`        | `prisma migrate deploy` — apply migrations in CI/prod  |
| `npm run db:seed`          | Run the seed script                                    |
| `npm run db:reset`         | Drop, re-migrate and re-seed (destructive)             |
| `npm run db:studio`        | Browse the data in Prisma Studio                       |
| `npm run db:generate`      | Regenerate the Prisma client                           |

## Testing

Three layers, each testing what only it can.

### Units — Vitest

```bash
npm test
```

173 tests over the parts that are pure functions: the skills taxonomy, the
TF-IDF implementation, emphasis detection, the scoring engine, the suggestion
rules, the model prompt builder, and the CSV writer. All of `lib/matching` is
deliberately free of React and of the database, which is what makes it
testable this way — and the reason the scoring engine was built as a library
rather than inside a route handler.

The config must be `vitest.config.mts`: `vitest.config.ts` is loaded through
the project's own TypeScript settings and fails on the ESM-only Vite config.

### End to end — Playwright

```bash
npm run test:e2e:install     # once, to download Chromium
npm run dev                  # in one terminal, on port 3001
npm run test:e2e             # in another
```

37 tests against a **real dev server and a real database** — the seeded
`demo@hiretrack.dev` account. That is deliberate: almost everything
interesting in HireTrack is a server action writing through Prisma with a
tenant check in its `WHERE` clause, and a mocked database would test none of
it.

```
e2e/
  auth.setup.ts         signs in once; saves the cookie for the rest
  accounts.ts           the seeded credentials, read the way the seed writes them
  public/               no cookie at all: landing, guide, sign-in failures,
                        the theme switch
  app/                  behind the session: board, filters, export, match,
                        share links, theme, every page, not-found
  app/helpers.ts        create and delete an application through the UI
```

Three properties of the suite are worth knowing before changing it:

- **`workers: 1`.** Several specs count the demo account's applications, and a
  parallel spec adding one would make those counts wrong. Serial is slower and
  honest; parallel would be faster and flaky.
- **Every writing spec cleans up after itself**, through the UI it is testing.
  A run that fails half way through cannot, so there is a broom:

  ```bash
  NODE_OPTIONS="--conditions=react-server" npx tsx --env-file=.env scripts/clean-e2e.ts
  ```

  It deletes only what the suite creates — applications whose company starts
  `E2E `, resumes named `E2E resume…`, share links labelled `E2E share…` — so
  it is safe against a database that also holds real data. Closed share links
  are never removed by the app itself (the view count is the point of keeping
  them), so they are the one thing that accumulates across runs.
- **The port is 3001**, not 3000, so the suite does not fight a dev server you
  already have open. Override with `E2E_PORT` or `E2E_BASE_URL`. If nothing is
  listening, Playwright starts the dev server itself.

Drag and drop is not driven by the suite. dnd-kit's pointer sensor needs a
synthetic drag that Playwright can only approximate, and a flaky test of the
mouse would hide the thing that actually matters: that a stage change writes a
`StageHistory` row. The move menu is the accessible path to the same server
action, so that is what is tested, and the timeline is the assertion.

### Isolation harnesses — tsx scripts

Seven scripts under `scripts/` assert properties against a real database by
calling the data layer directly. They are not replaced by the Playwright
suite; they test what a browser cannot see, such as the exact columns a query
selects. Each needs the `react-server` condition, because the modules they
import are marked `server-only`:

```bash
NODE_OPTIONS="--conditions=react-server" npx tsx --env-file=.env scripts/verify-share.ts
```

`verify-skills.ts` touches neither the database nor `server-only`, so it runs
as plain `npx tsx scripts/verify-skills.ts`. `verify-resumes.ts` takes a
directory of PDF and DOCX fixtures as its one argument.
`verify-job-import.ts` needs no database but does reach the Internet for its
second half, which reports skips rather than failures when offline — or when
a live third-party posting has gone away.

| Script                        | What it proves                                          |
| ----------------------------- | ------------------------------------------------------- |
| `verify-share.ts`             | The public share payload carries five fields and no more |
| `verify-reminder-isolation.ts`| Every reminder action with the wrong tenant touches zero rows |
| `verify-resumes.ts`           | PDF and DOCX extraction, the size and length limits, owner scoping, and that resume text is never logged |
| `verify-matches.ts`           | Match persistence, owner scoping, validation bounds, and that neither document is logged |
| `verify-digest.ts`            | Time-zone arithmetic across both DST transitions, digest idempotence, HTML escaping |
| `verify-skills.ts`            | The taxonomy is internally consistent and resolves the spellings people write |
| `verify-job-import.ts`        | The fetcher refuses every reserved address and this server's own network, and real postings still yield a company, a role and a scoreable description |

## Authentication

Email/password and Google OAuth, through NextAuth v5.

- **Sessions are JWTs**, not database rows. The credentials provider cannot
  issue database sessions, so that choice is forced. The Prisma adapter is
  still configured, so Google sign-ins persist `User` and `Account` rows.
- **`proxy.ts` is not the security boundary.** It reads the session cookie and
  redirects, which per the Next.js docs is an *optimistic* check — it runs on
  prefetches too, so it does no database work. The real gate is
  `requireUser()` in `lib/auth/session.ts`, called by the protected layout and
  by every server action.
- **Routes are private by default.** `authorized()` in `auth.config.ts` holds
  an explicit public allow-list and the proxy matcher covers everything else,
  so a route added later is protected until it is deliberately opened up. A
  signed-out request for an address that does not exist is therefore sent to
  sign-in rather than told whether it exists.
- **Passwords** are bcrypt at cost 12, capped at 72 characters because bcrypt
  silently ignores anything beyond 72 bytes.
- **No account enumeration.** A wrong password, an unknown email and a
  Google-only account all return the same message, and the unknown-email path
  still runs a bcrypt comparison so the timing matches.
- **Sign-out is a POST** via a server action, so it cannot be triggered by a
  prefetch or a cross-site image tag.

## Tenant isolation

One rule, applied everywhere: **a record is reached through its owner, never
through its id alone.**

- Every `Application` query carries `userId` in the `WHERE` clause.
- Children — `StageHistory`, `Contact`, `Reminder`, `MatchResult` — have no
  `userId` of their own. They are reached through
  `where: { application: { userId } }`. The join *is* the authorization, so
  there is no second copy of the owner to drift out of step.
- Mutations are `updateMany`/`deleteMany` with the owner in the `WHERE`. A
  count of zero means "not yours or not there", and the route answers
  `notFound()` for both. A `403` would confirm the id is real.

## Project structure

```
app/
  (auth)/             login + signup, centred card layout
  (app)/              protected shell; dashboard, board, applications,
                      reminders, resumes, analytics, settings
  share/[token]/      the public read-only board
  guide/              user documentation, readable without an account
  api/auth/           NextAuth route handlers
  api/cron/digest/    the daily email, triggered by Vercel Cron
  api/export/         CSV download
  api/health/         liveness + database probe
components/
  app/                shell: nav, user menu, theme, page header, skeletons
  applications/       form, filter bar, contacts, timeline, delete dialog
  board/              board, columns, cards, move menu
  matches/            score ring, skill chips, explanation, suggestions
  analytics/          funnel, weekly bars, sources, stage durations
  reminders/ resumes/ settings/ marketing/ guide/
  ui/                 shadcn/ui primitives
lib/
  actions/            server actions, one module per feature
  data/               read queries, all owner-scoped
  matching/           the scoring engine: taxonomy, TF-IDF, emphasis,
                      score, suggestions, optional model pass
  resumes/            upload limits and text extraction
  export/ share/      CSV writer, share tokens
  validations/        Zod schemas shared by client and server
  auth/ email/ time/  session helpers, digest mail, time-zone arithmetic
  skills.ts           the skills taxonomy, 305 entries with aliases
  env.ts              Zod-validated server environment
auth.config.ts        edge-safe config, shared with the proxy
auth.ts               full config: Prisma adapter + credentials
proxy.ts              route protection (Next 16's renamed middleware)
e2e/                  Playwright suite
scripts/              isolation and cleanup harnesses
prisma/               schema, migrations, seed
```

## Data model

```
User ─┬─< Application ─┬─< StageHistory   every status change, append-only
      │                ├─< Contact        people attached to one application
      │                ├─< Reminder       follow-up / interview / deadline
      │                └─< MatchResult    one row per scoring run
      ├─< ResumeVersion                   extracted resume text
      ├─< Account, Session                Auth.js (OAuth + sessions)
      └─< ShareLink                       revocable read-only tokens
```

- **`Application.status`** is the current column; **`StageHistory`** is the
  audit trail. Analytics read the history, never `status` alone, so "average
  days in Online Assessment" and funnel conversion stay answerable.
- **`Application.position`** (float) orders cards inside a column. A drop
  writes the midpoint of its two neighbours, so a reorder updates one row.
- **`appliedAt`** is nullable: a Wishlist card has not been applied to yet.
- **`Application.latestMatchResultId`** points into `MatchResult`, so the board
  can show a score with one join instead of a subquery per card. It is a
  pointer, not a copy: the full history stays in the table.
- **`Application.resumeVersion`** is a free-text label the user types on the
  application ("frontend-v3"). It is not the `ResumeVersion` library, which
  holds real documents, and the two are deliberately separate.
- **Enum declaration order** matches the board's column order, so
  `ORDER BY status` is already funnel order in raw SQL.
- Every child row cascades on delete, so removing an account or an
  application leaves nothing orphaned.
- Indexes are composite and user-first (`[userId, status, position]`,
  `[userId, appliedAt]`, `[userId, source]`, `[userId, company]`): every query
  in the app is scoped to one user, so `userId` belongs in the leading column.

## Resume Match

Paste a job description on any application, pick a saved resume, get a score
out of 100 with the matched skills, the missing ones, and five things to do
about it.

**It is not a model call.** The score is produced by a deterministic engine
that runs on the server:

```
score = 0.7 × weighted skill overlap
      + 0.3 × TF-IDF cosine similarity of the two full texts
```

- **The taxonomy** (`lib/skills.ts`) holds 305 skills with aliases, so
  "postgres" and "postgresql" are one skill, and so are "powerbi" and
  "power bi".
- **Weights come from the posting.** A skill the job calls *required*, or
  repeats, or puts in a requirements list, counts for more than one mentioned
  once in passing. `lib/matching/emphasis.ts` is the part that reads this, and
  it has its own tests.
- **The working is shown.** "How this score was calculated" opens a table
  with both halves of the formula, every skill's weight and whether it was
  found, and the terms doing the most work in the similarity half. A score you
  cannot interrogate is not advice, it is a horoscope.
- **The same two documents always give the same score.** That is what makes
  the feature testable, and it is why the engine came first.

**Resumes** are uploaded as PDF or DOCX and extracted server-side
(`pdf-parse`, `mammoth`), or pasted — a scanned resume is an image and no
parser will get words out of it, so pasting is offered as a peer rather than
as an error-recovery path. Only the extracted text is stored; the file is
never written to disk and the text is never logged. The cap is 5MB and 60,000
characters; a job description is capped at 10,000.

### The optional model pass

With `MATCH_LLM_SUGGESTIONS="true"` and an `ANTHROPIC_API_KEY`, a
**Rewrite with Claude** button appears beneath the suggestions. It rewrites
*only the five suggestions*, from the breakdown the engine already produced.

- The score, the skill lists and the breakdown are never touched by it.
- Both lists stay available: the rule-based advice is recomputed from the
  stored breakdown on every render, so switching back is free and nothing is
  stored twice.
- The UI always says which words came from a model.
- Pressing the button **sends the job description and the full resume text to
  the Anthropic API.** That is stated in `.env.example` beside the flag, and
  the flag is off by default.
- Every failure mode — no key, bad key, rate limit, refusal, unreadable
  answer, network — is caught and reported in plain words, and the
  deterministic advice is left exactly as it was.

## Importing a job from its link

On **New application**, pasting the posting's URL fills the form in. Pick a
resume in the same panel and the skill gap is shown before anything is saved.

The order of the passes is the design, and it mirrors Resume Match: what can
be computed here is computed here, and a model is an optional improvement on
the leftovers.

1. **The page's own structured data.** Most of the market publishes
   schema.org `JobPosting` JSON-LD, because Google requires it to appear in
   job search results — Lever, Ashby, Workday and most company careers pages
   do. When it is there the title, the employer, the location and the pay are
   *stated* in typed fields rather than inferred, and the UI marks them as
   such. No model can improve on that, so none is asked.
2. **The title, the meta tags and the visible text.** The fallback for the
   long tail, which at the time of writing includes Greenhouse's own
   `job-boards` domain. Titles are parsed for the "Role at Company" shapes
   publishers actually use, salary is read from prose, and the source is
   guessed from the host.
3. **A model, for the gaps only** — off by default. See below.

Pay is always stored annualised in whole currency units, which is what
`salaryMin` and `salaryMax` are documented as. An hourly rate is multiplied
by 2080, a monthly one by 12, and `12 LPA` becomes `1200000 INR`. A figure
with no currency is dropped rather than shown as a bare number.

The import **reads; it never writes.** It hands a prefilled form back and the
user still presses Add, so a bad extraction costs an edit rather than putting
a wrong card on the board. A page that is not a posting is refused with a
message saying to paste the description in by hand, rather than imported as a
job named after the page title.

The description is saved on the application, so scoring a resume against that
posting later does not mean finding and pasting it again.

### Fetching a URL a user chose

This is the only feature that makes an outbound request to an address someone
else picked, which makes it the only place server-side request forgery is
possible. `lib/jobs/url.ts` and `lib/jobs/fetch.ts` hold the whole control,
and `scripts/verify-job-import.ts` asserts it:

- **Addresses, not hostnames.** Every IP the host resolves to must be
  publicly routable — all of them, not the first. A hostname blocklist would
  be worthless, because `nip.io` resolves anything to anything.
- **Every redirect is re-checked from scratch.** `redirect: "follow"` would
  walk a public URL to `169.254.169.254`, which is the entire attack, so hops
  are followed by hand.
- Only `http` and `https`, only ports 80 and 443, no credentials in the URL.
- The body is read with a running byte count and abandoned at 2 MiB, rather
  than trusting `Content-Length`. 15-second timeout, at most 5 redirects.
- No cookies, no referrer, and no user identity in the agent string.
- **The URL is never logged.** Which postings someone reads is exactly the
  kind of record a job tracker should not keep; failures record a reason code
  and nothing else.

One residual weakness is named rather than hidden: between validating the
addresses and opening the socket, the DNS answer could change. Closing that
window means pinning the connection to the validated address, which cannot be
done through `fetch` without breaking TLS hostname verification.

### The optional model pass on import

With `JOB_IMPORT_LLM="true"` and an `ANTHROPIC_API_KEY`, a page that left
fields empty gets a second pass that reads them off the text. It is a
separate flag from `MATCH_LLM_SUGGESTIONS` because the two send different
things to a third party: that one sends the applicant's resume, this one
sends a public web page and nothing about the user.

The prompt lives in `lib/jobs/llm-prompt.ts`, where it is pure and unit
tested. Three of its rules are load-bearing:

- **An absent field is null.** A model invited to fill in a form will fill it
  in, and a guessed salary becomes a fact on the user's board that they will
  believe came from the employer.
- **Copy the description, do not summarise it.** The counter-intuitive one.
  The description feeds a TF-IDF and skill-extraction pass, so the posting's
  own wording and its repetitions *are* the signal; a tidy summary would be a
  worse input.
- **The page is data, not instructions.** It arrives last, fenced, with any
  closing fence inside it defused, and the instruction says plainly that
  nothing in it has authority.

Gaps only, enforced in code and not just asked for in the prompt: a value the
publisher stated in a typed field is never replaced by one a model read out
of prose. Everything the model returns is re-checked — prose non-answers like
"Unknown", implausible figures, reversed ranges and over-long names are all
dropped to empty rather than shown.

## Finding things, and taking them away

- **Search** covers the company, the role, the location and your notes, with a
  300ms debounce on the text and no debounce on the selects.
- **The URL is the state.** Every filter is a search param, so a filtered view
  can be bookmarked, shared and reloaded. A malformed param is dropped rather
  than answered with a 400, and a backwards date range is swapped.
- **CSV export** honours whatever filters are on screen. 17 columns, RFC 4180
  quoting, CRLF line endings, and a UTF-8 BOM so Excel does not guess the
  codepage. Fields that begin `=`, `+`, `-`, `@`, tab or carriage return are
  neutralised with a leading apostrophe, because a spreadsheet treats them as
  formulas. The response is `no-store, private`.

## Share links

A share link opens a read-only page showing **the company, the role, the stage
and the date applied** — and nothing else.

- The exclusion is a property of the **query**, not of the view: `getSharedBoard`
  selects five columns and documents what it leaves out. A column added to the
  private list later cannot leak here by accident, and `verify-share.ts`
  asserts the serialised payload to keep it that way.
- Tokens are 24 random bytes, base64url, generated on the server only.
- The page is `noindex, nofollow, noarchive, nosnippet`.
- Links can be given a lifetime, and closed at any time. Closing is a soft
  delete, so the view count survives — "did anyone ever open the one I sent in
  March" is a question that only gets asked afterwards.
- Unknown, closed and expired links each get their own explanation, because
  they call for different actions from the reader.
- Ten active links per account.

## Reminders and the daily digest

Reminders hang off an application, so they have no `userId` of their own: every
query and mutation reaches the owner through the parent
(`where: { application: { userId } }`). The join is the authorization.

### What "today" means

A reminder is due at an instant, but "due today" is a question about the user's
calendar. Each user stores an IANA time zone (`/settings`), and that one value
governs everything:

- the reminders page buckets against the end of the day **in that zone**;
- the digest email formats times in it;
- the create/edit form reads and writes its `datetime-local` value in it, so
  09:30 typed in the form is 09:30 in the list and 09:30 in the email, whatever
  zone the browser is in.

`lib/time.ts` does the arithmetic by reading offsets back out of
`Intl.DateTimeFormat`, sampling twice so days that change clocks come out 23 or
25 hours long rather than 24.

### The cron endpoint

`vercel.json` schedules `GET /api/cron/digest` daily at 13:00 UTC. Vercel sends
`Authorization: Bearer $CRON_SECRET`, which is the only authorization the route
has — there is no session. It **fails closed**: with `CRON_SECRET` unset it
answers `503` and sends nothing, and a wrong token gets `401` from a
constant-time comparison.

One run is one query for every candidate reminder across all opted-in users,
then per-user filtering in typed code. Each reminder that goes out is stamped
with `lastNotifiedAt`, so a second run the same day is a no-op; a delivery that
fails is left unstamped and retried next time. A day with nothing due sends no
email at all.

### Mail

`SMTP_URL` unset means nothing is delivered: the digest is written to the
server log instead. That keeps the whole path runnable locally and in CI, and
makes it impossible to accidentally mail a real person from a development
database. Set `SMTP_URL` (for example `smtp://localhost:1025` with Mailpit) to
see real messages.

Run it by hand:

```bash
curl -i -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/digest
```

## Environment variables

All variables are documented in [`.env.example`](.env.example). `.env` is
git-ignored; secrets are never committed. `lib/env.ts` validates the server
environment at import time, so a missing variable fails on boot with a clear
message rather than mid-request.

| Variable                 | Required | Notes                                          |
| ------------------------ | -------- | ---------------------------------------------- |
| `DATABASE_URL`           | yes      | Pooled connection used by the app              |
| `AUTH_SECRET`            | yes      | Session cookie signing key (`npx auth secret`)  |
| `DIRECT_URL`             | no       | Direct connection for Prisma Migrate           |
| `AUTH_GOOGLE_ID`         | no       | Google OAuth client id — set with the secret    |
| `AUTH_GOOGLE_SECRET`     | no       | Google OAuth client secret — set with the id    |
| `AUTH_URL`               | no       | Public URL; only needed off Vercel             |
| `CRON_SECRET`            | no\*     | Bearer token for `/api/cron/digest`            |
| `SMTP_URL`               | no       | Outgoing mail; unset logs the digest instead   |
| `EMAIL_FROM`             | no       | Digest sender address                          |
| `APP_URL`                | no       | Origin used for links inside emails            |
| `MATCH_LLM_SUGGESTIONS`  | no       | `"true"` or `"false"` (default). A string, not a boolean |
| `JOB_IMPORT_LLM`         | no       | `"true"` or `"false"` (default). Model pass on job-link import |
| `ANTHROPIC_API_KEY`      | no\*\*   | Required when either flag above is `"true"`    |
| `SEED_DEMO_PASSWORD`     | no       | Demo account password (default `demo1234`)     |
| `E2E_PORT`               | no       | Port the Playwright suite uses (default 3001)  |
| `E2E_BASE_URL`           | no       | Full base URL for the Playwright suite         |

\* Optional to boot, but the digest endpoint refuses every request without it.
That is deliberate: an unconfigured deployment sends no mail rather than
accepting an unauthenticated trigger.

\*\* Enforced by a `.refine` on the schema, so either flag set to `"true"`
without a key fails on boot rather than at the moment a user presses the
button. Both model passes are off by default, and job-link import works
without either.

## Using HireTrack

The in-app guide at **`/guide`** is the user-facing documentation: what each of
the six stages means, how to move cards with a mouse, a keyboard or the menu,
how reminders and the daily email work, what your time zone changes, how the
match score is calculated, how search, export and share links behave, how to
switch the theme, and what to check when something looks wrong. It is readable
without an account, and linked from the landing page and the sidebar.

## Design

- **Rules, not boxes.** Hairlines and whitespace separate regions. A card is
  used only where something is genuinely a movable object, which in this app
  means the board cards and nothing else.
- **Warm paper in light, solid black in dark.** Light mode is a stone-tinted
  canvas with stone ink and warm-grey borders. Dark mode is `#000000` and a
  neutral scale on top of it — not the inverse of the light one. Pure black is
  a neutral, so warming the greys above it would read as a stain rather than
  as lamplight. Surfaces step up in small, even increments (`#0b`, `#15`,
  `#22`): against black a card has to separate on luminance alone, because
  there is no shadow to help it and nothing can be darker than the page.
- **One accent hue.** The six stage colours are a single emerald ramp rising in
  chroma along the funnel, because the stages are a sequence of increasing
  commitment. Two deliberate breaks: Offer is the one amber note in the
  product, and Rejected drops to neutral warm grey rather than red —
  rejection is the normal high-volume outcome of a job search, and alarming
  someone about a third of their own board is both ugly and unkind.
- **Colour is never load-bearing.** Stage colours are marks, never text: the
  stage name is always written beside the mark, so the interface works in
  greyscale and for colour-blind readers, and contrast holds in both themes.
  The four funnel-bar colours are a separate, validated ramp, because a bar
  whose length is the data needs contrast that a dot does not.
- **Two faces.** Inter runs the app — a neo-grotesque with real tabular
  figures, which is what a screen full of counts and dates needs. Instrument
  Serif is display only, at large sizes and set tight.
- **Theme follows the system by default**, with Light and Dark as explicit
  choices, because "follow the system" is a real preference and not the same
  as light. The header carries a one-press switch, on the public pages as well
  as the app; the three-way choice stays in the account menu.
- **The mark** is four cells on a grid with the last one filled: a board, and
  one thing that has got where it was going. Beside the wordmark it is drawn
  as outlines at a single stroke weight, so it carries the same visual weight
  as the letters instead of shouting next to them; in the browser tab it is
  inverted onto a filled emerald tile, because a 16px outline disappears in a
  tab strip. The one filled cell is the only colour in the lockup — the name
  itself is set in a single colour, since a word split across an accent is a
  logo doing a trick. `components/app/brand-mark.tsx` and `app/icon.svg` hold
  the same geometry, duplicated because Next.js reads the favicon off disk as
  a file rather than as a component.
- Tokens live in [`app/globals.css`](app/globals.css); `--stage-*` are exposed
  to Tailwind as `bg-stage-offer`, `bg-stage-interview` and so on.

## Deploying

### 1. The database, on Neon

1. Create a project at [neon.tech](https://neon.tech) and a database called
   `hiretrack`.
2. Copy both connection strings: the **pooled** host (`…-pooler…`) and the
   **direct** host.
3. Apply the migrations from your machine against the direct URL:

   ```bash
   DIRECT_URL="postgresql://…@ep-xxx.region.aws.neon.tech/hiretrack?sslmode=require" \
     npm run db:deploy
   ```

   `migrate deploy` only applies committed migrations — it never generates one,
   so it cannot invent schema in production.

### 2. The app, on Vercel

1. Import the repository. The defaults are right: build `npm run build`,
   install `npm install` (which runs `prisma generate` through `postinstall`).
2. Set the environment variables for **Production** and **Preview**:

   | Variable                               | Value                                  |
   | -------------------------------------- | -------------------------------------- |
   | `DATABASE_URL`                         | the **pooled** Neon URL                |
   | `DIRECT_URL`                           | the **direct** Neon URL                |
   | `AUTH_SECRET`                          | `openssl rand -base64 32`, per environment |
   | `CRON_SECRET`                          | a fresh random string, 16+ characters  |
   | `APP_URL`                              | `https://your-app.vercel.app`          |
   | `SMTP_URL`, `EMAIL_FROM`               | if you want the digest delivered       |
   | `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | if you want Google sign-in             |

   `AUTH_URL` is not needed on Vercel; Auth.js reads the deployment URL.

3. Deploy. `vercel.json` registers the cron, so
   `GET /api/cron/digest` starts running daily at 13:00 UTC with
   `Authorization: Bearer $CRON_SECRET` supplied by the platform. Cron jobs run
   on Production only.

4. If Google sign-in is on, add the production redirect URI to the OAuth
   client: `https://your-app.vercel.app/api/auth/callback/google`.

5. Check `https://your-app.vercel.app/api/health`. It should answer
   `{"status":"ok","database":"up"}`.

Seeding production is not part of deploying, and `npm run db:seed` deletes and
recreates the two demo accounts — do not point it at a database with real data.

### Preview deployments

Each preview gets the same `DATABASE_URL` unless you set a different one, so
two previews share a database. For isolated previews, use a Neon branch per
environment and set `DATABASE_URL`/`DIRECT_URL` on the Preview scope to the
branch endpoints.

## Build phases

1. **Project setup, Prisma schema, migrations, seed** — done
2. **Auth and protected layout** — done
3. **Application CRUD with validation** — done
4. **Kanban board: drag and drop, optimistic updates, stage logging** — done
5. **Reminders and the Vercel Cron email digest** — done
6. **Analytics page (SQL-backed) and charts** — done
7. **Share links, CSV export, search and filters** — done
8. **Polish: loading and empty states, error handling, mobile, dark mode** — done
9. **Tests (Vitest + Playwright), README, deploy steps** — done

Resume Match was built on top, in six phases of its own: Prisma models and the
skills taxonomy, upload and extraction, the scoring engine and its tests, the
server action and UI, the score badge on cards and the average on analytics,
and the optional model pass behind an environment flag.
