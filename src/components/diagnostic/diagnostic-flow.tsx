"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import { RouteHeading } from "@/components/a11y/route-heading";
import { PrepFlowMark } from "@/components/brand/prepflow-mark";
import { DiagnosticSummary } from "@/components/diagnostic/diagnostic-summary";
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
} from "@/components/ui/alert-dialog";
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
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import {
  skipDiagnosticAction,
  submitDiagnosticAction,
} from "@/modules/onboarding/actions";
import {
  SKILL_PROFILE_CATEGORIES,
  type SkillProfileCategory,
} from "@/modules/onboarding/types";
import {
  SKILL_PROFILE_CATEGORY_LABELS,
  SKILL_PROFILE_LEVEL_OPTIONS,
  validateSkillProfileLevel,
  validateSkipDiagnosticInput,
} from "@/modules/onboarding/validation";
import type {
  DiagnosticItemFeedback,
  PracticeDifficulty,
  PracticeItem,
} from "@/modules/practice/types";
import type { ReadinessScoreRecord } from "@/modules/readiness/types";

export const DIAGNOSTIC_DURATION_SECONDS = 540;

const DIFFICULTY_LABELS: Record<PracticeDifficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

function createIdempotencyKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `diag-${crypto.randomUUID()}`;
  }
  return `diag-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

type DiagnosticMode = "questions" | "skip" | "summary";

type SummaryState = {
  totalCount: number;
  correctCount: number;
  feedback: DiagnosticItemFeedback[];
  readiness: ReadinessScoreRecord | null;
};

export function DiagnosticFlow({
  items,
  topicTitles = {},
  initialSecondsRemaining = DIAGNOSTIC_DURATION_SECONDS,
}: {
  items: PracticeItem[];
  topicTitles?: Record<string, string>;
  initialSecondsRemaining?: number;
}) {
  const router = useRouter();
  const [mode, setMode] = React.useState<DiagnosticMode>("questions");
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [secondsRemaining, setSecondsRemaining] = React.useState(
    initialSecondsRemaining
  );
  const [skipRatings, setSkipRatings] = React.useState<
    Record<SkillProfileCategory, string>
  >({
    dsa: "",
    core_cs: "",
    aptitude: "",
  });
  const [skipFieldErrors, setSkipFieldErrors] = React.useState<
    Record<string, string>
  >({});
  const [hasSubmittedSkip, setHasSubmittedSkip] = React.useState(false);

  const [validationBanner, setValidationBanner] = React.useState<string | null>(
    null
  );
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [exitDialogOpen, setExitDialogOpen] = React.useState(false);
  const [summaryData, setSummaryData] = React.useState<SummaryState | null>(
    null
  );
  const [isPending, startTransition] = React.useTransition();

  const idempotencyKeyRef = React.useRef<string | null>(null);
  const offlineToastShownRef = React.useRef(false);
  const cancelExitRef = React.useRef<HTMLButtonElement>(null);
  const dsaGroupRef = React.useRef<HTMLDivElement>(null);
  const coreCsGroupRef = React.useRef<HTMLDivElement>(null);
  const aptitudeGroupRef = React.useRef<HTMLDivElement>(null);

  const isLowTime = secondsRemaining > 0 && secondsRemaining < 60;
  const isTimeUp = secondsRemaining === 0;

  React.useEffect(() => {
    if (mode !== "questions" || isTimeUp) {
      return;
    }

    const timerId = window.setInterval(() => {
      setSecondsRemaining((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [mode, isTimeUp]);

  React.useEffect(() => {
    const handleOnline = () => {
      offlineToastShownRef.current = false;
    };
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  if (mode === "summary" && summaryData) {
    return (
      <DiagnosticSummary
        totalCount={summaryData.totalCount}
        correctCount={summaryData.correctCount}
        feedback={summaryData.feedback}
        readiness={summaryData.readiness}
        topicTitles={topicTitles}
      />
    );
  }

  const currentItem = items[currentIndex];
  const answeredCount = items.filter((item) => Boolean(answers[item.id])).length;
  const hasUnsavedProgress =
    mode !== "summary" &&
    (answeredCount > 0 ||
      currentIndex > 0 ||
      Boolean(skipRatings.dsa || skipRatings.core_cs || skipRatings.aptitude));

  const notifyOffline = () => {
    const offlineMessage =
      "You're offline. Check your connection and try again.";
    if (!offlineToastShownRef.current) {
      offlineToastShownRef.current = true;
      toast(offlineMessage);
    }
    setServerError(offlineMessage);
  };

  const handleExitClick = () => {
    if (isPending) return;
    if (!hasUnsavedProgress) {
      router.push("/workspace");
      return;
    }
    setExitDialogOpen(true);
  };

  const handleConfirmExit = () => {
    setExitDialogOpen(false);
    router.push("/workspace");
  };

  const handleSelectOption = (itemId: string, optionId: string) => {
    setAnswers((prev) => ({
      ...prev,
      [itemId]: optionId,
    }));
    setValidationBanner(null);
    setServerError(null);
  };

  const handleSubmitDiagnostic = () => {
    if (isPending || items.length === 0) return;

    setServerError(null);
    setValidationBanner(null);

    const firstUnansweredIndex = items.findIndex((item) => !answers[item.id]);
    if (firstUnansweredIndex !== -1) {
      setCurrentIndex(firstUnansweredIndex);
      setValidationBanner(
        `Answer all ${items.length} questions before submitting (question ${firstUnansweredIndex + 1} is unanswered).`
      );
      return;
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      notifyOffline();
      return;
    }

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = createIdempotencyKey();
    }
    const submissionKey = idempotencyKeyRef.current;

    startTransition(async () => {
      try {
        const res = await submitDiagnosticAction({
          answers: items.map((item) => ({
            practiceItemId: item.id,
            selectedOptionId: answers[item.id]!,
          })),
          idempotencyKey: submissionKey,
        });

        if (!res.ok) {
          if (res.error.code === "VALIDATION_ERROR") {
            idempotencyKeyRef.current = createIdempotencyKey();
          }
          if (res.error.code === "DIAGNOSTIC_ALREADY_COMPLETED") {
            router.refresh();
          }
          setServerError(
            res.error.code === "SERVICE_UNAVAILABLE"
              ? "Couldn't save. Check your connection and try again."
              : res.error.message
          );
          return;
        }

        setSummaryData({
          totalCount: res.data.totalCount,
          correctCount: res.data.correctCount,
          feedback: res.data.feedback,
          readiness: res.data.readiness,
        });
        setMode("summary");
      } catch {
        setServerError("Couldn't save. Check your connection and try again.");
      }
    });
  };

  const focusFirstInvalidSkip = (errors: Record<string, string>) => {
    if (errors.dsa) {
      dsaGroupRef.current?.focus();
    } else if (errors.core_cs) {
      coreCsGroupRef.current?.focus();
    } else if (errors.aptitude) {
      aptitudeGroupRef.current?.focus();
    }
  };

  const handleSkipRatingChange = (
    category: SkillProfileCategory,
    value: string
  ) => {
    setSkipRatings((prev) => ({
      ...prev,
      [category]: value,
    }));
    setServerError(null);
    if (hasSubmittedSkip) {
      const err = validateSkillProfileLevel(value);
      setSkipFieldErrors((prev) => ({
        ...prev,
        [category]: err ?? "",
      }));
    }
  };

  const handleSubmitSkip = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) return;

    setHasSubmittedSkip(true);
    setServerError(null);

    const validation = validateSkipDiagnosticInput({
      dsa: skipRatings.dsa,
      core_cs: skipRatings.core_cs,
      aptitude: skipRatings.aptitude,
    });

    if (!validation.ok) {
      setSkipFieldErrors(validation.fieldErrors);
      focusFirstInvalidSkip(validation.fieldErrors);
      return;
    }

    setSkipFieldErrors({});

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      notifyOffline();
      return;
    }

    startTransition(async () => {
      try {
        const res = await skipDiagnosticAction({
          dsa: validation.value.dsa,
          core_cs: validation.value.core_cs,
          aptitude: validation.value.aptitude,
        });

        if (!res.ok) {
          if (res.error.code === "DIAGNOSTIC_ALREADY_COMPLETED") {
            router.refresh();
          }
          if (res.error.fieldErrors) {
            setSkipFieldErrors(res.error.fieldErrors);
            focusFirstInvalidSkip(res.error.fieldErrors);
          } else {
            setServerError(
              res.error.code === "SERVICE_UNAVAILABLE"
                ? "Couldn't save. Check your connection and try again."
                : res.error.message
            );
          }
          return;
        }

        toast("Saved.");
        router.push("/workspace");
        router.refresh();
      } catch {
        setServerError("Couldn't save. Check your connection and try again.");
      }
    });
  };

  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex h-topbar shrink-0 items-center justify-between gap-4 border-b border-border bg-background px-page-x-mobile md:px-page-x">
        <div className="flex items-center gap-3">
          <PrepFlowMark />
          <span className="text-sm font-medium text-muted-foreground">
            Baseline diagnostic
          </span>
        </div>

        <div className="flex items-center gap-3">
          {mode === "questions" && currentItem ? (
            <>
              <div
                data-testid="diagnostic-timer"
                className={`inline-flex items-center gap-1.5 text-sm font-medium tabular-nums ${
                  isLowTime || isTimeUp
                    ? "text-warning"
                    : "text-muted-foreground"
                }`}
              >
                {isTimeUp ? (
                  <AlertTriangle
                    className="size-4 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <Clock className="size-4 shrink-0" aria-hidden="true" />
                )}
                <span>{formatCountdown(secondsRemaining)}</span>
              </div>
              <span aria-live="polite" className="sr-only">
                {isLowTime ? "Less than one minute remaining." : ""}
              </span>
            </>
          ) : null}

          <Button
            type="button"
            variant="outline"
            size="default"
            disabled={isPending}
            onClick={handleExitClick}
          >
            Exit
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-page-x-mobile py-8 md:px-page-x">
        {mode === "questions" && !currentItem ? (
          <>
            <RouteHeading className="text-h1 text-foreground">
              Baseline diagnostic
            </RouteHeading>
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive-surface"
            >
              <AlertCircle className="size-4" aria-hidden="true" />
              <AlertDescription className="text-destructive">
                Diagnostic questions are unavailable right now.
              </AlertDescription>
            </Alert>
            <div>
              <Button asChild variant="outline" size="default">
                <Link href="/workspace">Back to Today</Link>
              </Button>
            </div>
          </>
        ) : null}

        {mode === "questions" && currentItem ? (
          <>
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <RouteHeading className="text-h1 text-foreground">
                  Baseline diagnostic
                </RouteHeading>
                <span className="text-sm font-medium text-muted-foreground tabular-nums">
                  {currentIndex + 1} of {items.length}
                </span>
              </div>

              <Progress
                value={((currentIndex + 1) / items.length) * 100}
                aria-label="Diagnostic progress"
              />
            </div>

            {isTimeUp ? (
              <Alert
                role="status"
                className="border-warning/40 bg-card text-foreground"
              >
                <AlertTriangle
                  className="size-4 text-warning"
                  aria-hidden="true"
                />
                <AlertDescription className="text-warning">
                  Suggested 9:00 is up. Take the time you need to finish and
                  submit.
                </AlertDescription>
              </Alert>
            ) : null}

            <Card>
              <CardHeader className="gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-muted-foreground">
                    {topicTitles[currentItem.topic_module_id] ??
                      currentItem.topic_module_id}
                  </span>
                  <Badge
                    variant="outline"
                    className="rounded-md border-border bg-card text-[13px] text-foreground"
                  >
                    {DIFFICULTY_LABELS[currentItem.difficulty]}
                  </Badge>
                </div>

                <CardTitle>
                  <h2 className="text-xl font-semibold text-foreground">
                    {currentItem.title}
                  </h2>
                </CardTitle>

                <CardDescription className="text-base leading-relaxed text-foreground">
                  {currentItem.prompt}
                </CardDescription>
              </CardHeader>

              <CardContent className="flex flex-col gap-5">
                <RadioGroup
                  value={answers[currentItem.id] ?? ""}
                  onValueChange={(value) =>
                    handleSelectOption(currentItem.id, value)
                  }
                  aria-label={currentItem.title}
                  className="gap-3"
                >
                  {(currentItem.options ?? []).map((option) => {
                    const optionId = `${currentItem.id}-${option.id}`;
                    const isSelected = answers[currentItem.id] === option.id;

                    return (
                      <label
                        key={option.id}
                        htmlFor={optionId}
                        className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-md border px-4 py-3 text-base transition-colors ${
                          isSelected
                            ? "border-primary bg-accent text-foreground"
                            : "border-input bg-card text-foreground hover:bg-accent/50"
                        }`}
                      >
                        <RadioGroupItem
                          id={optionId}
                          value={option.id}
                          className="mt-1"
                        />
                        <span className="flex-1 leading-relaxed">
                          {option.text}
                        </span>
                      </label>
                    );
                  })}
                </RadioGroup>

                {validationBanner ? (
                  <Alert
                    variant="destructive"
                    className="border-destructive/30 bg-destructive-surface"
                  >
                    <AlertCircle className="size-4" aria-hidden="true" />
                    <AlertDescription className="text-destructive">
                      {validationBanner}
                    </AlertDescription>
                  </Alert>
                ) : null}

                {serverError ? (
                  <Alert
                    variant="destructive"
                    className="border-destructive/30 bg-destructive-surface"
                  >
                    <AlertCircle className="size-4" aria-hidden="true" />
                    <AlertDescription className="text-destructive">
                      {serverError}
                    </AlertDescription>
                  </Alert>
                ) : null}
              </CardContent>

              <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t pt-6">
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={currentIndex === 0 || isPending}
                    onClick={() => {
                      setValidationBanner(null);
                      setCurrentIndex((prev) => Math.max(0, prev - 1));
                    }}
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    <span>Back</span>
                  </Button>

                  {currentIndex < items.length - 1 ? (
                    <Button
                      type="button"
                      variant="default"
                      size="lg"
                      disabled={isPending}
                      onClick={() => {
                        setValidationBanner(null);
                        setCurrentIndex((prev) =>
                          Math.min(items.length - 1, prev + 1)
                        );
                      }}
                    >
                      <span>Next</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="default"
                      size="lg"
                      disabled={isPending}
                      onClick={handleSubmitDiagnostic}
                    >
                      {isPending ? (
                        <>
                          <Spinner />
                          <span>Submitting…</span>
                        </>
                      ) : (
                        "Submit diagnostic"
                      )}
                    </Button>
                  )}
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="default"
                  disabled={isPending}
                  onClick={() => {
                    setValidationBanner(null);
                    setServerError(null);
                    setMode("skip");
                  }}
                >
                  Skip for now
                </Button>
              </CardFooter>
            </Card>
          </>
        ) : null}

        {mode === "skip" ? (
          <>
            <div className="flex flex-col gap-2">
              <RouteHeading className="text-h1 text-foreground">
                Skip baseline diagnostic
              </RouteHeading>
              <p className="text-base text-muted-foreground">
                Choose your comfort level across these three areas so PrepFlow
                can order your starting topics. Self-ratings never affect your
                readiness score.
              </p>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>
                  <h2 className="text-xl font-semibold text-foreground">
                    Rate your starting comfort
                  </h2>
                </CardTitle>
                <CardDescription>
                  Your readiness score stays uncalibrated until you complete 5
                  scored questions. You can still take the diagnostic later from
                  Today.
                </CardDescription>
              </CardHeader>

              <CardContent>
                <form
                  noValidate
                  onSubmit={handleSubmitSkip}
                  className="flex flex-col gap-6"
                >
                  <FieldGroup className="gap-6">
                    {SKILL_PROFILE_CATEGORIES.map((category) => {
                      const copy = SKILL_PROFILE_CATEGORY_LABELS[category];
                      const fieldError = skipFieldErrors[category];
                      const groupRef =
                        category === "dsa"
                          ? dsaGroupRef
                          : category === "core_cs"
                            ? coreCsGroupRef
                            : aptitudeGroupRef;

                      return (
                        <Field
                          key={category}
                          data-invalid={Boolean(fieldError)}
                        >
                          <FieldLabel>{copy.title}</FieldLabel>
                          <FieldDescription>{copy.description}</FieldDescription>
                          <RadioGroup
                            ref={groupRef}
                            tabIndex={-1}
                            value={skipRatings[category]}
                            onValueChange={(value) =>
                              handleSkipRatingChange(category, value)
                            }
                            aria-label={copy.title}
                            aria-invalid={Boolean(fieldError)}
                            aria-describedby={
                              fieldError ? `skip-${category}-error` : undefined
                            }
                            className="grid gap-3 pt-1 sm:grid-cols-3"
                          >
                            {SKILL_PROFILE_LEVEL_OPTIONS.map((option) => {
                              const inputId = `skip-${category}-${option.value}`;
                              const isSelected =
                                skipRatings[category] === option.value;

                              return (
                                <label
                                  key={option.value}
                                  htmlFor={inputId}
                                  className={`flex min-h-11 cursor-pointer items-start gap-2.5 rounded-md border p-3 transition-colors ${
                                    isSelected
                                      ? "border-primary bg-accent text-foreground"
                                      : "border-input bg-card text-foreground hover:bg-accent/50"
                                  }`}
                                >
                                  <RadioGroupItem
                                    id={inputId}
                                    value={option.value}
                                    className="mt-0.5"
                                  />
                                  <span className="flex flex-col gap-0.5">
                                    <span className="text-sm font-medium">
                                      {option.label}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                      {option.description}
                                    </span>
                                  </span>
                                </label>
                              );
                            })}
                          </RadioGroup>

                          {fieldError ? (
                            <FieldError id={`skip-${category}-error`}>
                              <span className="inline-flex items-center gap-1.5">
                                <AlertCircle
                                  className="size-4 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{fieldError}</span>
                              </span>
                            </FieldError>
                          ) : null}
                        </Field>
                      );
                    })}
                  </FieldGroup>

                  {serverError ? (
                    <Alert
                      variant="destructive"
                      className="border-destructive/30 bg-destructive-surface"
                    >
                      <AlertCircle className="size-4" aria-hidden="true" />
                      <AlertDescription className="text-destructive">
                        {serverError}
                      </AlertDescription>
                    </Alert>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-3 border-t pt-6">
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
                        "Save and continue"
                      )}
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      disabled={isPending}
                      onClick={() => {
                        setServerError(null);
                        setMode("questions");
                      }}
                    >
                      Back to diagnostic
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </>
        ) : null}
      </main>

      <AlertDialog
        open={exitDialogOpen}
        onOpenChange={(nextOpen) => {
          if (isPending) return;
          setExitDialogOpen(nextOpen);
        }}
      >
        <AlertDialogContent
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            cancelExitRef.current?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Leave the diagnostic?</AlertDialogTitle>
            <AlertDialogDescription>
              Your selections so far won&apos;t be saved. You can start again
              from Today whenever you&apos;re ready.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel ref={cancelExitRef}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                handleConfirmExit();
              }}
            >
              Exit diagnostic
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
