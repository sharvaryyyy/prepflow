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
    15_000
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
    15_000
  );

  test(
    "fails when telemetry.ts imports admin.ts",
    async () => {
      const results = await eslint.lintText(
        `import { createAdminClient } from "@/lib/supabase/admin";\nexport const x = createAdminClient;\n`,
        { filePath: "src/modules/onboarding/telemetry.ts" }
      );

      const messages = results.flatMap((r) => r.messages);
      expect(messages.some((m) => m.ruleId === "no-restricted-imports")).toBe(
        true
      );
    },
    15_000
  );
});
