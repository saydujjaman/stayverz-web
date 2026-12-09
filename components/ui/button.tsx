import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/** Button styles from 02 · Components > D · Buttons, with the host handoff's 10 px corners (10 · States and feedback). */
export type ButtonVariant = "primary" | "dark" | "outline" | "secondary" | "ghost" | "danger" | "destructive";
export type ButtonSize = "md" | "sm";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-foreground hover:bg-primary-strong active:bg-primary-strong disabled:bg-border disabled:text-ink-disabled",
  dark: "bg-ink text-white hover:bg-ink-secondary active:bg-ink-secondary disabled:bg-border disabled:text-ink-disabled",
  outline:
    "border-[1.5px] border-border bg-surface text-ink hover:bg-surface-subtle active:bg-border disabled:bg-surface disabled:text-ink-disabled",
  ghost: "text-ink hover:bg-surface-subtle active:bg-border disabled:bg-transparent disabled:text-ink-disabled",
  secondary:
    "border border-border bg-surface text-ink hover:bg-surface-subtle active:bg-border disabled:text-ink-disabled",
  danger:
    "border border-border bg-surface text-danger hover:bg-danger-tint active:bg-danger-tint disabled:bg-surface disabled:text-ink-disabled",
  destructive: "bg-danger text-white hover:brightness-95 active:brightness-90 disabled:bg-border disabled:text-ink-disabled",
};

const sizeClasses: Record<ButtonSize, string> = {
  md: "h-[42px] gap-2 px-5 text-button",
  sm: "h-9 gap-1.5 px-3.5 text-button-sm",
};

interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

export function buttonClasses({ variant = "primary", size = "md", fullWidth = false }: ButtonStyleOptions = {}): string {
  return cn(
    "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-control transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-tint disabled:cursor-not-allowed",
    sizeClasses[size],
    variantClasses[variant],
    fullWidth && "w-full",
  );
}

interface ButtonProps extends ComponentProps<"button">, ButtonStyleOptions {
  leadingIcon?: ReactNode;
  loading?: boolean;
}

export function Button({
  variant,
  size,
  fullWidth,
  leadingIcon,
  loading = false,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonClasses({ variant, size, fullWidth }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : leadingIcon}
      {children}
    </button>
  );
}

interface ButtonLinkProps extends ComponentProps<typeof Link>, ButtonStyleOptions {
  leadingIcon?: ReactNode;
}

export function ButtonLink({ variant, size, fullWidth, leadingIcon, className, children, ...props }: ButtonLinkProps) {
  return (
    <Link className={cn(buttonClasses({ variant, size, fullWidth }), className)} {...props}>
      {leadingIcon}
      {children}
    </Link>
  );
}
