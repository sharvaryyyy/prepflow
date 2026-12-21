import type { Metadata } from "next";
import { RoadmapView } from "@/components/roadmap/roadmap-view";
import { getActiveTargetGoal } from "@/modules/onboarding/goal";
import { requireStudentOrRedirect } from "@/modules/onboarding/require-student";
import {
  listMyPracticeAttempts,
  listPublishedPracticeItemCountsByTopic,
} from "@/modules/practice";
import {
  enrichRoadmapWithProgress,
  ensureMyRoadmap,
  listMyOpenWeakTopicFlags,
  type RoadmapWithProgress,
} from "@/modules/roadmap";

export const metadata: Metadata = {
  title: "Roadmap",
};

export default async function RoadmapPage() {
  await requireStudentOrRedirect("/roadmap");

  const goalResult = await getActiveTargetGoal();
  if (!goalResult.ok) {
    console.error("RoadmapPage failed to load active target goal:", goalResult.error);
    return (
      <RoadmapView
        roadmap={null}
        hasActiveGoal={false}
        loadError={goalResult.error.message}
      />
    );
  }

  const activeGoal = goalResult.data;
  if (!activeGoal) {
    return <RoadmapView roadmap={null} hasActiveGoal={false} />;
  }

  const [roadmapResult, attemptsResult, countsResult, flagsResult] =
    await Promise.all([
      ensureMyRoadmap({ activeGoal }),
      listMyPracticeAttempts({ isScored: true }),
      listPublishedPracticeItemCountsByTopic(),
      listMyOpenWeakTopicFlags(),
    ]);

  let loadError: string | undefined;

  if (!roadmapResult.ok) {
    console.error("RoadmapPage failed to load roadmap:", roadmapResult.error);
    loadError = roadmapResult.error.message;
  }

  if (!attemptsResult.ok) {
    console.error(
      "RoadmapPage failed to load practice attempts:",
      attemptsResult.error
    );
    loadError = loadError ?? attemptsResult.error.message;
  }

  if (!countsResult.ok) {
    console.error(
      "RoadmapPage failed to load practice item counts:",
      countsResult.error
    );
    loadError = loadError ?? countsResult.error.message;
  }

  if (!flagsResult.ok) {
    console.error(
      "RoadmapPage failed to load open weak topic flags:",
      flagsResult.error
    );
    loadError = loadError ?? flagsResult.error.message;
  }

  if (loadError) {
    return (
      <RoadmapView roadmap={null} hasActiveGoal={true} loadError={loadError} />
    );
  }

  const baseRoadmap = roadmapResult.ok ? roadmapResult.data : null;
  if (!baseRoadmap) {
    return <RoadmapView roadmap={null} hasActiveGoal={true} />;
  }

  const enriched: RoadmapWithProgress = enrichRoadmapWithProgress({
    roadmap: baseRoadmap,
    attempts: attemptsResult.ok ? attemptsResult.data : [],
    topicItemCounts: countsResult.ok ? countsResult.data : {},
    openFlags: flagsResult.ok ? flagsResult.data : [],
  });

  return <RoadmapView roadmap={enriched} hasActiveGoal={true} />;
}
