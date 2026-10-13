import { beforeEach, describe, expect, it, vi } from "vitest";
import { freshProject } from "../helpers";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

beforeEach(() => {
  freshProject();
});

describe("setReplyManually", () => {
  it("records the answer with channel MANUAL, attributed to the owner", async () => {
    const data = await import("@/lib/data");
    const { setReplyManually } = await import("@/app/actions/follow-up");
    await data.insertJob({ title: "J", location: null, description: null, status: "OPEN", followUpChannel: "OFF", followUpQuestion: "Weekends?" });
    await data.insertApplicant({ firstName: "A", lastName: "B", email: "a@x.com", phone: "3305550101", message: null, source: "INDEED", jobId: 1, consentText: null, consentAt: null, appliedAt: new Date() });
    expect(await setReplyManually({ applicantId: 1, type: "YES" })).toMatchObject({ ok: true });
    expect(await data.findApplicant(1)).toMatchObject({ replyType: "YES", replyChannel: "MANUAL", followUpQuestion: "Weekends?" });
    expect((await data.listActivity(1))[0]).toMatchObject({ type: "REPLY_RECORDED", actor: "Owner" });
    expect(await setReplyManually({ applicantId: 1, type: "OTHER" })).toMatchObject({ ok: false });
  });
});
