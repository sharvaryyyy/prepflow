import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const TOPIC_MODULE_CATEGORIES = ["dsa", "core_cs", "aptitude"] as const;
export type TopicModuleCategory = (typeof TOPIC_MODULE_CATEGORIES)[number];

export const CONTENT_STATUSES = ["published", "archived"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const PRACTICE_DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type PracticeDifficulty = (typeof PRACTICE_DIFFICULTIES)[number];

export const PRACTICE_FORMATS = ["mcq", "concept", "coding"] as const;
export type PracticeFormat = (typeof PRACTICE_FORMATS)[number];

export const MIN_DIAGNOSTIC_ITEM_COUNT = 5;
export const MAX_DIAGNOSTIC_DURATION_SECONDS = 600;

const SLUG_ID_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_SLUG_LENGTH = 120;

export type CanonicalMcqOption = {
  id: string;
  text: string;
};

export type CanonicalTopicModuleSeed = {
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
};

export type CanonicalPracticeItemSeed = {
  id: string;
  topic_module_id: string;
  title: string;
  prompt: string;
  format: PracticeFormat;
  difficulty: PracticeDifficulty;
  is_diagnostic: boolean;
  diagnostic_order: number | null;
  estimated_seconds: number;
  options: CanonicalMcqOption[] | null;
  status: ContentStatus;
  archived_at: string | null;
  source: string;
  license: string;
};

export type CanonicalAnswerKeySeed = {
  id: string;
  practice_item_id: string;
  correct_option_id: string | null;
  reference_solution: string | null;
  explanation: string;
  source: string;
  license: string;
};

export type CanonicalSeedDataset = {
  topicModules: readonly CanonicalTopicModuleSeed[];
  practiceItems: readonly CanonicalPracticeItemSeed[];
  answerKeys: readonly CanonicalAnswerKeySeed[];
};

export type SeedValidationSummary = {
  diagnosticItemCount: number;
  diagnosticDurationSeconds: number;
};

export type SeedCanonicalContentResult = SeedValidationSummary & {
  topicModulesCount: number;
  practiceItemsCount: number;
  answerKeysCount: number;
};

const DSA_SOURCE = "PrepFlow Original (Striver A-Z structure)";
const PREPINSTA_SOURCE = "PrepFlow Original (PrepInsta structure)";
const ORIGINAL_SOURCE = "PrepFlow Original";
const OPEN_LICENSE = "CC-BY-4.0";

export const CANONICAL_TOPIC_MODULES: readonly CanonicalTopicModuleSeed[] = [
  {
    id: "dsa-basics-complexity",
    category: "dsa",
    title: "Basics & Time-Space Complexity",
    description:
      "Asymptotic bounds, recurrence intuition, memory overhead, and input-constraint analysis.",
    sort_order: 10,
    estimated_minutes: 45,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "dsa-arrays-hashing",
    category: "dsa",
    title: "Arrays & Hashing",
    description:
      "Prefix sums, two pointers, sliding windows, and hash-map frequency patterns.",
    sort_order: 20,
    estimated_minutes: 90,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "dsa-binary-search",
    category: "dsa",
    title: "Binary Search",
    description:
      "Monotonic predicates, boundary search, rotated arrays, and binary search on answers.",
    sort_order: 30,
    estimated_minutes: 75,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "dsa-strings",
    category: "dsa",
    title: "Strings & Pattern Matching",
    description:
      "Character frequency maps, palindrome checks, rolling hashes, and prefix-function matching.",
    sort_order: 40,
    estimated_minutes: 60,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "dsa-linked-lists",
    category: "dsa",
    title: "Linked Lists",
    description:
      "Pointer rewiring, fast-and-slow cycle detection, list reversal, and merge patterns.",
    sort_order: 50,
    estimated_minutes: 60,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "dsa-recursion-backtracking",
    category: "dsa",
    title: "Recursion & Backtracking",
    description:
      "Decision trees, subset/permutation generation, pruning, and constraint satisfaction.",
    sort_order: 60,
    estimated_minutes: 90,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "dsa-stacks-queues",
    category: "dsa",
    title: "Stacks & Queues",
    description:
      "Monotonic stacks, expression evaluation, sliding window deques, and LRU caches.",
    sort_order: 70,
    estimated_minutes: 75,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "dsa-trees-bst",
    category: "dsa",
    title: "Binary Trees & BST",
    description:
      "DFS/BFS traversals, tree diameter and LCA, and ordered invariants in binary search trees.",
    sort_order: 80,
    estimated_minutes: 90,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "dsa-heaps-greedy",
    category: "dsa",
    title: "Heaps & Greedy Algorithms",
    description:
      "Top-K priority queues, interval scheduling, and exchange-argument greedy proofs.",
    sort_order: 90,
    estimated_minutes: 75,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "dsa-graphs",
    category: "dsa",
    title: "Graphs & Shortest Paths",
    description:
      "Graph representations, topological ordering, disjoint-set union, and shortest-path algorithms.",
    sort_order: 100,
    estimated_minutes: 105,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "dsa-dynamic-programming",
    category: "dsa",
    title: "Dynamic Programming",
    description:
      "Optimal substructure, memoization vs tabulation, knapsack states, and space optimization.",
    sort_order: 110,
    estimated_minutes: 120,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "core-cs-os",
    category: "core_cs",
    title: "Operating Systems",
    description:
      "Processes vs threads, CPU scheduling, synchronization primitives, deadlocks, and virtual memory.",
    sort_order: 200,
    estimated_minutes: 60,
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "core-cs-dbms",
    category: "core_cs",
    title: "Database Management Systems & SQL",
    description:
      "Relational modeling, normalization, B+ tree indexing, ACID properties, and isolation anomalies.",
    sort_order: 210,
    estimated_minutes: 60,
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "core-cs-cn",
    category: "core_cs",
    title: "Computer Networks",
    description:
      "TCP/UDP transport semantics, DNS resolution, HTTP/TLS handshakes, and congestion control.",
    sort_order: 220,
    estimated_minutes: 50,
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "core-cs-oops",
    category: "core_cs",
    title: "Object-Oriented Programming",
    description:
      "Encapsulation, composition vs inheritance, runtime polymorphism, and interface contracts.",
    sort_order: 230,
    estimated_minutes: 45,
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "aptitude-percentages-ratios",
    category: "aptitude",
    title: "Percentages, Ratios & Profit-Loss",
    description:
      "Successive percentage changes, weighted averages, ratios, and margin calculations.",
    sort_order: 300,
    estimated_minutes: 45,
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "aptitude-time-work-speed",
    category: "aptitude",
    title: "Time, Work & Speed-Distance",
    description:
      "Work-rate addition, relative velocity, average speed, and multi-stage rate problems.",
    sort_order: 310,
    estimated_minutes: 45,
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "aptitude-probability-combinatorics",
    category: "aptitude",
    title: "Permutations, Combinations & Probability",
    description:
      "Counting principles, complementary probability, independent events, and conditional outcomes.",
    sort_order: 320,
    estimated_minutes: 50,
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "aptitude-logical-reasoning",
    category: "aptitude",
    title: "Logical Reasoning & Number Series",
    description:
      "Deductive syllogisms, pattern recognition, seating constraints, and sequence inference.",
    sort_order: 330,
    estimated_minutes: 45,
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
];

export const CANONICAL_PRACTICE_ITEMS: readonly CanonicalPracticeItemSeed[] = [
  {
    id: "diag-dsa-arrays-prefix-sum",
    topic_module_id: "dsa-arrays-hashing",
    title: "Range Sum Queries on Static Arrays",
    prompt:
      "A service handles 100,000 queries asking for the sum of elements from index L to R on a static array of 50,000 integers. Which preprocessing strategy answers every query in O(1) time using O(n) extra space?",
    format: "mcq",
    difficulty: "easy",
    is_diagnostic: true,
    diagnostic_order: 1,
    estimated_seconds: 45,
    options: [
      {
        id: "a",
        text: "Sort the array first and locate the range boundaries with binary search on each query.",
      },
      {
        id: "b",
        text: "Build a prefix-sum array where prefix[i] stores the cumulative sum of elements before index i.",
      },
      {
        id: "c",
        text: "Precompute every (L, R) subarray sum inside an n x n lookup matrix.",
      },
      {
        id: "d",
        text: "Scan the slice from L to R on each request to avoid allocating auxiliary memory.",
      },
    ],
    status: "published",
    archived_at: null,
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-dsa-binary-search-rotated",
    topic_module_id: "dsa-binary-search",
    title: "Binary Search on a Cyclically Shifted Array",
    prompt:
      "A strictly increasing integer array is cyclically shifted once at an unknown pivot. Why can binary search still locate a target value in O(log n) worst-case time?",
    format: "mcq",
    difficulty: "medium",
    is_diagnostic: true,
    diagnostic_order: 2,
    estimated_seconds: 60,
    options: [
      {
        id: "a",
        text: "At least one of the two halves split by the middle index always remains sorted.",
      },
      {
        id: "b",
        text: "A cyclic shift leaves the middle element in its original sorted position.",
      },
      {
        id: "c",
        text: "The smallest element is guaranteed to be adjacent to the middle index.",
      },
      {
        id: "d",
        text: "Binary search skips comparisons whenever the endpoints are out of order.",
      },
    ],
    status: "published",
    archived_at: null,
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-dsa-dp-knapsack-order",
    topic_module_id: "dsa-dynamic-programming",
    title: "1D Space Optimization in 0/1 Knapsack",
    prompt:
      "When compressing a 0/1 Knapsack dynamic programming table from 2D dp[i][w] to a 1D array dp[w] over capacity W, in what order must capacity w be iterated for each item of weight wt?",
    format: "mcq",
    difficulty: "hard",
    is_diagnostic: true,
    diagnostic_order: 3,
    estimated_seconds: 75,
    options: [
      {
        id: "a",
        text: "From wt up to W so earlier capacities update before larger ones.",
      },
      {
        id: "b",
        text: "In any order because addition of item values is commutative.",
      },
      {
        id: "c",
        text: "From W down to wt so each item contributes at most once per capacity state.",
      },
      {
        id: "d",
        text: "From 0 up to W / 2 and mirrored across the midpoint.",
      },
    ],
    status: "published",
    archived_at: null,
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-core-cs-oops-dispatch",
    topic_module_id: "core-cs-oops",
    title: "Runtime Method Selection via Base Reference",
    prompt:
      "A base type `Shape` declares an overridable `area()` method, and `Circle` overrides it. When a `Circle` instance is invoked through a `Shape` reference at runtime, which mechanism resolves `Circle.area()`?",
    format: "mcq",
    difficulty: "easy",
    is_diagnostic: true,
    diagnostic_order: 4,
    estimated_seconds: 45,
    options: [
      {
        id: "a",
        text: "Compile-time overload resolution based on parameter arity.",
      },
      {
        id: "b",
        text: "Constructor chaining from the child class to the parent class.",
      },
      {
        id: "c",
        text: "Operator overloading applied during reference assignment.",
      },
      {
        id: "d",
        text: "Dynamic dispatch using the concrete object's runtime type.",
      },
    ],
    status: "published",
    archived_at: null,
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-core-cs-dbms-phantom",
    topic_module_id: "core-cs-dbms",
    title: "Transaction Isolation Anomaly",
    prompt:
      "Transaction T1 runs `SELECT * FROM accounts WHERE balance > 1000`. Before T1 finishes, T2 inserts a new account with `balance = 2500` and commits. When T1 repeats the same query, the new row appears. Which anomaly occurred?",
    format: "mcq",
    difficulty: "medium",
    is_diagnostic: true,
    diagnostic_order: 5,
    estimated_seconds: 60,
    options: [
      {
        id: "a",
        text: "Dirty read",
      },
      {
        id: "b",
        text: "Phantom read",
      },
      {
        id: "c",
        text: "Lost update",
      },
      {
        id: "d",
        text: "Circular deadlock",
      },
    ],
    status: "published",
    archived_at: null,
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-core-cs-os-deadlock",
    topic_module_id: "core-cs-os",
    title: "Deadlock Prevention by Lock Ordering",
    prompt:
      "Suppose an operating system assigns a strict global rank to every mutex and requires threads to acquire locks only in strictly increasing rank order. Which Coffman deadlock condition does this rule eliminate?",
    format: "mcq",
    difficulty: "hard",
    is_diagnostic: true,
    diagnostic_order: 6,
    estimated_seconds: 75,
    options: [
      {
        id: "a",
        text: "Mutual exclusion",
      },
      {
        id: "b",
        text: "Hold and wait",
      },
      {
        id: "c",
        text: "Circular wait",
      },
      {
        id: "d",
        text: "No preemption",
      },
    ],
    status: "published",
    archived_at: null,
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-aptitude-successive-percent",
    topic_module_id: "aptitude-percentages-ratios",
    title: "Successive Increase and Discount",
    prompt:
      "A cloud plan's monthly fee is raised by 20% and later discounted by 20% on the raised price. What is the net percentage change relative to the original fee?",
    format: "mcq",
    difficulty: "easy",
    is_diagnostic: true,
    diagnostic_order: 7,
    estimated_seconds: 45,
    options: [
      {
        id: "a",
        text: "0% change",
      },
      {
        id: "b",
        text: "4% decrease",
      },
      {
        id: "c",
        text: "4% increase",
      },
      {
        id: "d",
        text: "2% decrease",
      },
    ],
    status: "published",
    archived_at: null,
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-aptitude-work-rates",
    topic_module_id: "aptitude-time-work-speed",
    title: "Staged Shared Work Rate",
    prompt:
      "Engineer A can complete a data migration alone in 12 hours, and Engineer B can complete it alone in 18 hours. They work together for 4 hours before Engineer A leaves. How many more hours does Engineer B need to finish the remaining migration?",
    format: "mcq",
    difficulty: "medium",
    is_diagnostic: true,
    diagnostic_order: 8,
    estimated_seconds: 60,
    options: [
      {
        id: "a",
        text: "6 hours",
      },
      {
        id: "b",
        text: "9 hours",
      },
      {
        id: "c",
        text: "10 hours",
      },
      {
        id: "d",
        text: "8 hours",
      },
    ],
    status: "published",
    archived_at: null,
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-aptitude-independent-checks",
    topic_module_id: "aptitude-probability-combinatorics",
    title: "Independent Health-Check Failures",
    prompt:
      "A cluster runs two independent health checks: Check X fails with probability 0.2 and Check Y fails with probability 0.3. What is the probability that at least one health check fails?",
    format: "mcq",
    difficulty: "hard",
    is_diagnostic: true,
    diagnostic_order: 9,
    estimated_seconds: 75,
    options: [
      {
        id: "a",
        text: "0.44",
      },
      {
        id: "b",
        text: "0.50",
      },
      {
        id: "c",
        text: "0.56",
      },
      {
        id: "d",
        text: "0.06",
      },
    ],
    status: "published",
    archived_at: null,
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
];

export const CANONICAL_ANSWER_KEYS: readonly CanonicalAnswerKeySeed[] = [
  {
    id: "diag-dsa-arrays-prefix-sum",
    practice_item_id: "diag-dsa-arrays-prefix-sum",
    correct_option_id: "b",
    reference_solution: null,
    explanation:
      "A prefix-sum array uses O(n) space and answers any [L, R] sum in O(1) via prefix[R + 1] - prefix[L].",
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-dsa-binary-search-rotated",
    practice_item_id: "diag-dsa-binary-search-rotated",
    correct_option_id: "a",
    reference_solution: null,
    explanation:
      "Splitting a rotated sorted array at the midpoint leaves at least one half sorted, letting you test whether the target lies in that sorted range and discard half the search space each step.",
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-dsa-dp-knapsack-order",
    practice_item_id: "diag-dsa-dp-knapsack-order",
    correct_option_id: "c",
    reference_solution: null,
    explanation:
      "Iterating w downward from W to wt ensures dp[w - wt] still holds the previous item's state, preventing the same item from being reused multiple times.",
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-core-cs-oops-dispatch",
    practice_item_id: "diag-core-cs-oops-dispatch",
    correct_option_id: "d",
    reference_solution: null,
    explanation:
      "Overridden virtual methods are resolved via dynamic dispatch using the object's runtime type rather than the static reference type.",
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-core-cs-dbms-phantom",
    practice_item_id: "diag-core-cs-dbms-phantom",
    correct_option_id: "b",
    reference_solution: null,
    explanation:
      "A phantom read happens when a re-executed predicate query sees newly inserted (or deleted) rows committed by another concurrent transaction.",
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-core-cs-os-deadlock",
    practice_item_id: "diag-core-cs-os-deadlock",
    correct_option_id: "c",
    reference_solution: null,
    explanation:
      "Acquiring locks in strictly increasing global rank makes a cycle of waiting threads impossible, breaking the circular-wait Coffman condition.",
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-aptitude-successive-percent",
    practice_item_id: "diag-aptitude-successive-percent",
    correct_option_id: "b",
    reference_solution: null,
    explanation:
      "1.20 * 0.80 = 0.96, which is 4% below the original price.",
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-aptitude-work-rates",
    practice_item_id: "diag-aptitude-work-rates",
    correct_option_id: "d",
    reference_solution: null,
    explanation:
      "Combined rate is 1/12 + 1/18 = 5/36 per hour. In 4 hours they finish 20/36 = 5/9, leaving 4/9. At 1/18 per hour, Engineer B needs (4/9) / (1/18) = 8 hours.",
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "diag-aptitude-independent-checks",
    practice_item_id: "diag-aptitude-independent-checks",
    correct_option_id: "a",
    reference_solution: null,
    explanation:
      "P(at least one fails) = 1 - P(both pass) = 1 - (0.8 * 0.7) = 1 - 0.56 = 0.44.",
    source: ORIGINAL_SOURCE,
    license: OPEN_LICENSE,
  },
];

export const CANONICAL_SEED_DATASET: CanonicalSeedDataset = {
  topicModules: CANONICAL_TOPIC_MODULES,
  practiceItems: CANONICAL_PRACTICE_ITEMS,
  answerKeys: CANONICAL_ANSWER_KEYS,
};

function assertNonEmptyString(value: unknown, label: string): void {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Invalid canonical seed data: ${label} must be non-empty.`);
  }
}

function assertValidSlug(value: unknown, label: string): void {
  assertNonEmptyString(value, label);
  const str = value as string;
  if (str.length > MAX_SLUG_LENGTH || !SLUG_ID_REGEX.test(str)) {
    throw new Error(
      `Invalid canonical seed data: ${label} ("${str}") must be a lowercase kebab-case slug.`
    );
  }
}

function assertArchivedConsistency(
  status: string,
  archivedAt: string | null,
  label: string
): void {
  if (!CONTENT_STATUSES.includes(status as ContentStatus)) {
    throw new Error(
      `Invalid canonical seed data: ${label} has invalid status "${status}".`
    );
  }
  if (status === "published" && archivedAt !== null) {
    throw new Error(
      `Invalid canonical seed data: ${label} is published but has archived_at set.`
    );
  }
  if (
    status === "archived" &&
    (typeof archivedAt !== "string" ||
      archivedAt.trim().length === 0 ||
      !Number.isFinite(Date.parse(archivedAt)))
  ) {
    throw new Error(
      `Invalid canonical seed data: ${label} is archived without a valid archived_at timestamp.`
    );
  }
}

export function validateCanonicalSeedDataset(
  dataset: CanonicalSeedDataset
): SeedValidationSummary {
  if (
    !dataset ||
    !Array.isArray(dataset.topicModules) ||
    dataset.topicModules.length === 0
  ) {
    throw new Error("Invalid canonical seed data: topicModules cannot be empty.");
  }
  if (
    !Array.isArray(dataset.practiceItems) ||
    dataset.practiceItems.length === 0
  ) {
    throw new Error("Invalid canonical seed data: practiceItems cannot be empty.");
  }
  if (!Array.isArray(dataset.answerKeys)) {
    throw new Error("Invalid canonical seed data: answerKeys must be an array.");
  }

  const moduleMap = new Map<string, CanonicalTopicModuleSeed>();
  for (const mod of dataset.topicModules) {
    assertValidSlug(mod.id, "topic_modules.id");
    if (moduleMap.has(mod.id)) {
      throw new Error(`Duplicate topic_modules.id "${mod.id}".`);
    }
    if (!TOPIC_MODULE_CATEGORIES.includes(mod.category)) {
      throw new Error(
        `TopicModule "${mod.id}" has invalid category "${String(mod.category)}".`
      );
    }
    assertNonEmptyString(mod.title, `topic_modules["${mod.id}"].title`);
    if (typeof mod.description !== "string") {
      throw new Error(
        `TopicModule "${mod.id}" description must be a string.`
      );
    }
    assertNonEmptyString(mod.source, `topic_modules["${mod.id}"].source`);
    assertNonEmptyString(mod.license, `topic_modules["${mod.id}"].license`);
    if (!Number.isInteger(mod.sort_order) || mod.sort_order < 0) {
      throw new Error(
        `TopicModule "${mod.id}" must have a non-negative integer sort_order.`
      );
    }
    if (!Number.isInteger(mod.estimated_minutes) || mod.estimated_minutes <= 0) {
      throw new Error(
        `TopicModule "${mod.id}" must have a positive integer estimated_minutes.`
      );
    }
    assertArchivedConsistency(
      mod.status,
      mod.archived_at,
      `topic_modules["${mod.id}"]`
    );
    moduleMap.set(mod.id, mod);
  }

  const itemMap = new Map<string, CanonicalPracticeItemSeed>();
  const diagnosticOrders = new Set<number>();
  const diagnosticCategories = new Set<TopicModuleCategory>();
  const diagnosticDifficulties = new Set<PracticeDifficulty>();
  let diagnosticItemCount = 0;
  let diagnosticDurationSeconds = 0;

  for (const item of dataset.practiceItems) {
    assertValidSlug(item.id, "practice_items.id");
    if (itemMap.has(item.id)) {
      throw new Error(`Duplicate practice_items.id "${item.id}".`);
    }
    assertNonEmptyString(
      item.topic_module_id,
      `practice_items["${item.id}"].topic_module_id`
    );
    const parentModule = moduleMap.get(item.topic_module_id);
    if (!parentModule) {
      throw new Error(
        `PracticeItem "${item.id}" references unknown topic_module_id "${item.topic_module_id}".`
      );
    }
    if (!PRACTICE_FORMATS.includes(item.format)) {
      throw new Error(
        `PracticeItem "${item.id}" has invalid format "${String(item.format)}".`
      );
    }
    if (!PRACTICE_DIFFICULTIES.includes(item.difficulty)) {
      throw new Error(
        `PracticeItem "${item.id}" has invalid difficulty "${String(item.difficulty)}".`
      );
    }
    assertNonEmptyString(item.title, `practice_items["${item.id}"].title`);
    assertNonEmptyString(item.prompt, `practice_items["${item.id}"].prompt`);
    assertNonEmptyString(item.source, `practice_items["${item.id}"].source`);
    assertNonEmptyString(item.license, `practice_items["${item.id}"].license`);
    if (
      !Number.isInteger(item.estimated_seconds) ||
      item.estimated_seconds <= 0 ||
      item.estimated_seconds > 3600
    ) {
      throw new Error(
        `PracticeItem "${item.id}" estimated_seconds must be an integer between 1 and 3600.`
      );
    }
    assertArchivedConsistency(
      item.status,
      item.archived_at,
      `practice_items["${item.id}"]`
    );

    if (
      item.diagnostic_order !== null &&
      (!Number.isInteger(item.diagnostic_order) || item.diagnostic_order < 1)
    ) {
      throw new Error(
        `PracticeItem "${item.id}" diagnostic_order must be null or a positive integer.`
      );
    }

    if (item.format === "mcq") {
      if (!Array.isArray(item.options) || item.options.length < 2) {
        throw new Error(
          `MCQ PracticeItem "${item.id}" must define at least 2 options.`
        );
      }
      const optionIds = new Set<string>();
      for (const option of item.options) {
        if (!option || typeof option !== "object") {
          throw new Error(
            `MCQ PracticeItem "${item.id}" contains an invalid option entry.`
          );
        }
        assertNonEmptyString(option.id, `practice_items["${item.id}"].options.id`);
        assertNonEmptyString(option.text, `practice_items["${item.id}"].options.text`);
        if (optionIds.has(option.id)) {
          throw new Error(
            `MCQ PracticeItem "${item.id}" has duplicate option id "${option.id}".`
          );
        }
        optionIds.add(option.id);
      }
    } else if (item.options !== null && !Array.isArray(item.options)) {
      throw new Error(
        `Non-MCQ PracticeItem "${item.id}" options must be null or an array.`
      );
    }

    if (item.is_diagnostic) {
      if (item.format !== "mcq") {
        throw new Error(
          `Diagnostic PracticeItem "${item.id}" must use format "mcq".`
        );
      }
      if (!Number.isInteger(item.diagnostic_order) || (item.diagnostic_order ?? 0) < 1) {
        throw new Error(
          `Diagnostic PracticeItem "${item.id}" must have a positive integer diagnostic_order.`
        );
      }

      if (item.status === "published") {
        if (diagnosticOrders.has(item.diagnostic_order!)) {
          throw new Error(
            `Duplicate diagnostic_order ${item.diagnostic_order} on "${item.id}".`
          );
        }
        diagnosticOrders.add(item.diagnostic_order!);

        if (parentModule.status !== "published") {
          throw new Error(
            `Published diagnostic PracticeItem "${item.id}" cannot belong to archived TopicModule "${parentModule.id}".`
          );
        }
        diagnosticItemCount += 1;
        diagnosticDurationSeconds += item.estimated_seconds;
        diagnosticCategories.add(parentModule.category);
        diagnosticDifficulties.add(item.difficulty);
      }
    }

    itemMap.set(item.id, item);
  }

  const keyIds = new Set<string>();
  const keyItemIds = new Set<string>();
  for (const key of dataset.answerKeys) {
    assertValidSlug(key.id, "practice_item_answer_keys.id");
    if (keyIds.has(key.id)) {
      throw new Error(`Duplicate practice_item_answer_keys.id "${key.id}".`);
    }
    keyIds.add(key.id);

    const item = itemMap.get(key.practice_item_id);
    if (!item) {
      throw new Error(
        `Answer key "${key.id}" references unknown practice_item_id "${key.practice_item_id}".`
      );
    }
    if (keyItemIds.has(key.practice_item_id)) {
      throw new Error(
        `Duplicate answer key for practice_item_id "${key.practice_item_id}".`
      );
    }
    keyItemIds.add(key.practice_item_id);

    assertNonEmptyString(
      key.explanation,
      `practice_item_answer_keys["${key.id}"].explanation`
    );
    assertNonEmptyString(
      key.source,
      `practice_item_answer_keys["${key.id}"].source`
    );
    assertNonEmptyString(
      key.license,
      `practice_item_answer_keys["${key.id}"].license`
    );

    if (
      key.correct_option_id !== null &&
      (typeof key.correct_option_id !== "string" ||
        key.correct_option_id.trim().length === 0)
    ) {
      throw new Error(
        `Answer key "${key.id}" correct_option_id must be null or non-empty.`
      );
    }
    if (
      key.reference_solution !== null &&
      (typeof key.reference_solution !== "string" ||
        key.reference_solution.trim().length === 0)
    ) {
      throw new Error(
        `Answer key "${key.id}" reference_solution must be null or non-empty.`
      );
    }

    const hasOption =
      typeof key.correct_option_id === "string" &&
      key.correct_option_id.trim().length > 0;
    const hasSolution =
      typeof key.reference_solution === "string" &&
      key.reference_solution.trim().length > 0;

    if (!hasOption && !hasSolution) {
      throw new Error(
        `Answer key "${key.id}" must set correct_option_id or reference_solution.`
      );
    }

    if (item.format === "mcq") {
      if (!hasOption) {
        throw new Error(
          `MCQ answer key "${key.id}" must set correct_option_id.`
        );
      }
      const validOption = item.options?.some(
        (opt) => opt.id === key.correct_option_id
      );
      if (!validOption) {
        throw new Error(
          `Answer key "${key.id}" correct_option_id "${key.correct_option_id}" does not match any option on "${item.id}".`
        );
      }
    } else {
      if (key.correct_option_id !== null) {
        throw new Error(
          `Non-MCQ answer key "${key.id}" must set correct_option_id to null.`
        );
      }
      if (!hasSolution) {
        throw new Error(
          `Non-MCQ answer key "${key.id}" must set reference_solution.`
        );
      }
    }
  }

  for (const itemId of itemMap.keys()) {
    if (!keyItemIds.has(itemId)) {
      throw new Error(
        `PracticeItem "${itemId}" is missing a practice_item_answer_keys row.`
      );
    }
  }

  if (diagnosticItemCount < MIN_DIAGNOSTIC_ITEM_COUNT) {
    throw new Error(
      `Diagnostic set must have at least ${MIN_DIAGNOSTIC_ITEM_COUNT} published items (got ${diagnosticItemCount}).`
    );
  }

  if (diagnosticDurationSeconds > MAX_DIAGNOSTIC_DURATION_SECONDS) {
    throw new Error(
      `Diagnostic set duration (${diagnosticDurationSeconds}s) exceeds ${MAX_DIAGNOSTIC_DURATION_SECONDS}s (10 minutes).`
    );
  }

  for (const category of TOPIC_MODULE_CATEGORIES) {
    if (!diagnosticCategories.has(category)) {
      throw new Error(
        `Diagnostic set must cover category "${category}".`
      );
    }
  }

  for (const difficulty of PRACTICE_DIFFICULTIES) {
    if (!diagnosticDifficulties.has(difficulty)) {
      throw new Error(
        `Diagnostic set must cover difficulty "${difficulty}".`
      );
    }
  }

  return {
    diagnosticItemCount,
    diagnosticDurationSeconds,
  };
}

function createSeedAdminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY for canonical seeding."
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function seedCanonicalContent(options?: {
  client?: SupabaseClient;
  dataset?: CanonicalSeedDataset;
}): Promise<SeedCanonicalContentResult> {
  const dataset = options?.dataset ?? CANONICAL_SEED_DATASET;
  const summary = validateCanonicalSeedDataset(dataset);
  const client = options?.client ?? createSeedAdminClient();

  const { error: topicError } = await client
    .from("topic_modules")
    .upsert([...dataset.topicModules], { onConflict: "id" });

  if (topicError) {
    throw new Error(`Failed to upsert topic_modules: ${topicError.message}`);
  }

  const { error: itemError } = await client
    .from("practice_items")
    .upsert([...dataset.practiceItems], { onConflict: "id" });

  if (itemError) {
    throw new Error(`Failed to upsert practice_items: ${itemError.message}`);
  }

  const { error: keyError } = await client
    .from("practice_item_answer_keys")
    .upsert([...dataset.answerKeys], { onConflict: "practice_item_id" });

  if (keyError) {
    throw new Error(
      `Failed to upsert practice_item_answer_keys: ${keyError.message}`
    );
  }

  return {
    topicModulesCount: dataset.topicModules.length,
    practiceItemsCount: dataset.practiceItems.length,
    answerKeysCount: dataset.answerKeys.length,
    diagnosticItemCount: summary.diagnosticItemCount,
    diagnosticDurationSeconds: summary.diagnosticDurationSeconds,
  };
}
