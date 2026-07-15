#!/usr/bin/env node
import { strictEqual } from 'node:assert';
import { chmodSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const runner = join(here, 'run-codex-eval.mjs');
const validator = join(here, 'validate-codex-report.mjs');
const temp = mkdtempSync(join(tmpdir(), 'codex-frontend-skills-eval-runner-test-'));
const bin = join(temp, 'bin');
mkdirSync(bin);
const codex = join(bin, 'codex');
writeFileSync(codex, `#!/bin/sh
if [ "$1" = "--version" ]; then
  echo "codex-cli test"
  exit 0
fi
echo "You've hit your usage limit. Try again later." >&2
exit 1
`);
chmodSync(codex, 0o755);
const env = { ...process.env, PATH: `${bin}:${process.env.PATH}` };
const run = (args) => spawnSync(process.execPath, [runner, ...args], { cwd: root, env, encoding: 'utf8' });

try {
  const reportPath = join(temp, 'quota-partial.json');
  const quota = run([
    '--only', 'security-review-jp', '--runs', '3', '--persistent-agent-jobs',
    '--report', reportPath, '--workdir', join(temp, 'workdir'),
  ]);
  strictEqual(quota.status, 1, quota.stderr);
  strictEqual(/STOP  quota-limited/.test(quota.stdout), true, quota.stdout);
  const report = JSON.parse(readFileSync(reportPath, 'utf8'));
  strictEqual(report.complete, false);
  strictEqual(report.halt_reason, 'quota-limited');
  strictEqual(report.summary.completed_expected_runs, 1);
  strictEqual(report.summary.pending_runs, 2);
  strictEqual(report.rows[0].runs[0].attempts, 1, 'quota errors must not retry');
  strictEqual(report.rows[0].runs[1].pending, true);
  strictEqual(report.rows[0].runs[2].pending, true);

  const valid = spawnSync(process.execPath, [validator, reportPath], { cwd: root, encoding: 'utf8' });
  strictEqual(valid.status, 0, valid.stderr);

  const resumeCheck = run(['--resume-report', reportPath, '--persistent-agent-jobs', '--resume-check']);
  strictEqual(resumeCheck.status, 0, resumeCheck.stderr);
  strictEqual(/3 incomplete or invalid run\(s\) remain/.test(resumeCheck.stdout), true, resumeCheck.stdout);

  const missingModel = run(['--dry-run', '--only', 'security-review-jp', '--require-model']);
  strictEqual(missingModel.status, 1);
  strictEqual(/--require-model requires --model/.test(missingModel.stderr), true);
  const pinnedModel = run(['--dry-run', '--only', 'security-review-jp', '--require-model', '--model', 'test-model']);
  strictEqual(pinnedModel.status, 0, pinnedModel.stderr);
} finally {
  rmSync(temp, { recursive: true, force: true });
}

console.log('OK  Codex runner stops on quota and enforces explicit-model requests');
