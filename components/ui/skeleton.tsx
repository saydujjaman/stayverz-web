import { cn } from "@/lib/utils/cn";

type SkeletonShape = "line" | "block" | "circle";

const shapes: Record<SkeletonShape, string> = {
  line: "h-3 rounded-full",
  block: "rounded-tile",
  circle: "rounded-full",
};

/** Loading placeholder with a soft shimmer; static when reduced motion is on. */
export function Skeleton({ className, shape = "line" }: { className?: string; shape?: SkeletonShape }) {
  return <span aria-hidden="true" className={cn("skeleton block", shapes[shape], className)} />;
}
