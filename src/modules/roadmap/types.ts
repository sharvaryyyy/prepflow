export const TOPIC_MODULE_CATEGORIES = ["dsa", "core_cs", "aptitude"] as const;
export type TopicModuleCategory = (typeof TOPIC_MODULE_CATEGORIES)[number];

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
