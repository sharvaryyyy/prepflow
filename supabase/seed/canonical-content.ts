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
export const MIN_CURATED_PRACTICE_ITEMS_PER_TOPIC = 2;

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
  // Curated non-diagnostic practice items (2 per published TopicModule across all 19 topics)
  {
    id: "prac-dsa-basics-recurrence-bounds",
    topic_module_id: "dsa-basics-complexity",
    title: "Asymptotic Bound for Halving With Linear Work",
    prompt:
      "An algorithm processes an array of length n, performs O(n) partitioning work, and then recurses on only one subarray of size n / 2 until size 1. What is its tight worst-case time complexity?",
    format: "mcq",
    difficulty: "easy",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 90,
    options: [
      { id: "a", text: "O(log n)" },
      { id: "b", text: "O(n)" },
      { id: "c", text: "O(n log n)" },
      { id: "d", text: "O(n^2)" },
    ],
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-basics-pair-sum-count",
    topic_module_id: "dsa-basics-complexity",
    title: "Count Target Sum Pairs in Linear Time",
    prompt:
      "Given an integer array `nums` and an integer `target`, write a function that returns the number of index pairs `(i, j)` with `0 <= i < j < nums.length` such that `nums[i] + nums[j] === target` in O(n) expected time and O(n) auxiliary space.",
    format: "coding",
    difficulty: "medium",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 480,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-arrays-subarray-sum-k",
    topic_module_id: "dsa-arrays-hashing",
    title: "Count Contiguous Subarrays Summing to K",
    prompt:
      "Given an integer array `nums` (which may include negative values and zeros) and an integer `k`, return the total number of non-empty contiguous subarrays whose elements sum to `k` in O(n) expected time.",
    format: "coding",
    difficulty: "medium",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 600,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-arrays-longest-consecutive",
    topic_module_id: "dsa-arrays-hashing",
    title: "Longest Consecutive Integer Streak",
    prompt:
      "Given an unsorted integer array `nums`, return the length of the longest sequence of consecutive integers (e.g., `[10, 4, 20, 1, 3, 2]` -> `4` for `1, 2, 3, 4`) in O(n) expected time without sorting.",
    format: "coding",
    difficulty: "hard",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 900,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-binary-search-lower-bound",
    topic_module_id: "dsa-binary-search",
    title: "Lower-Bound Binary Search Loop Invariant",
    prompt:
      "You want the smallest index `i` in `[0, n]` of a sorted array `arr` such that `arr[i] >= target` (returning `n` if every element is smaller). Which loop setup preserves the exact boundary invariant?",
    format: "mcq",
    difficulty: "easy",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 90,
    options: [
      {
        id: "a",
        text: "Initialize `lo = 0, hi = n`; while `lo < hi`, set `hi = mid` when `arr[mid] >= target` else `lo = mid + 1`.",
      },
      {
        id: "b",
        text: "Initialize `lo = 0, hi = n - 1`; while `lo < hi`, set `hi = mid - 1` when `arr[mid] >= target` else `lo = mid`.",
      },
      {
        id: "c",
        text: "Initialize `lo = 0, hi = n`; while `lo <= hi`, set `hi = mid` when `arr[mid] > target` else `lo = mid`.",
      },
      {
        id: "d",
        text: "Initialize `lo = -1, hi = n - 1`; while `lo < hi`, return `mid` on the first match.",
      },
    ],
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-binary-search-ship-capacity",
    topic_module_id: "dsa-binary-search",
    title: "Minimum Daily Freight Capacity",
    prompt:
      "Packages with positive integer weights `weights[0..n-1]` must be loaded onto trucks in their given order across at most `days` days. Find the smallest single-day weight capacity that ships all packages within `days` days.",
    format: "coding",
    difficulty: "medium",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 720,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-strings-anagram-windows",
    topic_module_id: "dsa-strings",
    title: "Find All Pattern Anagram Start Indices",
    prompt:
      "Given lowercase strings `text` and `pattern`, return all starting indices `i` in `text` where the substring `text[i .. i + pattern.length - 1]` is a permutation of `pattern` in O(n) time.",
    format: "coding",
    difficulty: "medium",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 600,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-strings-kmp-lps",
    topic_module_id: "dsa-strings",
    title: "KMP Prefix Function Fallback Guarantee",
    prompt:
      "During Knuth-Morris-Pratt (KMP) string matching, why does falling back pattern index `j` to `lps[j - 1]` on a mismatch preserve correctness and guarantee O(n + m) total time?",
    format: "mcq",
    difficulty: "hard",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 120,
    options: [
      {
        id: "a",
        text: "Because `lps[j - 1]` is the longest proper prefix of `pattern[0..j-1]` that is also a suffix, so earlier alignments cannot match and the text pointer never moves backward.",
      },
      {
        id: "b",
        text: "Because `lps[j - 1]` hashes the mismatched character directly to the next occurrence in `text`.",
      },
      {
        id: "c",
        text: "Because the text pointer jumps backward by `lps[j - 1]` steps while resetting `j` to zero.",
      },
      {
        id: "d",
        text: "Because `lps` sorts the pattern characters so mismatches skip entire blocks of size `m`.",
      },
    ],
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-linked-lists-cycle-entry",
    topic_module_id: "dsa-linked-lists",
    title: "Locating the Entry Node of a List Cycle",
    prompt:
      "In Floyd's cycle-detection algorithm, `slow` advances 1 step and `fast` advances 2 steps until they meet inside a cycle. Resetting `slow` to `head` and moving both 1 step at a time makes them collide at the cycle entry. Why?",
    format: "mcq",
    difficulty: "medium",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 120,
    options: [
      {
        id: "a",
        text: "If `head` is `L` steps before entry and the meeting point is `k` steps past entry inside a cycle of length `C`, `L + k` is a multiple of `C`, so `L` more steps reach entry.",
      },
      {
        id: "b",
        text: "The meeting point is always halfway around the cycle from the entry node.",
      },
      {
        id: "c",
        text: "Resetting `slow` doubles the cycle length so both pointers traverse the list once.",
      },
      {
        id: "d",
        text: "It only works when `L` is strictly less than the cycle length `C`.",
      },
    ],
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-linked-lists-reverse-k-group",
    topic_module_id: "dsa-linked-lists",
    title: "Reverse Singly Linked List in K-Sized Groups",
    prompt:
      "Given the `head` of a singly linked list and an integer `k >= 1`, reverse the nodes of each complete contiguous block of size `k` in-place using O(1) extra memory, leaving any trailing partial block unchanged.",
    format: "coding",
    difficulty: "hard",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 900,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-recursion-n-queens-diagonals",
    topic_module_id: "dsa-recursion-backtracking",
    title: "O(1) Diagonal Conflict Check in N-Queens",
    prompt:
      "When placing queens row by row on an `N x N` board, which pair of expressions uniquely identifies the main diagonal and anti-diagonal passing through cell `(row, col)`?",
    format: "mcq",
    difficulty: "easy",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 90,
    options: [
      { id: "a", text: "`row * col` and `row + col`" },
      { id: "b", text: "`row - col` and `row + col`" },
      { id: "c", text: "`row % col` and `col % row`" },
      { id: "d", text: "`Math.abs(row - col)` and `row ^ col`" },
    ],
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-recursion-unique-subsets",
    topic_module_id: "dsa-recursion-backtracking",
    title: "Generate Unique Subsets With Duplicate Elements",
    prompt:
      "Given an integer array `nums` that may contain duplicate values, return all distinct subsets (power set without duplicate combinations) using sorted backtracking.",
    format: "coding",
    difficulty: "medium",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 600,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-stacks-next-greater-right",
    topic_module_id: "dsa-stacks-queues",
    title: "Next Greater Element to the Right",
    prompt:
      "Given an integer array `nums`, produce an array `ans` where `ans[i]` is the first element strictly greater than `nums[i]` at an index `j > i`, or `-1` if none exists, in O(n) time.",
    format: "coding",
    difficulty: "easy",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 480,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-stacks-sliding-window-max",
    topic_module_id: "dsa-stacks-queues",
    title: "Sliding Window Maximum With Monotonic Deque",
    prompt:
      "Given an integer array `nums` and window size `k`, return the maximum value inside every contiguous window of length `k` as it slides from left to right in O(n) total time.",
    format: "coding",
    difficulty: "hard",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 900,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-trees-validate-bst",
    topic_module_id: "dsa-trees-bst",
    title: "Validate Strict Binary Search Tree Bounds",
    prompt:
      "Given the `root` of a binary tree, determine whether every node satisfies strict BST ordering (all left-subtree keys `< node.val` and all right-subtree keys `> node.val`) in O(n) time.",
    format: "coding",
    difficulty: "easy",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 480,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-trees-lca-binary-tree",
    topic_module_id: "dsa-trees-bst",
    title: "Lowest Common Ancestor in a Binary Tree",
    prompt:
      "Given the `root` of a binary tree with unique node values and two existing target nodes `p` and `q`, find their lowest common ancestor (a node is allowed to be a descendant of itself) in O(n) time.",
    format: "coding",
    difficulty: "medium",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 600,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-heaps-merge-intervals",
    topic_module_id: "dsa-heaps-greedy",
    title: "Merge Overlapping Time Intervals",
    prompt:
      "Given a list of closed intervals `[start, end]`, merge all overlapping intervals and return the resulting non-overlapping intervals sorted by start time in O(n log n) time.",
    format: "coding",
    difficulty: "easy",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 480,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-heaps-k-closest-points",
    topic_module_id: "dsa-heaps-greedy",
    title: "K Closest Points to the Origin",
    prompt:
      "Given an array of 2D integer points `points[i] = [x, y]` and an integer `k`, return the `k` points closest to `(0, 0)` by Euclidean distance in O(n log k) time using a bounded max-heap.",
    format: "coding",
    difficulty: "medium",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 600,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-graphs-dijkstra-invariant",
    topic_module_id: "dsa-graphs",
    title: "Why Dijkstra Requires Non-Negative Edge Weights",
    prompt:
      "Dijkstra's algorithm marks the unvisited vertex `u` with minimum tentative distance `dist[u]` as finalized. Why does this greedy invariant break if the graph contains a negative-weight edge?",
    format: "mcq",
    difficulty: "easy",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 90,
    options: [
      {
        id: "a",
        text: "A later path through another unvisited vertex and a negative edge could yield a strictly smaller total distance to `u` after `u` was finalized.",
      },
      {
        id: "b",
        text: "Priority queues cannot store negative numbers.",
      },
      {
        id: "c",
        text: "Adjacency lists only support positive edge weights.",
      },
      {
        id: "d",
        text: "Negative weights turn every undirected graph into a tree.",
      },
    ],
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-graphs-course-schedule-kahn",
    topic_module_id: "dsa-graphs",
    title: "Topological Course Order With Kahn's Algorithm",
    prompt:
      "Given `numCourses` labeled `0..numCourses-1` and prerequisite pairs `[course, prereq]`, return a valid completion order of all courses using BFS in-degree peeling, or an empty array if a dependency cycle exists.",
    format: "coding",
    difficulty: "medium",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 600,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-dp-non-adjacent-max-sum",
    topic_module_id: "dsa-dynamic-programming",
    title: "Maximum Sum Without Adjacent Picks",
    prompt:
      "Given a non-negative integer array `nums`, compute the maximum sum of a subsequence in which no two chosen elements are adjacent in O(n) time and O(1) extra space.",
    format: "coding",
    difficulty: "easy",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 420,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-dp-edit-distance",
    topic_module_id: "dsa-dynamic-programming",
    title: "Minimum Edit Distance Between Strings",
    prompt:
      "Given strings `word1` and `word2`, return the minimum number of single-character insert, delete, or replace operations required to transform `word1` into `word2`.",
    format: "coding",
    difficulty: "hard",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 900,
    options: null,
    status: "published",
    archived_at: null,
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-os-mutex-vs-semaphore",
    topic_module_id: "core-cs-os",
    title: "Mutex Ownership vs Counting Semaphore Signaling",
    prompt:
      "Explain the semantic difference between a mutex and a counting semaphore in operating systems—covering ownership, priority inheritance, and producer-consumer signaling.",
    format: "concept",
    difficulty: "easy",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 180,
    options: null,
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-os-thrashing-working-set",
    topic_module_id: "core-cs-os",
    title: "Diagnosing Virtual Memory Thrashing",
    prompt:
      "An OS increases the degree of multiprogramming, causing disk paging I/O to spike while CPU utilization suddenly plummets toward zero. Which mechanism best explains and mitigates this condition?",
    format: "mcq",
    difficulty: "medium",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 90,
    options: [
      {
        id: "a",
        text: "Thrashing occurs because the sum of active processes' working sets exceeds physical frames; suspend excess processes or allocate frames via working-set tracking.",
      },
      {
        id: "b",
        text: "CPU clock throttling occurred; switch the scheduler from Round-Robin to First-Come-First-Served.",
      },
      {
        id: "c",
        text: "Decrease page size to 64 bytes so every process gets more virtual addresses.",
      },
      {
        id: "d",
        text: "Disable TLB caching so page-table walks bypass physical memory.",
      },
    ],
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-dbms-bplus-tree-range",
    topic_module_id: "core-cs-dbms",
    title: "B+ Tree vs Hash Index for Range Queries",
    prompt:
      "A table stores 20 million timestamped orders and frequently serves queries like `WHERE created_at BETWEEN '2026-01-01' AND '2026-01-31' ORDER BY created_at`. Why do relational engines prefer a B+ tree index over a hash index?",
    format: "mcq",
    difficulty: "easy",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 90,
    options: [
      {
        id: "a",
        text: "B+ trees keep keys sorted and link leaf pages sequentially, enabling O(log n + k) ordered range scans without hashing every possible timestamp.",
      },
      {
        id: "b",
        text: "Hash indexes cannot index columns with duplicate timestamps.",
      },
      {
        id: "c",
        text: "B+ trees store full row tuples inside every internal routing node.",
      },
      {
        id: "d",
        text: "Hash indexes always require full table locks during SELECT queries.",
      },
    ],
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-dbms-bcnf-tradeoff",
    topic_module_id: "core-cs-dbms",
    title: "BCNF vs 3NF and Dependency Preservation",
    prompt:
      "Explain the rule that distinguishes Boyce-Codd Normal Form (BCNF) from Third Normal Form (3NF), and describe why decomposing a relation into BCNF does not always preserve all functional dependencies.",
    format: "concept",
    difficulty: "hard",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 240,
    options: null,
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-cn-tls-handshake",
    topic_module_id: "core-cs-cn",
    title: "Roles of Asymmetric and Symmetric Keys in TLS",
    prompt:
      "Walk through how a modern TLS handshake establishes confidentiality and server authenticity—explaining why asymmetric cryptography is used during handshake setup while symmetric encryption handles application data.",
    format: "concept",
    difficulty: "easy",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 180,
    options: null,
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-cn-tcp-slow-start",
    topic_module_id: "core-cs-cn",
    title: "TCP Slow Start and Congestion Avoidance Transition",
    prompt:
      "A TCP sender starts with `cwnd = 1 MSS` and `ssthresh = 16 MSS`. Assuming every segment in each RTT is acknowledged without loss, how does `cwnd` grow before and after reaching `ssthresh`?",
    format: "mcq",
    difficulty: "medium",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 90,
    options: [
      {
        id: "a",
        text: "Exponentially (doubling per RTT) up to 16 MSS during slow start, then linearly (+1 MSS per RTT) during congestion avoidance.",
      },
      {
        id: "b",
        text: "Linearly (+1 MSS per RTT) up to 16 MSS, then exponentially thereafter.",
      },
      {
        id: "c",
        text: "It jumps immediately to 16 MSS on the first ACK and stays constant.",
      },
      {
        id: "d",
        text: "It halves `cwnd` each RTT once it crosses `ssthresh`.",
      },
    ],
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-oops-composition-vs-inheritance",
    topic_module_id: "core-cs-oops",
    title: "Favoring Composition Over Implementation Inheritance",
    prompt:
      "Explain why object-oriented design favors composing small behavior interfaces over deep class inheritance hierarchies, and give a concrete example of the fragile base-class problem.",
    format: "concept",
    difficulty: "medium",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 180,
    options: null,
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-oops-lsp-violation",
    topic_module_id: "core-cs-oops",
    title: "Detecting a Liskov Substitution Principle Violation",
    prompt:
      "A `Rectangle` class supports `setWidth(w)` and `setHeight(h)` independently. A `Square` subclass overrides both setters to force `width === height`. Why does this violate the Liskov Substitution Principle (LSP)?",
    format: "mcq",
    difficulty: "hard",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 120,
    options: [
      {
        id: "a",
        text: "Callers expecting `Rectangle` postconditions (`width` unchanged when setting `height`) break silently when passed a `Square`.",
      },
      {
        id: "b",
        text: "Because `Square` adds an extra private field to the subclass.",
      },
      {
        id: "c",
        text: "Because LSP forbids overriding any non-abstract method.",
      },
      {
        id: "d",
        text: "Because `Rectangle` has higher memory overhead than `Square`.",
      },
    ],
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-percentages-weighted-avg",
    topic_module_id: "aptitude-percentages-ratios",
    title: "Weighted Average Across Two Cohort Batches",
    prompt:
      "Batch A has 40 students with an average mock score of 72, and Batch B has 60 students with an average mock score of 82. What is the combined average score of all 100 students?",
    format: "mcq",
    difficulty: "easy",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 90,
    options: [
      { id: "a", text: "77" },
      { id: "b", text: "78" },
      { id: "c", text: "79" },
      { id: "d", text: "76" },
    ],
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-percentages-markup-discount",
    topic_module_id: "aptitude-percentages-ratios",
    title: "Net Margin After Markup and Retail Discount",
    prompt:
      "A store marks a laptop 50% above its cost price and then offers a 20% discount on the marked price during a sale. What is the store's net profit percentage?",
    format: "mcq",
    difficulty: "medium",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 120,
    options: [
      { id: "a", text: "30% profit" },
      { id: "b", text: "25% profit" },
      { id: "c", text: "20% profit" },
      { id: "d", text: "10% profit" },
    ],
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-speed-round-trip-avg",
    topic_module_id: "aptitude-time-work-speed",
    title: "Average Speed on an Equal-Distance Round Trip",
    prompt:
      "A commuter drives from campus to an office at 60 km/h and returns along the exact same route at 40 km/h. What is the average speed for the entire round trip?",
    format: "mcq",
    difficulty: "easy",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 90,
    options: [
      { id: "a", text: "50 km/h" },
      { id: "b", text: "48 km/h" },
      { id: "c", text: "46 km/h" },
      { id: "d", text: "52 km/h" },
    ],
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-speed-relative-trains",
    topic_module_id: "aptitude-time-work-speed",
    title: "Opposite-Direction Trains Crossing Time",
    prompt:
      "Train A (length 180 m) travels east at 72 km/h and Train B (length 240 m) travels west on a parallel track at 36 km/h. How many seconds pass from the moment their engines meet until their last carriages clear each other?",
    format: "mcq",
    difficulty: "hard",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 150,
    options: [
      { id: "a", text: "12 seconds" },
      { id: "b", text: "14 seconds" },
      { id: "c", text: "18 seconds" },
      { id: "d", text: "42 seconds" },
    ],
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-prob-committee-selection",
    topic_module_id: "aptitude-probability-combinatorics",
    title: "Panel Selection With Minimum Role Constraint",
    prompt:
      "A 4-member hiring panel must be formed from 5 engineers and 4 designers such that at least 2 designers are included. In how many distinct ways can the panel be chosen?",
    format: "mcq",
    difficulty: "medium",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 120,
    options: [
      { id: "a", text: "60" },
      { id: "b", text: "80" },
      { id: "c", text: "81" },
      { id: "d", text: "126" },
    ],
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-prob-bayes-alert",
    topic_module_id: "aptitude-probability-combinatorics",
    title: "Conditional Probability of a True Alert",
    prompt:
      "In a fleet, 10% of deployments have a latent defect. An automated canary test raises an alert on 90% of defective deployments and falsely raises an alert on 10% of healthy deployments. Given that an alert fired, what is the probability the deployment actually has a defect?",
    format: "mcq",
    difficulty: "hard",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 150,
    options: [
      { id: "a", text: "0.90" },
      { id: "b", text: "0.50" },
      { id: "c", text: "0.10" },
      { id: "d", text: "0.81" },
    ],
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-logic-number-series",
    topic_module_id: "aptitude-logical-reasoning",
    title: "Exponential-Difference Number Sequence",
    prompt:
      "Find the missing next term in the sequence: `3, 7, 15, 31, 63, ?`",
    format: "mcq",
    difficulty: "easy",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 90,
    options: [
      { id: "a", text: "95" },
      { id: "b", text: "125" },
      { id: "c", text: "127" },
      { id: "d", text: "129" },
    ],
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-logic-circular-seating",
    topic_module_id: "aptitude-logical-reasoning",
    title: "Six-Seat Circular Table Deduction",
    prompt:
      "Six colleagues A, B, C, D, E, and F sit equally spaced around a circular table facing the center. A sits directly opposite D. B sits immediately to the right of A. C sits directly opposite B. E is not adjacent to A. Who sits immediately to the left of D?",
    format: "mcq",
    difficulty: "medium",
    is_diagnostic: false,
    diagnostic_order: null,
    estimated_seconds: 120,
    options: [
      { id: "a", text: "B" },
      { id: "b", text: "C" },
      { id: "c", text: "E" },
      { id: "d", text: "F" },
    ],
    status: "published",
    archived_at: null,
    source: PREPINSTA_SOURCE,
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
  {
    id: "prac-dsa-basics-recurrence-bounds",
    practice_item_id: "prac-dsa-basics-recurrence-bounds",
    correct_option_id: "b",
    reference_solution: null,
    explanation:
      "The total work forms a geometric series n + n/2 + n/4 + ... < 2n, which sums to O(n).",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-basics-pair-sum-count",
    practice_item_id: "prac-dsa-basics-pair-sum-count",
    correct_option_id: null,
    reference_solution:
      "function countPairs(nums: number[], target: number): number {\n  const seen = new Map<number, number>();\n  let pairs = 0;\n  for (const num of nums) {\n    const need = target - num;\n    pairs += seen.get(need) ?? 0;\n    seen.set(num, (seen.get(num) ?? 0) + 1);\n  }\n  return pairs;\n}",
    explanation:
      "Scanning left to right and counting previously seen complements ensures every pair (i, j) with i < j is counted once in O(n) time and O(n) space.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-arrays-subarray-sum-k",
    practice_item_id: "prac-dsa-arrays-subarray-sum-k",
    correct_option_id: null,
    reference_solution:
      "function subarraySum(nums: number[], k: number): number {\n  const prefixCounts = new Map<number, number>([[0, 1]]);\n  let prefix = 0;\n  let total = 0;\n  for (const num of nums) {\n    prefix += num;\n    total += prefixCounts.get(prefix - k) ?? 0;\n    prefixCounts.set(prefix, (prefixCounts.get(prefix) ?? 0) + 1);\n  }\n  return total;\n}",
    explanation:
      "A subarray [i..j] sums to k iff prefix[j] - prefix[i - 1] = k. Seeding prefixCounts with {0: 1} counts subarrays starting at index 0.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-arrays-longest-consecutive",
    practice_item_id: "prac-dsa-arrays-longest-consecutive",
    correct_option_id: null,
    reference_solution:
      "function longestConsecutive(nums: number[]): number {\n  const set = new Set(nums);\n  let best = 0;\n  for (const n of set) {\n    if (!set.has(n - 1)) {\n      let cur = n;\n      while (set.has(cur + 1)) cur += 1;\n      best = Math.max(best, cur - n + 1);\n    }\n  }\n  return best;\n}",
    explanation:
      "Only starting a forward walk when `n - 1` is absent ensures each element in the set is visited at most twice overall, giving O(n) expected time.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-binary-search-lower-bound",
    practice_item_id: "prac-dsa-binary-search-lower-bound",
    correct_option_id: "a",
    reference_solution: null,
    explanation:
      "Using half-open bounds [lo, hi) with hi = n keeps `hi` always pointing to a valid candidate >= target (or n), converging when lo === hi.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-binary-search-ship-capacity",
    practice_item_id: "prac-dsa-binary-search-ship-capacity",
    correct_option_id: null,
    reference_solution:
      "function shipWithinDays(weights: number[], days: number): number {\n  let lo = Math.max(...weights);\n  let hi = weights.reduce((a, b) => a + b, 0);\n  while (lo < hi) {\n    const mid = lo + Math.floor((hi - lo) / 2);\n    let needed = 1;\n    let load = 0;\n    for (const w of weights) {\n      if (load + w > mid) { needed += 1; load = 0; }\n      load += w;\n    }\n    if (needed <= days) hi = mid;\n    else lo = mid + 1;\n  }\n  return lo;\n}",
    explanation:
      "Feasibility is monotonic in capacity, bounded between max(weights) and sum(weights), so binary search on the answer finds the minimum valid capacity in O(n log sum).",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-strings-anagram-windows",
    practice_item_id: "prac-dsa-strings-anagram-windows",
    correct_option_id: null,
    reference_solution:
      "function findAnagrams(text: string, pattern: string): number[] {\n  if (pattern.length > text.length) return [];\n  const diff = new Array<number>(26).fill(0);\n  const a = 97;\n  for (let i = 0; i < pattern.length; i++) {\n    diff[text.charCodeAt(i) - a] += 1;\n    diff[pattern.charCodeAt(i) - a] -= 1;\n  }\n  let nonZero = diff.filter((v) => v !== 0).length;\n  const res: number[] = nonZero === 0 ? [0] : [];\n  for (let i = pattern.length; i < text.length; i++) {\n    const addIdx = text.charCodeAt(i) - a;\n    const remIdx = text.charCodeAt(i - pattern.length) - a;\n    if (diff[addIdx] === 0) nonZero += 1;\n    diff[addIdx] += 1;\n    if (diff[addIdx] === 0) nonZero -= 1;\n    if (diff[remIdx] === 0) nonZero += 1;\n    diff[remIdx] -= 1;\n    if (diff[remIdx] === 0) nonZero -= 1;\n    if (nonZero === 0) res.push(i - pattern.length + 1);\n  }\n  return res;\n}",
    explanation:
      "Tracking a 26-bucket frequency delta and non-zero bucket count slides the fixed window across `text` in O(n) time and O(1) space.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-strings-kmp-lps",
    practice_item_id: "prac-dsa-strings-kmp-lps",
    correct_option_id: "a",
    reference_solution: null,
    explanation:
      "`lps[j - 1]` stores the widest proper prefix of `pattern[0..j-1]` matching its suffix, letting KMP skip impossible shifts without moving the text cursor backward.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-linked-lists-cycle-entry",
    practice_item_id: "prac-dsa-linked-lists-cycle-entry",
    correct_option_id: "a",
    reference_solution: null,
    explanation:
      "At collision, fast traveled 2(L + k) = L + k + mC, hence L + k = mC, meaning advancing L steps from k lands back at the cycle entry.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-linked-lists-reverse-k-group",
    practice_item_id: "prac-dsa-linked-lists-reverse-k-group",
    correct_option_id: null,
    reference_solution:
      "function reverseKGroup(head: ListNode | null, k: number): ListNode | null {\n  const dummy = { val: 0, next: head };\n  let groupPrev = dummy;\n  while (true) {\n    let kth: ListNode | null = groupPrev;\n    for (let i = 0; i < k && kth; i++) kth = kth.next;\n    if (!kth) break;\n    const groupNext = kth.next;\n    let prev = groupNext;\n    let curr = groupPrev.next;\n    while (curr !== groupNext) {\n      const tmp = curr!.next;\n      curr!.next = prev;\n      prev = curr;\n      curr = tmp;\n    }\n    const tail = groupPrev.next!;\n    groupPrev.next = kth;\n    groupPrev = tail;\n  }\n  return dummy.next;\n}",
    explanation:
      "Look ahead k nodes before reversing each group; reverse pointers toward `groupNext` and stitch the previous group tail to `kth` in O(1) space.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-recursion-n-queens-diagonals",
    practice_item_id: "prac-dsa-recursion-n-queens-diagonals",
    correct_option_id: "b",
    reference_solution: null,
    explanation:
      "Cells sharing a main diagonal have constant `row - col`, while cells sharing an anti-diagonal have constant `row + col`.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-recursion-unique-subsets",
    practice_item_id: "prac-dsa-recursion-unique-subsets",
    correct_option_id: null,
    reference_solution:
      "function subsetsWithDup(nums: number[]): number[][] {\n  const sorted = [...nums].sort((a, b) => a - b);\n  const res: number[][] = [];\n  const path: number[] = [];\n  function dfs(start: number) {\n    res.push([...path]);\n    for (let i = start; i < sorted.length; i++) {\n      if (i > start && sorted[i] === sorted[i - 1]) continue;\n      path.push(sorted[i]);\n      dfs(i + 1);\n      path.pop();\n    }\n  }\n  dfs(0);\n  return res;\n}",
    explanation:
      "Sorting groups equal numbers together; skipping `sorted[i] === sorted[i - 1]` when `i > start` avoids branching duplicate subsets at the same depth.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-stacks-next-greater-right",
    practice_item_id: "prac-dsa-stacks-next-greater-right",
    correct_option_id: null,
    reference_solution:
      "function nextGreaterElements(nums: number[]): number[] {\n  const ans = new Array<number>(nums.length).fill(-1);\n  const stack: number[] = [];\n  for (let i = 0; i < nums.length; i++) {\n    while (stack.length > 0 && nums[stack[stack.length - 1]] < nums[i]) {\n      ans[stack.pop()!] = nums[i];\n    }\n    stack.push(i);\n  }\n  return ans;\n}",
    explanation:
      "Maintaining indices of a monotonically decreasing stack ensures each index is pushed and popped at most once, giving O(n) worst-case time.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-stacks-sliding-window-max",
    practice_item_id: "prac-dsa-stacks-sliding-window-max",
    correct_option_id: null,
    reference_solution:
      "function maxSlidingWindow(nums: number[], k: number): number[] {\n  const deque: number[] = [];\n  const res: number[] = [];\n  for (let i = 0; i < nums.length; i++) {\n    if (deque.length > 0 && deque[0] <= i - k) deque.shift();\n    while (deque.length > 0 && nums[deque[deque.length - 1]] <= nums[i]) deque.pop();\n    deque.push(i);\n    if (i >= k - 1) res.push(nums[deque[0]]);\n  }\n  return res;\n}",
    explanation:
      "Evicting expired indices from the front and smaller values from the back keeps the current window maximum at the front of the deque in O(n) time.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-trees-validate-bst",
    practice_item_id: "prac-dsa-trees-validate-bst",
    correct_option_id: null,
    reference_solution:
      "function isValidBST(root: TreeNode | null, min = -Infinity, max = Infinity): boolean {\n  if (!root) return true;\n  if (root.val <= min || root.val >= max) return false;\n  return isValidBST(root.left, min, root.val) && isValidBST(root.right, root.val, max);\n}",
    explanation:
      "Propagating strict ancestor bounds (min, max) catches deep subtree violations that local parent-child comparisons miss.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-trees-lca-binary-tree",
    practice_item_id: "prac-dsa-trees-lca-binary-tree",
    correct_option_id: null,
    reference_solution:
      "function lowestCommonAncestor(root: TreeNode | null, p: TreeNode, q: TreeNode): TreeNode | null {\n  if (!root || root === p || root === q) return root;\n  const left = lowestCommonAncestor(root.left, p, q);\n  const right = lowestCommonAncestor(root.right, p, q);\n  if (left && right) return root;\n  return left ?? right;\n}",
    explanation:
      "If both subtrees return non-null, `root` is the split point (LCA); otherwise propagate whichever subtree found `p` or `q`.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-heaps-merge-intervals",
    practice_item_id: "prac-dsa-heaps-merge-intervals",
    correct_option_id: null,
    reference_solution:
      "function mergeIntervals(intervals: number[][]): number[][] {\n  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);\n  const merged: number[][] = [];\n  for (const [start, end] of sorted) {\n    const last = merged[merged.length - 1];\n    if (!last || start > last[1]) merged.push([start, end]);\n    else last[1] = Math.max(last[1], end);\n  }\n  return merged;\n}",
    explanation:
      "Sorting by start ensures any overlapping interval is adjacent to the latest merged range, allowing a single linear merge pass.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-heaps-k-closest-points",
    practice_item_id: "prac-dsa-heaps-k-closest-points",
    correct_option_id: null,
    reference_solution:
      "function kClosest(points: number[][], k: number): number[][] {\n  const maxHeap: Array<[number, number[]]> = [];\n  for (const p of points) {\n    const dist = p[0] * p[0] + p[1] * p[1];\n    maxHeap.push([dist, p]);\n    maxHeap.sort((a, b) => a[0] - b[0]);\n    if (maxHeap.length > k) maxHeap.pop();\n  }\n  return maxHeap.map(([, p]) => p);\n}",
    explanation:
      "A bounded max-heap of size k avoids sorting all n points when k << n and avoids floating-point square roots by comparing squared distances.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-graphs-dijkstra-invariant",
    practice_item_id: "prac-dsa-graphs-dijkstra-invariant",
    correct_option_id: "a",
    reference_solution: null,
    explanation:
      "With only non-negative weights, any path extending an unvisited vertex cannot shrink below `dist[u]`. Negative edges invalidate that monotonicity.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-graphs-course-schedule-kahn",
    practice_item_id: "prac-dsa-graphs-course-schedule-kahn",
    correct_option_id: null,
    reference_solution:
      "function findOrder(numCourses: number, prerequisites: number[][]): number[] {\n  const adj: number[][] = Array.from({ length: numCourses }, () => []);\n  const indeg = new Array<number>(numCourses).fill(0);\n  for (const [course, prereq] of prerequisites) {\n    adj[prereq].push(course);\n    indeg[course] += 1;\n  }\n  const queue: number[] = [];\n  for (let i = 0; i < numCourses; i++) if (indeg[i] === 0) queue.push(i);\n  const order: number[] = [];\n  for (let head = 0; head < queue.length; head++) {\n    const u = queue[head];\n    order.push(u);\n    for (const v of adj[u]) {\n      indeg[v] -= 1;\n      if (indeg[v] === 0) queue.push(v);\n    }\n  }\n  return order.length === numCourses ? order : [];\n}",
    explanation:
      "Peeling zero-in-degree vertices yields a valid topological order iff all `numCourses` nodes are visited; fewer visited nodes prove a cycle exists.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-dp-non-adjacent-max-sum",
    practice_item_id: "prac-dsa-dp-non-adjacent-max-sum",
    correct_option_id: null,
    reference_solution:
      "function maxNonAdjacentSum(nums: number[]): number {\n  let prev2 = 0;\n  let prev1 = 0;\n  for (const n of nums) {\n    const next = Math.max(prev1, prev2 + n);\n    prev2 = prev1;\n    prev1 = next;\n  }\n  return prev1;\n}",
    explanation:
      "Each index either skips `nums[i]` (`prev1`) or takes it (`prev2 + nums[i]`), requiring only two rolling variables.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-dsa-dp-edit-distance",
    practice_item_id: "prac-dsa-dp-edit-distance",
    correct_option_id: null,
    reference_solution:
      "function minDistance(a: string, b: string): number {\n  const dp = Array.from({ length: a.length + 1 }, (_, i) =>\n    Array.from({ length: b.length + 1 }, (__, j) => (i === 0 ? j : j === 0 ? i : 0))\n  );\n  for (let i = 1; i <= a.length; i++) {\n    for (let j = 1; j <= b.length; j++) {\n      dp[i][j] = a[i - 1] === b[j - 1]\n        ? dp[i - 1][j - 1]\n        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);\n    }\n  }\n  return dp[a.length][b.length];\n}",
    explanation:
      "At mismatch, `dp[i-1][j]` corresponds to deletion, `dp[i][j-1]` to insertion, and `dp[i-1][j-1]` to replacement.",
    source: DSA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-os-mutex-vs-semaphore",
    practice_item_id: "prac-core-cs-os-mutex-vs-semaphore",
    correct_option_id: null,
    reference_solution:
      "A mutex is a locking mechanism with strict thread ownership: only the thread that acquires the lock may release it, enabling priority inheritance against priority inversion. A counting semaphore is a signaling counter without ownership—any thread or ISR may call `signal`/`post` to wake waiting threads and coordinate resource pools or producer-consumer slots.",
    explanation:
      "Ownership (mutex) protects critical sections and supports priority inheritance, whereas semaphores synchronize events and bounded resource counts across threads.",
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-os-thrashing-working-set",
    practice_item_id: "prac-core-cs-os-thrashing-working-set",
    correct_option_id: "a",
    reference_solution: null,
    explanation:
      "When active working sets exceed available RAM frames, processes continuously fault and evict each other's pages. Working-set admission control restores frame locality.",
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-dbms-bplus-tree-range",
    practice_item_id: "prac-core-cs-dbms-bplus-tree-range",
    correct_option_id: "a",
    reference_solution: null,
    explanation:
      "B+ trees preserve key ordering and chain leaf pages with sibling pointers, making range scans and `ORDER BY` efficient without extra sorting.",
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-dbms-bcnf-tradeoff",
    practice_item_id: "prac-core-cs-dbms-bcnf-tradeoff",
    correct_option_id: null,
    reference_solution:
      "BCNF requires that for every non-trivial functional dependency X -> Y, X must be a superkey (3NF relaxes this when Y is a prime attribute). Because splitting out a violating dependency can separate attributes that participate together in another dependency across two tables, BCNF is always lossless-join achievable but not always dependency-preserving.",
    explanation:
      "Unlike 3NF, BCNF forbids non-superkey determinants even for prime attributes, which can occasionally split a multi-attribute dependency across decomposed relations.",
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-cn-tls-handshake",
    practice_item_id: "prac-core-cs-cn-tls-handshake",
    correct_option_id: null,
    reference_solution:
      "During the TLS handshake, the client and server negotiate cipher suites, the server proves identity with a CA-signed X.509 certificate, and both sides derive a shared secret via ephemeral Diffie-Hellman (ECDHE) key exchange. Once derived, bulk application traffic switches to fast symmetric AEAD ciphers (e.g., AES-GCM or ChaCha20-Poly1305) because asymmetric operations are orders of magnitude slower per byte.",
    explanation:
      "Asymmetric crypto authenticates the server and negotiates an ephemeral session key; fast symmetric AEAD ciphers then encrypt and authenticate all stream data.",
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-cn-tcp-slow-start",
    practice_item_id: "prac-core-cs-cn-tcp-slow-start",
    correct_option_id: "a",
    reference_solution: null,
    explanation:
      "Slow start increments `cwnd` by 1 MSS per ACK (doubling per RTT) until `cwnd >= ssthresh`, after which congestion avoidance increases `cwnd` by roughly 1 MSS per RTT.",
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-oops-composition-vs-inheritance",
    practice_item_id: "prac-core-cs-oops-composition-vs-inheritance",
    correct_option_id: null,
    reference_solution:
      "Composition injects collaborators behind narrow interfaces (`has-a`), keeping dependencies explicit, swappable at runtime, and insulated from internal implementation changes. Deep inheritance (`is-a`) exposes parent internals to subclasses: for instance, a subclass `CountingSet` overriding `addAll()` can double-count if a parent `Set.addAll()` changes from direct insertion to calling `add()` internally (the fragile base-class problem).",
    explanation:
      "Composition relies solely on public contracts and allows runtime swapping, preventing internal base-class refactorings from silently breaking subclasses.",
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-core-cs-oops-lsp-violation",
    practice_item_id: "prac-core-cs-oops-lsp-violation",
    correct_option_id: "a",
    reference_solution: null,
    explanation:
      "LSP requires subtypes to honor every behavioral invariant promised by the base type; mutating `width` when `setHeight` is called violates `Rectangle`'s contract.",
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-percentages-weighted-avg",
    practice_item_id: "prac-aptitude-percentages-weighted-avg",
    correct_option_id: "b",
    reference_solution: null,
    explanation:
      "Total score = (40 * 72) + (60 * 82) = 2880 + 4920 = 7800. Dividing by 100 students gives 78.",
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-percentages-markup-discount",
    practice_item_id: "prac-aptitude-percentages-markup-discount",
    correct_option_id: "c",
    reference_solution: null,
    explanation:
      "With cost = 100, marked price = 150. After a 20% discount, selling price = 150 * 0.80 = 120, which is a 20% profit.",
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-speed-round-trip-avg",
    practice_item_id: "prac-aptitude-speed-round-trip-avg",
    correct_option_id: "b",
    reference_solution: null,
    explanation:
      "For equal distances at speeds v1 and v2, average speed = 2 * v1 * v2 / (v1 + v2) = (2 * 60 * 40) / 100 = 48 km/h.",
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-speed-relative-trains",
    practice_item_id: "prac-aptitude-speed-relative-trains",
    correct_option_id: "b",
    reference_solution: null,
    explanation:
      "Speeds are 72 km/h = 20 m/s and 36 km/h = 10 m/s, giving 30 m/s relative speed in opposite directions. Total distance = 180 + 240 = 420 m; time = 420 / 30 = 14 seconds.",
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-prob-committee-selection",
    practice_item_id: "prac-aptitude-prob-committee-selection",
    correct_option_id: "c",
    reference_solution: null,
    explanation:
      "Sum cases with 2, 3, or 4 designers: C(4,2)*C(5,2) + C(4,3)*C(5,1) + C(4,4)*C(5,0) = 6*10 + 4*5 + 1*1 = 60 + 20 + 1 = 81.",
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-prob-bayes-alert",
    practice_item_id: "prac-aptitude-prob-bayes-alert",
    correct_option_id: "b",
    reference_solution: null,
    explanation:
      "P(defect and alert) = 0.10 * 0.90 = 0.09; P(healthy and alert) = 0.90 * 0.10 = 0.09. By Bayes' rule, P(defect | alert) = 0.09 / (0.09 + 0.09) = 0.50.",
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-logic-number-series",
    practice_item_id: "prac-aptitude-logic-number-series",
    correct_option_id: "c",
    reference_solution: null,
    explanation:
      "Each step doubles the previous value and adds 1 (or adds consecutive powers of two: +4, +8, +16, +32, +64), giving 63 * 2 + 1 = 127.",
    source: PREPINSTA_SOURCE,
    license: OPEN_LICENSE,
  },
  {
    id: "prac-aptitude-logic-circular-seating",
    practice_item_id: "prac-aptitude-logic-circular-seating",
    correct_option_id: "c",
    reference_solution: null,
    explanation:
      "Placing A at 12 o'clock puts D at 6, B at 10 (A's right), and C at 4 (opposite B). Remaining seats are 2 and 8; since E is not adjacent to A, E sits at 8 (immediately to D's left) and F sits at 2.",
    source: PREPINSTA_SOURCE,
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
  const curatedCountsByTopic = new Map<string, number>();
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
    } else {
      if (item.diagnostic_order !== null) {
        throw new Error(
          `Non-diagnostic PracticeItem "${item.id}" must have diagnostic_order set to null.`
        );
      }
      if (item.status === "published" && parentModule.status !== "published") {
        throw new Error(
          `Published PracticeItem "${item.id}" cannot belong to archived TopicModule "${parentModule.id}".`
        );
      }
      if (item.status === "published" && item.archived_at === null) {
        curatedCountsByTopic.set(
          parentModule.id,
          (curatedCountsByTopic.get(parentModule.id) ?? 0) + 1
        );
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

  for (const mod of dataset.topicModules) {
    if (mod.status !== "published") {
      continue;
    }
    const curatedCount = curatedCountsByTopic.get(mod.id) ?? 0;
    if (curatedCount < MIN_CURATED_PRACTICE_ITEMS_PER_TOPIC) {
      throw new Error(
        `Published TopicModule "${mod.id}" must have at least ${MIN_CURATED_PRACTICE_ITEMS_PER_TOPIC} published non-diagnostic PracticeItems (got ${curatedCount}).`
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
