import { NextResponse } from "next/server";
import { MAX_QUEUE } from "@/lib/calls/eligibility";
import { latestCall } from "@/lib/calls/summary";
import { listCallLogs } from "@/lib/data";

/** GET /api/calls/status?ids=1,2,3: where each robot call stands, for the Calling page to poll. */
export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("ids") ?? "";
  const ids = [...new Set(raw.split(",").filter(Boolean).map(Number))];
  if (ids.length === 0 || ids.length > MAX_QUEUE || ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    return NextResponse.json({ error: "ids must be 1 to 20 applicant ids" }, { status: 400 });
  }
  const logs = (await listCallLogs()).filter((c) => c.source === "AUTO");
  const results = ids.map((applicantId) => {
    const call = latestCall(logs.filter((c) => c.applicantId === applicantId));
    return { applicantId, state: call?.state ?? null, disposition: call?.disposition ?? null, durationSeconds: call?.durationSeconds ?? null, summary: call?.summary ?? null, check: call?.check ?? false };
  });
  return NextResponse.json({ results });
}
