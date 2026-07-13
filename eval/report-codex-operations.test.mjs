#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { strictEqual } from 'node:assert';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const output = execFileSync('node', [
  join(here, 'report-codex-operations.mjs'),
  join(here, 'reports', 'codex-2026-07-11-css-modules-all-3run-resumed.json'),
], { encoding: 'utf8' });
strictEqual(output.includes('NOT CONFIGURED: this historical report has no per-run duration'), true);
console.log('OK  operational report distinguishes missing historical metrics');
