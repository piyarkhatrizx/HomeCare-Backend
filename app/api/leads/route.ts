import { NextResponse } from "next/server";
import { isAuthorized } from "@/lib/api-auth";
import { listLeads } from "@/lib/leads/query";

/** For the voice agent: Authorization: Bearer <AGENT_API_KEY>. */
export async function GET(request: Request) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ leads: await listLeads() });
}
