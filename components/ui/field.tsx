import { useId } from "react";
import { cn } from "./cn";

const control =
  "w-full rounded-[var(--radius-md)] border border-line-strong bg-bg px-2.5 py-1.5 text-sm text-fg placeholder:text-faint " +
  "transition-colors duration-100 hover:border-muted disabled:cursor-not-allowed disabled:opacity-50";

function Field({ label, error, hint, id, children }: { label: string; error?: string; hint?: string; id: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted">{label}</label>
      {children}
      {error ? <p id={`${id}-error`} role="alert" className="text-xs text-danger">{error}</p> : hint ? <p className="text-xs text-faint">{hint}</p> : null}
    </div>
  );
}

type Shared = { label: string; error?: string; hint?: string };

export function Input({ label, error, hint, className, id, ...props }: Shared & React.InputHTMLAttributes<HTMLInputElement>) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <Field label={label} error={error} hint={hint} id={fieldId}>
      <input id={fieldId} aria-invalid={!!error} aria-describedby={error ? `${fieldId}-error` : undefined} className={cn(control, "h-8", error && "border-danger", className)} {...props} />
    </Field>
  );
}

export function Textarea({ label, error, hint, className, id, ...props }: Shared & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <Field label={label} error={error} hint={hint} id={fieldId}>
      <textarea id={fieldId} aria-invalid={!!error} aria-describedby={error ? `${fieldId}-error` : undefined} className={cn(control, "min-h-20 resize-y", error && "border-danger", className)} {...props} />
    </Field>
  );
}

/** Native select: accessible and keyboard friendly for free. */
export function Select({ label, error, hint, className, id, children, ...props }: Shared & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <Field label={label} error={error} hint={hint} id={fieldId}>
      <select id={fieldId} aria-invalid={!!error} className={cn(control, "h-8", error && "border-danger", className)} {...props}>
        {children}
      </select>
    </Field>
  );
}
