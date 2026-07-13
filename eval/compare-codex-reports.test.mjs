#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { strictEqual } from 'node:assert';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const compare = join(here, 'compare-codex-reports.mjs');
const reports = [
  join(here, 'reports', 'codex-2026-07-11-css-modules-all-3run-partial.json'),
  join(here, 'reports', 'codex-2026-07-11-css-modules-all-3run-resumed.json'),
];
const result = JSON.parse(execFileSync('node', [compare, ...reports], { encoding: 'utf8' }));
strictEqual(result.comparable, true);
strictEqual(result.comparisons.length, 2);
strictEqual(result.comparisons[1].valid_coverage_percent, 100);
console.log('OK  Codex reproducibility comparison test passed');
