# Spec: follow-up

## Objective
After someone applies, they get a follow-up question (the exact wording you type) and answer **Yes**, **No**, or **Other** (free text). You see each applicant's answer in the list and the detail page, and you can filter by it. **The auto-caller only calls applicants who answered Yes.**

You choose how the question reaches them: **on the page** right after they submit, by **text message**, or by **email**. One channel is active at a time, switchable in Settings.

User: applicants (answer on their phone) and the owner (configure, see answers, filter).
Depends on: `storage`, `design-system`, `intake`, `applicant-crm`. Used by: `auto-caller`.

## Behavior
### Settings (`/settings/follow-up`)
1. **Question** text box (max 300 chars), e.g. "Are you able to work weekends?". Saved on the job row. The answer options are fixed: Yes button, No button, Other text box (max 500 chars) with a Send button.
2. **Channel** selector: `OFF`, `PAGE`, `TEXT`, `EMAIL`. Default `OFF`. A channel that is not configured (missing keys, or no public URL) shows a warning and can still be selected, but sends fail visibly (see 9).
3. A preview of the message the applicant will get.

### The reply page (all channels)
4. Public page `/reply/[token]`. Shows the job title, the question, **Yes** and **No** buttons, and an **Other** text box with Send. Thank-you screen after answering. Works at phone width, light and dark.
5. The token is a random unguessable string created at intake (32 random bytes, base64url), stored on the applicant, never shown in lists. An unknown token shows a generic "This link is not valid" page. No applicant info is shown beyond the question and job title.
6. The latest answer wins (a mis-click can be corrected); every answer is logged in activity. The question text asked is stored with the answer, so later edits to the question don't rewrite history.

