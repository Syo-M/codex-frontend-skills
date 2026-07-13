#!/usr/bin/env node
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import { scorePrompt, summarizeRows } from './codex-eval-core.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const argv = process.argv.slice(2);
const value = (name, fallback = '') => {
  const index = argv.indexOf(`--${name}`);
  return index >= 0 ? argv[index + 1] : fallback;
};
const flag = (name) => argv.includes(`--${name}`);
const optionIndexes = new Set();
for (const name of ['output']) {
  const index = argv.indexOf(`--${name}`);
  if (index >= 0) { optionIndexes.add(index); optionIndexes.add(index + 1); }
}
const inputPaths = argv
  .filter((arg, index) => !optionIndexes.has(index) && !['--expect-all', '--prefer-last'].includes(arg))
  .map((path) => resolve(path));
if (inputPaths.length < 2) {
  throw new Error('usage: node eval/merge-codex-reports.mjs <part1.json> <part2.json> [...] [--expect-all] [--prefer-last] [--output path]');
}

const reports = inputPaths.map((path) => JSON.parse(readFileSync(path, 'utf8')));
const first = reports[0];
const rulesVersion = readFileSync(join(root, 'CHANGELOG.md'), 'utf8')
  .match(/^## \[(\d+\.\d+\.\d+)\]/m)?.[1] ?? 'unknown';
for (const [index, report] of reports.entries()) {
  for (const key of [
    'date',
    'styling',
    'fixture_profile',
    'codex_version',
    'model',
    'fixture_isolation',
    'installed_fixture_sha256',
    'output_schema_sha256',
    'invalid_retries',
  ]) {
    if (report[key] !== first[key]) throw new Error(`report ${index + 1}: ${key} differs`);
  }
  if (!report.complete) throw new Error(`report ${index + 1}: incomplete checkpoint cannot be merged`);
  if (report.summary.runs_per_prompt !== first.summary.runs_per_prompt) {
    throw new Error(`report ${index + 1}: runs_per_prompt differs`);
  }
  if (report.rows.length !== report.selection.length) {
    throw new Error(`report ${index + 1}: row/selection length mismatch`);
  }
}

const rowsById = new Map();
for (const report of reports) {
  for (const row of report.rows) {
    if (rowsById.has(row.id) && !flag('prefer-last')) {
      throw new Error(`duplicate prompt row: ${row.id} (use --prefer-last only for an audited replacement run)`);
    }
    rowsById.set(row.id, row);
  }
}

const { prompts } = JSON.parse(readFileSync(join(here, 'golden-prompts.json'), 'utf8'));
const inScope = prompts.filter((prompt) => !prompt.styling_profile || prompt.styling_profile === first.styling);
const selected = inScope.filter((prompt) => rowsById.has(prompt.id));
if (selected.length !== rowsById.size) throw new Error('merged reports contain an unknown or out-of-profile prompt id');
if (flag('expect-all') && selected.length !== inScope.length) {
  const missing = inScope.filter((prompt) => !rowsById.has(prompt.id)).map((prompt) => prompt.id);
  throw new Error(`full-series merge is missing: ${missing.join(', ')}`);
}
const rows = selected.map((prompt) => {
  const row = structuredClone(rowsById.get(prompt.id));
  if (!Array.isArray(row.runs)) return row;
  let rescored = false;
  for (const run of row.runs) {
    if (!run.valid) continue;
    const pass = scorePrompt(prompt, {
      skills: run.skills ?? [],
      agents: run.agents ?? [],
      agent_attempts: run.agent_attempts ?? [],
    });
    if (run.pass !== pass) {
      run.original_pass = run.pass;
      run.pass = pass;
      rescored = true;
    }
  }
  row.valid = row.runs.filter((run) => run.valid).length;
  row.passed = row.runs.filter((run) => run.valid && run.pass).length;
  if (rescored) row.rescored_by_merge = true;
  return row;
});
const runs = first.summary.runs_per_prompt;
const output = resolve(value(
  'output',
  join(here, 'reports', `codex-${first.date}-${first.styling}-${flag('expect-all') ? 'all' : 'merged'}-${runs}run.json`),
));
const merged = {
  date: first.date,
  styling: first.styling,
  fixture_profile: first.fixture_profile,
  selection: selected.map((prompt) => prompt.id),
  rules_version: first.rules_version ?? rulesVersion,
  codex_version: first.codex_version,
  model: first.model,
  fixture_isolation: first.fixture_isolation,
  installed_fixture_sha256: first.installed_fixture_sha256,
  output_schema_sha256: first.output_schema_sha256,
  invalid_retries: first.invalid_retries,
  multi_agent_configuration: reports.every((report) => report.multi_agent_enabled === true)
    ? 'explicitly enabled'
    : reports.some((report) => report.multi_agent_enabled === true)
      ? 'mixed: CLI default and explicitly enabled replacement runs'
      : 'CLI default',
  evidence: first.evidence,
  complete: true,
  merged_from: inputPaths.map((path) => basename(path)),
  summary: summarizeRows(selected, runs, rows),
  rows,
};
writeFileSync(output, `${JSON.stringify(merged, null, 2)}\n`);
console.log(`OK  merged ${reports.length} reports / ${rows.length} prompts → ${output}`);
console.log(`summary: ${JSON.stringify(merged.summary)}`);
