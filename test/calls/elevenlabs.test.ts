import { afterEach, describe, expect, it, vi } from "vitest";
import { callingReadiness, ElevenLabsError, startCall } from "@/lib/elevenlabs";

const live = { ELEVENLABS_MODE: "live", ELEVENLABS_API_KEY: "key", ELEVENLABS_AGENT_ID: "agent", ELEVENLABS_AGENT_PHONE_NUMBER_ID: "phn", ELEVENLABS_WEBHOOK_SECRET: "s" };
const input = { toE164: "+13305550101", fullName: "Ada L", firstName: "Ada", applicantId: 7 };

afterEach(() => vi.unstubAllGlobals());

describe("callingReadiness", () => {
  it("is mock by default with nothing missing", () => {
    expect(callingReadiness({})).toEqual({ mock: true, problems: [], ready: true });
  });
  it("lists every missing live setting", () => {
    expect(callingReadiness({ ELEVENLABS_MODE: "live" }).problems).toHaveLength(4);
    expect(callingReadiness(live)).toEqual({ mock: false, problems: [], ready: true });
  });
});

describe("startCall", () => {
  it("mock mode never calls fetch", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const result = await startCall(input, {});
    expect(result.mock).toBe(true);
    expect(result.conversationId).toMatch(/^mock_conv_/);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("live mode sends the documented request", async () => {
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, message: "ok", conversation_id: "conv_abc", callSid: "CA1" })));
    vi.stubGlobal("fetch", fetchSpy);
    expect(await startCall(input, live)).toEqual({ conversationId: "conv_abc", mock: false });
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe("https://api.elevenlabs.io/v1/convai/twilio/outbound-call");
    expect(init.headers).toMatchObject({ "xi-api-key": "key" });
    expect(JSON.parse(init.body)).toEqual({
      agent_id: "agent",
      agent_phone_number_id: "phn",
      to_number: "+13305550101",
      conversation_initiation_client_data: { dynamic_variables: { caller_name: "Ada L", first_name: "Ada", applicant_id: "7" } },
    });
  });

  it.each([
    ["a provider message", new Response(JSON.stringify({ success: false, message: "Number not verified" }), { status: 200 }), "Number not verified"],
    ["a 422 detail string", new Response(JSON.stringify({ detail: "bad agent" }), { status: 422 }), "bad agent"],
    ["a non-JSON error", new Response("oops", { status: 500 }), "ElevenLabs call failed (500)"],
    ["no conversation id", new Response(JSON.stringify({ success: true, message: "ok", conversation_id: null })), "ElevenLabs did not return a conversation id"],
  ])("throws a readable error for %s", async (_name, response, message) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    await expect(startCall(input, live)).rejects.toThrow(message);
  });

  it("a network failure is a readable error, and missing settings fail before fetch", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNRESET")));
    await expect(startCall(input, live)).rejects.toBeInstanceOf(ElevenLabsError);
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await expect(startCall(input, { ELEVENLABS_MODE: "live" })).rejects.toThrow("is not set");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
