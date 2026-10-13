# Spec: applicant-crm

## Objective
One place to see every applicant, decide on them, and keep your own context: a list, a detail page, notes (with pinning), your own custom colored statuses, and Approve / Decline buttons. **Approve = yes**, and approved applicants are the ones the auto-caller will call.

User: the owner (plus possibly one other recruiter). Internal only.

Depends on: `storage`, `intake`.

## Tech Stack
Next.js 15 App Router (Server Components + server actions), React 19, TypeScript, Tailwind 4, Radix dropdown/dialog, TanStack Table, sonner, vitest. All already in Talon; no new dependencies.

## Behavior
1. **Applicant list** (`/applicants`): one row per applicant with name, email, phone, applied date, source, decision, status. Search by name/email/phone. Filters: decision (Pending / Approved / Declined), status, source. Default sort: newest first, Pending shown first.
2. **Approve / Decline** buttons on each row and on the detail page. One click sets `decision`; clicking again on the same value returns it to Pending. Each change writes an activity row.
3. **Detail page** (`/candidates/[id]`): contact info, the message they wrote, screening answers, decision, status, notes, activity timeline. Call and Email buttons are placeholders until `outreach` is built (Call keeps Talon's simulated modal for now).
4. **Notes:** add a note, pin or unpin it, newest first with pinned on top. Notes are plain text, max 2000 chars.
5. **Custom statuses (replaces the separate "marker" idea):** you create your own statuses, each with a name and a color you pick. None are pre-created. An applicant has at most one status, shown as a colored chip in the list and on the detail page, set from a dropdown and clearable. Manage them at `/settings/statuses`: add, rename, recolor, reorder, and hide (archive) a status. Deleting a status that applicants use is blocked; hide it instead. This is the personal marker: if you want a second, independent label later, it would be a separate "labels" feature.
6. **No built-in pipeline:** Talon's preset stages (New, Screening, ...), the board page and the "counts as open/closed" logic are dropped. Decision (Approve / Decline) is separate from status and is what the auto-caller uses.
7. All writes are server actions that validate input with zod and return `{ ok, error }`; the UI shows a toast.

## Commands
```
Dev:   npm run dev
Test:  npm test -- test/applicants
Build: npm run build
Lint:  npm run lint
```

## Project Structure
```
app/applicants/page.tsx               -> list page (server), reads searchParams
app/candidates/[id]/page.tsx          -> detail page
app/actions/decision.ts               -> setDecision()
app/actions/statuses.ts               -> create/update/archive status, setApplicantStatus()
app/actions/notes.ts                  -> addNote(), togglePinNote()
components/decision-buttons.tsx       -> Approve / Decline
components/status-picker.tsx          -> status dropdown + chip
app/settings/statuses/                -> manage statuses (copied from Talon, simplified)
components/note-composer.tsx, activity-timeline.tsx   (copied from Talon)
lib/decision.ts                       -> enum + labels
lib/list-params.ts                    -> copied, extended with decision/status params
test/applicants/                      -> decision, status, notes, list-params tests
```
Uses the `decision` column (added by `intake`) and `status_id` on applicants (blank by default) plus the `statuses` table (columns: id, label, color, sort_order, active). The statuses table starts empty.

## Code Style
Same as Talon: server page reads `searchParams`, maps rows with a `toRow` function, passes plain data to client components.
```ts
export async function setDecision(input: { applicationId: number; decision: Decision }): Promise<ActionResult> {
  const parsed = z.object({ applicationId: z.number().int().positive(), decision: z.enum(DECISIONS) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid decision" };
  await store.update("applicants", parsed.data.applicationId, { decision: parsed.data.decision });
  return { ok: true };
}
```

## Testing Strategy
Vitest, ported from Talon's `test/applicants` and `test/activity`, made async. Cover: decision toggle (set, set again returns to Pending), invalid decision rejected, status create/rename/recolor/archive, deleting an in-use status is blocked, setting and clearing an applicant's status, invalid color rejected, note add/pin/length limit, list filters by decision and status, default sort puts Pending first, each change writes an activity row. Verify the pages manually in `npm run dev` at desktop and phone width before calling it done.

## Boundaries
- Always: validate every action input; write an activity row for decisions, status changes, notes; go through `store`.
- Ask first: adding auth or multiple user accounts; deleting applicants (archive instead).
- Never: hard-delete an applicant or note from the UI; let a decision change silently skip the activity log; call external services from this module (that is `outreach` and `auto-caller`).

## Success Criteria
1. Every applicant from `intake` appears in the list; search finds them by name, email and phone.
2. Approve, Decline and the reset-to-Pending toggle work from the list and the detail page, and survive a refresh.
3. Filtering by Approved returns exactly the approved applicants.
4. Notes can be added and pinned; pinned notes sort first.
5. With no statuses created the app works; a status you create (name + color) can be assigned, cleared, and shows as a colored chip in the list.
6. `npm test` and `npm run build` pass.

## Decisions (resolved)
1. Personal marker = your own named, colored labels. Merged with statuses, since both are the same thing: custom statuses, created by you, none pre-created.
2. Single user, no login. Notes do not record an author.
3. Talon's preset pipeline and board page are removed.

4. Colors: fixed palette of about 10 colors (no free picker). One status per applicant.
5. Visual design is owned by the proposed `design-system` module, not this spec. This module uses its components.

## Amendment (2026-10-13)
The applicant list and detail page also show the follow-up **Reply** and filter by it. That column, filter and manual-answer control are specified and built in `SPEC-follow-up.md`. Approve/Decline no longer gates the auto-caller.
