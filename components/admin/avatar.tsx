import Image from "next/image";
import { initialsOf } from "@/lib/format/text";
import { cn } from "@/lib/utils/cn";

const TONES = ["bg-primary-tint text-primary-strong", "bg-teal-tint text-teal-strong", "bg-warning-tint text-warning", "bg-info-tint text-info", "bg-success-tint text-success"] as const;

function toneOf(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length]!;
}

const SIZES = { xs: "size-7 text-[11px]", sm: "size-9 text-caption", md: "size-11 text-small", lg: "size-16 text-[20px]" } as const;

/** Profile photo, or initials on a colour picked from the name. */
export function Avatar({ name, src, size = "sm", className, ring = false }: { name: string; src?: string | null; size?: keyof typeof SIZES; className?: string; ring?: boolean }) {
  const classes = cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold", SIZES[size], ring && "ring-2 ring-surface", className);
  if (src) {
    return <Image src={src} alt="" width={64} height={64} unoptimized className={cn(classes, "object-cover")} />;
  }
  return <span aria-hidden="true" className={cn(classes, toneOf(name))}>{initialsOf(name)}</span>;
}
