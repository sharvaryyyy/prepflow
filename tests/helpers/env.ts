import fs from "node:fs";
import path from "node:path";

function stripUnquotedComment(rawValue: string): string {
  const commentMatch = /\s+#/.exec(rawValue);
  return commentMatch ? rawValue.slice(0, commentMatch.index).trim() : rawValue;
}

function parseEnvValue(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const quoteChar = trimmed[0];
  if (quoteChar === '"' || quoteChar === "'") {
    const closingIndex = trimmed.indexOf(quoteChar, 1);
    if (closingIndex > 0) {
      return trimmed.slice(1, closingIndex);
    }
  }

  return stripUnquotedComment(trimmed);
}

export function loadLocalEnvFile(cwd = process.cwd()): void {
  const envPath = path.join(cwd, ".env.local");
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("export ")) {
      line = line.slice("export ".length).trimStart();
    }

    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;

    const key = line.slice(0, eqIndex).trim();
    if (!key) continue;
    const value = parseEnvValue(line.slice(eqIndex + 1));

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
  const parts = inbox.split("@");
  if (parts.length !== 2 || /\s/.test(inbox)) {
    throw new Error(`E2E_INBOX must be a valid email address, got "${inbox}".`);
  }
  const [rawLocal, domain] = parts;
  const local = rawLocal.split("+")[0];
  if (!local || !domain) {
    throw new Error(`E2E_INBOX must be a valid email address, got "${inbox}".`);
  }
  const safeTag = tag.toLowerCase().replace(/[^a-z0-9-]/g, "-");
  return `${local}+prepflow-test-${safeTag}@${domain}`;
}
