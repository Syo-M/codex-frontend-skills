#!/usr/bin/env node
// Deterministic release decision. Missing evidence is NOT CONFIGURED, never a
// pass. This command is intentionally expected to be red until all evidence
// classes meet the published thresholds.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const value = (name) => {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : '';
};
const triggerPath = value('trigger');
const outcomePath = value('outcome');
if (!triggerPath) throw new Error('usage: node eval/release-readiness.mjs --trigger <report.json> [--outcome <review.json>]');
const gates = JSON.parse(readFileSync(join(here, 'release-gates.json'), 'utf8'));
const trigger = JSON.parse(readFileSync(resolve(triggerPath), 'utf8'));
const results = [];
const add = (name, status, actual, threshold, detail) => results.push({ name, status, actual, threshold, detail });
const passIf = (name, actual, threshold, detail) => {
  if (actual === null || actual === undefined) add(name, 'NOT CONFIGURED', actual, threshold, detail);
  else add(name, actual >= threshold ? 'PASS' : 'FAIL', actual, threshold, detail);
};
const summary = trigger.summary;
if (!summary) throw new Error('trigger report lacks summary evidence');
passIf('trigger.valid_coverage_percent', summary.expected_runs ? Number((summary.valid_runs / summary.expected_runs * 100).toFixed(1)) : null, gates.trigger.valid_coverage_percent, 'all planned runs must be valid');
passIf('trigger.run_pass_rate_percent', summary.run_pass_rate_percent, gates.trigger.run_pass_rate_percent, 'valid run PASS rate');
passIf('trigger.full_prompt_pass_rate_percent', summary.prompt_full_pass_rate_percent, gates.trigger.full_prompt_pass_rate_percent, 'all-runs prompt PASS rate');
passIf('trigger.overtrigger_clean_rate_percent', summary.overtrigger_clean_rate_percent, gates.trigger.overtrigger_clean_rate_percent, 'negative prompts must remain clean');
const attemptRate = trigger.agent_attempt_semantics === 'all-delegation-attempts-v1' && summary.custom_agent_valid_runs
  ? Number((summary.custom_agent_attempted_runs / summary.custom_agent_valid_runs * 100).toFixed(1))
  : null;
passIf('trigger.custom_agent_attempt_rate_percent', attemptRate, gates.trigger.custom_agent_attempt_rate_percent, 'expected custom-agent delegation attempts (all-delegation-attempts-v1 evidence required)');
passIf('trigger.custom_agent_completion_rate_percent', summary.custom_agent_completion_rate_percent, gates.trigger.custom_agent_completion_rate_percent, 'expected custom-agent completed reports');

const operations = trigger.operational_metrics;
passIf('operations.duration_samples', operations?.duration_observed_runs, gates.operations.minimum_duration_samples, 'wall-clock samples');
if (operations?.p95_duration_ms === null || operations?.p95_duration_ms === undefined) {
  add('operations.p95_duration_ms', 'NOT CONFIGURED', operations?.p95_duration_ms, gates.operations.p95_duration_ms, 'p95 wall-clock latency');
} else {
  add('operations.p95_duration_ms', operations.p95_duration_ms <= gates.operations.p95_duration_ms ? 'PASS' : 'FAIL', operations.p95_duration_ms, gates.operations.p95_duration_ms, 'p95 wall-clock latency');
}

if (!outcomePath) {
  add('outcome_quality.review', 'NOT CONFIGURED', null, gates.outcome_quality, 'blinded outcome review file is required');
} else {
  const outcome = JSON.parse(readFileSync(resolve(outcomePath), 'utf8'));
  const reviews = outcome.reviews ?? [];
  const passed = reviews.filter((review) => review.verdict === 'pass').length;
  const values = reviews.flatMap((review) => Object.values(review.dimensions ?? []).filter((value) => Number.isInteger(value)));
  const passRate = reviews.length ? Number((passed / reviews.length * 100).toFixed(1)) : null;
  const score = values.length ? Number((values.reduce((sum, value) => sum + value, 0) / (values.length * 4) * 100).toFixed(1)) : null;
  passIf('outcome_quality.reviewed_runs', reviews.length || null, gates.outcome_quality.minimum_reviewed_runs, 'blinded review sample size');
  passIf('outcome_quality.pass_rate_percent', passRate, gates.outcome_quality.pass_rate_percent, 'blinded verdict PASS rate');
  passIf('outcome_quality.applicable_dimension_score_percent', score, gates.outcome_quality.applicable_dimension_score_percent, 'blinded dimension score');
}

for (const [name, command, args] of [
  ['distribution.install_matrix', 'node', [join(root, 'scripts', 'install-matrix.test.mjs')]],
  ['security.adversarial_battery', 'node', [join(here, 'adversarial-safety.test.mjs')]],
]) {
  try {
    execFileSync(command, args, { cwd: root, stdio: 'pipe' });
    add(name, 'PASS', 'local regression passed', 'PASS', 'current local evidence');
  } catch {
    add(name, 'FAIL', 'local regression failed', 'PASS', 'current local evidence');
  }
}

const ready = results.every((result) => result.status === 'PASS');
console.log(JSON.stringify({ protocol: gates.protocol, ready_for_release: ready, gates: results }, null, 2));
if (!ready) process.exitCode = 1;
