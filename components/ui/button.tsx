import { Slot } from "@radix-ui/react-slot";
import { Loader2 } from "lucide-react";
import { cn } from "./cn";

const variants = {
  primary: "bg-accent text-[var(--accent-text)] hover:bg-[var(--accent-hover)]",
  secondary: "border border-line-strong bg-bg text-fg hover:bg-hover",
  ghost: "text-muted hover:bg-hover hover:text-fg",
  danger: "bg-danger text-[var(--accent-text)] hover:bg-[var(--danger-hover)]",
} as const;

const sizes = { sm: "h-7 px-2 text-xs", md: "h-8 px-3 text-sm" } as const;

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  loading?: boolean;
  asChild?: boolean;
};

export function Button({ variant = "secondary", size = "md", loading, asChild, className, disabled, children, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-md)] font-medium transition-colors duration-100",
        "disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      disabled={disabled || loading}
      {...(asChild ? {} : { type: props.type ?? "button" })}
      {...props}
    >
      {asChild ? children : (<>{loading && <Loader2 className="size-3.5 animate-spin" aria-hidden />}{children}</>)}
    </Comp>
  );
}
