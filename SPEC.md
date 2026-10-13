# Capability Map: Home Care Backend

Status: APPROVED by user (map, order, location, vendors). Module specs are written and reviewed one at a time.

## Goal
One site that holds every applicant (name, email, phone, screening answers, message) from all job boards, so the owner can call, email, note and mark them fast, then let an ElevenLabs agent auto-call the applicants who answered "yes" to the screening question.

## Decisions (made)
- New project: `~/Desktop/Home-Care-Backend`. Reuses code copied from `~/Desktop/Talon-Backend`; Talon itself is not modified.
- Intake: own apply site (`/apply`, `POST /api/apply`). Applicants click out of Indeed/LinkedIn to it. API Anything scraping is out of scope (possible later add-on).
- Calling: Twilio. Email: Gmail. Auto-calls: ElevenLabs (carried over from Talon).
- Database: Supabase eventually. For now local CSV files behind a storage interface so the switch is one adapter, not a rewrite.
- Stack (inherited from Talon): Next.js 15 App Router, React 19, TypeScript, Tailwind 4, zod, vitest.

## Modules

| Module id | Responsibility | Depends on | Reuse from Talon |
|---|---|---|---|
| storage | Async storage interface, CSV adapter now, Supabase adapter later | none | `lib/store.ts` (CSV engine), `test/store.test.ts` |
| design-system | Notion-style tokens, light/dark, shared components, status palette | none | `styles/tokens.css` structure only (new look) |
| intake | Apply form + API, dedupe, decision column + approved filter | storage, design-system | `app/apply`, `app/api/apply`, `lib/intake.ts`, `lib/caregiver-application.ts` |
| applicant-crm | Applicant list/detail, notes, pinned notes, approve/decline, custom colored statuses | storage, design-system, intake | `app/applicants`, `app/candidates`, `components/note-composer.tsx`, statuses |
| follow-up | Follow-up yes/no/other question by page, text or email; reply capture, column and filter | storage, design-system, intake, applicant-crm | none (new) |
| auto-caller | ElevenLabs calls to applicants who replied Yes, queue page, webhook, call logs | storage, intake, applicant-crm, follow-up | `app/calling`, `app/api/calls/*`, `app/api/webhooks/elevenlabs`, `app/api/leads`, `lib/calls` |
| outreach | Real in-app calling (Twilio) and one-click Gmail compose link per applicant | storage, applicant-crm | `components/call-button.tsx` (replace the simulation) |

Build order: storage -> design-system -> intake -> applicant-crm -> follow-up -> auto-caller -> outreach

Module ids are fixed. Each gets `SPEC-<id>.md` in this folder.

## Spec status
- [x] SPEC-storage.md (approved; open questions resolved)
- [x] SPEC-design-system.md (approved: lucide-react ok, blue accent, sidebar Applicants/Calling/Settings)
- [x] SPEC-intake.md (approved)
- [x] SPEC-applicant-crm.md (approved)
- [ ] SPEC-follow-up.md (drafted 2026-10-13, awaiting review; added after Checkpoint D)
- [x] SPEC-auto-caller.md (approved; amended: calls only applicants whose follow-up reply is Yes)
- [x] SPEC-outreach.md (approved with changes: email opens Gmail compose)

## Later (not in this build)
- `indeed-import`: pull applicants who apply inside Indeed via API Anything. Checked 2026-10-13: API Anything has no Indeed site (only airbnb, amazon, goodreads, google-flights, hacker-news, instagram, linkedin, x, youtube), and its LinkedIn operations are profile/company/people reads, not applicant retrieval. It would need a new operation learned from Indeed's logged-in employer site, so it is unproven and may break when Indeed changes. Needs its own spike before a spec.

