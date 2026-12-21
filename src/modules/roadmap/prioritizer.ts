import type {
  SkillProfileCategory,
  SkillProfileLevel,
  TargetTier,
} from "@/modules/onboarding/types";
import type {
  ComputePersonalizedRoadmapOrderInput,
  ComputePersonalizedRoadmapOrderResult,
  PrioritizedRoadmapItem,
  RoadmapPrioritySource,
  TopicModule,
  TopicModuleCategory,
} from "./types";

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareCanonical(a: TopicModule, b: TopicModule): number {
  return a.sort_order - b.sort_order || compareStrings(a.id, b.id);
}

const FAANG_CATEGORY_WEIGHT: Record<TopicModuleCategory, number> = {
  dsa: 0,
  core_cs: 1,
  aptitude: 2,
};

const SERVICE_CATEGORY_WEIGHT: Record<TopicModuleCategory, number> = {
  aptitude: 0,
  core_cs: 1,
  dsa: 2,
};

const PRODUCT_CATEGORY_TIE_WEIGHT: Record<TopicModuleCategory, number> = {
  dsa: 0,
  core_cs: 1,
  aptitude: 2,
};

function computeTierRankMap(
  modules: readonly TopicModule[],
  targetTier: TargetTier
): Map<string, number> {
  const rankMap = new Map<string, number>();

  if (targetTier === "faang_big_tech" || targetTier === "service_campus") {
    const weights =
      targetTier === "faang_big_tech"
        ? FAANG_CATEGORY_WEIGHT
        : SERVICE_CATEGORY_WEIGHT;
    const sorted = [...modules].sort(
      (a, b) => weights[a.category] - weights[b.category] || compareCanonical(a, b)
    );
    sorted.forEach((mod, index) => {
      rankMap.set(mod.id, index);
    });
    return rankMap;
  }

  // product_startups: interleave DSA + Core CS by normalized intra-category progression ahead of Aptitude.
  const byCategory: Record<TopicModuleCategory, TopicModule[]> = {
    dsa: [],
    core_cs: [],
    aptitude: [],
  };

  for (const mod of modules) {
    byCategory[mod.category].push(mod);
  }
  byCategory.dsa.sort(compareCanonical);
  byCategory.core_cs.sort(compareCanonical);
  byCategory.aptitude.sort(compareCanonical);

  const weighted: Array<{
    module: TopicModule;
    group: number;
    progression: number;
    categoryTie: number;
  }> = [];

  for (const category of ["dsa", "core_cs", "aptitude"] as const) {
    const list = byCategory[category];
    const group = category === "aptitude" ? 1 : 0;
    const categoryTie = PRODUCT_CATEGORY_TIE_WEIGHT[category];
    list.forEach((mod, idx) => {
      weighted.push({
        module: mod,
        group,
        progression: idx / list.length,
        categoryTie,
      });
    });
  }

  weighted.sort(
    (a, b) =>
      a.group - b.group ||
      a.progression - b.progression ||
      a.categoryTie - b.categoryTie ||
      compareCanonical(a.module, b.module)
  );

  weighted.forEach((entry, index) => {
    rankMap.set(entry.module.id, index);
  });

  return rankMap;
}

const SKILL_LEVEL_BUCKET: Record<SkillProfileLevel, number> = {
  beginner: 0,
  intermediate: 1,
  confident: 2,
};

/**
 * Pure, deterministic prioritization engine over published canonical `TopicModule`s.
 * Priority order of calibration modes: diagnostic > self_rating > default.
 */
export function computePersonalizedRoadmapOrder(
  input: ComputePersonalizedRoadmapOrderInput
): ComputePersonalizedRoadmapOrderResult {
  const publishedModules = input.modules.filter(
    (m) => m.status === "published" && m.archived_at === null
  );
  const publishedIds = new Set(publishedModules.map((m) => m.id));
  const tierRanks = computeTierRankMap(publishedModules, input.targetTier);

  const diagnosticAttempts = (input.diagnosticAttempts ?? []).filter(
    (attempt) =>
      publishedIds.has(attempt.topic_module_id) &&
      (attempt.source === undefined || attempt.source === "diagnostic") &&
      attempt.is_scored !== false &&
      typeof attempt.is_correct === "boolean"
  );

  if (diagnosticAttempts.length > 0) {
    const topicStats = new Map<string, { correct: number; total: number }>();
    for (const attempt of diagnosticAttempts) {
      const current = topicStats.get(attempt.topic_module_id) ?? {
        correct: 0,
        total: 0,
      };
      current.total += 1;
      if (attempt.is_correct) {
        current.correct += 1;
      }
      topicStats.set(attempt.topic_module_id, current);
    }

    const decorated = publishedModules.map((mod) => {
      const stats = topicStats.get(mod.id);
      if (!stats) {
        return {
          module: mod,
          bucket: 1,
          accuracy: 1,
          priority_source: "default" as RoadmapPrioritySource,
          tierRank: tierRanks.get(mod.id) ?? 0,
        };
      }

      const accuracy = stats.correct / stats.total;
      return {
        module: mod,
        bucket: accuracy < 1 ? 0 : 2,
        accuracy,
        priority_source: "diagnostic" as RoadmapPrioritySource,
        tierRank: tierRanks.get(mod.id) ?? 0,
      };
    });

    decorated.sort(
      (a, b) =>
        a.bucket - b.bucket ||
        (a.bucket === 0 ? a.accuracy - b.accuracy : 0) ||
        a.tierRank - b.tierRank ||
        compareCanonical(a.module, b.module)
    );

    const items: PrioritizedRoadmapItem[] = decorated.map((entry, index) => ({
      topic_module_id: entry.module.id,
      position: index + 1,
      priority_source: entry.priority_source,
      status: "available",
    }));

    return {
      generationMode: "diagnostic",
      items,
    };
  }

  const skillEntries = input.skillProfileEntries ?? [];
  if (skillEntries.length > 0) {
    const levelByCategory = new Map<SkillProfileCategory, SkillProfileLevel>();
    for (const entry of skillEntries) {
      levelByCategory.set(entry.category, entry.level);
    }

    const decorated = publishedModules.map((mod) => {
      const level = levelByCategory.get(mod.category);
      const hasKnownLevel =
        level !== undefined &&
        Object.prototype.hasOwnProperty.call(SKILL_LEVEL_BUCKET, level);
      const bucket = hasKnownLevel ? (SKILL_LEVEL_BUCKET[level] ?? 1) : 1;
      return {
        module: mod,
        bucket,
        priority_source: (hasKnownLevel
          ? "self_rating"
          : "default") as RoadmapPrioritySource,
        tierRank: tierRanks.get(mod.id) ?? 0,
      };
    });

    decorated.sort(
      (a, b) =>
        a.bucket - b.bucket ||
        a.tierRank - b.tierRank ||
        compareCanonical(a.module, b.module)
    );

    const items: PrioritizedRoadmapItem[] = decorated.map((entry, index) => ({
      topic_module_id: entry.module.id,
      position: index + 1,
      priority_source: entry.priority_source,
      status: "available",
    }));

    return {
      generationMode: "self_rating",
      items,
    };
  }

  const sortedDefault = [...publishedModules].sort(
    (a, b) =>
      (tierRanks.get(a.id) ?? 0) - (tierRanks.get(b.id) ?? 0) ||
      compareCanonical(a, b)
  );

  const items: PrioritizedRoadmapItem[] = sortedDefault.map((mod, index) => ({
    topic_module_id: mod.id,
    position: index + 1,
    priority_source: "default",
    status: "available",
  }));

  return {
    generationMode: "default",
    items,
  };
}
