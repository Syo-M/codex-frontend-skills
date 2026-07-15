#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';

const paths = process.argv.slice(2).map((path) => resolve(path));
if (!paths.length) throw new Error('usage: node eval/validate-pre-ship-evidence.mjs <pre-ship.evidence.json> [...]');

const kinds = new Set(['command', 'browser_journey', 'visual', 'audit', 'review', 'human']);
const statuses = new Set(['PASS', 'FAIL', 'NOT_CONFIGURED', 'NOT_APPLICABLE', 'SKIPPED', 'DEGRADED', 'HUMAN_VERIFICATION_REQUIRED']);
const blocking = new Set(['FAIL', 'NOT_CONFIGURED', 'DEGRADED', 'HUMAN_VERIFICATION_REQUIRED']);

for (const path of paths) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const fail = (message) => { throw new Error(`${basename(path)}: ${message}`); };
  if (data.protocol !== 'codex-frontend-skills-pre-ship-evidence-v1') fail('unsupported protocol');
  if (!Number.isFinite(Date.parse(data.generated_at))) fail('generated_at must be an ISO date-time');
  if (!data.scope || typeof data.scope.revision !== 'string' || !data.scope.revision.trim()) fail('scope.revision is required');
  if (!Array.isArray(data.scope.files) || data.scope.files.some((file) => typeof file !== 'string' || !file.trim())) fail('scope.files must be strings');
  if (new Set(data.scope.files).size !== data.scope.files.length) fail('scope.files must be unique');
  if (!Array.isArray(data.checks) || !data.checks.length) fail('checks are required');
  const ids = new Set();
  for (const check of data.checks) {
    if (!/^[a-z0-9][a-z0-9._-]*$/.test(check.id ?? '')) fail('invalid check id');
    if (ids.has(check.id)) fail(`duplicate check id: ${check.id}`);
    ids.add(check.id);
    if (!kinds.has(check.kind)) fail(`invalid kind for ${check.id}`);
    if (!statuses.has(check.status)) fail(`invalid status for ${check.id}`);
    if (typeof check.evidence !== 'string' || !check.evidence.trim()) fail(`evidence required for ${check.id}`);
    if (check.kind === 'command' && ['PASS', 'FAIL'].includes(check.status)) {
      if (typeof check.command !== 'string' || !check.command.trim()) fail(`completed command missing command text: ${check.id}`);
      if (!Number.isInteger(check.exit_code) || check.exit_code < 0 || check.exit_code > 255) fail(`completed command missing exit_code: ${check.id}`);
    }
    if (check.status === 'HUMAN_VERIFICATION_REQUIRED' && !['human', 'browser_journey', 'visual'].includes(check.kind)) {
      fail(`human verification status is incompatible with ${check.kind}: ${check.id}`);
    }
  }
  if (!['READY', 'NOT_READY'].includes(data.verdict)) fail('invalid verdict');
  if (!Array.isArray(data.blockers) || data.blockers.some((item) => typeof item !== 'string' || !item.trim())) fail('blockers must be strings');
  const hasBlockingCheck = data.checks.some((check) => blocking.has(check.status));
  if (data.verdict === 'READY' && (hasBlockingCheck || data.blockers.length)) fail('READY conflicts with blocking evidence');
  if (data.verdict === 'NOT_READY' && !hasBlockingCheck && !data.blockers.length) fail('NOT_READY requires a blocking check or blocker');
  console.log(`OK  pre-ship evidence valid: ${basename(path)} (${data.checks.length} checks, ${data.verdict})`);
}
