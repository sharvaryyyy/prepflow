import type {
  SkillProfileCategory,
  SkillProfileLevel,
  TargetTier,
} from "@/modules/onboarding/types";

export const TOPIC_MODULE_CATEGORIES = ["dsa", "core_cs", "aptitude"] as const;
export type TopicModuleCategory = (typeof TOPIC_MODULE_CATEGORIES)[number];

export const TOPIC_CATEGORY_LABELS: Record<TopicModuleCategory, string> = {
  dsa: "DSA",
  core_cs: "Core CS",
  aptitude: "Aptitude",
};

export const CONTENT_STATUSES = ["published", "archived"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export type TopicModule = {
  id: string;
  category: TopicModuleCategory;
  title: string;
  description: string;
  sort_order: number;
  estimated_minutes: number;
  status: ContentStatus;
  archived_at: string | null;
  source: string;
  license: string;
  created_at: string;
  updated_at: string;
};

export type ListTopicModulesOptions = {
  category?: TopicModuleCategory;
};

export const ROADMAP_GENERATION_MODES = [
  "diagnostic",
  "self_rating",
  "default",
] as const;
export type RoadmapGenerationMode = (typeof ROADMAP_GENERATION_MODES)[number];

export const ROADMAP_ITEM_STATUSES = [
  "locked",
  "available",
  "mastered",
] as const;
export type RoadmapItemStatus = (typeof ROADMAP_ITEM_STATUSES)[number];

export const ROADMAP_PRIORITY_SOURCES = [
  "diagnostic",
  "self_rating",
  "mock_weak",
  "default",
] as const;
export type RoadmapPrioritySource = (typeof ROADMAP_PRIORITY_SOURCES)[number];

export type RoadmapRecord = {
  id: string;
  student_id: string;
  target_goal_id: string;
  generation_mode: RoadmapGenerationMode;
  generated_at: string;
  created_at: string;
  updated_at: string;
};

export type RoadmapItemRecord = {
  id: string;
  roadmap_id: string;
  student_id: string;
  topic_module_id: string;
  position: number;
  status: RoadmapItemStatus;
  priority_source: RoadmapPrioritySource;
  created_at: string;
  updated_at: string;
};

export type RoadmapItemWithTopic = RoadmapItemRecord & {
  topic: TopicModule;
};

export type RoadmapWithItems = {
  roadmap: RoadmapRecord;
  items: RoadmapItemWithTopic[];
};

export type PrioritizedRoadmapItem = {
  topic_module_id: string;
  position: number;
  priority_source: RoadmapPrioritySource;
  status: RoadmapItemStatus;
};

export type DiagnosticAttemptSummaryInput = {
  topic_module_id: string;
  is_correct: boolean | null;
  is_scored?: boolean;
  source?: string;
};

export type SkillProfileSummaryInput = {
  category: SkillProfileCategory;
  level: SkillProfileLevel;
};

export type ComputePersonalizedRoadmapOrderInput = {
  targetTier: TargetTier;
  modules: readonly TopicModule[];
  diagnosticAttempts?: readonly DiagnosticAttemptSummaryInput[];
  skillProfileEntries?: readonly SkillProfileSummaryInput[];
};

export type ComputePersonalizedRoadmapOrderResult = {
  generationMode: RoadmapGenerationMode;
  items: PrioritizedRoadmapItem[];
};

export type WeakTopicFlagRecord = {
  id: string;
  student_id: string;
  topic_module_id: string;
  source_mock_attempt_id: string | null;
  flagged_at: string;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
};

export type EnqueueRecoveryInput = {
  topicModuleId: string;
  sourceMockAttemptId?: string | null;
};

export type EnqueueRecoveryResult = {
  flag: WeakTopicFlagRecord;
  roadmapItem: RoadmapItemRecord;
  deduplicated: boolean;
};

export type RoadmapItemWithProgress = RoadmapItemWithTopic & {
  completionPercentage: number;
  solvedItemsCount: number;
  totalItemsCount: number;
  hasOpenWeakFlag: boolean;
};

export type RoadmapWithProgress = {
  roadmap: RoadmapRecord;
  items: RoadmapItemWithProgress[];
  masteredCount: number;
  totalCount: number;
  overallCompletionPercentage: number;
};
