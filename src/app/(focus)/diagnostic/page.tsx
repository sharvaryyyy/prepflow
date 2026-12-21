import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DiagnosticErrorView } from "@/components/diagnostic/diagnostic-error-view";
import { DiagnosticFlow } from "@/components/diagnostic/diagnostic-flow";
import { DiagnosticSummary } from "@/components/diagnostic/diagnostic-summary";
import { getActiveTargetGoal } from "@/modules/onboarding/goal";
import { requireStudentOrRedirect } from "@/modules/onboarding/require-student";
import { logTelemetryEvent } from "@/modules/onboarding/telemetry";
import {
  getCompletedDiagnosticResults,
  listDiagnosticPracticeItems,
} from "@/modules/practice";
import { getMyReadinessScore } from "@/modules/readiness";
import { listTopicModules } from "@/modules/roadmap";

export const metadata: Metadata = {
  title: "Diagnostic",
};

export default async function DiagnosticPage() {
  await requireStudentOrRedirect("/diagnostic");

  const goalResult = await getActiveTargetGoal();
  if (!goalResult.ok) {
    return <DiagnosticErrorView message={goalResult.error.message} />;
  }

  if (!goalResult.data) {
    redirect("/workspace");
  }

  const [completedResult, readinessResult, modulesResult] = await Promise.all([
    getCompletedDiagnosticResults(),
    getMyReadinessScore(),
    listTopicModules(),
  ]);

  if (!modulesResult.ok) {
    console.error("Failed to load topic modules:", modulesResult.error);
  }

  const topicTitles: Record<string, string> = {};
  if (modulesResult.ok) {
    for (const mod of modulesResult.data) {
      topicTitles[mod.id] = mod.title;
    }
  }

  if (!completedResult.ok) {
    return <DiagnosticErrorView message={completedResult.error.message} />;
  }

  if (completedResult.data) {
    if (!readinessResult.ok) {
      console.error(
        "Failed to load readiness score on diagnostic summary:",
        readinessResult.error
      );
      return <DiagnosticErrorView message={readinessResult.error.message} />;
    }

    return (
      <DiagnosticSummary
        totalCount={completedResult.data.totalCount}
        correctCount={completedResult.data.correctCount}
        feedback={completedResult.data.feedback}
        readiness={readinessResult.data}
        topicTitles={topicTitles}
      />
    );
  }

  const itemsResult = await listDiagnosticPracticeItems();
  if (!itemsResult.ok || itemsResult.data.length === 0) {
    return (
      <DiagnosticErrorView
        message={
          !itemsResult.ok
            ? itemsResult.error.message
            : "Diagnostic questions are unavailable right now."
        }
      />
    );
  }

  try {
    const telemetryRes = await logTelemetryEvent("diagnostic_started");
    if (!telemetryRes.ok) {
      console.error(
        "Failed to record diagnostic_started telemetry:",
        telemetryRes.error
      );
    }
  } catch (error) {
    console.error("Failed to record diagnostic_started telemetry:", error);
  }

  return <DiagnosticFlow items={itemsResult.data} topicTitles={topicTitles} />;
}
