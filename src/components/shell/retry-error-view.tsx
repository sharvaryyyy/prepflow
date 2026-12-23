"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function RetryErrorView({
  reset,
  fullScreen = false,
}: {
  reset: () => void;
  fullScreen?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const handleRetry = () => {
    startTransition(() => {
      router.refresh();
      reset();
    });
  };

  const content = (
    <>
      {fullScreen ? (
        <h1 className="text-h1 text-foreground">Something went wrong</h1>
      ) : null}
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
          {isPending ? (
            <>
              <Spinner />
              <span>Retrying…</span>
            </>
          ) : (
            "Try again"
          )}
        </Button>
      </div>
    </>
  );

  if (fullScreen) {
    return (
      <main className="mx-auto flex min-h-svh max-w-lg flex-col justify-center gap-4 px-4 py-12">
        {content}
      </main>
    );
  }

  return <div className="mx-auto flex max-w-lg flex-col gap-4 py-12">{content}</div>;
}
