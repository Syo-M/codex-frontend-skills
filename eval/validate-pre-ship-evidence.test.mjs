#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { strictEqual } from 'node:assert';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'codex-frontend-skills-pre-ship-'));
const validator = join(here, 'validate-pre-ship-evidence.mjs');
const base = {
  protocol: 'codex-frontend-skills-pre-ship-evidence-v1',
  generated_at: '2026-07-15T09:00:00.000Z',
  scope: { revision: 'WORKTREE', files: ['src/Form.tsx'] },
  checks: [{ id: 'typecheck', kind: 'command', status: 'PASS', command: 'npm run typecheck', exit_code: 0, evidence: 'Zero diagnostics.' }],
  verdict: 'READY',
  blockers: [],
};
const valid = join(temp, 'valid.json');
writeFileSync(valid, `${JSON.stringify(base)}\n`);
strictEqual(spawnSync('node', [validator, valid]).status, 0, 'valid evidence should pass');

const invalid = join(temp, 'invalid.json');
writeFileSync(invalid, `${JSON.stringify({
  ...base,
  checks: [...base.checks, { id: 'manual-a11y', kind: 'human', status: 'HUMAN_VERIFICATION_REQUIRED', evidence: 'Screen reader pending.' }],
})}\n`);
strictEqual(spawnSync('node', [validator, invalid]).status, 1, 'READY must reject unresolved human evidence');
console.log('OK  pre-ship evidence validation distinguishes ready from unresolved evidence');
