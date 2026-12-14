"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function AppError({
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
    <div className="mx-auto flex max-w-lg flex-col gap-4 py-12">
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
    </div>
  );
}
