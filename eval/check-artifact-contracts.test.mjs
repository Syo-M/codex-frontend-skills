#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { strictEqual } from 'node:assert';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const output = execFileSync('node', [
  join(here, 'check-artifact-contracts.mjs'),
  join(here, 'reports', 'codex-2026-07-11-css-modules-all-3run-resumed.json'),
], { encoding: 'utf8' });
strictEqual(output.includes('NOT CONFIGURED') || output.includes('NOT APPLICABLE'), true);
console.log('OK  artifact-contract checker distinguishes unavailable historical artifacts');
