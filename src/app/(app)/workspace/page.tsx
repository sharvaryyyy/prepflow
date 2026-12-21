import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RouteHeading } from "@/components/a11y/route-heading";
import { TargetGoalCard } from "@/components/onboarding/target-goal-card";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ReadinessCard } from "@/components/workspace/readiness-card";
import { RoadmapPreviewCard } from "@/components/workspace/roadmap-preview-card";
import { getActiveTargetGoal } from "@/modules/onboarding/goal";
import { requireStudentOrRedirect } from "@/modules/onboarding/require-student";
import { listMySkillProfileEntries } from "@/modules/onboarding/skill-profile";
import { logTelemetryEvent } from "@/modules/onboarding/telemetry";
import { formatWorkspaceGreeting } from "@/modules/onboarding/validation";
import type { SkillProfileEntryRecord } from "@/modules/onboarding/types";
import {
  getCompletedDiagnosticResults,
  type CompletedDiagnosticSummary,
} from "@/modules/practice";
import {
  getMyReadinessScore,
  type ReadinessScoreRecord,
} from "@/modules/readiness";
import { ensureMyRoadmap, type RoadmapWithItems } from "@/modules/roadmap";

export const metadata: Metadata = {
  title: "Today",
};

export default async function WorkspacePage() {
  const { student } = await requireStudentOrRedirect("/workspace");

  if (student.status === "onboarding") {
    try {
      const telemetryResult = await logTelemetryEvent("onboarding_started");
      if (!telemetryResult.ok) {
        console.error(
          "Failed to record onboarding_started telemetry:",
          telemetryResult.error
        );
      }
    } catch (error) {
      console.error("Failed to record onboarding_started telemetry:", error);
    }
  }

  const goalResult = await getActiveTargetGoal();
  if (!goalResult.ok) {
    console.error("Failed to load active target goal:", goalResult.error);
  }

  const activeGoal = goalResult.ok ? goalResult.data : null;

  let diagnosticSummary: CompletedDiagnosticSummary | null = null;
  let readiness: ReadinessScoreRecord | null = null;
  let skillProfile: SkillProfileEntryRecord[] = [];
  let readinessLoadError: string | undefined;
  let roadmap: RoadmapWithItems | null = null;
  let roadmapLoadError: string | undefined;
  let showDiagnosticNextStep = false;

  if (activeGoal) {
    const [
      completedResult,
      readinessResult,
      skillProfileResult,
      roadmapResult,
    ] = await Promise.all([
      getCompletedDiagnosticResults(),
      getMyReadinessScore(),
      listMySkillProfileEntries(),
      ensureMyRoadmap({ activeGoal }),
    ]);

    if (!completedResult.ok) {
      console.error(
        "Failed to load completed diagnostic status:",
        completedResult.error
      );
      readinessLoadError = completedResult.error.message;
    } else {
      diagnosticSummary = completedResult.data;
      showDiagnosticNextStep = diagnosticSummary === null;
    }

    if (!readinessResult.ok) {
      console.error("Failed to load readiness score:", readinessResult.error);
      readinessLoadError = readinessLoadError ?? readinessResult.error.message;
    } else {
      readiness = readinessResult.data;
    }

    if (!skillProfileResult.ok) {
      console.error(
        "Failed to load skill profile entries:",
        skillProfileResult.error
      );
      readinessLoadError =
        readinessLoadError ?? skillProfileResult.error.message;
    } else {
      skillProfile = skillProfileResult.data;
    }

    if (!roadmapResult.ok) {
      console.error("Failed to load student roadmap:", roadmapResult.error);
      roadmapLoadError = roadmapResult.error.message;
    } else {
      roadmap = roadmapResult.data;
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <RouteHeading className="text-h1 text-foreground">
        {formatWorkspaceGreeting(student.display_name)}
      </RouteHeading>

      <TargetGoalCard
        initialGoal={activeGoal}
        studentTimezone={student.timezone}
        timezoneCaptured={Boolean(student.timezone_captured_at)}
        loadError={goalResult.ok ? undefined : goalResult.error.message}
      />

      {activeGoal && showDiagnosticNextStep ? (
        <Card className="border-highlight bg-highlight-soft">
          <CardHeader className="gap-2">
            <CardTitle>
              <h2 className="text-xl font-semibold text-foreground">
                Start baseline diagnostic
              </h2>
            </CardTitle>
            <CardDescription className="text-foreground/85">
              {skillProfile.length > 0
                ? "You skipped with self-ratings. Take the 9-question diagnostic anytime to calibrate your readiness."
                : "9 quick questions (~9 minutes) across DSA, Core CS, and Aptitude to set your starting readiness."}
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button asChild variant="default" size="lg">
              <Link href="/diagnostic" prefetch={false}>
                <span>Start baseline diagnostic</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardFooter>
        </Card>
      ) : null}

      {activeGoal ? (
        <ReadinessCard
          readiness={readiness}
          diagnosticSummary={diagnosticSummary}
          skillProfile={skillProfile}
          loadError={readinessLoadError}
        />
      ) : null}

      {activeGoal ? (
        <RoadmapPreviewCard roadmap={roadmap} loadError={roadmapLoadError} />
      ) : null}
    </div>
  );
}
