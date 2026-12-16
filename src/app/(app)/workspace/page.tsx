import type { Metadata } from "next";
import { RouteHeading } from "@/components/a11y/route-heading";
import { TargetGoalCard } from "@/components/onboarding/target-goal-card";
import { getActiveTargetGoal } from "@/modules/onboarding/goal";
import { requireStudentOrRedirect } from "@/modules/onboarding/require-student";
import { logTelemetryEvent } from "@/modules/onboarding/telemetry";
import { formatWorkspaceGreeting } from "@/modules/onboarding/validation";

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

  return (
    <div className="flex flex-col gap-6">
      <RouteHeading className="text-h1 text-foreground">
        {formatWorkspaceGreeting(student.display_name)}
      </RouteHeading>

      <TargetGoalCard
        initialGoal={goalResult.ok ? goalResult.data : null}
        studentTimezone={student.timezone}
        timezoneCaptured={Boolean(student.timezone_captured_at)}
        loadError={goalResult.ok ? undefined : goalResult.error.message}
      />
    </div>
  );
}
