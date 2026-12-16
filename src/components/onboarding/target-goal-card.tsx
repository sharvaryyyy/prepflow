"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  Calendar,
  Pencil,
  Target,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { saveTargetGoalAction } from "@/modules/onboarding/actions";
import { AUTH_MESSAGES } from "@/modules/onboarding/errors";
import type { TargetGoalRecord } from "@/modules/onboarding/types";
import {
  formatTargetDate,
  getTomorrowInTimezone,
  normalizeTimezone,
  ROLE_TRACK_LABELS,
  TARGET_TIER_LABELS,
  TARGET_TIER_OPTIONS,
  validateTargetCompanies,
  validateTargetDate,
  validateTargetTier,
} from "@/modules/onboarding/validation";

const emptySubscribe = () => () => {};

function detectBrowserTimezone(fallbackTimezone: string): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (resolved) {
      return normalizeTimezone(resolved);
    }
  } catch {
    // Ignore Intl errors and fall back.
  }
  return normalizeTimezone(fallbackTimezone);
}

type FieldErrors = {
  targetTier?: string;
  targetCompanies?: string;
  targetDate?: string;
};

type ServerError = {
  code: string;
  message: string;
};

export function TargetGoalCard({
  initialGoal,
  studentTimezone,
  timezoneCaptured,
  loadError,
}: {
  initialGoal: TargetGoalRecord | null;
  studentTimezone: string;
  timezoneCaptured: boolean;
  loadError?: string;
}) {
  const router = useRouter();
  const [goal, setGoal] = React.useState<TargetGoalRecord | null>(initialGoal);
  const [isEditing, setIsEditing] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const [isRetrying, startRetryTransition] = React.useTransition();

  const [targetTier, setTargetTier] = React.useState<string>(
    initialGoal?.target_tier ?? ""
  );
  const [targetCompanies, setTargetCompanies] = React.useState<string>(
    initialGoal?.target_companies ?? ""
  );
  const [targetDate, setTargetDate] = React.useState<string>(
    initialGoal?.target_date ?? ""
  );

  const [hasSubmitted, setHasSubmitted] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const [serverError, setServerError] = React.useState<ServerError | null>(
    null
  );

  const [prevInitialGoal, setPrevInitialGoal] = React.useState(initialGoal);
  if (prevInitialGoal !== initialGoal) {
    setPrevInitialGoal(initialGoal);
    setGoal(initialGoal);
    setFieldErrors({});
    setServerError(null);
    setHasSubmitted(false);
    if (!initialGoal) {
      setIsEditing(false);
    }
    if (!isEditing || !initialGoal) {
      setTargetTier(initialGoal?.target_tier ?? "");
      setTargetCompanies(initialGoal?.target_companies ?? "");
      setTargetDate(initialGoal?.target_date ?? "");
    }
  }

  const targetTierRef = React.useRef<HTMLButtonElement>(null);
  const targetCompaniesRef = React.useRef<HTMLInputElement>(null);
  const targetDateRef = React.useRef<HTMLInputElement>(null);
  const offlineToastShownRef = React.useRef(false);

  const browserTimezone = React.useSyncExternalStore(
    emptySubscribe,
    () => detectBrowserTimezone(studentTimezone),
    () => normalizeTimezone(studentTimezone)
  );

  const activeTimezone = timezoneCaptured
    ? normalizeTimezone(studentTimezone)
    : browserTimezone;

  const minDate = getTomorrowInTimezone(activeTimezone);

  if (loadError && !goal) {
    return (
      <div className="flex flex-col gap-4">
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive-surface"
        >
          <AlertCircle className="size-4" aria-hidden="true" />
          <AlertDescription className="text-destructive">
            {loadError}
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

  const focusFirstInvalid = (errors: FieldErrors) => {
    if (errors.targetTier) {
      targetTierRef.current?.focus();
    } else if (errors.targetCompanies) {
      targetCompaniesRef.current?.focus();
    } else if (errors.targetDate) {
      targetDateRef.current?.focus();
    }
  };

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

  const updateTargetTier = (value: string) => {
    setTargetTier(value);
    if (hasSubmitted) {
      const nextErr = validateTargetTier(value);
      setFieldErrors((prev) => ({
        ...prev,
        targetTier: nextErr ?? undefined,
      }));
    }
  };

  const updateTargetCompanies = (value: string) => {
    setTargetCompanies(value);
    if (hasSubmitted) {
      const nextErr = validateTargetCompanies(value);
      setFieldErrors((prev) => ({
        ...prev,
        targetCompanies: nextErr ?? undefined,
      }));
    }
  };

  const updateTargetDate = (value: string) => {
    setTargetDate(value);
    if (hasSubmitted) {
      const nextErr = validateTargetDate(value, activeTimezone);
      setFieldErrors((prev) => ({
        ...prev,
        targetDate: nextErr ?? undefined,
      }));
    }
  };

  const handleStartEdit = () => {
    if (!goal) return;
    setTargetTier(goal.target_tier);
    setTargetCompanies(goal.target_companies);
    setTargetDate(goal.target_date);
    setFieldErrors({});
    setServerError(null);
    setHasSubmitted(false);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setTargetTier(goal?.target_tier ?? "");
    setTargetCompanies(goal?.target_companies ?? "");
    setTargetDate(goal?.target_date ?? "");
    setFieldErrors({});
    setServerError(null);
    setHasSubmitted(false);
    setIsEditing(false);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) return;
    setHasSubmitted(true);
    setServerError(null);

    const errors: FieldErrors = {};
    const tierError = validateTargetTier(targetTier);
    if (tierError) errors.targetTier = tierError;

    const companiesError = validateTargetCompanies(targetCompanies);
    if (companiesError) errors.targetCompanies = companiesError;

    const dateError = validateTargetDate(targetDate, activeTimezone);
    if (dateError) errors.targetDate = dateError;

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      focusFirstInvalid(errors);
      return;
    }

    setFieldErrors({});

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      notifyOffline();
      return;
    }

    startTransition(async () => {
      try {
        const res = await saveTargetGoalAction({
          roleTrack: "swe_tech",
          targetTier,
          targetCompanies,
          targetDate,
          timezone: activeTimezone,
        });

        if (!res.ok) {
          if (res.error.fieldErrors) {
            const nextErrors: FieldErrors = {
              targetTier: res.error.fieldErrors.targetTier,
              targetCompanies: res.error.fieldErrors.targetCompanies,
              targetDate: res.error.fieldErrors.targetDate,
            };
            const hasVisibleFieldError = Boolean(
              nextErrors.targetTier ||
                nextErrors.targetCompanies ||
                nextErrors.targetDate
            );
            if (hasVisibleFieldError) {
              setFieldErrors(nextErrors);
              focusFirstInvalid(nextErrors);
              return;
            }
          }

          setFieldErrors({});
          setServerError({
            code: res.error.code,
            message: res.error.message,
          });
          return;
        }

        setGoal(res.data);
        setTargetTier(res.data.target_tier);
        setTargetCompanies(res.data.target_companies);
        setTargetDate(res.data.target_date);
        setHasSubmitted(false);
        setIsEditing(false);
        toast("Saved.");
        router.refresh();
      } catch {
        setServerError({
          code: "SERVICE_UNAVAILABLE",
          message: AUTH_MESSAGES.serviceUnavailable,
        });
      }
    });
  };

  if (goal && !isEditing) {
    return (
      <Card>
        <CardHeader className="gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>
              <h2 className="text-xl font-semibold text-foreground">
                Your target goal
              </h2>
            </CardTitle>
            <Badge
              variant="outline"
              className="rounded-md border-border bg-card text-[13px] text-foreground"
            >
              {ROLE_TRACK_LABELS[goal.role_track]}
            </Badge>
          </div>
          <CardDescription>
            Your roadmap and daily practice will align to this target.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <dt className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                <Target className="size-4" aria-hidden="true" />
                <span>Target tier</span>
              </dt>
              <dd className="text-base font-medium text-foreground">
                {TARGET_TIER_LABELS[goal.target_tier]}
              </dd>
            </div>

            <div className="flex flex-col gap-1">
              <dt className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                <Calendar className="size-4" aria-hidden="true" />
                <span>Target date</span>
              </dt>
              <dd className="text-base font-medium text-foreground tabular-nums">
                {formatTargetDate(goal.target_date)}
              </dd>
            </div>

            <div className="flex flex-col gap-1">
              <dt className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                <Building2 className="size-4" aria-hidden="true" />
                <span>Target companies</span>
              </dt>
              <dd className="text-base text-foreground">
                {goal.target_companies ? (
                  goal.target_companies
                ) : (
                  <span className="text-muted-foreground">Not specified</span>
                )}
              </dd>
            </div>
          </dl>
        </CardContent>

        <CardFooter className="border-t pt-6">
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={handleStartEdit}
          >
            <Pencil className="size-4" aria-hidden="true" />
            <span>Edit goal</span>
          </Button>
        </CardFooter>
      </Card>
    );
  }

  const isNextStepCard = !goal;

  return (
    <Card
      className={
        isNextStepCard ? "border-highlight bg-highlight-soft" : undefined
      }
    >
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>
            <h2 className="text-xl font-semibold text-foreground">
              {isNextStepCard ? "Set your target goal" : "Update your target goal"}
            </h2>
          </CardTitle>
          <Badge
            variant="outline"
            className="rounded-md border-border bg-card text-[13px] text-foreground"
          >
            {ROLE_TRACK_LABELS.swe_tech}
          </Badge>
        </div>
        <CardDescription
          className={isNextStepCard ? "text-foreground/85" : undefined}
        >
          {isNextStepCard
            ? "Choose your target tier and timeline so PrepFlow can pace your prep."
            : "Saving a new goal replaces your current active goal."}
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
          <FieldGroup className="gap-4">
            <Field data-invalid={Boolean(fieldErrors.targetTier)}>
              <FieldLabel htmlFor="targetTier">Target tier</FieldLabel>
              <Select value={targetTier} onValueChange={updateTargetTier}>
                <SelectTrigger
                  ref={targetTierRef}
                  id="targetTier"
                  className="h-10 w-full bg-card text-base"
                  aria-invalid={Boolean(fieldErrors.targetTier)}
                  aria-describedby={
                    fieldErrors.targetTier ? "targetTier-error" : undefined
                  }
                >
                  <SelectValue placeholder="Choose a target tier" />
                </SelectTrigger>
                <SelectContent>
                  {TARGET_TIER_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldErrors.targetTier ? (
                <FieldError id="targetTier-error">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertCircle
                      className="size-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{fieldErrors.targetTier}</span>
                  </span>
                </FieldError>
              ) : null}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.targetCompanies)}>
              <FieldLabel htmlFor="targetCompanies">
                Target companies (optional)
              </FieldLabel>
              <Input
                ref={targetCompaniesRef}
                id="targetCompanies"
                name="targetCompanies"
                type="text"
                value={targetCompanies}
                onChange={(e) => updateTargetCompanies(e.target.value)}
                aria-invalid={Boolean(fieldErrors.targetCompanies)}
                aria-describedby={
                  [
                    "targetCompanies-hint",
                    fieldErrors.targetCompanies
                      ? "targetCompanies-error"
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" ") || undefined
                }
                className="bg-card"
              />
              <FieldDescription
                id="targetCompanies-hint"
                className={isNextStepCard ? "text-foreground/75" : undefined}
              >
                Optional, up to 200 characters (for example: Google, Razorpay).
              </FieldDescription>
              {fieldErrors.targetCompanies ? (
                <FieldError id="targetCompanies-error">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertCircle
                      className="size-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{fieldErrors.targetCompanies}</span>
                  </span>
                </FieldError>
              ) : null}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.targetDate)}>
              <FieldLabel htmlFor="targetDate">Target date</FieldLabel>
              <Input
                ref={targetDateRef}
                id="targetDate"
                name="targetDate"
                type="date"
                min={minDate}
                value={targetDate}
                onChange={(e) => updateTargetDate(e.target.value)}
                aria-invalid={Boolean(fieldErrors.targetDate)}
                aria-describedby={
                  fieldErrors.targetDate ? "targetDate-error" : undefined
                }
                className="bg-card tabular-nums"
              />
              {fieldErrors.targetDate ? (
                <FieldError id="targetDate-error">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertCircle
                      className="size-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{fieldErrors.targetDate}</span>
                  </span>
                </FieldError>
              ) : null}
            </Field>
          </FieldGroup>

          {serverError ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive-surface"
            >
              <AlertCircle className="size-4" aria-hidden="true" />
              <AlertDescription className="text-destructive">
                {serverError.message}
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              variant="default"
              size="lg"
              disabled={isPending}
            >
              {isPending ? (
                <>
                  <Spinner />
                  <span>Saving…</span>
                </>
              ) : (
                "Save goal"
              )}
            </Button>

            {isEditing ? (
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={isPending}
                onClick={handleCancelEdit}
              >
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
