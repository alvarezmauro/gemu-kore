import type { ReactNode } from "react";
import { Label } from "./label";

// Controls use the same IDs with aria-describedby and aria-invalid.
export function FormField({
  id,
  label,
  hint,
  error,
  children,
  required,
  hintPosition = "before",
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  required?: boolean;
  hintPosition?: "before" | "after";
}) {
  const help = hint ? (
    <p id={`${id}-hint`} className="text-sm text-muted-foreground">
      {hint}
    </p>
  ) : null;
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>
        {label}
        {required && (
          <span className="font-normal text-muted-foreground">(required)</span>
        )}
      </Label>
      {hintPosition === "before" && help}
      {children}
      {hintPosition === "after" && help}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
