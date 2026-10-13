# Spec: auto-caller

## Objective
From a Calling page, pick applicants who replied Yes, start a queue, and an ElevenLabs voice agent phones each one (through ElevenLabs' Twilio integration), asks the screening questions, and reports back. The app logs every call (outcome, duration, summary) on the applicant.

User: the owner. Depends on: `storage`, `design-system`, `intake`, `applicant-crm`, `follow-up`.

## Behavior
1. **Calling page** (`/calling`): lists applicants whose follow-up reply is **Yes** (`reply_type = YES`) and who have a dialable phone. Columns: name, phone, status, last call outcome, calls made. Filters: status, "not yet called". Checkboxes, "select all", and a queue panel showing call order, remove buttons and a cap (default 20 per run, setting in code).
2. **Start queue** calls `POST /api/calls/initiate` with application ids. The server **re-checks every id has reply YES, is not archived, and has a valid phone** before dialing. Anything else is skipped and reported, never dialed. Calls go out one at a time, in order; per-applicant success/failure shows on the page.
3. **Double-call guard:** an applicant called in the last 24h (any outcome except WRONG_NUMBER) is flagged in the list and requires an explicit confirm to include. Applicants marked with a call outcome WRONG_NUMBER are excluded.
4. **Webhook** `POST /api/webhooks/elevenlabs` receives ElevenLabs' own post-call events (per its docs): `post_call_transcription` (carries `conversation_id`, `analysis.transcript_summary`, `analysis.call_successful`, `analysis.data_collection_results`, `metadata.call_duration_secs`, `metadata.termination_reason`, transcript) and `call_initiation_failure` (`failure_reason`: busy, no-answer, unknown). Requests are verified with the `ElevenLabs-Signature` HMAC header and the webhook secret (use ElevenLabs' SDK `constructEvent`, which also checks the timestamp). The call is matched to an applicant by `conversation_id` stored when the call started, never by an id in the body. It stores a call log (disposition, duration, summary, answers to your agent's data-collection questions), writes an activity row, and updates "last call". Replays are ignored (dedupe by `conversation_id` + event type). The handler returns 200 quickly; ElevenLabs auto-disables a webhook after repeated failures. Disposition mapping: failure busy/no-answer -> NO_ANSWER; transcription with `call_successful` -> CONNECTED; voicemail is not reported as a failure by ElevenLabs, so it is inferred from `termination_reason` and the summary, with unknown cases left as CONNECTED + flagged "check".
5. **Call history** on the applicant detail page and a simple Calls tab on `/calling` (recent calls, outcome, duration).
6. **Agent lead feed** `GET /api/leads` (bearer-authenticated) returns applicants who replied Yes, as in Talon. Optional: the agent does not need it for outbound queue calls because the app passes the applicant's name as a dynamic variable at call time.
7. Phone numbers are normalized to E.164. US only for now (`+1`); non-US numbers are rejected with a clear message.
8. **Easy to connect (agent not ready yet):** `ELEVENLABS_MODE=mock|live`, default `mock`. In mock mode "Start queue" simulates calls locally (fake conversation id, a fake webhook result a few seconds later), so the whole flow can be built and tested with no keys. Switching to live needs only the env vars below. If live is selected with missing vars, the page says "Calling not configured" and Start is disabled.
9. **Manual only:** calls start only when you press Start queue. There is no scheduler, no cron, no auto-retry, and no calling-hours logic. Failed calls just show as failed; you re-queue them yourself.
10. **What the app sends to ElevenLabs per call:** `agent_id`, `agent_phone_number_id`, `to_number`, and `conversation_initiation_client_data.dynamic_variables` (`caller_name`, `first_name`, `applicant_id`; add more in your agent prompt as `{{first_name}}` etc.). Optional later: `telephony_call_config` (ring timeout, Twilio answering-machine detection, recording), which the docs say Twilio bills separately.

## Security (required before this is hosted anywhere)
- Talon's `/api/calls/initiate` has **no authentication** ("same-origin only"). Anyone who finds the URL could place paid calls. Here it must require the owner's login session.
- Talon has **no login at all**, so all applicant data would be public once deployed. A single-owner login is therefore required before any non-local deploy. It is a task in this module's plan: middleware guards every page and API except `/apply`, `/api/apply` and the ElevenLabs-called endpoints (signature/bearer protected). Local testing without it is fine; it must be on before any hosting.
- `/api/leads` and the webhook stay bearer-protected with `AGENT_API_KEY` (constant-time compare, already in Talon).
- **Login uses a third-party auth provider** (decided), not a home-made password. Which one is picked when this is built; since the database will be Supabase, **Supabase Auth** is my recommendation (one vendor, free tier, works with Next.js middleware). Until then the app runs locally with no login. The provider sits behind one `requireOwner()` function so it can be swapped.
- Secrets only in `.env.local` (gitignored); `.env.example` lists names only.

## Tech Stack
Next.js 15 route handlers + server actions, zod, vitest, ElevenLabs Conversational AI outbound-call API (Twilio number attached inside ElevenLabs). No new dependencies.

## Commands
```
Dev:   npm run dev
Test:  npm test -- test/calls test/api
Build: npm run build
Lint:  npm run lint
```

## Project Structure
```
app/calling/page.tsx                    -> server page, reads approved applicants + filters
components/calling/*                    -> list, queue panel, call badge (copied, restyled with design-system)
app/api/calls/initiate/route.ts         -> start calls (auth required)
app/api/calls/status/route.ts           -> poll call status
app/api/webhooks/elevenlabs/route.ts    -> post-call result (bearer)
app/api/leads/route.ts, lib/leads/query.ts   -> agent feed (bearer, reply-Yes only)
lib/calls/*                             -> log, history, summary, badge (copied, made async)
lib/elevenlabs.ts                       -> the one function that calls ElevenLabs
lib/phone.ts                            -> toE164()
lib/auth.ts, middleware.ts              -> owner login (see Security)
test/calls/, test/api/
```

## Code Style
The ElevenLabs call lives in one function and throws typed errors; routes stay thin.
```ts
export async function startCall(toE164: string, name: string): Promise<string> {
  const { apiKey, agentId, phoneNumberId } = elevenLabsConfig(); // throws NotConfigured
  const res = await fetch("https://api.elevenlabs.io/v1/convai/twilio/outbound-call", { /* as in Talon */ });
  // returns conversation_id or throws with the provider's message
}
```

## Testing Strategy
Port Talon's `test/api/calls-initiate`, `calls-status`, `elevenlabs-webhook`, `leads`, `test/calls/*`, async. The ElevenLabs HTTP call is mocked (never hit in tests). Add: non-approved id is never dialed; archived and no-phone skipped; 24h guard; webhook matched by conversation id and rejects unknown ids and bad bearer; unauthenticated initiate returns 401; `toE164` cases; not-configured path. Manual: one real test call to the owner's own phone before bulk use.

## Boundaries
- Always: re-check approval and phone server-side; call one at a time; log every attempt including failures; cap queue size.
- Ask first: raising the queue cap; calling non-US numbers; changing what the agent says or asks (done in ElevenLabs, not here); storing transcripts.
- Never: dial an applicant whose reply is not YES; commit API keys; expose `/api/calls/initiate` without auth; call the same person twice in 24h without explicit confirm; hit the real ElevenLabs API from tests.

## Success Criteria
1. Only applicants who replied Yes can be queued; a forged request with any other id dials nobody.
2. A queue run places calls in order, one at a time, and each result appears on the page and on the applicant's call history.
3. A webhook for an ElevenLabs call creates exactly one call log and one activity row; replaying it does not duplicate.
4. Unauthenticated requests to initiate and to every page (except `/apply`) are rejected once login is on.
5. One real call to your own phone works end to end.
6. `npm test` and `npm run build` pass.

## Setup checklist (ElevenLabs + Twilio, env vars only)
Per ElevenLabs' docs: in the ElevenLabs dashboard, Phone Numbers tab, import your Twilio number (label, number, Twilio SID, Twilio token; an API Key SID starting `SK` is recommended). Then create the agent and a post-call webhook pointing at `/api/webhooks/elevenlabs`. Env vars:
```
ELEVENLABS_MODE=mock                   # mock | live
ELEVENLABS_API_KEY=
ELEVENLABS_AGENT_ID=
ELEVENLABS_AGENT_PHONE_NUMBER_ID=      # from the ElevenLabs API/dashboard for the imported number
ELEVENLABS_WEBHOOK_SECRET=             # shown when you create the webhook
AGENT_API_KEY=                         # only for /api/leads
```
The ElevenLabs docs I read do not show where the phone-number id appears in the dashboard; I will confirm it against their API reference when we wire live mode. Webhooks must be reachable from the internet, so live testing needs a tunnel (e.g. ngrok) or a deploy.

## Decisions (resolved)
1. Consent: handled in `intake` (a short line at the bottom of `/apply`).
2. Login: third-party provider later (Supabase Auth recommended); none needed for local.
3. Agent not ready: mock mode first; live mode is env vars only.
4. No calling-hours restriction; calls are only ever started by you.

## Amendment (2026-10-13)
Gating changed from Approve/Decline to the follow-up reply: only `reply_type = YES` applicants can be called. Wherever this spec says approved, read "replied Yes".
