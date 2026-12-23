"use client";

import { RetryErrorView } from "@/components/shell/retry-error-view";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RetryErrorView reset={reset} />;
}
