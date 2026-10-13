import { tagVars, type StatusColor } from "@/lib/palette";
import { cn } from "./cn";

export function Tag({ color, children, className }: { color: StatusColor; children: React.ReactNode; className?: string }) {
  const { bg, fg } = tagVars(color);
  return (
    <span
      className={cn("inline-flex items-center rounded-[var(--radius-sm)] px-1.5 py-0.5 text-xs font-medium leading-4", className)}
      style={{ background: bg, color: fg }}
    >
      {children}
    </span>
  );
}
