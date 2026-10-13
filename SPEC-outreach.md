# Spec: outreach

## Objective
From an applicant's page you can **call them in the browser** (Twilio) and **email them** (one click opens a Gmail draft already addressed to them), and both are logged on that applicant. This is you contacting people by hand; the ElevenLabs robot caller is a separate module (`auto-caller`).

User: the owner, on a laptop. Depends on: `storage`, `design-system`, `applicant-crm` (and the call log table shared with `auto-caller`).

## Behavior
### Calling (Twilio, in the browser)
1. The **Call** button on the applicant detail page and list row (replacing Talon's simulated modal) opens a small call panel: name, number, Mute, Hang up, timer, and a notes box. Your laptop microphone and speakers are used; the applicant's phone shows your Twilio number as caller ID.
2. Flow: browser asks the server for a short-lived Twilio access token -> Twilio Voice JS SDK connects -> Twilio asks our TwiML endpoint what to do -> it dials the applicant's number. All server routes require the owner login once that exists.
3. When the call ends, the panel asks for an **outcome** (Connected, Voicemail, No answer, Wrong number, Callback requested, same as Talon) and optional notes, then writes a call log (`direction = OUTBOUND`, `source = MANUAL`) and an activity row. Duration comes from Twilio's status callback, not the browser, so it can't be faked.
4. Only one call at a time. The Call button is disabled with a tooltip when the applicant has no valid phone, or Twilio is not configured.
5. Applicants marked WRONG_NUMBER show a warning before calling.

### Email (opens Gmail)
6. The **Email** button opens a Gmail compose window in a new browser tab with the applicant's address already in the To field (`https://mail.google.com/mail/?view=cm&fs=1&to=<address>`). You write and send the email in Gmail yourself. Nothing is sent by the app.
7. Clicking Email writes a small "Email opened" activity row on the applicant (time only; the app cannot see what you write or whether you sent it). The button is disabled with a tooltip when there is no email on file.
8. It uses Gmail's web compose link, so it opens the Gmail account you are signed into in that browser. With several Google accounts it uses the default one.
9. Out of scope: sending from the app, templates, email history, reply tracking, bulk email.

### Easy to connect
`TWILIO_MODE=mock|live`, default `mock`. Mock call: the panel runs a fake 5-second connection with no audio. Going live is env vars only. Email needs no setup or keys.

## Tech Stack
Next.js 15 route handlers + server actions, zod, vitest. New dependencies (approved): `@twilio/voice-sdk` (browser) and `twilio` (server: access token, request signature check). No email dependency.

## Twilio setup checklist
From my knowledge of Twilio's Voice SDK; I could not confirm the details from the docs page I fetched, so I will verify against Twilio's docs when building live mode. In Twilio: a second voice-capable phone number just for your manual calls (separate from the ElevenLabs one, so caller IDs and logs stay clear), an API Key + Secret, and a TwiML App whose Voice URL points at `/api/twilio/voice` (needs a public URL, e.g. ngrok, for live testing).
```
TWILIO_MODE=mock                 # mock | live
TWILIO_ACCOUNT_SID=
TWILIO_API_KEY_SID=
TWILIO_API_KEY_SECRET=
TWILIO_AUTH_TOKEN=               # to validate Twilio's webhook signature
TWILIO_TWIML_APP_SID=
TWILIO_CALLER_ID=                # your second Twilio number, E.164
```

## Commands
```
Dev:   npm run dev
Test:  npm test -- test/outreach
Build: npm run build
Lint:  npm run lint
```

## Project Structure
```
components/outreach/call-panel.tsx, call-button.tsx   -> browser calling UI (client)
components/outreach/email-button.tsx   -> builds the Gmail compose link, logs "Email opened"
app/api/twilio/token/route.ts      -> short-lived access token (owner only)
app/api/twilio/voice/route.ts      -> TwiML: dial the applicant (Twilio signature checked)
app/api/twilio/status/route.ts     -> call status callback: duration, final state
app/actions/email.ts               -> logEmailOpened()
lib/twilio.ts                      -> token + TwiML helpers, mock switch
lib/gmail-link.ts                  -> gmailComposeUrl(email)
test/outreach/
```
Storage: no new tables. Email opens are rows in `activity`. Calls reuse `call_logs` with a `source` column (`MANUAL` | `AUTO`).

## Code Style
```ts
export function gmailComposeUrl(email: string) {
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`;
}
```
Server actions validate with zod and return `{ ok, error }`, as elsewhere.

## Testing Strategy
Vitest with Twilio fully mocked (never hit in tests). Cover: token route requires owner and returns a token only in live mode; TwiML dials only the applicant's stored number (the browser cannot choose an arbitrary number); Twilio signature rejected when wrong; status callback writes duration once; outcome required to close a call; `gmailComposeUrl` encodes odd addresses (plus signs, ampersands) and rejects an invalid address; Email opened writes one activity row; mock call mode works with no env vars. Manual: one real call to your own phone, and click Email to confirm Gmail opens addressed correctly.

## Boundaries
- Always: validate the number server-side from the stored applicant, never from the browser; log every call and email click; check Twilio's webhook signature.
- Ask first: new dependencies; sending email from the app; call recording (none for now; consent rules vary by state).
- Never: let the client supply the dialed number; send any email on your behalf; commit secrets.

## Success Criteria
1. In mock mode: Call works end to end with no keys and is logged on the applicant; Email opens a Gmail compose tab addressed to them.
2. In live mode: a real call from the browser reaches your own phone with your Twilio number as caller ID, and the call log has the real duration.
3. Clicking Email opens Gmail with the right address and logs "Email opened".
4. The dialed number and email address always come from the stored applicant record.
5. `npm test` and `npm run build` pass.

## Decisions (resolved)
1. Email = open Gmail compose with the address filled in; no sending from the app.
2. New dependencies `@twilio/voice-sdk` and `twilio` approved.
3. A second Twilio number for manual calls.
4. No call recording for now.