### Channels
7. **PAGE:** after `/apply` submits, the success screen immediately shows the same question and buttons (using the token returned by the apply API). If they leave, nothing else is sent.
8. **TEXT** (Twilio SMS): sent automatically right after the application is saved. Message: "Hi {first name}, thanks for applying for {job}. {question} Reply YES or NO, or answer here: {link}". Applicants can reply by text: an inbound webhook matches the sender's phone to the applicant, reads "YES"/"Y" as Yes, "NO"/"N" as No, anything else as Other (their full text). Replies from unknown numbers are ignored. STOP/opt-out is handled by Twilio and respected (we never text a number Twilio has blocked).
9. **EMAIL** (Gmail SMTP with an app password): sent automatically after the application is saved. Subject "A quick question about your application"; body is the question plus a **Yes** link and a **No** link and an "Other" link, all pointing at the reply page (Yes/No links pre-select and ask for one confirm click so mail scanners can't answer for them).
10. Sending is best-effort: if it fails, the application is still saved; the applicant shows "Follow-up failed: <reason>" with a **Resend** button. Each applicant is sent the follow-up **once automatically** (a repeat application does not re-send); the owner can resend by hand.
11. Mock mode (default, no keys): nothing is sent; the message is written to the server console and the applicant's detail page shows a **copy reply link** so the whole flow can be tested.

### Seeing and filtering answers
12. Applicant list gets a **Reply** column: Yes (green), No (red), Other (gray, text shown on hover/click), Waiting (sent, no answer), or empty (not sent). New **Reply filter**: All, Yes, No, Other, Waiting, Not sent.
13. Detail page shows the question asked, the answer (and Other text), channel, time sent, time answered, send status, Resend, Copy link, and a **Set answer manually** dropdown (for when they tell you by phone). Manual answers are logged with channel `MANUAL`.

## Data
`applicants` gains: `follow_up_token`, `follow_up_channel`, `follow_up_question`, `follow_up_sent_at`, `follow_up_error`, `reply_type` (`YES`|`NO`|`OTHER`|""), `reply_text`, `reply_channel` (`PAGE`|`TEXT`|`EMAIL`|`MANUAL`), `replied_at`. `jobs` gains `follow_up_channel` (default `OFF`) and `follow_up_question`.

## Tech Stack
Existing stack. Dependencies: `twilio` (already approved, SMS send + webhook signature check) and **`nodemailer` (needs your approval)** for email sending.

## Environment
```
APP_BASE_URL=            # public URL for links in texts/emails (ngrok URL locally, real domain later)
SMS_MODE=mock            # mock | live (reuses TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN)
TWILIO_SMS_FROM=         # a Twilio number registered for texting (US: A2P 10DLC registration)
EMAIL_MODE=mock          # mock | live
GMAIL_ADDRESS=
GMAIL_APP_PASSWORD=      # Google account -> 2-step verification -> App passwords
```
US carriers require A2P 10DLC registration before application texts are delivered reliably; that is an account setup step on your side and can take days.

## Commands
```
Dev:   npm run dev
Test:  npm test -- test/follow-up
Build: npm run build   (stop the dev server first)
Lint:  npm run lint
```

## Project Structure
```
app/(app)/settings/follow-up/       -> settings page + form
app/reply/[token]/page.tsx          -> public reply page (no sidebar)
components/follow-up/reply-form.tsx -> Yes / No / Other UI, shared by /reply and the /apply success screen
app/api/reply/route.ts              -> POST {token, type, text?}
app/api/twilio/sms/route.ts         -> inbound text replies (Twilio signature checked)
app/actions/follow-up.ts            -> saveSettings, resend, setReplyManually
lib/follow-up/{token,send,message,reply}.ts
lib/follow-up/sms.ts, email.ts      -> senders with mock switch
test/follow-up/
```

## Code Style
```ts
export function classifyTextReply(body: string): { type: "YES" | "NO" | "OTHER"; text: string | null } {
  const word = body.trim().toLowerCase().replace(/[^a-z]/g, "");
  if (["yes", "y"].includes(word)) return { type: "YES", text: null };
  if (["no", "n"].includes(word)) return { type: "NO", text: null };
  return { type: "OTHER", text: body.trim().slice(0, 500) };
}
```

## Testing Strategy
Senders mocked; never hit Twilio or Gmail in tests. Cover: token is 43+ chars and unique; unknown token rejected without leaking anything; answer validation (Other needs text, length limits); latest answer wins and each logged; question snapshot stored; PAGE/TEXT/EMAIL each trigger the right sender and OFF triggers none; send failure keeps the application and records the error; repeat applicant is not re-sent; Resend works; `classifyTextReply` cases (YES, y, "Yes!", no, "maybe later", empty); inbound SMS: bad signature rejected, unknown number ignored, known number records answer; list filter by each reply value; email links need a confirm click.

## Boundaries
- Always: validate token and input server-side; log every answer; keep sending best-effort so an outage never loses an application; respect opt-outs.
- Ask first: new dependencies; sending more than one automatic message per applicant; changing the fixed answer options.
- Never: show other applicants' data on the reply page; let a GET request record an answer; put real keys in code; text a number that opted out.

## Success Criteria
1. With channel PAGE, applying then answering Yes on the success screen shows Yes in the applicant list.
2. With channel TEXT/EMAIL in mock mode, the applicant has a working reply link; opening it and answering records the answer.
3. The Reply filter returns exactly the applicants with that answer; Waiting means sent and not answered.
4. Typing the question in Settings changes what applicants see; old answers keep the question they were asked.
5. A failed send never loses the application and shows a Resend button.
6. With real keys (Checkpoint G): one real text and one real email reach your own phone/inbox, and replying YES by text records Yes.
7. `npm test` and `npm run build` pass.

## Open Questions
1. **Approve nodemailer** for automatic email sending? (Alternative: skip the EMAIL channel for now.)
2. **Approve/Decline now:** this spec keeps your Approve/Decline buttons as your own marker, but they no longer gate the auto-caller (only a Yes answer does). Keep them, or remove them for simplicity?
3. **Message wording:** OK to start with the fixed message above, editable later?
