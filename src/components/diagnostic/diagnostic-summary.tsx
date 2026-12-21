"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { RouteHeading } from "@/components/a11y/route-heading";
import { PrepFlowMark } from "@/components/brand/prepflow-mark";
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
import type { DiagnosticItemFeedback } from "@/modules/practice/types";
import type { ReadinessScoreRecord } from "@/modules/readiness/types";

const DIFFICULTY_LABELS: Record<DiagnosticItemFeedback["difficulty"], string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

export function DiagnosticSummary({
  totalCount,
  correctCount,
  feedback,
  readiness,
  topicTitles = {},
}: {
  totalCount: number;
  correctCount: number;
  feedback: DiagnosticItemFeedback[];
  readiness: ReadinessScoreRecord | null;
  topicTitles?: Record<string, string>;
}) {
  const isCalibrated =
    Boolean(readiness) &&
    readiness!.score !== null &&
    readiness!.state !== "uncalibrated";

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
          <Link href="/workspace">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Today</span>
          </Link>
        </Button>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-page-x-mobile py-8 md:px-page-x">
        <RouteHeading className="text-h1 text-foreground">
          Diagnostic complete
        </RouteHeading>

        <Card>
          <CardHeader className="gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>
                <h2 className="text-xl font-semibold text-foreground">
                  Your baseline results
                </h2>
              </CardTitle>
              {isCalibrated ? (
                <Badge
                  variant="outline"
                  className="border-border bg-card text-[13px] text-foreground tabular-nums"
                >
                  Initial readiness: {Math.round(readiness!.score!)}%
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="border-border bg-card text-[13px] text-foreground"
                >
                  Readiness: Uncalibrated
                </Badge>
              )}
            </div>
            <CardDescription>
              Your diagnostic answers are saved and your starting readiness is
              set across all {readiness?.topic_modules_count ?? 19} canonical
              topics.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-wrap items-baseline gap-6">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-muted-foreground">
                Diagnostic score
              </span>
              <span className="text-display text-foreground tabular-nums">
                {correctCount} of {totalCount}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-muted-foreground">
                Initial readiness
              </span>
              <span className="text-display text-foreground tabular-nums">
                {isCalibrated
                  ? `${Math.round(readiness!.score!)}%`
                  : "Uncalibrated"}
              </span>
            </div>
          </CardContent>

          <CardFooter className="border-t pt-6">
            <Button asChild size="lg" variant="default">
              <Link href="/workspace">Back to Today</Link>
            </Button>
          </CardFooter>
        </Card>

        <section
          aria-label="Question breakdown"
          className="flex flex-col gap-4"
        >
          <h2 className="text-xl font-semibold text-foreground">
            Answer breakdown
          </h2>

          {feedback.map((item, index) => {
            const topicLabel =
              topicTitles[item.topicModuleId] ?? item.topicModuleId;

            return (
              <Card key={item.practiceItemId}>
                <CardHeader className="gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <span className="tabular-nums font-medium">
                        Question {index + 1}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{topicLabel}</span>
                      <Badge
                        variant="outline"
                        className="rounded-md border-border bg-card text-xs"
                      >
                        {DIFFICULTY_LABELS[item.difficulty]}
                      </Badge>
                    </div>

                    {item.isCorrect ? (
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
                        <CheckCircle2 className="size-4" aria-hidden="true" />
                        <span>Correct</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-destructive">
                        <XCircle className="size-4" aria-hidden="true" />
                        <span>Incorrect</span>
                      </span>
                    )}
                  </div>

                  <CardTitle>
                    <h3 className="text-base font-semibold text-foreground">
                      {item.title}
                    </h3>
                  </CardTitle>
                </CardHeader>

                <CardContent className="flex flex-col gap-2 text-sm">
                  <p className="text-foreground">
                    <span className="font-medium text-muted-foreground">
                      Your answer:{" "}
                    </span>
                    {item.selectedOptionText}
                  </p>
                  {!item.isCorrect ? (
                    <p className="text-foreground">
                      <span className="font-medium text-muted-foreground">
                        Correct answer:{" "}
                      </span>
                      {item.correctOptionText}
                    </p>
                  ) : null}
                  {item.explanation ? (
                    <p className="pt-1 text-muted-foreground">
                      {item.explanation}
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </section>
      </main>
    </div>
  );
}
