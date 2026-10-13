"use client";

import { Mic, MicOff, Phone, PhoneOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { beginManualCall, finishManualCall } from "@/app/actions/calls";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Select, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { CALL_OUTCOMES } from "@/lib/domain";

type Phase = "ready" | "connecting" | "in_call" | "ended" | "saved";
type VoiceCall = { mute(muted: boolean): void; disconnect(): void; on(event: string, handler: (...args: unknown[]) => void): void };
type VoiceDevice = { connect(options: { params: Record<string, string> }): Promise<VoiceCall>; destroy(): void };

const outcomeLabel: Record<(typeof CALL_OUTCOMES)[number], string> = {
  CONNECTED: "Connected", VOICEMAIL: "Voicemail", NO_ANSWER: "No answer", WRONG_NUMBER: "Wrong number", CALLBACK_REQUESTED: "Callback requested",
};

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * Browser calling. In test mode the call is simulated (no audio, nobody is phoned). Live mode uses Twilio's
 * Voice SDK; the number dialed is looked up by the server from the saved applicant, never sent from here.
 */
export function CallPanel({ applicantId, name, phone, wrongNumber, open, onOpenChange }: {
  applicantId: number; name: string; phone: string; wrongNumber: boolean; open: boolean; onOpenChange: (open: boolean) => void;
}) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [muted, setMuted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [mock, setMock] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmedWrong, setConfirmedWrong] = useState(false);
  const callLogId = useRef<number | null>(null);
  const call = useRef<VoiceCall | null>(null);
  const device = useRef<VoiceDevice | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const finalSeconds = useRef(0);

  const stopClock = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  const startClock = () => {
    setSeconds(0);
    timer.current = setInterval(() => setSeconds((s) => s + 1), 1000);
  };
  const ended = () => {
    stopClock();
    setSeconds((s) => { finalSeconds.current = s; return s; });
    setPhase("ended");
  };

  useEffect(() => () => { stopClock(); device.current?.destroy(); }, []);

  function reset() {
    setPhase("ready"); setMuted(false); setSeconds(0); setError(null); setOutcome(""); setNotes(""); setConfirmedWrong(false);
    callLogId.current = null; call.current = null;
  }

  async function start() {
    setError(null);
    setPhase("connecting");
    const begun = await beginManualCall({ applicantId });
    if (!begun.ok) { setError(begun.error); setPhase("ready"); return; }
    callLogId.current = begun.data.callLogId;
    setMock(begun.data.mock);

    if (begun.data.mock) {
      setTimeout(() => { setPhase("in_call"); startClock(); }, 1200);
      return;
    }
    try {
      const response = await fetch("/api/twilio/token");
      const payload = await response.json();
      if (!response.ok || !payload.token) throw new Error(payload.error ?? "Could not get a calling token");
      const { Device } = await import("@twilio/voice-sdk");
      const voice = new Device(payload.token) as unknown as VoiceDevice;
      device.current = voice;
      const live = await voice.connect({ params: { applicantId: String(applicantId), callLogId: String(callLogId.current) } });
      call.current = live;
      live.on("accept", () => { setPhase("in_call"); startClock(); });
      live.on("disconnect", ended);
      live.on("cancel", ended);
      live.on("error", (e) => { setError((e as { message?: string })?.message ?? "The call failed"); ended(); });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the call");
      setPhase("ended");
    }
  }

  function hangUp() {
    if (call.current) call.current.disconnect();
    else ended();
  }

  async function save() {
    if (!callLogId.current) return;
    setSaving(true);
    const result = await finishManualCall({ callLogId: callLogId.current, disposition: outcome as (typeof CALL_OUTCOMES)[number], notes, mockDurationSeconds: mock ? finalSeconds.current : undefined });
    setSaving(false);
    if (result.ok) { setPhase("saved"); toast.success("Call saved"); }
    else toast.error(result.error);
  }

  const busy = phase === "connecting" || phase === "in_call";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && busy) return; // Hang up first.
        if (!next) reset();
        onOpenChange(next);
      }}
      title={`Call ${name}`}
      description={phone}
    >
      <div className="grid gap-4" aria-live="polite">
        {mock ? <p className="rounded-[var(--radius-md)] border border-line bg-sunken px-3 py-2 text-sm">Test mode: nobody is phoned and there is no audio.</p> : null}

        {phase === "ready" ? (
          <>
            {wrongNumber ? (
              <label className="flex items-start gap-2 rounded-[var(--radius-md)] border border-danger p-3 text-sm">
                <input type="checkbox" checked={confirmedWrong} onChange={(e) => setConfirmedWrong(e.target.checked)} className="mt-0.5 size-4 accent-[var(--accent)]" />
                <span>An earlier call to this number was marked <strong>wrong number</strong>. Call anyway.</span>
              </label>
            ) : null}
            <Button variant="primary" className="h-10" onClick={start} disabled={wrongNumber && !confirmedWrong}><Phone className="size-4" aria-hidden />Start call</Button>
          </>
        ) : null}

        {phase === "connecting" ? <p className="text-center text-sm text-muted">Connecting…</p> : null}

        {phase === "in_call" ? (
          <div className="grid gap-3 text-center">
            <p className="text-3xl font-semibold tabular-nums">{clock(seconds)}</p>
            <div className="flex justify-center gap-2">
              <Button onClick={() => { const next = !muted; call.current?.mute(next); setMuted(next); }} aria-pressed={muted}>
                {muted ? <MicOff className="size-4" aria-hidden /> : <Mic className="size-4" aria-hidden />}{muted ? "Unmute" : "Mute"}
              </Button>
              <Button variant="danger" onClick={hangUp}><PhoneOff className="size-4" aria-hidden />Hang up</Button>
            </div>
          </div>
        ) : null}

        {phase === "ended" || phase === "saved" ? (
          <div className="grid gap-3">
            <p className="text-sm text-muted">Call ended{finalSeconds.current ? ` after ${clock(finalSeconds.current)}` : ""}. How did it go?</p>
            {phase === "ended" ? (
              <>
                <Select label="Outcome (required)" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
                  <option value="" disabled>Choose…</option>
                  {CALL_OUTCOMES.map((o) => <option key={o} value={o}>{outcomeLabel[o]}</option>)}
                </Select>
                <Textarea label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={2000} />
                <Button variant="primary" onClick={save} loading={saving} disabled={!outcome}>Save call</Button>
              </>
            ) : (
              <Button onClick={() => { reset(); onOpenChange(false); }}>Close</Button>
            )}
          </div>
        ) : null}

        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      </div>
    </Dialog>
  );
}
