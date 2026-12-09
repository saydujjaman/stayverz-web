import { Lock, TriangleAlert } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

interface BoxFieldProps extends Omit<ComponentProps<"input">, "id"> {
  label: string;
  error?: string;
  prefix?: string;
}

/** Handoff field: label inside the box, value below it. */
export function BoxField({ label, error, prefix, className, ...props }: BoxFieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className={cn(
          "flex min-h-14 cursor-text flex-col justify-center rounded-control border bg-surface px-[15px] py-2 transition-colors focus-within:border-primary",
          error ? "border-danger" : "border-border",
        )}
      >
        <span className="text-small text-ink-subtle">{label}</span>
        <span className="flex items-baseline gap-1">
          {prefix ? <span className="text-[16px] text-ink">{prefix}</span> : null}
          <input
            id={id}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className="w-full min-w-0 bg-transparent text-[16px] leading-6 text-ink outline-none placeholder:text-ink-disabled"
            {...props}
          />
        </span>
      </label>
      {error ? (
        <p id={`${id}-error`} className="mt-2 text-[14px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface OptionCardProps {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  title: ReactNode;
  description?: ReactNode;
}

/** Radio card: selected shows Orange 50 fill, orange border and an orange radio. */
export function OptionCard({ name, value, checked, onChange, title, description }: OptionCardProps) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-control border px-[15px] py-3 transition-colors",
        checked ? "border-[1.5px] border-primary bg-primary-tint" : "border-border bg-surface hover:bg-surface-subtle",
      )}
    >
      <span className="min-w-0 flex-1">
        <span className={cn("block text-body font-medium", checked ? "text-primary-strong" : "text-ink")}>{title}</span>
        {description ? <span className="mt-0.5 block text-small text-ink-subtle">{description}</span> : null}
      </span>
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full border-[1.5px] peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2",
          checked ? "border-primary" : "border-ink-disabled",
        )}
      >
        {checked ? <span className="size-2.5 rounded-full bg-primary" /> : null}
      </span>
    </label>
  );
}

export type BannerTone = "info" | "warning" | "error" | "success";

const bannerClasses: Record<BannerTone, string> = {
  info: "bg-teal-tint text-teal-strong",
  warning: "bg-warning-tint text-warning",
  error: "bg-danger-tint text-danger",
  success: "bg-success-tint text-success",
};

interface BannerProps {
  tone?: BannerTone;
  icon?: "lock" | "warning" | null;
  children: ReactNode;
  className?: string;
}

/** Page banner from handoff 10.1, with the padlock or warning icon the screens use. */
export function Banner({ tone = "info", icon = null, children, className }: BannerProps) {
  return (
    <p className={cn("flex items-start gap-2.5 rounded-control px-4 py-2.5 text-[14px] leading-5", bannerClasses[tone], className)}>
      {icon === "lock" ? <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : null}
      {icon === "warning" ? <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : null}
      <span>{children}</span>
    </p>
  );
}

