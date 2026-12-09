/**
 * Compares every dictionary in messages/ with English: missing keys (shown in
 * English until translated), unknown keys, non-text values and placeholder
 * mismatches. Exits with 1 when a dictionary has problems that would be
 * rejected. Run: npm run i18n:check
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { validateDictionary } from "../lib/i18n/validate.ts";

const dir = join(import.meta.dirname, "..", "messages");
const read = (file) => JSON.parse(readFileSync(join(dir, file), "utf8"));
const english = read("en.json");
let failed = false;

for (const file of readdirSync(dir).filter((name) => name.endsWith(".json") && name !== "en.json")) {
  const report = validateDictionary(english, read(file));
  const lines = [`${file}: ${report.translatedKeys}/${report.totalKeys} translated`];
  if (report.missingKeys.length) lines.push(`  missing (English shown): ${report.missingKeys.join(", ")}`);
  if (report.unknownKeys.length) lines.push(`  unknown keys: ${report.unknownKeys.join(", ")}`);
  for (const issue of report.issues) lines.push(`  ${issue.key}: ${issue.problem}${issue.expected ? ` (expected {${issue.expected.join("}, {")}})` : ""}`);
  process.stdout.write(`${lines.join("\n")}\n`);
  if (!report.valid) failed = true;
}
process.exitCode = failed ? 1 : 0;
