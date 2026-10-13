# Spec: intake

## Objective
Applicants from any job board click an out-of-site "Apply" button, land on our `/apply` page, and their name, email, phone, screening answers and optional message are saved to our database. Repeat applicants are merged, not duplicated. The owner can filter to applicants who answered **yes** to the screening question, which is the list the auto-caller works from.

User: applicants (public, mobile-heavy) and the owner (filter and review).

Depends on: `storage`.

## Tech Stack
Next.js 15 App Router, React 19, TypeScript, zod, vitest. No new dependencies.

## Behavior
0. One job only: `/apply` always resolves to the single open job. No `/apply/[slug]` route and no per-job logic.
1. `GET /apply` renders the form. `?source=indeed|linkedin|...` is read from the URL and stored, so the owner can see which board each applicant came from. Unknown or missing source falls back to `APPLY_FORM`.
2. `POST /api/apply` validates with zod, resolves the job, dedupes on normalized email then phone (never name), writes the application, and writes an activity row.
3. A repeat application to the same job keeps the existing status and source and merges screening answers (Talon's current rule). A different job creates a new application for the same person.
4. New field: optional `message` (free text, max 1000 chars) stored with the application.
5. Yes/no is a manual **decision**, not a form question (for now). Each application has `decision`: `PENDING` (default), `APPROVED` or `DECLINED`. **APPROVED = yes.** Applicants list and `/api/leads` accept `?decision=approved`; the auto-caller uses that. The approve/decline buttons live in `applicant-crm`; intake owns the column, the default and the filter. A screening question can replace the manual step later without changing the column.
6. **Consent line** at the bottom of the form, plain text under the Submit button: that by applying they agree to be contacted about this job by phone, text, email, and automated or AI-assisted calls at the number given. Wording is a placeholder for you to edit; it lives in one constant (`CONSENT_TEXT`). Submitting counts as consent; no extra checkbox. The submission stores `consent_text` and a timestamp with the application so there is a record of what they agreed to.
7. Responses never leak internals: validation errors are field-level, everything else is a generic 500.

## Commands
```
Dev:   npm run dev
Test:  npm test -- test/intake
Build: npm run build
Lint:  npm run lint
```

## Project Structure
```
app/apply/page.tsx, app/apply/apply-form.tsx   (copied, then edited)
app/api/apply/route.ts                          (copied; [slug] routes dropped)
lib/intake.ts                  -> intakeApplication(), made async over storage
lib/application-form.ts        -> zod schema, replaces caregiver-application.ts
lib/normalize.ts, lib/application-source.ts   (copied)
test/intake/                   -> intake.test.ts, decision.test.ts, apply-route.test.ts
```

## Code Style
Same as Talon: pure functions in `lib/`, thin route handlers, zod at the boundary.
```ts
export const DECISIONS = ["PENDING", "APPROVED", "DECLINED"] as const;
export type Decision = (typeof DECISIONS)[number];
```

## Testing Strategy
Port Talon's `test/intake/*` and `test/api/*` (async). Add: new applications default to PENDING, `?decision=` filter returns only matches, `message` length limit, `source` param parsing and fallback, dedupe by email then by phone, concurrent double-submit yields one applicant (uses the storage write mutex). No browser tests; verify the form manually on a phone-width viewport.

## Boundaries
- Always: validate input at the API; normalize email and phone before comparing; log an activity row per submission.
- Ask first: adding spam protection (captcha, rate limit, honeypot); changing the screening questions or adding a form-based yes/no question; adding fields beyond name, email, phone, message, screening, consent record.
- Never: dedupe on name; return stack traces or row ids of other applicants; trust `source` from the client for anything beyond display; store anything the form doesn't ask for.

## Success Criteria
1. Submitting the form on a phone creates one applicant with correct fields and source, visible in the CSV.
2. Submitting twice with the same email or phone creates one person, not two.
3. `?decision=approved` returns exactly the approved applicants; new ones start PENDING.
4. Missing or invalid fields return field-level errors; the server never crashes on bad input.
5. `npm test` and `npm run build` pass.

## Decisions (resolved)
1. Yes = manually APPROVED by the owner. A form screening question is deferred.
2. One job only.
3. No spam protection: the form is only linked from the job listing. Revisit only if junk submissions appear.
4. In-Indeed applicants are out of scope for this module. API Anything import is a possible later module (see SPEC.md).
