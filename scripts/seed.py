#!/usr/bin/env python3
"""Reset data/*.csv to a small demo set. Column lists must match lib/store/schema.ts (test/seed.test.ts checks)."""
import csv, json, os, secrets

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")

COLS = {
    "applicants": ["id", "first_name", "last_name", "email", "phone", "message", "source", "decision", "status_id",
                   "job_id", "consent_text", "consent_at", "applied_at", "updated_at", "archived_at", "elevenlabs_call_id",
                   "follow_up_token", "follow_up_channel", "follow_up_question", "follow_up_sent_at", "follow_up_error",
                   "reply_type", "reply_text", "reply_channel", "replied_at"],
    "jobs": ["id", "title", "location", "description", "status", "follow_up_channel", "follow_up_question"],
    "statuses": ["id", "label", "color", "sort_order", "active"],
    "notes": ["id", "applicant_id", "body", "pinned", "created_at"],
    "call_logs": ["id", "applicant_id", "direction", "source", "disposition", "duration_seconds", "phone_number",
                  "notes", "summary", "conversation_id", "started_at", "ended_at"],
    "activity": ["id", "applicant_id", "type", "detail_json", "actor", "created_at"],
}

CONSENT = "By applying you agree to be contacted about this job by phone, text, email, and automated or AI-assisted calls."

# first, last, email, phone, message, source, decision
PEOPLE = [
    ("Marisol", "Patel", "marisol.patel@example.com", "3305550172", "I have 5 years of home care experience.", "APPLY_FORM", "APPROVED"),
    ("Jolene", "Nwosu", "jolene.nwosu@example.com", "4405550196", "", "INDEED", "APPROVED"),
    ("Devon", "Brooks", "devon.brooks@example.com", "2165550118", "Available evenings and weekends.", "INDEED", "PENDING"),
    ("Priya", "Raman", "priya.raman@example.com", "3305550133", "", "LINKEDIN", "PENDING"),
    ("Tomas", "Alvarez", "tomas.alvarez@example.com", "4405550144", "Looking for full time.", "APPLY_FORM", "PENDING"),
    ("Keisha", "Monroe", "keisha.monroe@example.com", "2165550155", "", "INDEED", "DECLINED"),
    ("Hannah", "Lindqvist", "hannah.lindqvist@example.com", "3305550166", "Certified CNA.", "APPLY_FORM", "APPROVED"),
    ("Omar", "Haddad", "omar.haddad@example.com", "4405550177", "", "INDEED", "PENDING"),
    ("Grace", "Okafor", "grace.okafor@example.com", "", "No phone, email me please.", "APPLY_FORM", "PENDING"),
    ("Liam", "Fischer", "", "2165550188", "", "REFERRAL", "PENDING"),
    ("Sofia", "Reyes", "sofia.reyes@example.com", "3305550199", "", "INDEED", "DECLINED"),
    ("Ethan", "Walsh", "ethan.walsh@example.com", "4405550101", "Can start next week.", "LINKEDIN", "APPROVED"),
]


# person number -> (reply, other text, channel). Others have not been asked yet.
REPLIES = {1: ("YES", "", "TEXT"), 2: ("YES", "", "PAGE"), 3: ("NO", "", "TEXT"), 4: ("OTHER", "Only Saturdays.", "EMAIL"),
           7: ("YES", "", "PAGE"), 12: ("YES", "", "TEXT")}


def write(table, rows):
    with open(os.path.join(ROOT, f"{table}.csv"), "w", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(COLS[table])
        for r in rows:
            w.writerow([r.get(c, "") for c in COLS[table]])


def ts(day, hour):
    return f"2026-10-{day:02d}T{hour:02d}:00:00.000Z"


os.makedirs(ROOT, exist_ok=True)
write("jobs", [{"id": 1, "title": "Caregiver", "location": "Your city", "description": "", "status": "OPEN",
                      "follow_up_channel": "OFF", "follow_up_question": "Are you able to work weekends?"}])
write("statuses", [])  # starts empty on purpose: statuses are custom

applicants, activity = [], []
for i, (first, last, email, phone, message, source, decision) in enumerate(PEOPLE, start=1):
    when = ts(1 + i % 9, 9 + i % 8)
    applicants.append({
        "id": i, "first_name": first, "last_name": last, "email": email, "phone": phone, "message": message,
        "source": source, "decision": decision, "job_id": 1, "consent_text": CONSENT, "consent_at": when,
        "applied_at": when, "updated_at": when, "follow_up_token": secrets.token_urlsafe(32),
    })
    reply = REPLIES.get(i)
    if reply:
        kind, text_, channel = reply
        applicants[-1].update({
            "follow_up_channel": channel, "follow_up_question": "Are you able to work weekends?",
            "follow_up_sent_at": when, "reply_type": kind, "reply_text": text_, "reply_channel": channel, "replied_at": when,
        })
    activity.append({"id": len(activity) + 1, "applicant_id": i, "type": "APPLICATION_CREATED",
                     "detail_json": json.dumps({"source": source}), "created_at": when})
    if decision != "PENDING":
        activity.append({"id": len(activity) + 1, "applicant_id": i, "type": "DECISION_CHANGED",
                         "detail_json": json.dumps({"from": "PENDING", "to": decision}), "created_at": when})
write("applicants", applicants)
write("activity", activity)
write("notes", [
    {"id": 1, "applicant_id": 1, "body": "Prefers text over calls.", "pinned": "true", "created_at": ts(5, 10)},
    {"id": 2, "applicant_id": 2, "body": "Referred by a current employee.", "pinned": "false", "created_at": ts(6, 14)},
    {"id": 3, "applicant_id": 7, "body": "Has her own car.", "pinned": "false", "created_at": ts(7, 9)},
])
write("call_logs", [
    {"id": 1, "applicant_id": 1, "direction": "OUTBOUND", "source": "MANUAL", "disposition": "VOICEMAIL",
     "duration_seconds": 47, "phone_number": "3305550172", "notes": "Left voicemail.", "started_at": ts(5, 11), "ended_at": ts(5, 11)},
    {"id": 2, "applicant_id": 2, "direction": "OUTBOUND", "source": "AUTO", "disposition": "CONNECTED",
     "duration_seconds": 212, "phone_number": "4405550196", "summary": "Interested, available weekdays.",
     "conversation_id": "conv_demo_1", "started_at": ts(6, 15), "ended_at": ts(6, 15)},
])
print("Seeded", ROOT)
