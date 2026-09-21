/**
 * Detect Hardcoded Strings Script
 *
 * Scans all .tsx and .jsx files under features/ and app/ and reports
 * string literals that appear to be user-visible UI text not yet wrapped
 * in a translation call.
 *
 * Usage:
 *   bun run scripts/detect-hardcoded-strings.ts
 *
 * Output:
 *   - Prints findings to stdout in the format: <file>:<line>: "<string>"
 *   - Writes the same report to scripts/hardcoded-strings-report.txt
 *   - Exits with code 0 regardless of findings (not a CI blocker)
 *
 * This is a one-time developer audit tool. Do NOT wire it into CI or
 * pre-commit hooks (deferred post-launch per spec).
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** A single detected potential hardcoded UI string. */
type Finding = {
  filePath: string;
  lineNum: number;
  value: string;
};

/**
 * JSX/HTML prop names whose string values are never user-visible UI text.
 * String values assigned to these props are always excluded from findings.
 */
const EXCLUDED_PROP_NAMES = new Set([
  'className',
  'class',
  'style',
  'type',
  'href',
  'src',
  'srcSet',
  'srcset',
  'rel',
  'target',
  'method',
  'action',
  'id',
  'key',
  'ref',
  'role',
  'tabIndex',
  'tabindex',
  'variant',
  'size',
  'align',
  'direction',
  'intent',
  'color',
  'as',
  'asChild',
  'name',
  'defaultValue',
  'defaultChecked',
  'download',
  'lang',
  'dir',
  'charset',
  'crossOrigin',
  'fill',
  'stroke',
  'viewBox',
  'xmlns',
  'autoComplete',
  'autoFocus',
  'autoPlay',
  'htmlFor',
  'scope',
  'accept',
  'pattern',
  'min',
  'max',
  'step',
  'multiple',
  'readOnly',
  'disabled',
  'required',
  'checked',
]);

/**
 * TypeScript primitive type name literals used in typeof checks and similar
 * runtime guard patterns — these are code tokens, not user-visible text.
 */
const TS_TYPE_LITERALS = new Set([
  'string',
  'number',
  'boolean',
  'object',
  'function',
  'undefined',
  'symbol',
  'bigint',
]);

/**
 * Returns true if the given JSX/HTML prop name should cause its string value
 * to be excluded from findings.
 *
 * Exported for unit testing.
 */
export function isExcludedProp(propName: string): boolean {
  if (EXCLUDED_PROP_NAMES.has(propName)) return true;
  // All data-* and aria-* attributes hold machine identifiers or ARIA roles, not UI text.
  if (propName.startsWith('data-') || propName.startsWith('aria-')) return true;
  return false;
}

/**
 * Returns true if the string value should be excluded from findings based on
 * its content alone (URL/path patterns, CSS class lists, no letter characters, etc.).
 *
 * Exported for unit testing.
 */
export function isExcludedValue(value: string): boolean {
  // URL or module-path-like values are not UI text
  if (/^(https?:\/\/|\/[\w/]|\.\/|\.\.\/|@\/)/.test(value)) return true;
  // Strings with no letters are purely numeric or symbolic — not user-facing text
  if (!/[a-zA-ZáéíóúñüÁÉÍÓÚÑÜ]/.test(value)) return true;
  // TypeScript primitive type name literals used in typeof/instanceof checks
  if (TS_TYPE_LITERALS.has(value)) return true;
  // Single-token strings that match CSS class / code-identifier patterns
  // (all lowercase-hyphen, no spaces) — e.g. "rotate-180", "pointer-events-none"
  if (!value.includes(' ') && /^[a-z][a-z0-9-:[\]/!]*$/.test(value) && value.includes('-')) {
    return true;
  }
  // Multi-token strings where all tokens match Tailwind CSS class patterns are not UI text
  if (looksLikeCssClassList(value)) return true;
  return false;
}

/**
 * Heuristic to distinguish CSS class lists (e.g., "flex items-center text-sm")
 * from natural-language strings (e.g., "Guardar cambios").
 *
 * Returns true when every space-separated token matches the lowercase-hyphen
 * pattern of Tailwind/utility CSS classes AND at least one token contains a hyphen.
 */
function looksLikeCssClassList(value: string): boolean {
  const tokens = value.trim().split(/\s+/);
  if (tokens.length < 2) return false;
  const allCssLike = tokens.every(t => /^[a-z][a-z0-9-:[\]/!.]*$/.test(t));
  const hasHyphenToken = tokens.some(t => t.includes('-'));
  return allCssLike && hasHyphenToken;
}

/**
 * Returns true if the given source line should be skipped entirely.
 *
 * Skips: ES module import statements, require() calls, React/Next.js
 * directive lines ("use client", "use server"), and comment lines.
 *
 * Exported for unit testing.
 */
