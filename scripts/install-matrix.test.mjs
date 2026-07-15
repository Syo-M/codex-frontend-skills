#!/usr/bin/env node
// Integration coverage for the Codex-only installation path.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { strictEqual } from 'node:assert';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const install = join(root, 'install.sh');
const sandbox = mkdtempSync(join(tmpdir(), 'codex-frontend-skills-install-'));
const run = (target, ...args) => execFileSync(install, [target, ...args], { encoding: 'utf8' });
const assertFile = (path, message) => strictEqual(existsSync(path), true, message);
const stamp = (target) => readFileSync(join(target, '.codex/codex-frontend-skills-version'), 'utf8');

// Fresh Tailwind install preserves consumer AGENTS.md and installs no other-agent files.
const tailwind = join(sandbox, 'tailwind');
mkdirSync(tailwind, { recursive: true });
writeFileSync(join(tailwind, 'AGENTS.md'), '# Consumer rules\n\nKeep this text.\n');
run(tailwind, '--styling', 'tailwind', '--force', '--no-merge');
assertFile(join(tailwind, '.agents/skills/tailwind/SKILL.md'), 'tailwind skill should install');
assertFile(join(tailwind, '.codex/agents/security-reviewer.toml'), 'custom agent should install');
strictEqual(existsSync(join(tailwind, '.agents/skills/css-modules')), false, 'tailwind excludes CSS Modules');
strictEqual(readFileSync(join(tailwind, 'AGENTS.md'), 'utf8').includes('Keep this text.'), true, 'consumer guidance must survive');
strictEqual(stamp(tailwind).includes('source: https://github.com/Syo-M/codex-frontend-skills'), true, 'stamp source must be public repo');

// Minimal profile excludes both styling rulebooks.
const minimal = join(sandbox, 'minimal');
mkdirSync(minimal, { recursive: true });
run(minimal, '--styling', 'minimal', '--force');
assertFile(join(minimal, '.agents/skills/react-patterns/SKILL.md'), 'baseline skill should install');
strictEqual(existsSync(join(minimal, '.agents/skills/css-modules')), false, 'minimal excludes CSS Modules');
strictEqual(existsSync(join(minimal, '.agents/skills/tailwind')), false, 'minimal excludes Tailwind');

// A customization survives a safe update, is reported by --check, and changes
// only after explicit --force.
const update = join(sandbox, 'update');
mkdirSync(update, { recursive: true });
run(update, '--styling', 'css-modules', '--force');
const customSkill = join(update, '.agents/skills/css-modules/SKILL.md');
writeFileSync(customSkill, `${readFileSync(customSkill, 'utf8')}\n<!-- consumer customization -->\n`);
run(update, '--styling', 'css-modules');
strictEqual(readFileSync(customSkill, 'utf8').includes('consumer customization'), true, 'safe update preserves customization');
strictEqual(/differ|customized/.test(run(update, '--styling', 'css-modules', '--check')), true, '--check exposes customization');
run(update, '--styling', 'css-modules', '--force');
strictEqual(readFileSync(customSkill, 'utf8').includes('consumer customization'), false, '--force replaces customization');

// Profile switches stay non-destructive but must disclose a mixed installation.
const switched = join(sandbox, 'switch');
mkdirSync(switched, { recursive: true });
run(switched, '--styling', 'tailwind', '--force');
strictEqual(/WARNING: old profile skills remain/.test(run(switched, '--styling', 'minimal')), true, 'profile switch must disclose leftovers');

// Existing installations keep consumer text while their legacy managed block
// is migrated to the Codex-native product identifier.
const legacy = join(sandbox, 'legacy');
mkdirSync(join(legacy, '.codex'), { recursive: true });
writeFileSync(join(legacy, 'AGENTS.md'), [
  '# Consumer rules',
  '',
  '<!-- fable-skills:start — managed by install-codex.sh -->',
  'old managed content',
  '<!-- fable-skills:end -->',
  '',
  'Keep this consumer text.',
  '',
].join('\n'));
writeFileSync(join(legacy, '.codex/fable-skills-version'), 'version: legacy\n');
run(legacy, '--styling', 'css-modules', '--force');
const migrated = readFileSync(join(legacy, 'AGENTS.md'), 'utf8');
strictEqual(migrated.includes('<!-- codex-frontend-skills:start'), true, 'legacy block should migrate');
strictEqual(migrated.includes('<!-- fable-skills:start'), false, 'legacy marker should be retired');
strictEqual(migrated.includes('Keep this consumer text.'), true, 'migration must preserve consumer guidance');
assertFile(join(legacy, '.codex/codex-frontend-skills-version'), 'migration should write the canonical stamp');

console.log('OK  Codex install matrix: profiles, merge, customization, and switch warning');
