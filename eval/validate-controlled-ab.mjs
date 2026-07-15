#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';

const paths = process.argv.slice(2).map((path) => resolve(path));
if (!paths.length) throw new Error('usage: node eval/validate-controlled-ab.mjs <comparison.json> [...]');
const metricNames = ['reviewer_score', 'defects', 'tool_calls', 'duration_ms', 'regressions'];
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

for (const path of paths) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const fail = (message) => { throw new Error(`${basename(path)}: ${message}`); };
  if (data.protocol !== 'codex-frontend-skills-controlled-ab-v1') fail('unsupported protocol');
  if (!data.comparison_id || !data.model || !/^[a-f0-9]{64}$/.test(data.prompt_set_sha256 ?? '')) fail('invalid comparison identity');
  if (data.blinded_review !== true) fail('review must be blinded');
  for (const key of ['model', 'prompt', 'fixture', 'budget', 'permissions']) {
    if (data.same_conditions?.[key] !== true) fail(`condition is not controlled: ${key}`);
  }
  if (!Array.isArray(data.pairs) || data.pairs.length < 3) fail('at least three paired runs are required');
  const identities = new Set();
  const seedsByTask = new Map();
  for (const pair of data.pairs) {
    if (!pair.task_id || !pair.seed) fail('task_id and seed are required');
    const identity = `${pair.task_id}:${pair.seed}`;
    if (identities.has(identity)) fail(`duplicate pair: ${identity}`);
    identities.add(identity);
    const seeds = seedsByTask.get(pair.task_id) ?? new Set();
    seeds.add(pair.seed);
    seedsByTask.set(pair.task_id, seeds);
    for (const arm of ['with_skills', 'without_skills']) {
      const outcome = pair[arm];
      if (typeof outcome?.completed !== 'boolean') fail(`${identity} ${arm}: completed is required`);
      for (const metric of metricNames) {
        const value = outcome?.[metric];
        if (!Number.isFinite(value) || value < 0 || (metric !== 'reviewer_score' && !Number.isInteger(value)) || (metric === 'reviewer_score' && value > 100)) {
          fail(`${identity} ${arm}: invalid ${metric}`);
        }
      }
    }
  }
  for (const [task, seeds] of seedsByTask) {
    if (seeds.size < 3) fail(`${task}: fewer than three distinct paired seeds`);
  }
  const arms = Object.fromEntries(['with_skills', 'without_skills'].map((arm) => [arm, {
    completion_rate_percent: Number((data.pairs.filter((pair) => pair[arm].completed).length / data.pairs.length * 100).toFixed(1)),
    ...Object.fromEntries(metricNames.map((metric) => [`median_${metric}`, median(data.pairs.map((pair) => pair[arm][metric]))])),
  }]));
  const deltas = Object.fromEntries(Object.keys(arms.with_skills).map((metric) => [
    metric,
    Number((arms.with_skills[metric] - arms.without_skills[metric]).toFixed(1)),
  ]));
  console.log(JSON.stringify({
    protocol: data.protocol,
    comparison_id: data.comparison_id,
    model: data.model,
    paired_runs: data.pairs.length,
    arms,
    delta_with_minus_without: deltas,
  }, null, 2));
}
