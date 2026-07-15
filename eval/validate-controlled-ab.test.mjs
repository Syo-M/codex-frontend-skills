#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { strictEqual } from 'node:assert';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'codex-frontend-skills-controlled-ab-'));
const path = join(temp, 'comparison.json');
const outcome = (score) => ({ completed: true, reviewer_score: score, defects: 1, tool_calls: 10, duration_ms: 1000, regressions: 0 });
writeFileSync(path, `${JSON.stringify({
  protocol: 'codex-frontend-skills-controlled-ab-v1',
  comparison_id: 'dialog-three-seed',
  model: 'explicit-model-id',
  prompt_set_sha256: 'a'.repeat(64),
  blinded_review: true,
  same_conditions: { model: true, prompt: true, fixture: true, budget: true, permissions: true },
  pairs: ['one', 'two', 'three'].map((seed, index) => ({
    task_id: 'accessible-dialog', seed,
    with_skills: outcome(92 + index),
    without_skills: outcome(80 + index),
  })),
})}\n`);
const result = spawnSync('node', [join(here, 'validate-controlled-ab.mjs'), path], { encoding: 'utf8' });
strictEqual(result.status, 0, result.stderr);
const summary = JSON.parse(result.stdout);
strictEqual(summary.paired_runs, 3);
strictEqual(summary.delta_with_minus_without.median_reviewer_score, 12);
console.log('OK  controlled A/B validator requires paired three-seed evidence');
