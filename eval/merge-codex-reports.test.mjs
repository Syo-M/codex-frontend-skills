#!/usr/bin/env node
import { deepStrictEqual, strictEqual } from 'node:assert';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const temp = mkdtempSync(join(tmpdir(), 'codex-frontend-skills-merge-eval-'));
const common = {
  date: '2026-07-11',
  styling: 'css-modules',
  codex_version: 'test',
  model: 'test',
  fixture_isolation: 'test',
  installed_fixture_sha256: 'fixture',
  output_schema_sha256: 'schema',
  invalid_retries: 1,
  evidence: 'test',
  complete: true,
};
const part = (id, skills) => ({
  ...common,
  selection: [id],
  summary: { runs_per_prompt: 1 },
  rows: [{
    id,
    valid: 1,
    passed: 1,
    skills,
    agents: [],
    runs: [{ run: 1, valid: true, pass: true, skills, agents: [] }],
  }],
});
const first = join(temp, 'first.json');
const second = join(temp, 'second.json');
const output = join(temp, 'merged.json');
writeFileSync(first, JSON.stringify(part('css-style-jp', ['css-modules'])));
writeFileSync(second, JSON.stringify(part('css-darkmode-jp', ['design-system'])));

try {
  execFileSync('node', [
    new URL('./merge-codex-reports.mjs', import.meta.url).pathname,
    first,
    second,
    '--output',
    output,
  ]);
  const merged = JSON.parse(readFileSync(output, 'utf8'));
  deepStrictEqual(merged.merged_from, ['first.json', 'second.json']);
  strictEqual(merged.summary.prompts_completed, 2);
  strictEqual(merged.summary.valid_runs, 2);
  strictEqual(merged.summary.passed_runs, 2);

  const duplicate = spawnSync('node', [
    new URL('./merge-codex-reports.mjs', import.meta.url).pathname,
    first,
    first,
    '--output',
    output,
  ]);
  strictEqual(duplicate.status === 0, false, 'duplicate rows must fail without --prefer-last');
  console.log('OK  Codex report merge integration tests passed');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
