#!/usr/bin/env node
// Single local verification entry point for the Codex-only distribution repository.
import { execFileSync } from 'node:child_process';

const checks = [
  ['node', ['scripts/check-changelog.mjs']],
  ['node', ['scripts/check-crossrefs.mjs']],
  ['node', ['scripts/check-prompt-quality.mjs']],
  ['node', ['scripts/build-codex.mjs', '--check']],
  ['node', ['scripts/build-codex-plugin.mjs', '--check']],
  ['node', ['scripts/install-matrix.test.mjs']],
  ['python3', ['scripts/check_codex.py']],
  ['node', ['eval/codex-eval-core.test.mjs']],
  ['node', ['eval/run-codex-eval.test.mjs']],
  ['node', ['eval/merge-codex-reports.test.mjs']],
  ['node', ['eval/validate-codex-report.test.mjs']],
  ['node', ['eval/validate-outcome-review.test.mjs']],
  ['node', ['eval/validate-pre-ship-evidence.test.mjs']],
  ['node', ['eval/validate-controlled-ab.test.mjs']],
  ['node', ['eval/adversarial-safety.test.mjs']],
  ['node', ['eval/check-artifact-contracts.test.mjs']],
  ['node', ['eval/create-outcome-review-packet.test.mjs']],
  ['node', ['eval/compare-codex-reports.test.mjs']],
  ['node', ['eval/report-codex-operations.test.mjs']],
  ['node', ['eval/analyze-codex-reports.test.mjs']],
  ['node', ['eval/fixture-profiles.test.mjs']],
  ['node', ['eval/release-readiness.test.mjs']],
  ['node', ['eval/validate-codex-report.mjs', 'eval/reports/codex-2026-07-12-css-modules-all-persistent-contract-v1-3run.json']],
  ['node', ['eval/run-codex-eval.mjs', '--fixture-smoke', '--only', 'security-review-jp']],
  ['node', ['eval/run-codex-eval.mjs', '--fixture-smoke', '--fixture', 'nextjs', '--only', 'nextjs-route-jp']],
  ['node', ['eval/run-codex-eval.mjs', '--fixture-smoke', '--fixture', 'astro', '--only', 'astro-page-jp']],
  ['node', ['eval/run-codex-eval.mjs', '--fixture-smoke', '--styling', 'minimal', '--only', 'minimal-style-jp']],
  ['node', ['eval/run-codex-eval.mjs', '--fixture-smoke', '--styling', 'tailwind', '--only', 'css-style-tw-jp']],
];

for (const [command, args] of checks) {
  console.log(`\n> ${command} ${args.join(' ')}`);
  execFileSync(command, args, { stdio: 'inherit' });
}
console.log(`\nOK  all Codex-only verification gates passed (${checks.length} commands)`);
