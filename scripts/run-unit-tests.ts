/**
 * Runs the unit tests with every test file in its own process.
 *
 * `bun test` loads all the files in one process, and `mock.module` is global there: a test that
 * mocks `@/features/auth/utils` with just `requireAuth` leaves that incomplete module in place for
 * every file that runs after it, so files that pass on their own fail together ("Export named
 * 'generateUsername' not found"). One process per file removes the whole class of problem.
 *
 *   bun run test                      # every unit test
 *   bun run test billing              # only the files whose path contains "billing"
 *   bun run test billing orders       # several filters (any of them)
 *   bun run test -- --jobs 4          # how many files run at the same time (default: half of the CPUs)
 *
 * Database tests (`*.dbtest.ts`) are not matched here; see `bun run test:db`. Neither are the old
 * `*.integration.test.ts`: they write to the real database, so they are skipped even when a filter matches them.
 */

import { cpus } from "node:os";

import { Glob } from "bun";

const TEST_GLOB = "**/*.test.{ts,tsx}";
const IGNORED_DIRECTORIES = ["node_modules", ".next", ".git"];
const TAIL_LINES = 25;

interface FileResult {
  file: string;
  ok: boolean;
  passed: number;
  failed: number;
  seconds: number;
  output: string;
}

function parseArgs(argv: string[]) {
  const filters: string[] = [];
  let jobs = Math.max(2, Math.floor(cpus().length / 2));
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--jobs") {
      jobs = Math.max(1, Number(argv[i + 1]) || jobs);
      i += 1;
    } else if (argv[i] !== "--") {
      filters.push(argv[i]);
    }
  }
  return { filters, jobs };
}

function countOf(output: string, label: "pass" | "fail"): number {
  const match = output.match(new RegExp(`^\\s*(\\d+) ${label}\\b`, "m"));
  return match ? Number(match[1]) : 0;
}

async function runFile(file: string): Promise<FileResult> {
  const started = performance.now();
  const child = Bun.spawn(["bun", "test", file], { stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  const output = `${stdout}\n${stderr}`;
  return {
    file,
    ok: exitCode === 0,
    passed: countOf(output, "pass"),
    failed: countOf(output, "fail"),
    seconds: (performance.now() - started) / 1000,
    output,
  };
}

const { filters, jobs } = parseArgs(process.argv.slice(2));

const files: string[] = [];
for (const entry of new Glob(TEST_GLOB).scanSync({ cwd: process.cwd() })) {
  const path = entry.replaceAll("\\", "/");
  if (IGNORED_DIRECTORIES.some((directory) => path.startsWith(`${directory}/`))) continue;
  // `*.integration.test.ts` write to the real database (the dev one is production): never run them from here.
  if (/\.integration\.test\.tsx?$/.test(path)) continue;
  if (filters.length > 0 && !filters.some((filter) => path.includes(filter))) continue;
  files.push(`./${path}`);
}
files.sort();

if (files.length === 0) {
  console.error("[test] No test files matched.");
  process.exit(1);
}

console.log(`[test] ${files.length} files, ${jobs} at a time, one process each`);

const results: FileResult[] = [];
let next = 0;

async function worker() {
  while (next < files.length) {
    const file = files[next];
    next += 1;
    const result = await runFile(file);
    results.push(result);
    if (!result.ok) {
      console.log(`  FAIL ${result.file} (${result.failed} failed)`);
    }
  }
}

const started = performance.now();
await Promise.all(Array.from({ length: Math.min(jobs, files.length) }, worker));
const elapsed = (performance.now() - started) / 1000;

const failing = results.filter((result) => !result.ok).sort((a, b) => a.file.localeCompare(b.file));

for (const result of failing) {
  const tail = result.output.trimEnd().split("\n").slice(-TAIL_LINES).join("\n");
  console.log(`\n──── ${result.file}\n${tail}`);
}

const passed = results.reduce((sum, result) => sum + result.passed, 0);
const failed = results.reduce((sum, result) => sum + result.failed, 0);

console.log(
  `\n[test] ${results.length - failing.length}/${results.length} files passed · ${passed} tests passed, ${failed} failed · ${elapsed.toFixed(1)}s`,
);

process.exit(failing.length === 0 ? 0 : 1);
