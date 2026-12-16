import { ESLint } from "eslint";
import { describe, expect, test } from "vitest";

describe("ESLint restricted-imports rule for admin.ts", () => {
  const eslint = new ESLint();

  test(
    "fails when a file outside the approved list imports admin.ts",
    async () => {
      const results = await eslint.lintText(
        `import { createAdminClient } from "@/lib/supabase/admin";\nexport const x = createAdminClient;\n`,
        { filePath: "src/app/disallowed-example.ts" }
      );

      const messages = results.flatMap((r) => r.messages);
      expect(messages.some((m) => m.ruleId === "no-restricted-imports")).toBe(
        true
      );
    },
    30_000
  );

  test(
    "allows approved audit/scoring/deletion/seed files to import admin.ts",
    async () => {
      const results = await eslint.lintText(
        `import { createAdminClient } from "@/lib/supabase/admin";\nexport const x = createAdminClient;\n`,
        { filePath: "src/modules/onboarding/audit.ts" }
      );

      const messages = results.flatMap((r) => r.messages);
      expect(messages.some((m) => m.ruleId === "no-restricted-imports")).toBe(
        false
      );
    },
    30_000
  );

  test(
    "fails when telemetry.ts, roadmap, or practice imports admin.ts",
    async () => {
      for (const filePath of [
        "src/modules/onboarding/telemetry.ts",
        "src/modules/roadmap/queries.ts",
        "src/modules/practice/queries.ts",
      ]) {
        const results = await eslint.lintText(
          `import { createAdminClient } from "@/lib/supabase/admin";\nexport const x = createAdminClient;\n`,
          { filePath }
        );

        const messages = results.flatMap((r) => r.messages);
        expect(
          messages.some((m) => m.ruleId === "no-restricted-imports")
        ).toBe(true);
      }
    },
    30_000
  );
});
