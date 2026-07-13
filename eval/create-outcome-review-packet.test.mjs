#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { strictEqual } from 'node:assert';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const output = join(mkdtempSync(join(tmpdir(), 'fable-review-packet-')), 'packet');
execFileSync('node', [
  join(here, 'create-outcome-review-packet.mjs'),
  join(here, 'reports', 'codex-2026-07-12-css-modules-form-tripwire-jp-1run.json'),
  '--output', output,
], { encoding: 'utf8' });
const packet = JSON.parse(readFileSync(join(output, 'packet.json'), 'utf8'));
strictEqual(packet.blinded_to_skill_expectations, true);
strictEqual(packet.source_reports.length, 1);
strictEqual(packet.cases.length, 1);
strictEqual(existsSync(join(output, packet.cases[0].changed_artifacts[0])), true);
strictEqual(Object.hasOwn(packet.cases[0], 'skills'), false);
console.log('OK  blinded outcome-review packet contains only request and changed artifacts');
