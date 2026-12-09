import { useId, type ComponentProps, type ReactNode } from "react";
import { controlClasses, Field } from "./field";

interface InputProps extends Omit<ComponentProps<"input">, "id"> {
  label: string;
  helper?: ReactNode;
  error?: string;
  id?: string;
}

export function Input({ label, helper, error, id, className, disabled, ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <Field id={inputId} label={label} helper={helper} error={error} disabled={disabled} className={className}>
      <input
        id={inputId}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || helper ? `${inputId}-message` : undefined}
        className={controlClasses(Boolean(error))}
        {...props}
      />
    </Field>
  );
}
