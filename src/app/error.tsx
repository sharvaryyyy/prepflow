"use client";

import { RetryErrorView } from "@/components/shell/retry-error-view";

export default function GlobalSegmentError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RetryErrorView reset={reset} fullScreen />;
}
