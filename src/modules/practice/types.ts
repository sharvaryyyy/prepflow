import type {
  ContentStatus,
  TopicModule,
  TopicModuleCategory,
} from "@/modules/roadmap";

export const PRACTICE_DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type PracticeDifficulty = (typeof PRACTICE_DIFFICULTIES)[number];

export const PRACTICE_FORMATS = ["mcq", "concept", "coding"] as const;
export type PracticeFormat = (typeof PRACTICE_FORMATS)[number];

export const PRACTICE_ATTEMPT_SOURCES = [
  "diagnostic",
  "practice",
  "mock",
] as const;
export type PracticeAttemptSource = (typeof PRACTICE_ATTEMPT_SOURCES)[number];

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

export type PracticeAttemptRecord = {
  id: string;
  student_id: string;
  practice_item_id: string;
  topic_module_id: string;
  source: PracticeAttemptSource;
  format: PracticeFormat;
  difficulty: PracticeDifficulty;
  selected_option_id: string | null;
  is_correct: boolean | null;
  is_scored: boolean;
  is_self_reported: boolean;
  timezone: string;
  idempotency_key: string;
  batch_idempotency_key: string | null;
  attempted_at: string;
  created_at: string;
};

export type DiagnosticAnswerInput = {
  practiceItemId: string;
  selectedOptionId: string;
};

export type DiagnosticItemFeedback = {
  practiceItemId: string;
  topicModuleId: string;
  title: string;
  difficulty: PracticeDifficulty;
  diagnosticOrder: number | null;
  selectedOptionId: string;
  selectedOptionText: string;
  correctOptionId: string;
  correctOptionText: string;
  isCorrect: boolean;
  explanation: string;
};

export type DiagnosticSubmissionResult = {
  alreadyCommitted: boolean;
  idempotencyKey: string;
  attempts: PracticeAttemptRecord[];
  feedback: DiagnosticItemFeedback[];
  totalCount: number;
  correctCount: number;
};

export const PRACTICE_SOLVE_STATUSES = [
  "solved",
  "attempted",
  "unsolved",
] as const;
export type PracticeSolveStatus = (typeof PRACTICE_SOLVE_STATUSES)[number];

export type PracticeCatalogFilters = {
  category?: TopicModuleCategory;
  topicModuleId?: string;
  difficulty?: PracticeDifficulty;
  solveStatus?: PracticeSolveStatus;
};

export type PracticeCatalogFiltersInput = {
  category?: string;
  topicModuleId?: string;
  difficulty?: string;
  solveStatus?: string;
};

export type PracticeCatalogEntry = {
  item: PracticeItem;
  topic: TopicModule;
  solveStatus: PracticeSolveStatus;
  attemptsCount: number;
};

export type PracticeCatalogResult = {
  entries: PracticeCatalogEntry[];
  topics: TopicModule[];
  totalPublishedCount: number;
  appliedFilters: PracticeCatalogFilters;
};

export type CompletedDiagnosticSummary = {
  attempts: PracticeAttemptRecord[];
  feedback: DiagnosticItemFeedback[];
  totalCount: number;
  correctCount: number;
};
