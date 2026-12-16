import { RESOURCE_TYPE_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function ResourceTypeBadge({
  type,
  className,
}: {
  type: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[3px] border border-border bg-card px-2 py-0.5 font-mono text-[10px] font-medium tracking-wide text-foreground/80",
        className,
      )}
    >
      {RESOURCE_TYPE_LABELS[type] ?? type}
    </span>
  );
}
