import fs from "node:fs";
import path from "node:path";

export function loadLocalEnvFile(cwd = process.cwd()): void {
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

export function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Missing required environment variable ${name}. Fill .env.local before running integration or E2E tests.`
    );
  }
  return value;
}

export function buildTaggedTestEmail(tag: string): string {
  const inbox = requireEnv("E2E_INBOX");
  const atIndex = inbox.indexOf("@");
  if (atIndex <= 0 || atIndex === inbox.length - 1) {
    throw new Error(`E2E_INBOX must be a valid email address, got "${inbox}".`);
  }
  const local = inbox.slice(0, atIndex).split("+")[0];
  const domain = inbox.slice(atIndex + 1);
  const safeTag = tag.toLowerCase().replace(/[^a-z0-9-]/g, "-");
  return `${local}+prepflow-test-${safeTag}@${domain}`;
}
