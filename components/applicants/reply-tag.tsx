import { Tag } from "@/components/ui/tag";
import type { Applicant } from "@/lib/data";

/** The applicant's follow-up answer: Yes, No, Other (with their words), Waiting, or nothing if never asked. */
export function ReplyTag({ applicant: a }: { applicant: Pick<Applicant, "replyType" | "replyText" | "followUpSentAt"> }) {
  if (a.replyType === "YES") return <Tag color="green">Yes</Tag>;
  if (a.replyType === "NO") return <Tag color="red">No</Tag>;
  if (a.replyType === "OTHER") {
    const text = a.replyText ?? "";
    return (
      <span className="flex max-w-full items-center gap-1.5" title={text}>
        <Tag color="gray">Other</Tag>
        <span className="truncate text-xs text-muted">{text}</span>
      </span>
    );
  }
  if (a.followUpSentAt) return <span className="text-xs text-muted">Waiting</span>;
  return <span className="text-faint">—</span>;
}
