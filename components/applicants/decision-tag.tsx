import { Tag } from "@/components/ui/tag";
import type { Decision } from "@/lib/domain";
import type { StatusColor } from "@/lib/palette";

const tone: Record<Decision, { color: StatusColor; label: string }> = {
  PENDING: { color: "gray", label: "Pending" },
  APPROVED: { color: "green", label: "Approved" },
  DECLINED: { color: "red", label: "Declined" },
};

export const DecisionTag = ({ decision }: { decision: Decision }) => <Tag color={tone[decision].color}>{tone[decision].label}</Tag>;
