#!/usr/bin/env node
// Compare like-for-like Codex trigger reports across CLI/model versions without
// blending their denominators. Use this for release-time reproducibility runs.
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';

const paths = process.argv.slice(2).map((path) => resolve(path));
if (paths.length < 2) throw new Error('usage: node eval/compare-codex-reports.mjs <baseline.json> <candidate.json> [...]');
const reports = paths.map((path) => ({ path, report: JSON.parse(readFileSync(path, 'utf8')) }));
const baseline = reports[0].report;
if (!baseline.summary) throw new Error(`${basename(paths[0])}: lacks modern summary evidence`);

for (const { path, report } of reports) {
  if (!report.summary) throw new Error(`${basename(path)}: lacks modern summary evidence`);
  if (report.styling !== baseline.styling) throw new Error(`${basename(path)}: styling differs from baseline`);
  if ((report.fixture_profile ?? 'vite-react') !== (baseline.fixture_profile ?? 'vite-react')) {
    throw new Error(`${basename(path)}: fixture profile differs from baseline`);
  }
  if (report.summary.runs_per_prompt !== baseline.summary.runs_per_prompt) {
    throw new Error(`${basename(path)}: runs_per_prompt differs from baseline`);
  }
  if (JSON.stringify(report.selection) !== JSON.stringify(baseline.selection)) {
    throw new Error(`${basename(path)}: prompt selection/order differs from baseline`);
  }
}

const rate = (numerator, denominator) => denominator ? Number((numerator / denominator * 100).toFixed(1)) : null;
const summarize = ({ path, report }) => ({
  report: basename(path),
  model: report.model ?? 'legacy/unspecified',
  codex_version: report.codex_version ?? 'legacy/unspecified',
  rules_version: report.rules_version ?? 'legacy/unspecified',
  valid_coverage_percent: rate(report.summary.valid_runs, report.summary.expected_runs),
  valid_run_pass_rate_percent: report.summary.run_pass_rate_percent,
  full_prompt_pass_rate_percent: report.summary.prompt_full_pass_rate_percent,
  overtrigger_clean_rate_percent: report.summary.overtrigger_clean_rate_percent,
  custom_agent_completion_rate_percent: report.summary.custom_agent_completion_rate_percent,
});
const baselineSummary = summarize(reports[0]);
const comparisons = reports.map((entry, index) => {
  const summary = summarize(entry);
  const delta = (field) => summary[field] === null || baselineSummary[field] === null
    ? null
    : Number((summary[field] - baselineSummary[field]).toFixed(1));
  return {
    ...summary,
    baseline: index === 0,
    delta_valid_run_pass_rate_percent: delta('valid_run_pass_rate_percent'),
    delta_full_prompt_pass_rate_percent: delta('full_prompt_pass_rate_percent'),
    delta_overtrigger_clean_rate_percent: delta('overtrigger_clean_rate_percent'),
  };
});
console.log(JSON.stringify({
  comparison_protocol: 'codex-frontend-skills-reproducibility-v2',
  comparable: true,
  styling: baseline.styling,
  fixture_profile: baseline.fixture_profile ?? 'vite-react',
  prompts: baseline.selection.length,
  runs_per_prompt: baseline.summary.runs_per_prompt,
  comparisons,
}, null, 2));
