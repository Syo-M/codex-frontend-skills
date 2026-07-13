#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { strictEqual } from 'node:assert';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const result = JSON.parse(execFileSync('node', [
  join(here, 'analyze-codex-reports.mjs'),
  join(here, 'reports', 'codex-2026-07-11-css-modules-all-3run-resumed.json'),
], { encoding: 'utf8' }));
strictEqual(result.priority_failures[0].prompt, 'overtrigger-gitignore-jp');
strictEqual(result.priority_failures[0].failed_runs, 3);
console.log('OK  local trend analysis identifies measured priority failure');
