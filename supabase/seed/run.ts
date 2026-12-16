import fs from "node:fs";
import path from "node:path";
import { seedCanonicalContent } from "./canonical-content.ts";

function loadLocalEnvIfPresent(cwd = process.cwd()): void {
  const envPath = path.join(cwd, ".env.local");
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env) || !process.env[key]) {
      process.env[key] = value;
    }
  }
}

async function main(): Promise<void> {
  loadLocalEnvIfPresent();
  const result = await seedCanonicalContent();
  console.log(
    `Seeded ${result.topicModulesCount} topic_modules, ${result.practiceItemsCount} practice_items (${result.diagnosticItemCount} diagnostic, ${result.diagnosticDurationSeconds}s total), and ${result.answerKeysCount} answer keys.`
  );
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Canonical seed failed: ${message}`);
  process.exitCode = 1;
});
