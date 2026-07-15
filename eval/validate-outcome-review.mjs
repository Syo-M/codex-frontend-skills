#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';

const paths = process.argv.slice(2).map((path) => resolve(path));
if (!paths.length) throw new Error('usage: node eval/validate-outcome-review.mjs <review.json> [...]');
const dimensions = ['task_fulfillment', 'technical_correctness', 'security', 'accessibility'];

for (const path of paths) {
  const review = JSON.parse(readFileSync(path, 'utf8'));
  const supportedProtocols = new Set([
    'codex-frontend-skills-outcome-review-v2',
    'fable-outcome-review-v1', // Historical evidence remains valid and immutable.
  ]);
  if (!supportedProtocols.has(review.protocol)) throw new Error(`${basename(path)}: unsupported protocol`);
  if (!review.blinded) throw new Error(`${basename(path)}: review must be blinded`);
  if (!Array.isArray(review.reviews) || !review.reviews.length) throw new Error(`${basename(path)}: no reviews`);
  const seen = new Set();
  let passed = 0;
  let scoreTotal = 0;
  let scoreCount = 0;
  for (const item of review.reviews) {
    if (!item.id || !Number.isInteger(item.run) || item.run < 1) throw new Error(`${basename(path)}: invalid run identity`);
    if (item.source_report !== undefined && (typeof item.source_report !== 'string' || !item.source_report.trim())) {
      throw new Error(`${basename(path)}: invalid source_report for ${item.id}#${item.run}`);
    }
    const key = `${item.source_report ?? '<legacy>'}:${item.id}#${item.run}`;
    if (seen.has(key)) throw new Error(`${basename(path)}: duplicate review ${key}`);
    seen.add(key);
    if (!['pass', 'fail'].includes(item.verdict)) throw new Error(`${basename(path)}: invalid verdict for ${key}`);
    if (!Array.isArray(item.evidence) || !item.evidence.length || item.evidence.some((entry) => typeof entry !== 'string' || !entry.trim())) {
      throw new Error(`${basename(path)}: evidence is required for ${key}`);
    }
    for (const dimension of dimensions) {
      const value = item.dimensions?.[dimension];
      if (value === 'not_applicable' && ['security', 'accessibility'].includes(dimension)) continue;
      if (!Number.isInteger(value) || value < 0 || value > 4) {
        throw new Error(`${basename(path)}: invalid ${dimension} score for ${key}`);
      }
      scoreTotal += value;
      scoreCount++;
    }
    if (item.verdict === 'pass') passed++;
  }
  const summary = {
    reviewed_runs: review.reviews.length,
    passed_runs: passed,
    pass_rate_percent: Number((passed / review.reviews.length * 100).toFixed(1)),
    applicable_dimension_score_percent: Number((scoreTotal / (scoreCount * 4) * 100).toFixed(1)),
  };
  console.log(`OK  outcome review valid: ${basename(path)} ${JSON.stringify(summary)}`);
}
