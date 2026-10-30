/**
 * Runs the database integration tests (`*.dbtest.ts` / `*.dbtest.tsx`).
 *
 * These tests create and delete real rows (users, stores, orders...), so they must never run
 * against the project's own database. `bun test` does not discover them; this script is the only
 * way to run them, and it refuses unless `TEST_DATABASE_URL` points at a different, throwaway
 * database than the one in `.env`.
 *
 *   TEST_DATABASE_URL=postgresql://... bun run test:db
 *   TEST_DATABASE_URL=postgresql://... bun run test:db __tests__/features/billing
 */

import { Glob } from "bun";

const DB_TEST_GLOB = "**/*.dbtest.{ts,tsx}";
const IGNORED_DIRECTORIES = ["node_modules", ".next", ".git"];

function parseUrl(value: string | undefined): URL | null {
  if (!value) return null;
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/** Supabase project ref: the pooler URL carries it in the user (`postgres.<ref>`), the direct one in the host (`db.<ref>.supabase.co`). */
function projectRef(url: URL): string | null {
  return url.username.match(/^postgres\.(.+)$/)?.[1] ?? url.hostname.match(/^db\.([^.]+)\.supabase\.co$/)?.[1] ?? null;
}

/** Two URLs point at the same database when they share a host or a Supabase project (pooler and direct URLs differ in host). */
function samePlace(a: URL, b: URL): boolean {
  const refA = projectRef(a);
  return a.host === b.host || (refA !== null && refA === projectRef(b));
}

function fail(message: string): never {
  console.error(`\n[test:db] ${message}\n`);
  process.exit(1);
}

const testUrl = parseUrl(process.env.TEST_DATABASE_URL);
if (!testUrl) {
  fail("Set TEST_DATABASE_URL to a throwaway Postgres database. These tests write and delete real rows.");
}

const protectedUrls = [process.env.PRISMA_DATABASE_URL, process.env.PRISMA_DIRECT_URL]
  .map(parseUrl)
  .filter((url): url is URL => url !== null);

if (process.env.TEST_DATABASE_URL === process.env.PRISMA_DATABASE_URL || protectedUrls.some((url) => samePlace(testUrl, url))) {
  fail("TEST_DATABASE_URL points at the same database as PRISMA_DATABASE_URL / PRISMA_DIRECT_URL. Refusing to run.");
}

const filters = process.argv.slice(2);
const files: string[] = [];
for (const file of new Glob(DB_TEST_GLOB).scanSync({ cwd: process.cwd() })) {
  const path = file.replaceAll("\\", "/");
  if (IGNORED_DIRECTORIES.some((directory) => path.startsWith(`${directory}/`))) continue;
  if (filters.length > 0 && !filters.some((filter) => path.includes(filter))) continue;
  files.push(`./${path}`);
}

if (files.length === 0) fail("No database tests matched.");

console.log(`[test:db] ${files.length} files against ${testUrl.hostname}${testUrl.pathname}`);

// One process per file, one after the other: `mock.module` is global inside a bun process, so
// files must not share one, and these tests share fixtures in the same database, so they must
// not run at the same time either.
const env = {
  ...process.env,
  PRISMA_DATABASE_URL: process.env.TEST_DATABASE_URL,
  PRISMA_DIRECT_URL: process.env.TEST_DATABASE_URL,
};

const failing: string[] = [];
for (const file of files) {
  console.log(`
[test:db] ${file}`);
  const child = Bun.spawn(["bun", "test", file], { stdio: ["inherit", "inherit", "inherit"], env });
  if ((await child.exited) !== 0) failing.push(file);
}

console.log(`
[test:db] ${files.length - failing.length}/${files.length} files passed`);
for (const file of failing) console.log(`  FAIL ${file}`);

process.exit(failing.length === 0 ? 0 : 1);
