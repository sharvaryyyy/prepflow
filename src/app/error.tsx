"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function GlobalSegmentError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const handleRetry = () => {
    startTransition(() => {
      router.refresh();
      reset();
    });
  };

  return (
    <main className="mx-auto flex min-h-svh max-w-lg flex-col justify-center gap-4 px-4 py-12">
      <Alert
        variant="destructive"
        className="border-destructive/30 bg-destructive-surface"
      >
        <AlertCircle className="size-4" aria-hidden="true" />
        <AlertDescription className="text-destructive">
          Something went wrong on our side. Try again.
        </AlertDescription>
      </Alert>
      <div>
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={handleRetry}
        >
          Try again
        </Button>
      </div>
    </main>
  );
}
