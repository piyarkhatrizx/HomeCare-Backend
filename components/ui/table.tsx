import { cn } from "./cn";

/** `fixed` lays columns out by the widths you give the headers and wraps long text, so the table always fits and never scrolls sideways. */
export function Table({ children, className, fixed }: { children: React.ReactNode; className?: string; fixed?: boolean }) {
  return (
    <div className={cn("rounded-[var(--radius-lg)] border border-line", fixed ? "overflow-hidden" : "overflow-x-auto", className)}>
      <table className={cn("w-full border-collapse text-left text-sm", fixed && "table-fixed [&_td]:break-words")}>{children}</table>
    </div>
  );
}
export const THead = ({ children }: { children: React.ReactNode }) => <thead className="border-b border-line bg-sunken">{children}</thead>;
export const TBody = ({ children }: { children: React.ReactNode }) => <tbody className="divide-y divide-[var(--border)]">{children}</tbody>;
export const TR = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <tr className={cn("group transition-colors duration-100 hover:bg-hover", className)}>{children}</tr>
);
export const TH = ({ children, className }: { children?: React.ReactNode; className?: string }) => (
  <th scope="col" className={cn("px-3 py-2 text-xs font-medium text-muted", className)}>{children}</th>
);
export const TD = ({ children, className }: { children?: React.ReactNode; className?: string }) => (
  <td className={cn("px-3 py-2 align-middle", className)}>{children}</td>
);
