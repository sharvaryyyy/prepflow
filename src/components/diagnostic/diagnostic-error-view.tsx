"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { RouteHeading } from "@/components/a11y/route-heading";
import { PrepFlowMark } from "@/components/brand/prepflow-mark";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function DiagnosticErrorView({ message }: { message: string }) {
  const router = useRouter();
  const [isRetrying, startRetryTransition] = React.useTransition();

  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex h-topbar shrink-0 items-center justify-between gap-4 border-b border-border bg-background px-page-x-mobile md:px-page-x">
        <div className="flex items-center gap-3">
          <PrepFlowMark />
          <span className="text-sm font-medium text-muted-foreground">
            Baseline diagnostic
          </span>
        </div>

        <Button asChild variant="outline" size="default">
          <Link href="/workspace">Back to Today</Link>
        </Button>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-5 px-page-x-mobile py-8 md:px-page-x">
        <RouteHeading className="text-h1 text-foreground">
          Baseline diagnostic
        </RouteHeading>

        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive-surface"
        >
          <AlertCircle className="size-4" aria-hidden="true" />
          <AlertDescription className="text-destructive">
            {message}
          </AlertDescription>
        </Alert>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="default"
            size="default"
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

          <Button asChild variant="outline" size="default">
            <Link href="/workspace">Back to Today</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
