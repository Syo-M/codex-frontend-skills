#!/usr/bin/env node
import { deepStrictEqual, strictEqual } from 'node:assert';
import { readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scorePrompt, summarizeOperationalMetrics, summarizeRows } from './codex-eval-core.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const paths = process.argv.slice(2).map((path) => resolve(path));
if (!paths.length) throw new Error('usage: node eval/validate-codex-report.mjs <report.json> [...]');
const { prompts } = JSON.parse(readFileSync(join(here, 'golden-prompts.json'), 'utf8'));
const promptById = new Map(prompts.map((prompt) => [prompt.id, prompt]));

for (const path of paths) {
  const report = JSON.parse(readFileSync(path, 'utf8'));
  // Early reports predate per-run observations and, in one case, the summary
  // object. They remain useful historical references but cannot be recomputed
  // by this validator. Report that boundary explicitly instead of throwing an
  // implementation exception that looks like a corrupted modern report.
  if (!report.summary || !Array.isArray(report.rows) || report.rows.some((row) => !Array.isArray(row.runs))) {
    const reason = !report.summary
      ? 'legacy format has no summary or per-run observations'
      : 'legacy format has no per-run observations';
    console.log(`NOT APPLICABLE  Codex report: ${basename(path)} (${reason})`);
    continue;
  }
  const selected = report.selection.map((id) => {
    const prompt = promptById.get(id);
    if (!prompt) throw new Error(`${basename(path)}: unknown prompt ${id}`);
    return prompt;
  });
  strictEqual(new Set(report.selection).size, report.selection.length, `${basename(path)}: duplicate selection`);
  if (report.rows.length > report.selection.length) {
    throw new Error(`${basename(path)}: row count exceeds selection`);
  }
  deepStrictEqual(
    report.rows.map((row) => row.id),
    report.selection.slice(0, report.rows.length),
    `${basename(path)}: row order/selection mismatch`,
  );
  const runs = report.summary.runs_per_prompt;
  for (const row of report.rows) {
    if (!Array.isArray(row.runs)) throw new Error(`${basename(path)}: ${row.id} lacks per-run evidence`);
    for (const run of row.runs) {
      if (!run?.valid) continue;
      strictEqual(
        run.pass,
        scorePrompt(promptById.get(row.id), {
          skills: run.skills ?? [],
          agents: run.agents ?? [],
          agent_attempts: run.agent_attempts ?? [],
        }),
        `${basename(path)}: ${row.id} run ${run.run} score drift`,
      );
    }
  }
  deepStrictEqual(report.summary, summarizeRows(selected, runs, report.rows), `${basename(path)}: summary drift`);
  if (report.operational_metrics) {
    deepStrictEqual(
      report.operational_metrics,
      summarizeOperationalMetrics(report.rows),
      `${basename(path)}: operational metrics drift`,
    );
  }
  if (report.complete) strictEqual(report.summary.pending_runs, 0, `${basename(path)}: complete report has pending runs`);
  console.log(`OK  Codex report valid: ${basename(path)} (${report.summary.valid_runs}/${report.summary.expected_runs} valid runs)`);
}
