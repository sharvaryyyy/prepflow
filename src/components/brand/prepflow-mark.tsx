import { BookOpen } from "lucide-react";
import { cn } from "cn";

export function PrepFlowMark({
  className,
  showLabel = true,
}: {
  className?: string;
  showLabel?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <BookOpen className="size-5 shrink-0 text-primary" aria-hidden="true" />
      {showLabel ? (
        <span className="text-lg font-semibold tracking-tight text-foreground">
          PrepFlow
        </span>
      ) : null}
    </span>
  );
}
