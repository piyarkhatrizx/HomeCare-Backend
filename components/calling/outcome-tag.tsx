import { Tag } from "@/components/ui/tag";
import type { CallOutcome } from "@/lib/domain";
import type { StatusColor } from "@/lib/palette";

const tone: Record<CallOutcome, { color: StatusColor; label: string }> = {
  CONNECTED: { color: "green", label: "Connected" },
  VOICEMAIL: { color: "yellow", label: "Voicemail" },
  NO_ANSWER: { color: "gray", label: "No answer" },
  WRONG_NUMBER: { color: "red", label: "Wrong number" },
  CALLBACK_REQUESTED: { color: "blue", label: "Callback requested" },
};

export function OutcomeTag({ disposition, check }: { disposition: CallOutcome | null; check?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {disposition ? <Tag color={tone[disposition].color}>{tone[disposition].label}</Tag> : <Tag color="blue">In progress</Tag>}
      {check ? <Tag color="orange">Check</Tag> : null}
    </span>
  );
}
