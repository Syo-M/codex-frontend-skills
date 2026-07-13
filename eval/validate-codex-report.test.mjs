#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { strictEqual } from 'node:assert';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const validate = join(here, 'validate-codex-report.mjs');
const report = (name) => join(here, 'reports', name);

const modern = execFileSync('node', [validate, report('codex-2026-07-11-css-modules-all-3run-resumed.json')], {
  encoding: 'utf8',
});
strictEqual(/OK  Codex report valid/.test(modern), true, 'modern report should be recomputed');

const legacy = execFileSync('node', [validate, report('codex-2026-07-11-css-modules-security-review-jp-1run.json')], {
  encoding: 'utf8',
});
strictEqual(/NOT APPLICABLE.*legacy format/.test(legacy), true, 'legacy report should be explicitly unsupported');

console.log('OK  Codex report validator handles modern and legacy evidence formats');
