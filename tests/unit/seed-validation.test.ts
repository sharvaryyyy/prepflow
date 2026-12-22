import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, test, vi } from "vitest";
import {
  CANONICAL_ANSWER_KEYS,
  CANONICAL_PRACTICE_ITEMS,
  CANONICAL_SEED_DATASET,
  CANONICAL_TOPIC_MODULES,
  MAX_DIAGNOSTIC_DURATION_SECONDS,
  MIN_DIAGNOSTIC_ITEM_COUNT,
  seedCanonicalContent,
  validateCanonicalSeedDataset,
  type CanonicalSeedDataset,
} from "../../supabase/seed/canonical-content";

function cloneDataset(): {
  topicModules: Array<(typeof CANONICAL_TOPIC_MODULES)[number]>;
  practiceItems: Array<(typeof CANONICAL_PRACTICE_ITEMS)[number]>;
  answerKeys: Array<(typeof CANONICAL_ANSWER_KEYS)[number]>;
} {
  return structuredClone({
    topicModules: [...CANONICAL_TOPIC_MODULES],
    practiceItems: [...CANONICAL_PRACTICE_ITEMS],
    answerKeys: [...CANONICAL_ANSWER_KEYS],
  });
}

describe("canonical seed dataset & validation", () => {
  test("canonical dataset satisfies provenance, taxonomy coverage, and <= 10-minute diagnostic invariants", () => {
    const summary = validateCanonicalSeedDataset(CANONICAL_SEED_DATASET);

    expect(summary.diagnosticItemCount).toBeGreaterThanOrEqual(
      MIN_DIAGNOSTIC_ITEM_COUNT
    );
    expect(summary.diagnosticDurationSeconds).toBeLessThanOrEqual(
      MAX_DIAGNOSTIC_DURATION_SECONDS
    );

    const moduleById = new Map(
      CANONICAL_TOPIC_MODULES.map((mod) => [mod.id, mod])
    );
    const diagnosticItems = CANONICAL_PRACTICE_ITEMS.filter(
      (item) => item.is_diagnostic && item.status === "published"
    );

    const categories = new Set(
      diagnosticItems.map((item) => moduleById.get(item.topic_module_id)?.category)
    );
    expect(categories).toEqual(new Set(["dsa", "core_cs", "aptitude"]));

    const difficulties = new Set(diagnosticItems.map((item) => item.difficulty));
    expect(difficulties).toEqual(new Set(["easy", "medium", "hard"]));

    for (const item of diagnosticItems) {
      expect(item.format).toBe("mcq");
      expect(item.source.trim().length).toBeGreaterThan(0);
      expect(item.license.trim().length).toBeGreaterThan(0);
    }

    for (const key of CANONICAL_ANSWER_KEYS) {
      expect(key.source.trim().length).toBeGreaterThan(0);
      expect(key.license.trim().length).toBeGreaterThan(0);
    }

    expect(CANONICAL_TOPIC_MODULES).toHaveLength(19);
    expect(CANONICAL_PRACTICE_ITEMS).toHaveLength(47);
    expect(CANONICAL_ANSWER_KEYS).toHaveLength(47);

    const curatedItems = CANONICAL_PRACTICE_ITEMS.filter(
      (item) => !item.is_diagnostic && item.status === "published"
    );
    expect(curatedItems).toHaveLength(38);
    expect(new Set(curatedItems.map((i) => i.format))).toEqual(
      new Set(["coding", "concept", "mcq"])
    );
    expect(new Set(curatedItems.map((i) => i.difficulty))).toEqual(
      new Set(["easy", "medium", "hard"])
    );

    const curatedPerTopic = new Map<string, number>();
    for (const item of curatedItems) {
      expect(item.diagnostic_order).toBeNull();
      curatedPerTopic.set(
        item.topic_module_id,
        (curatedPerTopic.get(item.topic_module_id) ?? 0) + 1
      );
    }
    for (const mod of CANONICAL_TOPIC_MODULES) {
      expect(curatedPerTopic.get(mod.id)).toBeGreaterThanOrEqual(2);
    }
  });

  test("rejects published topics with fewer than 2 curated non-diagnostic items or non-diagnostic items with diagnostic_order", () => {
    const missingSecondCurated = cloneDataset();
    const removedItem = missingSecondCurated.practiceItems.find(
      (item) => !item.is_diagnostic && item.topic_module_id === "dsa-arrays-hashing"
    )!;
    missingSecondCurated.practiceItems = missingSecondCurated.practiceItems.filter(
      (item) => item.id !== removedItem.id
    );
    missingSecondCurated.answerKeys = missingSecondCurated.answerKeys.filter(
      (key) => key.practice_item_id !== removedItem.id
    );
    expect(() => validateCanonicalSeedDataset(missingSecondCurated)).toThrow(
      /at least 2 published non-diagnostic/i
    );

    const nonDiagWithOrder = cloneDataset();
    const firstCuratedIndex = nonDiagWithOrder.practiceItems.findIndex(
      (item) => !item.is_diagnostic
    );
    nonDiagWithOrder.practiceItems[firstCuratedIndex] = {
      ...nonDiagWithOrder.practiceItems[firstCuratedIndex]!,
      diagnostic_order: 99,
    };
    expect(() => validateCanonicalSeedDataset(nonDiagWithOrder)).toThrow(
      /diagnostic_order set to null/i
    );
  });

  test("rejects blank source or license on topic_modules, practice_items, and answer keys", () => {
    const missingModuleSource = cloneDataset();
    missingModuleSource.topicModules[0] = {
      ...missingModuleSource.topicModules[0]!,
      source: "   ",
    };
    expect(() => validateCanonicalSeedDataset(missingModuleSource)).toThrow(
      /source/i
    );

    const missingModuleLicense = cloneDataset();
    missingModuleLicense.topicModules[0] = {
      ...missingModuleLicense.topicModules[0]!,
      license: "",
    };
    expect(() => validateCanonicalSeedDataset(missingModuleLicense)).toThrow(
      /license/i
    );

    const missingItemSource = cloneDataset();
    missingItemSource.practiceItems[0] = {
      ...missingItemSource.practiceItems[0]!,
      source: "",
    };
    expect(() => validateCanonicalSeedDataset(missingItemSource)).toThrow(
      /source/i
    );

    const missingKeyLicense = cloneDataset();
    missingKeyLicense.answerKeys[0] = {
      ...missingKeyLicense.answerKeys[0]!,
      license: "   ",
    };
    expect(() => validateCanonicalSeedDataset(missingKeyLicense)).toThrow(
      /license/i
    );
  });

  test("rejects unknown topic_module_id, invalid difficulty/format/category, and inconsistent archived_at", () => {
    const badModuleTag = cloneDataset();
    badModuleTag.practiceItems[0] = {
      ...badModuleTag.practiceItems[0]!,
      topic_module_id: "nonexistent-module",
    };
    expect(() => validateCanonicalSeedDataset(badModuleTag)).toThrow(
      /unknown topic_module_id/i
    );

    const badDifficulty = cloneDataset();
    badDifficulty.practiceItems[0] = {
      ...badDifficulty.practiceItems[0]!,
      difficulty: "extreme" as never,
    };
    expect(() => validateCanonicalSeedDataset(badDifficulty)).toThrow(
      /invalid difficulty/i
    );

    const badFormat = cloneDataset();
    badFormat.practiceItems[0] = {
      ...badFormat.practiceItems[0]!,
      format: "essay" as never,
    };
    expect(() => validateCanonicalSeedDataset(badFormat)).toThrow(
      /invalid format/i
    );

    const badCategory = cloneDataset();
    badCategory.topicModules[0] = {
      ...badCategory.topicModules[0]!,
      category: "system_design" as never,
    };
    expect(() => validateCanonicalSeedDataset(badCategory)).toThrow(
      /invalid category/i
    );

    const badArchivedState = cloneDataset();
    badArchivedState.topicModules[0] = {
      ...badArchivedState.topicModules[0]!,
      status: "archived",
      archived_at: null,
    };
    expect(() => validateCanonicalSeedDataset(badArchivedState)).toThrow(
      /archived without a valid archived_at/i
    );
  });

  test("rejects diagnostic sets exceeding 10 minutes, having < 5 items, or missing category/difficulty coverage", () => {
    const tooLong = cloneDataset();
    tooLong.practiceItems[0] = {
      ...tooLong.practiceItems[0]!,
      estimated_seconds: 500,
    };
    expect(() => validateCanonicalSeedDataset(tooLong)).toThrow(/10 minutes/i);

    const tooFew = cloneDataset();
    tooFew.practiceItems = tooFew.practiceItems.slice(0, 4);
    tooFew.answerKeys = tooFew.answerKeys.slice(0, 4);
    expect(() => validateCanonicalSeedDataset(tooFew)).toThrow(/at least 5/i);

    const missingDifficulty = cloneDataset();
    missingDifficulty.practiceItems = missingDifficulty.practiceItems.map((item) =>
      item.difficulty === "hard" ? { ...item, difficulty: "medium" } : item
    );
    expect(() => validateCanonicalSeedDataset(missingDifficulty)).toThrow(
      /difficulty "hard"/i
    );

    const missingCategory = cloneDataset();
    missingCategory.practiceItems = missingCategory.practiceItems.filter(
      (item) => !item.topic_module_id.startsWith("aptitude-")
    );
    const keptIds = new Set(missingCategory.practiceItems.map((i) => i.id));
    missingCategory.answerKeys = missingCategory.answerKeys.filter((k) =>
      keptIds.has(k.practice_item_id)
    );
    expect(() => validateCanonicalSeedDataset(missingCategory)).toThrow(
      /category "aptitude"/i
    );
  });

  test("rejects missing answer key or non-matching correct_option_id", () => {
    const missingKey = cloneDataset();
    missingKey.answerKeys = missingKey.answerKeys.slice(1);
    expect(() => validateCanonicalSeedDataset(missingKey)).toThrow(
      /missing a practice_item_answer_keys row/i
    );

    const badOption = cloneDataset();
    badOption.answerKeys[0] = {
      ...badOption.answerKeys[0]!,
      correct_option_id: "z",
    };
    expect(() => validateCanonicalSeedDataset(badOption)).toThrow(
      /does not match any option/i
    );
  });

  test("seedCanonicalContent upserts idempotently by id in dependency order and aborts before DB writes on invalid data", async () => {
    const store: Record<string, Map<string, Record<string, unknown>>> = {
      topic_modules: new Map(),
      practice_items: new Map(),
      practice_item_answer_keys: new Map(),
    };
    const callOrder: string[] = [];

    const mockUpsert = vi.fn(
      async (
        table: string,
        rows: Array<Record<string, unknown>>,
        options: { onConflict?: string }
      ) => {
        callOrder.push(`${table}:${options.onConflict}`);
        const bucket = store[table]!;
        for (const row of rows) {
          bucket.set(String(row.id), row);
        }
        return { error: null };
      }
    );

    const mockClient = {
      from: (table: string) => ({
        upsert: (
          rows: Array<Record<string, unknown>>,
          options: { onConflict?: string }
        ) => mockUpsert(table, rows, options),
      }),
    } as unknown as SupabaseClient;

    const first = await seedCanonicalContent({ client: mockClient });
    const second = await seedCanonicalContent({ client: mockClient });

    expect(callOrder).toEqual([
      "topic_modules:id",
      "practice_items:id",
      "practice_item_answer_keys:practice_item_id",
      "topic_modules:id",
      "practice_items:id",
      "practice_item_answer_keys:practice_item_id",
    ]);
    expect(first).toEqual(second);
    expect(store.topic_modules.size).toBe(CANONICAL_TOPIC_MODULES.length);
    expect(store.practice_items.size).toBe(CANONICAL_PRACTICE_ITEMS.length);
    expect(store.practice_item_answer_keys.size).toBe(
      CANONICAL_ANSWER_KEYS.length
    );

    const invalidDataset: CanonicalSeedDataset = {
      ...cloneDataset(),
      topicModules: [
        {
          ...CANONICAL_TOPIC_MODULES[0]!,
          source: "",
        },
        ...CANONICAL_TOPIC_MODULES.slice(1),
      ],
    };

    mockUpsert.mockClear();
    await expect(
      seedCanonicalContent({ client: mockClient, dataset: invalidDataset })
    ).rejects.toThrow(/source/i);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  test("validates structural array guards, archived_at date validity, description, options, diagnostic_order, and non-MCQ keys", () => {
    expect(() =>
      validateCanonicalSeedDataset({
        ...cloneDataset(),
        topicModules: "not-an-array" as never,
      })
    ).toThrow(/topicModules/i);

    expect(() =>
      validateCanonicalSeedDataset({
        ...cloneDataset(),
        practiceItems: "not-an-array" as never,
      })
    ).toThrow(/practiceItems/i);

    expect(() =>
      validateCanonicalSeedDataset({
        ...cloneDataset(),
        answerKeys: "not-an-array" as never,
      })
    ).toThrow(/answerKeys/i);

    const invalidDate = cloneDataset();
    invalidDate.topicModules[0] = {
      ...invalidDate.topicModules[0]!,
      status: "archived",
      archived_at: "not-a-valid-date",
    };
    expect(() => validateCanonicalSeedDataset(invalidDate)).toThrow(
      /archived_at/i
    );

    const badDescription = cloneDataset();
    badDescription.topicModules[0] = {
      ...badDescription.topicModules[0]!,
      description: 123 as never,
    };
    expect(() => validateCanonicalSeedDataset(badDescription)).toThrow(
      /description/i
    );

    const nullMcqOption = cloneDataset();
    nullMcqOption.practiceItems[0] = {
      ...nullMcqOption.practiceItems[0]!,
      options: [null as never, { id: "b", text: "Valid" }],
    };
    expect(() => validateCanonicalSeedDataset(nullMcqOption)).toThrow(
      /invalid option/i
    );

    const badNonMcqOptions = cloneDataset();
    badNonMcqOptions.practiceItems.push({
      ...badNonMcqOptions.practiceItems[0]!,
      id: "coding-two-sum-sample",
      format: "coding",
      is_diagnostic: false,
      diagnostic_order: null,
      options: { bad: true } as never,
    });
    badNonMcqOptions.answerKeys.push({
      id: "coding-two-sum-sample",
      practice_item_id: "coding-two-sum-sample",
      correct_option_id: null,
      reference_solution: "function solve() {}",
      explanation: "Hash map lookup.",
      source: "PrepFlow Original",
      license: "CC-BY-4.0",
    });
    expect(() => validateCanonicalSeedDataset(badNonMcqOptions)).toThrow(
      /options must be null or an array/i
    );

    const badNonDiagOrder = cloneDataset();
    badNonDiagOrder.practiceItems.push({
      ...badNonDiagOrder.practiceItems[0]!,
      id: "concept-non-diag-bad-order",
      format: "concept",
      is_diagnostic: false,
      diagnostic_order: 0,
      options: null,
    });
    badNonDiagOrder.answerKeys.push({
      id: "concept-non-diag-bad-order",
      practice_item_id: "concept-non-diag-bad-order",
      correct_option_id: null,
      reference_solution: "Concept summary.",
      explanation: "Explanation.",
      source: "PrepFlow Original",
      license: "CC-BY-4.0",
    });
    expect(() => validateCanonicalSeedDataset(badNonDiagOrder)).toThrow(
      /diagnostic_order/i
    );

    const blankOptionalField = cloneDataset();
    blankOptionalField.answerKeys[0] = {
      ...blankOptionalField.answerKeys[0]!,
      reference_solution: "   ",
    };
    expect(() => validateCanonicalSeedDataset(blankOptionalField)).toThrow(
      /reference_solution must be null or non-empty/i
    );

    const nonMcqMissingSolution = cloneDataset();
    nonMcqMissingSolution.practiceItems.push({
      ...nonMcqMissingSolution.practiceItems[0]!,
      id: "coding-missing-solution",
      format: "coding",
      is_diagnostic: false,
      diagnostic_order: null,
      options: null,
    });
    nonMcqMissingSolution.answerKeys.push({
      id: "coding-missing-solution",
      practice_item_id: "coding-missing-solution",
      correct_option_id: "a",
      reference_solution: null,
      explanation: "Explanation.",
      source: "PrepFlow Original",
      license: "CC-BY-4.0",
    });
    expect(() => validateCanonicalSeedDataset(nonMcqMissingSolution)).toThrow(
      /correct_option_id to null/i
    );

    const nonMcqNullSolution = cloneDataset();
    nonMcqNullSolution.practiceItems.push({
      ...nonMcqNullSolution.practiceItems[0]!,
      id: "coding-null-solution",
      format: "coding",
      is_diagnostic: false,
      diagnostic_order: null,
      options: null,
    });
    nonMcqNullSolution.answerKeys.push({
      id: "coding-null-solution",
      practice_item_id: "coding-null-solution",
      correct_option_id: null,
      reference_solution: null,
      explanation: "Explanation.",
      source: "PrepFlow Original",
      license: "CC-BY-4.0",
    });
    expect(() => validateCanonicalSeedDataset(nonMcqNullSolution)).toThrow(
      /correct_option_id or reference_solution/i
    );

    // Archived diagnostic items may share diagnostic_order with an active published diagnostic item.
    const archivedSharesOrder = cloneDataset();
    archivedSharesOrder.practiceItems.push({
      ...archivedSharesOrder.practiceItems[0]!,
      id: "diag-archived-duplicate-order",
      diagnostic_order: 1,
      status: "archived",
      archived_at: "2026-12-15T00:00:00Z",
    });
    archivedSharesOrder.answerKeys.push({
      ...archivedSharesOrder.answerKeys[0]!,
      id: "diag-archived-duplicate-order",
      practice_item_id: "diag-archived-duplicate-order",
    });
    expect(() =>
      validateCanonicalSeedDataset(archivedSharesOrder)
    ).not.toThrow();

    // Two published diagnostic items sharing diagnostic_order still fail.
    const publishedDuplicateOrder = cloneDataset();
    publishedDuplicateOrder.practiceItems[1] = {
      ...publishedDuplicateOrder.practiceItems[1]!,
      diagnostic_order: 1,
    };
    expect(() =>
      validateCanonicalSeedDataset(publishedDuplicateOrder)
    ).toThrow(/Duplicate diagnostic_order 1/i);

    const orphanedCuratedItem = cloneDataset();
    orphanedCuratedItem.topicModules[0] = {
      ...orphanedCuratedItem.topicModules[0]!,
      status: "archived",
      archived_at: "2026-12-15T00:00:00Z",
    };
    const firstNonDiagIdx = orphanedCuratedItem.practiceItems.findIndex(
      (i) => !i.is_diagnostic && i.topic_module_id === orphanedCuratedItem.topicModules[0]!.id
    );
    expect(firstNonDiagIdx).toBeGreaterThanOrEqual(0);
    expect(() =>
      validateCanonicalSeedDataset(orphanedCuratedItem)
    ).toThrow(/cannot belong to archived TopicModule/i);
  });

  test("runs supabase/seed/run.ts directly on Node, parses .env.local, and exits non-zero on missing or invalid credentials", () => {
    const runnerPath = path.resolve(process.cwd(), "supabase/seed/run.ts");
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "prepflow-seed-cli-"));

    try {
      const baseEnv: NodeJS.ProcessEnv = {
        NODE_ENV: process.env.NODE_ENV ?? "test",
        PATH: process.env.PATH,
        SYSTEMROOT: process.env.SYSTEMROOT,
        SystemRoot: process.env.SystemRoot,
      };

      const missingEnvRun = spawnSync(process.execPath, [runnerPath], {
        cwd: tempDir,
        env: baseEnv,
        encoding: "utf8",
      });
      expect(missingEnvRun.status).toBe(1);
      expect(missingEnvRun.stderr).toContain(
        "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY"
      );

      fs.writeFileSync(
        path.join(tempDir, ".env.local"),
        'NEXT_PUBLIC_SUPABASE_URL="not-a-valid-url"\nSUPABASE_SERVICE_ROLE_KEY=\'test-service-key\'\n',
        "utf8"
      );

      const invalidUrlRun = spawnSync(process.execPath, [runnerPath], {
        cwd: tempDir,
        env: baseEnv,
        encoding: "utf8",
      });
      expect(invalidUrlRun.status).toBe(1);
      expect(invalidUrlRun.stderr).not.toContain(
        "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY"
      );
      expect(invalidUrlRun.stderr).toContain("Canonical seed failed:");
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
