import { describe, expect, test } from "vitest";
import { computePersonalizedRoadmapOrder } from "@/modules/roadmap/prioritizer";
import type { TopicModule } from "@/modules/roadmap/types";
import { CANONICAL_TOPIC_MODULES } from "../../supabase/seed/canonical-content";

const CANONICAL_MODULES: TopicModule[] = CANONICAL_TOPIC_MODULES.map((m) => ({
  ...m,
  created_at: "2026-12-15T00:00:00Z",
  updated_at: "2026-12-15T00:00:00Z",
}));

describe("computePersonalizedRoadmapOrder", () => {
  test("default mode orders faang_big_tech as DSA > Core CS > Aptitude", () => {
    const result = computePersonalizedRoadmapOrder({
      targetTier: "faang_big_tech",
      modules: CANONICAL_MODULES,
    });

    expect(result.generationMode).toBe("default");
    expect(result.items).toHaveLength(19);
    expect(result.items.map((i) => i.position)).toEqual(
      Array.from({ length: 19 }, (_, idx) => idx + 1)
    );
    expect(
      result.items.every(
        (i) => i.priority_source === "default" && i.status === "available"
      )
    ).toBe(true);

    const byId = new Map(CANONICAL_MODULES.map((m) => [m.id, m]));
    const categories = result.items.map((i) => byId.get(i.topic_module_id)!.category);
    expect(categories.slice(0, 11).every((c) => c === "dsa")).toBe(true);
    expect(categories.slice(11, 15).every((c) => c === "core_cs")).toBe(true);
    expect(categories.slice(15, 19).every((c) => c === "aptitude")).toBe(true);

    expect(result.items[0]?.topic_module_id).toBe("dsa-basics-complexity");
    expect(result.items[10]?.topic_module_id).toBe("dsa-dynamic-programming");
    expect(result.items[11]?.topic_module_id).toBe("core-cs-os");
    expect(result.items[15]?.topic_module_id).toBe(
      "aptitude-percentages-ratios"
    );
  });

  test("default mode orders service_campus as Aptitude > Core CS > DSA", () => {
    const result = computePersonalizedRoadmapOrder({
      targetTier: "service_campus",
      modules: CANONICAL_MODULES,
    });

    expect(result.generationMode).toBe("default");
    expect(result.items).toHaveLength(19);

    const byId = new Map(CANONICAL_MODULES.map((m) => [m.id, m]));
    const categories = result.items.map((i) => byId.get(i.topic_module_id)!.category);
    expect(categories.slice(0, 4).every((c) => c === "aptitude")).toBe(true);
    expect(categories.slice(4, 8).every((c) => c === "core_cs")).toBe(true);
    expect(categories.slice(8, 19).every((c) => c === "dsa")).toBe(true);
  });

  test("default mode orders product_startups by interleaving DSA + Core CS ahead of Aptitude", () => {
    const result = computePersonalizedRoadmapOrder({
      targetTier: "product_startups",
      modules: CANONICAL_MODULES,
    });

    expect(result.generationMode).toBe("default");
    expect(result.items).toHaveLength(19);

    const byId = new Map(CANONICAL_MODULES.map((m) => [m.id, m]));
    const ids = result.items.map((i) => i.topic_module_id);
    const categories = ids.map((id) => byId.get(id)!.category);

    // All 15 DSA + Core CS topics appear ahead of all 4 Aptitude topics.
    expect(categories.slice(0, 15).every((c) => c !== "aptitude")).toBe(true);
    expect(categories.slice(15, 19).every((c) => c === "aptitude")).toBe(true);

    // Foundational DSA & Core CS modules appear together before advanced graphs & DP.
    expect(ids.indexOf("core-cs-os")).toBeLessThan(ids.indexOf("dsa-graphs"));
    expect(ids.indexOf("core-cs-dbms")).toBeLessThan(ids.indexOf("dsa-graphs"));
    expect(ids.indexOf("core-cs-oops")).toBeLessThan(
      ids.indexOf("dsa-dynamic-programming")
    );
    expect(ids.indexOf("dsa-basics-complexity")).toBe(0);
    expect(ids.indexOf("core-cs-os")).toBe(1);
  });

  test("self_rating mode orders beginner -> intermediate/unrated -> confident with tier tie-breaking and default priority_source for omitted/unknown categories", () => {
    const result = computePersonalizedRoadmapOrder({
      targetTier: "faang_big_tech",
      modules: CANONICAL_MODULES,
      skillProfileEntries: [
        { category: "dsa", level: "confident" },
        { category: "core_cs", level: "beginner" },
        // aptitude omitted to verify unrated falls into intermediate bucket (Bucket 1) with priority_source: "default"
      ],
    });

    expect(result.generationMode).toBe("self_rating");
    expect(result.items).toHaveLength(19);

    const byId = new Map(CANONICAL_MODULES.map((m) => [m.id, m]));
    const categories = result.items.map((i) => byId.get(i.topic_module_id)!.category);

    expect(categories.slice(0, 4).every((c) => c === "core_cs")).toBe(true);
    expect(categories.slice(4, 8).every((c) => c === "aptitude")).toBe(true);
    expect(categories.slice(8, 19).every((c) => c === "dsa")).toBe(true);

    expect(
      result.items.slice(0, 4).every((i) => i.priority_source === "self_rating")
    ).toBe(true);
    expect(
      result.items.slice(4, 8).every((i) => i.priority_source === "default")
    ).toBe(true);
    expect(
      result.items.slice(8, 19).every((i) => i.priority_source === "self_rating")
    ).toBe(true);

    // Unrecognized runtime level does not produce NaN and falls into Bucket 1 with priority_source: "default".
    const unknownLevel = computePersonalizedRoadmapOrder({
      targetTier: "faang_big_tech",
      modules: CANONICAL_MODULES,
      skillProfileEntries: [
        { category: "dsa", level: "expert" as never },
        { category: "core_cs", level: "beginner" },
        { category: "aptitude", level: "confident" },
      ],
    });
    expect(unknownLevel.generationMode).toBe("self_rating");
    const unknownCats = unknownLevel.items.map(
      (i) => byId.get(i.topic_module_id)!.category
    );
    expect(unknownCats.slice(0, 4).every((c) => c === "core_cs")).toBe(true);
    expect(unknownCats.slice(4, 15).every((c) => c === "dsa")).toBe(true);
    expect(unknownCats.slice(15, 19).every((c) => c === "aptitude")).toBe(true);
    expect(
      unknownLevel.items.slice(4, 15).every((i) => i.priority_source === "default")
    ).toBe(true);
  });

  test("diagnostic mode overrides self_rating and orders missed (lowest accuracy first) -> unattempted (default) -> passed (diagnostic)", () => {
    const result = computePersonalizedRoadmapOrder({
      targetTier: "faang_big_tech",
      modules: CANONICAL_MODULES,
      skillProfileEntries: [
        { category: "dsa", level: "confident" },
        { category: "core_cs", level: "beginner" },
        { category: "aptitude", level: "beginner" },
      ],
      diagnosticAttempts: [
        // 50% accuracy on dsa-arrays-hashing
        {
          topic_module_id: "dsa-arrays-hashing",
          is_correct: true,
          is_scored: true,
          source: "diagnostic",
        },
        {
          topic_module_id: "dsa-arrays-hashing",
          is_correct: false,
          is_scored: true,
          source: "diagnostic",
        },
        // 0% accuracy on dsa-graphs and core-cs-os
        {
          topic_module_id: "core-cs-os",
          is_correct: false,
          is_scored: true,
          source: "diagnostic",
        },
        {
          topic_module_id: "dsa-graphs",
          is_correct: false,
          is_scored: true,
          source: "diagnostic",
        },
        // 100% accuracy on dsa-basics-complexity and aptitude-percentages-ratios
        {
          topic_module_id: "dsa-basics-complexity",
          is_correct: true,
          is_scored: true,
          source: "diagnostic",
        },
        {
          topic_module_id: "aptitude-percentages-ratios",
          is_correct: true,
          is_scored: true,
          source: "diagnostic",
        },
      ],
    });

    expect(result.generationMode).toBe("diagnostic");
    expect(result.items).toHaveLength(19);

    // Bucket 0 (missed): 0% accuracy sorted by faang tier weight (dsa-graphs before core-cs-os), then 50% accuracy (dsa-arrays-hashing).
    expect(result.items.slice(0, 3)).toEqual([
      {
        topic_module_id: "dsa-graphs",
        position: 1,
        priority_source: "diagnostic",
        status: "available",
      },
      {
        topic_module_id: "core-cs-os",
        position: 2,
        priority_source: "diagnostic",
        status: "available",
      },
      {
        topic_module_id: "dsa-arrays-hashing",
        position: 3,
        priority_source: "diagnostic",
        status: "available",
      },
    ]);

    // Bucket 1 (14 unattempted topics) should all have priority_source: "default".
    const bucket1 = result.items.slice(3, 17);
    expect(bucket1).toHaveLength(14);
    expect(bucket1.every((i) => i.priority_source === "default")).toBe(true);

    // Bucket 2 (2 passed topics) at positions 18-19, sorted by faang tier weight (dsa before aptitude).
    expect(result.items.slice(17, 19)).toEqual([
      {
        topic_module_id: "dsa-basics-complexity",
        position: 18,
        priority_source: "diagnostic",
        status: "available",
      },
      {
        topic_module_id: "aptitude-percentages-ratios",
        position: 19,
        priority_source: "diagnostic",
        status: "available",
      },
    ]);
  });

  test("filters archived modules and produces deterministic order across repeated invocations", () => {
    const withArchived: TopicModule[] = [
      ...CANONICAL_MODULES,
      {
        ...CANONICAL_MODULES[0],
        id: "dsa-archived-topic",
        status: "archived",
        archived_at: "2026-12-15T01:00:00Z",
      },
    ];

    const first = computePersonalizedRoadmapOrder({
      targetTier: "product_startups",
      modules: withArchived,
    });
    const second = computePersonalizedRoadmapOrder({
      targetTier: "product_startups",
      modules: [...withArchived].reverse(),
    });

    expect(first.items).toHaveLength(19);
    expect(
      first.items.some((i) => i.topic_module_id === "dsa-archived-topic")
    ).toBe(false);
    expect(first).toEqual(second);
  });

  test("ignores unscored, non-diagnostic, and unpublished/archived attempts before selecting diagnostic mode", () => {
    const result = computePersonalizedRoadmapOrder({
      targetTier: "faang_big_tech",
      modules: CANONICAL_MODULES,
      skillProfileEntries: [{ category: "core_cs", level: "beginner" }],
      diagnosticAttempts: [
        {
          topic_module_id: "dsa-arrays-hashing",
          is_correct: false,
          is_scored: false,
          source: "diagnostic",
        },
        {
          topic_module_id: "dsa-graphs",
          is_correct: false,
          is_scored: true,
          source: "practice",
        },
        {
          topic_module_id: "dsa-archived-topic",
          is_correct: false,
          is_scored: true,
          source: "diagnostic",
        },
      ],
    });

    expect(result.generationMode).toBe("self_rating");

    const fallbackDefault = computePersonalizedRoadmapOrder({
      targetTier: "service_campus",
      modules: CANONICAL_MODULES,
      diagnosticAttempts: [
        {
          topic_module_id: "unknown-topic",
          is_correct: false,
          is_scored: true,
          source: "diagnostic",
        },
      ],
    });

    expect(fallbackDefault.generationMode).toBe("default");
  });
});
