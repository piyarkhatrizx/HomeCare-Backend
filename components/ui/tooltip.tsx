/** CSS-only tooltip: shows on hover and keyboard focus of the wrapped control. */
export function Tooltip({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <span className="group/tip relative inline-flex">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute left-1/2 top-full z-30 mt-1 hidden -translate-x-1/2 whitespace-nowrap rounded-[var(--radius-sm)] bg-fg px-2 py-1 text-xs text-bg group-hover/tip:block group-focus-within/tip:block"
      >
        {text}
      </span>
    </span>
  );
}
