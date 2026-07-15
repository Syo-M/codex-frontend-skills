#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { strictEqual } from 'node:assert';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'codex-frontend-skills-review-packet-'));
const retained = join(temp, 'retained');
const output = join(temp, 'packet');
const artifact = 'src/components/ContactForm.tsx';
mkdirSync(join(retained, 'src/components'), { recursive: true });
writeFileSync(join(retained, artifact), 'export const ContactForm = () => null;\n');
const report = join(temp, 'report.json');
writeFileSync(report, JSON.stringify({
  rows: [{
    id: 'form-tripwire-jp',
    runs: [{
      run: 1,
      valid: true,
      retained_artifacts: retained,
      artifact_manifest: { added: [artifact], modified: [] },
    }],
  }],
}, null, 2));

execFileSync('node', [
  join(here, 'create-outcome-review-packet.mjs'),
  report,
  '--output', output,
], { encoding: 'utf8' });
const packet = JSON.parse(readFileSync(join(output, 'packet.json'), 'utf8'));
strictEqual(packet.blinded_to_skill_expectations, true);
strictEqual(packet.source_reports.length, 1);
strictEqual(packet.cases.length, 1);
strictEqual(existsSync(join(output, packet.cases[0].changed_artifacts[0])), true);
strictEqual(Object.hasOwn(packet.cases[0], 'skills'), false);
console.log('OK  blinded outcome-review packet contains only request and changed artifacts');
