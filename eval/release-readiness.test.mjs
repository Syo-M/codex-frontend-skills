#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { strictEqual } from 'node:assert';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const result = spawnSync('node', [
  join(here, 'release-readiness.mjs'),
  '--trigger', join(here, 'reports', 'codex-2026-07-11-css-modules-all-3run-resumed.json'),
], { encoding: 'utf8' });
strictEqual(result.status, 1, 'historical baseline must not satisfy current release gates');
const report = JSON.parse(result.stdout);
strictEqual(report.ready_for_release, false);
strictEqual(report.gates.some((gate) => gate.status === 'NOT CONFIGURED'), true);
strictEqual(report.gates.some((gate) => gate.name === 'trigger.overtrigger_clean_rate_percent' && gate.status === 'FAIL'), true);
console.log('OK  release readiness blocks incomplete and over-trigger evidence');
