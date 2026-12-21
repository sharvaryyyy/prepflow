import type { PracticeAttemptRecord } from "@/modules/practice/types";
import type {
  RoadmapItemStatus,
  RoadmapItemWithProgress,
  RoadmapWithItems,
  RoadmapWithProgress,
  WeakTopicFlagRecord,
} from "./types";

export type EnrichRoadmapWithProgressInput = {
  roadmap: RoadmapWithItems;
  attempts: readonly Pick<
    PracticeAttemptRecord,
    "topic_module_id" | "practice_item_id" | "is_correct" | "is_scored"
  >[];
  topicItemCounts: Readonly<Record<string, number>>;
  openFlags: readonly Pick<
    WeakTopicFlagRecord,
    "topic_module_id" | "resolved_at"
  >[];
};

/**
 * Computes completion percentage (`0..100`) for a single roadmap milestone.
 * Mastered milestones always report `100`.
 */
export function computeItemCompletionPercentage(
  status: RoadmapItemStatus,
  solvedItemsCount: number,
  totalItemsCount: number
): number {
  if (status === "mastered") {
    return 100;
  }
  if (totalItemsCount <= 0 || solvedItemsCount <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((solvedItemsCount / totalItemsCount) * 100));
}

/**
 * Computes overall roadmap mastery counts and percentage across items.
 */
export function computeOverallRoadmapMastery(
  items: ReadonlyArray<Pick<RoadmapItemWithProgress, "status">>
): {
  masteredCount: number;
  totalCount: number;
  overallCompletionPercentage: number;
} {
  const totalCount = items.length;
  const masteredCount = items.filter((item) => item.status === "mastered").length;
  const overallCompletionPercentage =
    totalCount === 0 ? 0 : Math.round((masteredCount / totalCount) * 100);
  return {
    masteredCount,
    totalCount,
    overallCompletionPercentage,
  };
}

/**
 * Enriches a student's `RoadmapWithItems` with per-topic completion percentages,
 * open weak-topic flags, and overall mastery progress.
 */
export function enrichRoadmapWithProgress({
  roadmap,
  attempts,
  topicItemCounts,
  openFlags,
}: EnrichRoadmapWithProgressInput): RoadmapWithProgress {
  const correctItemIdsByTopic = new Map<string, Set<string>>();

  for (const attempt of attempts) {
    if (attempt.is_scored === true && attempt.is_correct === true) {
      let itemSet = correctItemIdsByTopic.get(attempt.topic_module_id);
      if (!itemSet) {
        itemSet = new Set<string>();
        correctItemIdsByTopic.set(attempt.topic_module_id, itemSet);
      }
      itemSet.add(attempt.practice_item_id);
    }
  }

  const openFlagTopics = new Set<string>();
  for (const flag of openFlags) {
    if (flag.resolved_at === null) {
      openFlagTopics.add(flag.topic_module_id);
    }
  }

  const items: RoadmapItemWithProgress[] = roadmap.items.map((item) => {
    const rawTotal = topicItemCounts[item.topic_module_id] ?? 0;
    const totalItemsCount = rawTotal > 0 ? rawTotal : 0;
    const rawSolved =
      correctItemIdsByTopic.get(item.topic_module_id)?.size ?? 0;
    const solvedItemsCount =
      totalItemsCount > 0 ? Math.min(totalItemsCount, rawSolved) : 0;

    return {
      ...item,
      completionPercentage: computeItemCompletionPercentage(
        item.status,
        solvedItemsCount,
        totalItemsCount
      ),
      solvedItemsCount,
      totalItemsCount,
      hasOpenWeakFlag: openFlagTopics.has(item.topic_module_id),
    };
  });

  const { masteredCount, totalCount, overallCompletionPercentage } =
    computeOverallRoadmapMastery(items);

  return {
    roadmap: roadmap.roadmap,
    items,
    masteredCount,
    totalCount,
    overallCompletionPercentage,
  };
}
