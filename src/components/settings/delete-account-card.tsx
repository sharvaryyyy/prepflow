"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { deleteAccountAction } from "@/modules/onboarding/actions";
import { AUTH_MESSAGES } from "@/modules/onboarding/errors";

type ServerError = {
  code: string;
  message: string;
};

export function DeleteAccountCard() {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const [serverError, setServerError] = React.useState<ServerError | null>(
    null
  );
  const submittingRef = React.useRef(false);
  const offlineToastShownRef = React.useRef(false);

  const notifyOffline = () => {
    if (!offlineToastShownRef.current) {
      offlineToastShownRef.current = true;
      toast("You're offline. We'll retry when you're back.");
    }
    setServerError({
      code: "OFFLINE",
      message: "You're offline. Check your connection and try again.",
    });
  };

  const handleConfirmDelete = () => {
    if (isPending || submittingRef.current) return;

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setDialogOpen(false);
      notifyOffline();
      return;
    }

    submittingRef.current = true;
    setServerError(null);

    startTransition(async () => {
      try {
        const res = await deleteAccountAction();
        submittingRef.current = false;
        if (res && !res.ok) {
          setServerError({
            code: res.error.code,
            message: res.error.message,
          });
          setDialogOpen(false);
          if (
            res.error.code === "UNAUTHORIZED" ||
            res.error.code === "EMAIL_UNCONFIRMED"
          ) {
            router.refresh();
          }
          return;
        }
        setDialogOpen(false);
      } catch (error) {
        if (
          typeof error === "object" &&
          error !== null &&
          "digest" in error &&
          typeof (error as { digest?: unknown }).digest === "string" &&
          (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
        ) {
          throw error;
        }
        submittingRef.current = false;
        setServerError({
          code: "SERVICE_UNAVAILABLE",
          message: AUTH_MESSAGES.serviceUnavailable,
        });
        setDialogOpen(false);
      }
    });
  };

  return (
    <Card className="max-w-2xl">
      <CardHeader className="gap-2">
        <CardTitle>
          <h2 className="text-xl font-semibold text-foreground">
            Delete account
          </h2>
        </CardTitle>
        <CardDescription>
          Permanently delete your PrepFlow account, target goals, and activity
          records. This cannot be undone.
        </CardDescription>
      </CardHeader>

      {serverError ? (
        <CardContent>
          <Alert
            variant="destructive"
            className="border-destructive/30 bg-destructive-surface"
          >
            <AlertCircle className="size-4" aria-hidden="true" />
            <AlertDescription className="text-destructive">
              {serverError.message}
            </AlertDescription>
          </Alert>
        </CardContent>
      ) : null}

      <CardFooter className="border-t pt-6">
        <AlertDialog
          open={dialogOpen}
          onOpenChange={(nextOpen) => {
            if (isPending || submittingRef.current) return;
            setDialogOpen(nextOpen);
          }}
        >
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="destructive"
              size="default"
              disabled={isPending}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              <span>Delete account</span>
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent
            onEscapeKeyDown={(event) => {
              if (isPending || submittingRef.current) {
                event.preventDefault();
              }
            }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>
                This permanently removes your PrepFlow profile, target goals,
                and activity records. You will be signed out and cannot undo
                this.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={isPending}
                onClick={(event) => {
                  event.preventDefault();
                  handleConfirmDelete();
                }}
              >
                {isPending ? (
                  <>
                    <Spinner />
                    <span>Deleting account…</span>
                  </>
                ) : (
                  "Delete account"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardFooter>
    </Card>
  );
}
