# Task List: Home Care Backend

Conventions: Verify commands run from the project root. "Tests" = `npm test -- <path>`. Every task also clears: `npm run lint` and `npm run build` pass. Scope: S = 1-2 files, M = 3-5 files.

## Phase 0: Scaffold

- [x] **T1: Project scaffold**
  - Description: Create the Next.js 15 project in this folder using Talon's config as the base.
  - Acceptance:
    - [ ] `package.json` (name `home-care-backend`, Talon's deps minus unused ones), tsconfig, next/eslint/postcss/vitest configs copied
    - [ ] `.gitignore` ignores `data/*.csv`, `.env.local`, `node_modules`, `.next`; `.env.example` lists names only
    - [ ] A hello page renders; one trivial vitest test passes
    - [ ] `git init`, no commit
  - Verify: `npm install && npm test && npm run build`; `npm run dev` opens a page
  - Depends on: none | Files: configs, `app/layout.tsx`, `app/page.tsx`, `test/smoke.test.ts` | Scope: M

## Phase 1: storage

- [x] **T2: Async store + CSV adapter + contract tests**
  - Description: `Store` interface, CSV adapter (Talon's engine, async, with an in-process write mutex), supabase stub, `STORE_DRIVER` switch.
  - Acceptance:
    - [ ] `lib/store/{types,csv,supabase,index}.ts` per SPEC-storage
    - [ ] Contract suite passes on the CSV adapter (insert ids, collision, update keeps position, remove, unknown column, CSV quoting round trip, 20 concurrent inserts yield unique ids and no lost rows)
    - [ ] `STORE_DRIVER=supabase` throws a clear "not implemented" error
    - [ ] No `fs` import outside `lib/store/csv.ts`
  - Verify: `npm test -- test/store`
  - Depends on: T1 | Files: `lib/store/*`, `test/store/*` | Scope: M

- [x] **T3: Typed data layer and schema**
  - Description: `lib/data.ts` async accessors for the trimmed schema: applicants (with `decision`, `status_id`, consent fields, message), jobs, statuses (id, label, color, sort_order, active), notes, call_logs (+`source`), activity.
  - Acceptance:
    - [ ] Types and mappers per SPEC-storage conventions (strings in CSV, typed out)
    - [ ] Accessors: list/find/insert/patch for each table; `decision` defaults PENDING; empty statuses table is valid
    - [ ] Ported Talon `data` tests pass, updated for async
  - Verify: `npm test -- test/data`
  - Depends on: T2 | Files: `lib/data.ts`, `lib/normalize.ts`, `lib/activity/*`, `test/data.test.ts` | Scope: M

- [x] **T4: Small seed data + driver switch**
  - Description: Rewrite `scripts/seed.py` to generate a small demo set; `npm run seed`.
  - Acceptance:
    - [ ] 1 job, about 12 applicants (mixed decisions, a few without phone/email gaps), 3 statuses are NOT seeded (list starts empty), a few notes and call logs
    - [ ] Re-running resets cleanly; output matches the CSV headers the adapter expects (a test loads the seed through the store)
  - Verify: `npm run seed && npm test -- test/seed`
  - Depends on: T3 | Files: `scripts/seed.py`, `data/*.csv`, `test/seed.test.ts` | Scope: S

### Checkpoint A: Storage done
- [x] Tests, lint, build pass; seed loads; no `fs` outside the adapter; review with you (awaiting your OK)

## Phase 2: design-system

- [x] **T5: Tokens, themes, status palette**
  - Description: `styles/tokens.css` (light + dark), no-flash theme script, ThemeToggle, `lib/palette.ts` with 10 status colors.
  - Acceptance:
    - [ ] All colors are variables; 10 colors each have light/dark bg/fg
    - [ ] Theme follows system, toggle persists, no flash on reload
    - [ ] Tests: `isStatusColor`; every palette variable exists in tokens.css; no hex outside tokens.css; AA contrast (4.5:1) for all tag pairs in both themes
  - Verify: `npm test -- test/ui`; toggle theme in the browser
  - Depends on: T1 | Files: `styles/tokens.css`, `app/globals.css`, `lib/palette.ts`, `components/ui/theme-toggle.tsx`, `test/ui/*` | Scope: M

- [x] **T6: Form and feedback components**
  - Description: Button (4 variants), Input, Textarea, Select/Dropdown, Tag, Dialog, Toast, Tooltip, EmptyState using tokens, with `lucide-react` icons.
  - Acceptance:
    - [ ] Each works in both themes, keyboard focus visible, labeled controls
    - [ ] No business logic inside `components/ui`
  - Verify: build + view on the showcase page (T7); lint
  - Depends on: T5 | Files: `components/ui/*` (about 5 files per sitting; split if needed) | Scope: M

- [x] **T7: App shell, table, showcase page**
  - Description: AppShell with slim sidebar (Applicants, Calling, Settings), PageHeader, Table, and `/design-system` showing everything.
  - Acceptance:
    - [ ] Sidebar highlights the current page; content max width; Notion-style row hover and quiet header
    - [ ] `/design-system` renders every component in light and dark
  - Verify: `npm run dev`, open `/design-system` in both themes; build
  - Depends on: T6 | Files: `components/ui/app-shell.tsx`, `table.tsx`, `page-header.tsx`, `app/design-system/page.tsx`, `app/layout.tsx` | Scope: M

### Checkpoint B: Look approved
- [ ] You review `/design-system` in light and dark and approve or request changes before pages are built

## Phase 3: intake

- [x] **T8: Intake logic + `POST /api/apply`**
  - Description: Async `intakeApplication`, zod schema, route, consent record.
  - Acceptance:
    - [ ] Valid submit creates one applicant with `decision=PENDING`, `source` from `?source=` (fallback `APPLY_FORM`), message, `consent_text`, `consent_at`, and an activity row
    - [ ] Same email or phone twice merges (email first, then phone, never name); different job logic removed (one job)
    - [ ] Field-level validation errors; generic 500; 20 concurrent identical submits give one applicant
  - Verify: `npm test -- test/intake`
  - Depends on: T3 | Files: `lib/intake.ts`, `lib/application-form.ts`, `lib/application-source.ts`, `app/api/apply/route.ts`, `test/intake/*` | Scope: M

- [x] **T9: `/apply` page**
  - Description: Public form in the new design with consent line under Submit and a success state; phone-width layout.
  - Acceptance:
    - [ ] Fields: first/last name, phone, email, optional message; consent text from `CONSENT_TEXT`; errors shown per field
    - [ ] Works at 375px width; no sidebar on this page
    - [ ] A real submit appears in `data/applicants.csv`
  - Verify: manual submit in browser at desktop and phone width; build
  - Depends on: T7, T8 | Files: `app/apply/page.tsx`, `app/apply/apply-form.tsx`, `lib/consent.ts` | Scope: S

### Checkpoint C: Intake works
- [x] Submit twice with the same email: one row. Source param recorded. Review with you (awaiting your OK)

## Phase 4: applicant-crm

- [x] **T10: Applicant list**
  - Description: `/applicants` table: name, email, phone, applied, source, decision, status; search; sort newest first with Pending on top; URL params.
  - Acceptance:
    - [ ] Shows all seeded applicants; search by name/email/phone; empty state
    - [ ] `lib/list-params.ts` unit-tested
  - Verify: `npm test -- test/applicants`; open the page
  - Depends on: T7, T4 | Files: `app/applicants/page.tsx`, `components/applicants/*`, `lib/list-params.ts` | Scope: M

- [x] **T11: Approve / Decline + filter**
  - Description: `setDecision` action, buttons on rows, decision filter.
  - Acceptance:
    - [ ] Click sets; clicking the same value again returns to Pending; activity row written; invalid input rejected
    - [ ] Filter by Approved returns only approved; survives refresh
  - Verify: `npm test -- test/applicants`; click through in browser
  - Depends on: T10 | Files: `app/actions/decision.ts`, `components/decision-buttons.tsx`, `lib/decision.ts`, tests | Scope: M

- [x] **T12: Custom statuses**
  - Description: `/settings/statuses` (add, rename, recolor from the 10-color palette, reorder, hide), status picker on rows, status filter and chip.
  - Acceptance:
    - [ ] App works with zero statuses; create one and assign it; clear it; one per applicant
    - [ ] Deleting an in-use status is blocked (hide instead); invalid color rejected
  - Verify: `npm test -- test/applicants`; browser
  - Depends on: T10 | Files: `app/settings/statuses/*`, `app/actions/statuses.ts`, `components/status-picker.tsx`, tests | Scope: M

- [x] **T12a: Job settings**
  - Description: `/settings/job` form to edit the single job's title and location (and a short description); the apply page and sidebar read them.
  - Acceptance:
    - [ ] Edit and save persists; empty title rejected; apply page heading updates
    - [ ] Seed contains a placeholder job ("Caregiver", "Your city") so the app works before you edit it
  - Verify: `npm test -- test/job`; edit in the browser and reload `/apply`
  - Depends on: T7, T3 | Files: `app/settings/job/page.tsx`, `app/actions/job.ts`, `test/job/*` | Scope: S

- [x] **T13: Detail page, notes, timeline**
  - Description: `/candidates/[id]`: contact info, message, decision, status, notes (add, pin, 2000 chars), activity timeline.
  - Acceptance:
    - [ ] Notes sort pinned first, newest first; timeline shows decisions, status changes, notes, intake
    - [ ] Call and Email buttons present as disabled placeholders (wired in T18-T20)
  - Verify: `npm test -- test/applicants`; browser
  - Depends on: T11, T12 | Files: `app/candidates/[id]/page.tsx`, `app/actions/notes.ts`, `components/note-composer.tsx`, `components/activity-timeline.tsx`, tests | Scope: M

### Checkpoint D: CRM works
- [x] Apply -> appears in list -> approve -> set status -> add note. Review with you

## Phase 4b: follow-up (added after Checkpoint D; spec: SPEC-follow-up.md)

- [x] **T13a: Reply data model, token, settings**
  - Description: New columns (applicants and jobs), token generator, `/settings/follow-up` (question text, channel selector OFF/PAGE/TEXT/EMAIL, message preview). Token created at intake.
  - Acceptance:
    - [ ] Columns added to the store schema and data layer; seed and tests updated
    - [ ] Settings save validates question (1-300 chars when channel is not OFF) and channel; sidebar Settings page links to it
    - [ ] Every new applicant gets a unique 43+ char token; repeat applicants keep theirs
  - Verify: `npm test -- test/follow-up`
  - Depends on: Checkpoint D | Files: `lib/store/schema.ts`, `lib/data.ts`, `lib/follow-up/token.ts`, `lib/intake.ts`, `app/(app)/settings/follow-up/*`, `app/actions/follow-up.ts` | Scope: M

- [x] **T13b: Reply page + on-page question**
  - Description: Public `/reply/[token]` and `POST /api/reply`; shared Yes/No/Other form; `/apply` success screen shows the question when channel is PAGE.
  - Acceptance:
    - [ ] Yes, No, Other (text required, max 500) recorded with question snapshot, channel, time; latest answer wins; each logged
    - [ ] Unknown token shows a generic invalid page; GET never records anything
    - [ ] Apply with PAGE: success screen shows the question; answering records it; other channels show only "Application received"
  - Verify: `npm test -- test/follow-up`; manual in browser at phone width
  - Depends on: T13a | Files: `app/reply/[token]/page.tsx`, `components/follow-up/reply-form.tsx`, `app/api/reply/route.ts`, `lib/follow-up/reply.ts`, `app/apply/*` | Scope: M

- [x] **T13c: Reply in list, filter, detail + manual answer**
  - Acceptance:
    - [ ] Reply column (Yes green, No red, Other gray with text, Waiting, empty) and Reply filter (All, Yes, No, Other, Waiting, Not sent) in the list, in the URL params
    - [ ] Detail shows question, answer, channel, times, send status, copy reply link; manual answer dropdown logs channel MANUAL
  - Verify: `npm test -- test/applicants test/follow-up`; browser
  - Depends on: T13b | Files: `lib/list-params.ts`, `app/(app)/applicants/page.tsx`, `components/applicants/*`, `app/(app)/candidates/[id]/page.tsx`, `app/actions/follow-up.ts` | Scope: M

### Checkpoint D2: On-page and manual follow-up works
- [x] Apply with PAGE, answer Yes, see Yes in the list and filter by it. Review with you

- [x] **T13d: Text and email senders, auto-send, resend**
  - Description: Twilio SMS and Gmail (nodemailer) senders with mock mode; automatic send after intake for TEXT/EMAIL; best-effort; Resend button; sent once per applicant.
  - Acceptance:
    - [ ] Mock mode logs the message and shows copy-link; live needs only env vars; senders mocked in tests
    - [ ] Failure keeps the application, stores the error, shows Resend; repeat applicant is not re-sent; email Yes/No links need a confirm click
    - [ ] Missing APP_BASE_URL or keys gives a clear error, not a crash
  - Verify: `npm test -- test/follow-up`
  - Depends on: T13c, approval of `nodemailer` | Files: `lib/follow-up/{send,message,sms,email}.ts`, `lib/intake.ts`, `app/actions/follow-up.ts`, tests | Scope: M

- [x] **T13e: Inbound text replies**
  - Acceptance: `POST /api/twilio/sms` rejects bad Twilio signatures, ignores unknown numbers, matches sender phone to an applicant, records Yes/No/Other via `classifyTextReply`; replies to opted-out numbers never sent
  - Verify: `npm test -- test/follow-up`
  - Depends on: T13d | Files: `app/api/twilio/sms/route.ts`, `lib/follow-up/reply.ts`, tests | Scope: S

### Checkpoint D3: Follow-up complete in mock mode
- [x] All three channels work in mock mode; reply filter correct. Review with you (awaiting your OK)

## Phase 5: auto-caller

- [x] **T14: ElevenLabs client + initiate route**
  - Description: `lib/elevenlabs.ts` (mock/live), `lib/phone.ts` (`toE164`), `POST /api/calls/initiate`.
  - Acceptance:
    - [ ] Only reply-YES, non-archived, valid-phone ids are dialed; others skipped and reported
    - [ ] 24h guard flags recent calls; WRONG_NUMBER excluded; queue cap enforced; one at a time
    - [ ] Stores `conversation_id`; mock mode needs no keys; live sends the documented body (agent_id, agent_phone_number_id, to_number, dynamic_variables)
    - [ ] ElevenLabs is mocked in tests
  - Verify: `npm test -- test/calls test/api`
  - Depends on: T13e | Files: `lib/elevenlabs.ts`, `lib/phone.ts`, `app/api/calls/initiate/route.ts`, tests | Scope: M

- [x] **T15: Post-call webhook + call logs**
  - Description: `/api/webhooks/elevenlabs` verifying `ElevenLabs-Signature`, mapping to call logs; mock result generator.
  - Acceptance:
    - [ ] Valid signed event writes one call log + activity row, matched by `conversation_id`; replay ignored; bad signature 401; unknown id ignored
    - [ ] Handles `post_call_transcription` and `call_initiation_failure` (busy/no-answer -> NO_ANSWER); unclear outcomes flagged "check"
    - [ ] In mock mode a fake result arrives a few seconds after initiate
  - Verify: `npm test -- test/api`
  - Depends on: T14 | Files: `app/api/webhooks/elevenlabs/route.ts`, `lib/calls/*`, tests | Scope: M

- [x] **T16: Calling page**
  - Description: `/calling`: approved applicants, filters, checkboxes, queue panel, Start queue, live per-applicant results, recent calls; "Calling not configured" state.
  - Acceptance:
    - [ ] Only reply-Yes shown; select-all; reorder/remove; cap indicator; flagged recent calls need confirm
    - [ ] Mock run end to end: results appear on the page and in the applicant's call history
  - Verify: manual mock run in the browser; `npm test -- test/calling`
  - Depends on: T15 | Files: `app/calling/page.tsx`, `components/calling/*`, `lib/calls/queue.ts`, tests | Scope: M

- [x] **T17: Agent lead feed**
  - Description: `GET /api/leads` bearer-protected, approved only.
  - Acceptance: 401 without/with wrong key; constant-time compare; returns reply-Yes applicants only; tests pass
  - Verify: `npm test -- test/api`
  - Depends on: T11 | Files: `app/api/leads/route.ts`, `lib/api-auth.ts`, `lib/leads/query.ts`, tests | Scope: S

### Checkpoint E: Robot caller works in mock mode
- [x] Mark 3 applicants as replied Yes, start queue, see results and history. Review with you (awaiting your OK)

## Phase 6: outreach

- [x] **T18: Email button (Gmail link)**
  - Acceptance: opens `mail.google.com/mail/?view=cm&fs=1&to=...` in a new tab; encodes odd addresses; disabled with no email; writes one "Email opened" activity row; tests pass
  - Verify: `npm test -- test/outreach`; click it
  - Depends on: T13 | Files: `lib/gmail-link.ts`, `components/outreach/email-button.tsx`, `app/actions/email.ts`, tests | Scope: S

- [x] **T19: Twilio routes (mock + live)**
  - Description: Start by reading Twilio's Voice SDK docs to confirm the setup. Then token, TwiML voice, and status routes.
  - Acceptance:
    - [ ] Token only in live mode; TwiML dials only the stored applicant number; bad Twilio signature rejected; status callback writes duration once
    - [ ] Mock mode works with no env vars; Twilio mocked in tests; setup checklist verified against docs and corrected in SPEC-outreach if needed
  - Verify: `npm test -- test/outreach`
  - Depends on: T13 | Files: `app/api/twilio/*`, `lib/twilio.ts`, tests | Scope: M

- [x] **T20: Call panel**
  - Description: Browser call panel (mute, hang up, timer, notes), outcome required at end, logs call (`source=MANUAL`).
  - Acceptance: mock call completes and logs; disabled with no phone or not configured; WRONG_NUMBER warning; one call at a time
  - Verify: manual mock call; `npm test -- test/outreach`
  - Depends on: T19, T7 | Files: `components/outreach/call-panel.tsx`, `call-button.tsx` | Scope: M

### Checkpoint F: Everything works locally in mock mode
- [x] Full flow: apply -> approve -> call (manual, mock) -> email -> robot queue (mock). All tests, lint, build pass. Review with you

## Phase 7: before hosting (do not start without your go-ahead)

- [-] **T21: Owner login via third-party provider** (skipped by you: a third-party auth service will be added separately)
  - Acceptance: every page and API except `/apply`, `/api/apply`, and signature/bearer-protected agent endpoints requires login; `requireOwner()` is the single seam; unauthenticated initiate returns 401
  - Depends on: Checkpoint F; provider decision (Supabase Auth recommended) | Scope: M

- [x] **T22: Supabase adapter**
  - Acceptance: implements `Store`, passes the same contract suite; unique index on email and phone; migration SQL checked in; `STORE_DRIVER=supabase` works
  - Depends on: T2; new dependency approval for `@supabase/supabase-js` | Scope: M

### Checkpoint G: Live smoke tests (needs your keys, entered by you into `.env.local`)
- [ ] One real ElevenLabs call to your phone, one real Twilio browser call, webhook reachable via tunnel
