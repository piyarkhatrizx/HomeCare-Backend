# Implementation Plan: Home Care Backend

## Overview
One site holding every applicant who applies through the job listing, where the owner can approve or decline them, track custom statuses and notes, call them in the browser (Twilio), open a Gmail draft to them, and run an ElevenLabs robot caller over the approved applicants. Built as a new Next.js project that reuses pieces of `~/Desktop/Talon-Backend`. Specs: `SPEC.md` (map) and `SPEC-<module>.md` for storage, design-system, intake, applicant-crm, auto-caller, outreach (all approved).

Task list: `tasks/todo.md` (default target, no external tracker).

## Architecture Decisions
- **Copy, don't import, from Talon.** Talon is never modified. Each copied file is adapted (async store, new design tokens, no preset statuses, no custom job fields).
- **Async store from day one** (`lib/store`), CSV adapter now, Supabase adapter later. Every page and route goes through typed accessors in `lib/data.ts`, never `fs`.
- **Vertical slices.** After the foundation, each task delivers something you can open in the browser, not a layer.
- **Design system before pages**, so no page is built in the old look and restyled later.
- **Mock modes for ElevenLabs and Twilio** (default), so everything is testable with no keys; live mode is env vars only.
- **Single job:** the `jobs` table holds one row; Talon's per-job custom fields (`job_fields`, `application_field_values`) and job-postings pages are dropped. (Assumption; see Open Questions.)
- **Deferred to the end, not forgotten:** third-party login and the Supabase adapter. Both are required before hosting; neither is needed for local testing.

## Task List
See `tasks/todo.md` for the full tasks with acceptance criteria. Order:

### Phase 0: Scaffold
- T1 Project scaffold

### Phase 1: storage
- T2 Async store + CSV adapter + contract tests
- T3 Typed data layer and schema
- T4 Small seed data + driver switch
- Checkpoint A

### Phase 2: design-system
- T5 Tokens, themes, status palette
- T6 Form and feedback components
- T7 App shell, table, showcase page
- Checkpoint B

### Phase 3: intake
- T8 Intake logic + `POST /api/apply`
- T9 `/apply` page
- Checkpoint C

### Phase 4: applicant-crm
- T10 Applicant list
- T11 Approve / Decline + filter
- T12 Custom statuses
- T12a Job settings (edit title and location)
- T13 Detail page, notes, timeline
- Checkpoint D

### Phase 4b: follow-up (added after Checkpoint D)
- T13a Reply data model, token, settings page (question + channel)
- T13b Reply page + `/apply` on-page question
- T13c Reply in the applicant list, filter and detail (+ manual answer)
- Checkpoint D2 (on-page and manual flow works)
- T13d Text and email senders (mock + live), auto-send, resend
- T13e Inbound text replies
- Checkpoint D3

### Phase 5: auto-caller
- T14 ElevenLabs client + initiate route (reply-Yes only)
- T15 Post-call webhook + call logs
- T16 Calling page
- T17 Agent lead feed
- Checkpoint E

### Phase 6: outreach
- T18 Email button (Gmail link)
- T19 Twilio routes (mock + live)
- T20 Call panel
- Checkpoint F

### Phase 7: before hosting (do not start without a go-ahead)
- T21 Owner login via third-party provider
- T22 Supabase adapter
- Checkpoint G (live smoke tests with your keys)

## Scope change log
- 2026-10-13, after Checkpoint D: added the `follow-up` module (yes/no/other question via page, text or email) and changed the auto-caller to call only applicants who replied Yes. See SPEC-follow-up.md.

## Risks and Mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| Async conversion of Talon code hides bugs (it relied on sync calls for dedupe) | High | Write-mutex in CSV adapter + a concurrent-submit test in T2 and T8 |
| Notion look takes several rounds to feel right | Med | Showcase page in T7 and a checkpoint to eyeball both themes before pages use it |
| ElevenLabs webhook voicemail inference is unreliable | Med | Unclear outcomes flagged "check"; only verifiable with real calls later |
| Twilio browser-calling setup details unverified | Med | T19 starts by reading Twilio's docs; mock mode keeps UI work unblocked |
| Live webhooks need a public URL | Low | ngrok for testing; documented in checklists |
| Applicant data is personal info | High | `data/` gitignored; login + Supabase before any hosting (T21/T22); no real data in tests |
| US text messaging needs A2P 10DLC registration; texts may not deliver until approved | Med | Page and manual channels work first; SMS built behind mock mode; registration is your account step |
| Email scanners could auto-click Yes/No links | Med | Reply links require a confirm click; GET never records an answer |
| Consent wording is a placeholder | Med | One constant, you edit it; not legal advice |

## Decisions (resolved)
1. One job: Talon's custom job fields and job-postings pages are dropped.
2. Job title and location are editable in the app (new task T12a, a Job settings page); the seed uses a placeholder title and location, and the apply page heading reads from the job row.
3. No screening questions on the apply form for now.
4. `git init` in T1, local only, no commits until asked.
