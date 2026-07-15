#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strictEqual } from 'node:assert';

const root = new URL('.', import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), 'codex-frontend-skills-outcome-review-'));
const path = join(dir, 'review.json');
writeFileSync(path, `${JSON.stringify({
  protocol: 'codex-frontend-skills-outcome-review-v2',
  report: 'example.json',
  reviewer: 'independent-reviewer',
  blinded: true,
  reviews: [{
    id: 'form-tripwire-jp', run: 1, verdict: 'pass',
    dimensions: { task_fulfillment: 4, technical_correctness: 3, security: 4, accessibility: 'not_applicable' },
    evidence: ['The retained artifact includes the requested form and server-side validation.'],
  }],
})}\n`);
const output = execFileSync('node', [join(root, 'validate-outcome-review.mjs'), path], { encoding: 'utf8' });
strictEqual(/pass_rate_percent":100/.test(output), true);
console.log('OK  outcome-quality review validation test passed');