export function shouldSkipLine(line: string): boolean {
  // Import/require statements — string values are module specifiers, not UI text
  if (
    /^\s*import\b/.test(line) ||
    /\bfrom\s+['"]/.test(line) ||
    /\brequire\s*\(/.test(line)
  ) {
    return true;
  }
  // React/Next.js directive lines: "use client"; or "use server";
  if (/^\s*["']use (client|server)["']\s*;?\s*$/.test(line)) return true;
  // Pure comment lines
  if (/^\s*(\/\/|\/\*|\*)/.test(line)) return true;
  return false;
}

/**
 * Returns true if the string starting at openQuotePos on the given line is
 * the argument of a translation call (t(), useTranslations(), getTranslations()).
 * Such strings are i18n keys, not hardcoded UI text.
 */
function isInTranslationCall(line: string, openQuotePos: number): boolean {
  const before = line.substring(0, openQuotePos).trimEnd();
  return /\b(?:t|useTranslations|getTranslations)\s*\(\s*$/.test(before);
}

/**
 * Extracts hardcoded string literal findings from a single source line.
 *
 * Detection heuristics applied (in order):
 *   1. Skip lines that are imports, requires, directives, or comments.
 *   2. Match `propName="value"` and bare `"value"` patterns (min 4 chars inside quotes).
 *   3. Skip values for excluded prop names (className, data-*, aria-*, etc.).
 *   4. Skip values that are URLs, @/ paths, CSS class lists, type literals, etc.
 *   5. Skip strings that are direct arguments to t(), useTranslations(), getTranslations().
 *
 * Exported for unit testing.
 */
export function extractFindings(line: string, lineNum: number, relPath: string): Finding[] {
  if (shouldSkipLine(line)) return [];

  const findings: Finding[] = [];

  // Match optional propName= followed by a double- or single-quoted string of at least 4 chars.
  // Groups: [1] propName (double-quoted alt), [2] value (double-quoted alt),
  //         [3] propName (single-quoted alt), [4] value (single-quoted alt).
  const regex =
    /(?:([\w-]+)\s*=\s*)?"([^"\r\n\\]{4,})"|(?:([\w-]+)\s*=\s*)?'([^'\r\n\\]{4,})'/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    const propName = match[1] ?? match[3] ?? '';
    const value = match[2] ?? match[4] ?? '';

    if (!value) continue;

    // Must contain at least one letter (filters pure numeric/symbol strings)
    if (!/[a-zA-ZáéíóúñüÁÉÍÓÚÑÜ]/.test(value)) continue;

    // Skip values belonging to excluded prop names
    if (propName && isExcludedProp(propName)) continue;

    // Skip values that are URLs, module paths, CSS class lists, or type literals
    if (isExcludedValue(value)) continue;

    // Locate the opening quote position to check for translation call context
    const matchStr = match[0];
    const openQuoteOffset = matchStr.includes('"') ? matchStr.indexOf('"') : matchStr.indexOf("'");
    const openQuotePos = match.index + openQuoteOffset;
    if (isInTranslationCall(line, openQuotePos)) continue;

    findings.push({ filePath: relPath, lineNum, value });
  }

  return findings;
}

/** Recursively collects all .tsx and .jsx file paths under a directory. */
function collectJsxFiles(dir: string): string[] {
  const files: string[] = [];
  const SKIP_DIRS = new Set([
    'node_modules',
    '.next',
    '.git',
    'backup',
    'dist',
    'build',
    '__tests__',
  ]);

  function walk(current: string): void {
    const entries = readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) {
          walk(path.join(current, entry.name));
        }
      } else if (entry.isFile() && /\.(tsx|jsx)$/.test(entry.name)) {
        files.push(path.join(current, entry.name));
      }
    }
  }

  if (existsSync(dir)) walk(dir);
  return files;
}

/** Scans a single file and returns all findings with relative paths. */
function scanFile(filePath: string, repoRoot: string): Finding[] {
  const content = readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  const relPath = path.relative(repoRoot, filePath).replace(/\\/g, '/');
  const findings: Finding[] = [];

  for (let i = 0; i < lines.length; i++) {
    const lineFindings = extractFindings(lines[i], i + 1, relPath);
    findings.push(...lineFindings);
  }

  return findings;
}

/** Formats a finding as the one-line report entry. */
function formatFinding(finding: Finding): string {
  return `${finding.filePath}:${finding.lineNum}: "${finding.value}"`;
}

function main(): void {
  const repoRoot = process.cwd();
  const featuresDir = path.join(repoRoot, 'features');
  const appDir = path.join(repoRoot, 'app');

  const files = [...collectJsxFiles(featuresDir), ...collectJsxFiles(appDir)];

  console.log(`[detect-hardcoded-strings] Scanning ${files.length} TSX/JSX files...`);

  const allFindings: Finding[] = [];
  for (const file of files) {
    const fileFindings = scanFile(file, repoRoot);
    allFindings.push(...fileFindings);
  }

  console.log(
    `[detect-hardcoded-strings] Found ${allFindings.length} potential hardcoded strings.\n`,
  );

  const reportLines = allFindings.map(formatFinding);

  for (const line of reportLines) {
    console.log(line);
  }

  const reportPath = path.join(repoRoot, 'scripts', 'hardcoded-strings-report.txt');
  writeFileSync(reportPath, reportLines.join('\n'), 'utf8');

  console.log(
    `\n[detect-hardcoded-strings] Report written to scripts/hardcoded-strings-report.txt`,
  );

  process.exit(0);
}

if (import.meta.main) {
  main();
}
