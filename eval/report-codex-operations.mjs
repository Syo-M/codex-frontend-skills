#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { summarizeOperationalMetrics } from './codex-eval-core.mjs';

const paths = process.argv.slice(2).map((path) => resolve(path));
if (!paths.length) throw new Error('usage: node eval/report-codex-operations.mjs <report.json> [...]');
for (const path of paths) {
  const report = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(report.rows)) throw new Error(`${basename(path)}: missing rows`);
  const metrics = summarizeOperationalMetrics(report.rows);
  const status = metrics.duration_observed_runs ? 'MEASURED' : 'NOT CONFIGURED: this historical report has no per-run duration';
  console.log(`Codex operations ${basename(path)} — ${status}`);
  console.log(JSON.stringify(metrics, null, 2));
}
