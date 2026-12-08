import { RESOURCE_TYPE_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const STYLES: Record<string, string> = {
  PYQ: "bg-indigo-500/10 text-indigo-700 ring-indigo-500/20 dark:text-indigo-400",
  NOTES: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-400",
  TEST_PAPER: "bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-400",
  IMPORTANT_NOTES: "bg-rose-500/10 text-rose-700 ring-rose-500/20 dark:text-rose-400",
  ASSIGNMENT: "bg-sky-500/10 text-sky-700 ring-sky-500/20 dark:text-sky-400",
  LAB: "bg-violet-500/10 text-violet-700 ring-violet-500/20 dark:text-violet-400",
  SYLLABUS: "bg-teal-500/10 text-teal-700 ring-teal-500/20 dark:text-teal-400",
  OTHER: "bg-zinc-500/10 text-zinc-700 ring-zinc-500/20 dark:text-zinc-400",
};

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
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        STYLES[type] ?? STYLES.OTHER,
        className,
      )}
    >
      {RESOURCE_TYPE_LABELS[type] ?? type}
    </span>
  );
}
