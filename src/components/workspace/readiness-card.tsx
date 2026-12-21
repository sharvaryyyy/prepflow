"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Gauge } from "lucide-react";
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
import { Spinner } from "@/components/ui/spinner";
import type { SkillProfileEntryRecord } from "@/modules/onboarding/types";
import {
  SKILL_PROFILE_CATEGORY_LABELS,
  SKILL_PROFILE_LEVEL_LABELS,
} from "@/modules/onboarding/validation";
import type { CompletedDiagnosticSummary } from "@/modules/practice/types";
import type { ReadinessScoreRecord } from "@/modules/readiness/types";

export function ReadinessCard({
  readiness,
  diagnosticSummary,
  skillProfile,
  loadError,
}: {
  readiness: ReadinessScoreRecord | null;
  diagnosticSummary: CompletedDiagnosticSummary | null;
  skillProfile: SkillProfileEntryRecord[];
  loadError?: string;
}) {
  const router = useRouter();
  const [isRetrying, startRetryTransition] = React.useTransition();

  if (loadError) {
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

  const isCalibrated =
    Boolean(readiness) &&
    readiness!.score !== null &&
    readiness!.state !== "uncalibrated";

  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Gauge className="size-5 text-muted-foreground" aria-hidden="true" />
            <h2 className="text-xl font-semibold text-foreground">Readiness</h2>
          </CardTitle>

          <Badge
            variant="outline"
            className="rounded-md border-border bg-card text-[13px] text-foreground"
          >
            {isCalibrated
              ? readiness!.state === "stale"
                ? "Stale"
                : "Current"
              : "Uncalibrated"}
          </Badge>
        </div>

        <CardDescription>
          {isCalibrated
            ? `Computed from ${readiness!.scored_attempts_count} scored attempts across ${readiness!.topic_modules_count} canonical topics.`
            : skillProfile.length > 0
              ? "Self-ratings guide your starting roadmap order. Complete at least 5 scored questions to calibrate your readiness score."
              : "No scored attempts yet. Complete at least 5 scored questions to calibrate your readiness score."}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="text-display text-foreground tabular-nums">
          {isCalibrated ? `${Math.round(readiness!.score!)}%` : "Uncalibrated"}
        </div>

        {diagnosticSummary ? (
          <div className="flex items-center gap-2 text-sm font-medium text-success">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">
              Baseline diagnostic completed ({diagnosticSummary.correctCount} of{" "}
              {diagnosticSummary.totalCount} correct)
            </span>
          </div>
        ) : null}

        {!diagnosticSummary && skillProfile.length > 0 ? (
          <dl className="grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
            {skillProfile.map((entry) => (
              <div key={entry.id} className="flex flex-col gap-0.5">
                <dt className="text-xs font-medium text-muted-foreground">
                  {SKILL_PROFILE_CATEGORY_LABELS[entry.category].title}
                </dt>
                <dd className="text-sm font-medium text-foreground">
                  {SKILL_PROFILE_LEVEL_LABELS[entry.level]}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </CardContent>

      {diagnosticSummary ? (
        <CardFooter className="border-t pt-6">
          <Button asChild variant="outline" size="default">
            <Link href="/diagnostic" prefetch={false}>
              View diagnostic summary
            </Link>
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  );
}
