"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function WorkspaceLoadErrorAlert({
  title,
  message,
}: {
  title?: string;
  message: string;
}) {
  const router = useRouter();
  const [isRetrying, startRetryTransition] = React.useTransition();

  return (
    <div className="flex flex-col gap-4">
      <Alert
        variant="destructive"
        className="border-destructive/30 bg-destructive-surface"
      >
        <AlertCircle className="size-4" aria-hidden="true" />
        {title ? <AlertTitle>{title}</AlertTitle> : null}
        <AlertDescription className="text-destructive">
          {message}
        </AlertDescription>
      </Alert>
      <div>
        <Button
          type="button"
          variant="outline"
          disabled={isRetrying}
          onClick={() => {
            startRetryTransition(() => {
              router.refresh();
            });
          }}
        >
          {isRetrying ? (
            <>
              <Spinner />
              <span>Retrying…</span>
            </>
          ) : (
            "Try again"
          )}
        </Button>
      </div>
    </div>
  );
}
