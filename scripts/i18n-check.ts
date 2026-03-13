import { readFileSync } from 'node:fs';
import path from 'node:path';

type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };

type FlatEntry = {
  key: string;
  value: JsonValue;
};

function readJson(filePath: string): JsonValue {
  const raw = readFileSync(filePath, 'utf8');
  return JSON.parse(raw) as JsonValue;
}

function flattenLeaves(value: JsonValue, prefix = ''): FlatEntry[] {
  if (value === null) return [{ key: prefix, value }];
  if (typeof value === 'string') return [{ key: prefix, value }];
  if (typeof value === 'number') return [{ key: prefix, value }];
  if (typeof value === 'boolean') return [{ key: prefix, value }];

  if (Array.isArray(value)) {
    // next-intl messages should not be arrays; keep it detectable as a leaf.
    return [{ key: prefix, value }];
  }

  return Object.entries(value).flatMap(([childKey, childValue]) => {
    const nextPrefix = prefix ? `${prefix}.${childKey}` : childKey;
    return flattenLeaves(childValue, nextPrefix);
  });
}

function detectMojibake(text: string): boolean {
  // Common UTF-8 decoded as Latin-1 / CP1252 artifacts (e.g. "Â©", "â†’", "Lo sueÃ±as")
  return /[ÂÃâ�]/.test(text);
}

function formatKeyList(keys: string[]): string {
  const max = 80;
  const visible = keys.slice(0, max);
  const suffix = keys.length > max ? `\n  … +${keys.length - max} more` : '';
  return `  - ${visible.join('\n  - ')}${suffix}`;
}

function main() {
  const repoRoot = process.cwd();
  const esPath = path.join(repoRoot, 'messages', 'es.json');
  const enPath = path.join(repoRoot, 'messages', 'en.json');

  const es = readJson(esPath);
  const en = readJson(enPath);

  const esLeaves = flattenLeaves(es);
  const enLeaves = flattenLeaves(en);

  const esKeys = new Set(esLeaves.map((e) => e.key).filter(Boolean));
  const enKeys = new Set(enLeaves.map((e) => e.key).filter(Boolean));

  const missingInEn = [...esKeys].filter((k) => !enKeys.has(k)).sort();
  const missingInEs = [...enKeys].filter((k) => !esKeys.has(k)).sort();

  const mojibakeEs = esLeaves
    .filter((e) => typeof e.value === 'string' && detectMojibake(e.value))
    .map((e) => e.key)
    .sort();
  const mojibakeEn = enLeaves
    .filter((e) => typeof e.value === 'string' && detectMojibake(e.value))
    .map((e) => e.key)
    .sort();

  let hasIssues = false;

  if (missingInEn.length > 0 || missingInEs.length > 0) {
    hasIssues = true;
    console.error(
      '[i18n:check] Key mismatch between messages/es.json and messages/en.json'
    );
    if (missingInEn.length > 0) {
      console.error(
        `\nMissing in en.json (${missingInEn.length}):\n${formatKeyList(missingInEn)}`
      );
    }
    if (missingInEs.length > 0) {
      console.error(
        `\nMissing in es.json (${missingInEs.length}):\n${formatKeyList(missingInEs)}`
      );
    }
  }

  if (mojibakeEs.length > 0 || mojibakeEn.length > 0) {
    hasIssues = true;
    console.error('\n[i18n:check] Possible mojibake detected in message values');
    if (mojibakeEs.length > 0) {
      console.error(
        `\nmessages/es.json (${mojibakeEs.length}):\n${formatKeyList(mojibakeEs)}`
      );
    }
    if (mojibakeEn.length > 0) {
      console.error(
        `\nmessages/en.json (${mojibakeEn.length}):\n${formatKeyList(mojibakeEn)}`
      );
    }
  }

  if (hasIssues) {
    process.exitCode = 1;
    return;
  }

  console.log('[i18n:check] OK: keys match and no mojibake detected');
}

main();
