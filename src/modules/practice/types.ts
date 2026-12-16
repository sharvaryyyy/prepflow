import type { ContentStatus } from "@/modules/roadmap";

export const PRACTICE_DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type PracticeDifficulty = (typeof PRACTICE_DIFFICULTIES)[number];

export const PRACTICE_FORMATS = ["mcq", "concept", "coding"] as const;
export type PracticeFormat = (typeof PRACTICE_FORMATS)[number];

export type PracticeMcqOption = {
  id: string;
  text: string;
};

export type PracticeItem = {
  id: string;
  topic_module_id: string;
  title: string;
  prompt: string;
  format: PracticeFormat;
  difficulty: PracticeDifficulty;
  is_diagnostic: boolean;
  diagnostic_order: number | null;
  estimated_seconds: number;
  options: PracticeMcqOption[] | null;
  status: ContentStatus;
  archived_at: string | null;
  source: string;
  license: string;
  created_at: string;
  updated_at: string;
};
