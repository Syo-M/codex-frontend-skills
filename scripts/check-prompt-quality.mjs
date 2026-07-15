#!/usr/bin/env node
// Semantic checks for Codex skill quality and profile consistency.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const failures = [];
const fail = (message) => failures.push(message);
const sourceSkillsDir = join(root, '.agents/skills');
const sourceSkills = readdirSync(sourceSkillsDir).filter((name) => statSync(join(sourceSkillsDir, name)).isDirectory());

for (const skill of sourceSkills) {
  const source = readFileSync(join(sourceSkillsDir, skill, 'SKILL.md'), 'utf8');
  const lines = source.split('\n');
  if (lines.length > 500) fail(`${skill}: SKILL.md exceeds 500 lines (${lines.length})`);
  if (!new RegExp(`^name:\\s*${skill}$`, 'm').test(source)) fail(`${skill}: name does not match directory`);
  if (!/^description:\s*.+日本語の依頼例.+$/m.test(source)) fail(`${skill}: description lacks Japanese trigger examples`);
  if (/\b(TODO|TBD|FIXME)\b/.test(source)) fail(`${skill}: unresolved placeholder in skill`);
  lines.forEach((line, index) => {
    const lower = line.toLowerCase();
    const prohibited = /(never|do not|don't|deny|blocked|not use|禁止|使わない)/.test(lower);
    if (/`?npx\s+[a-z@]/i.test(line) && !prohibited) fail(`${skill}:${index + 1}: unreviewed npx execution`);
    if (/`?npm\s+(exec|pack)\b/i.test(line) && !prohibited) fail(`${skill}:${index + 1}: unsafe package execution guidance`);
  });
}

for (const [skill, claim] of [
  ['codex-imagegen', 'no per-call billing'],
  ['codex-imagegen', 'dozens of images per session is fine'],
]) {
  if (readFileSync(join(sourceSkillsDir, skill, 'SKILL.md'), 'utf8').toLowerCase().includes(claim)) {
    fail(`${skill}: volatile usage claim must not be hard-coded`);
  }
}
if (/mark it priority \(`priority` in next\/image/i.test(readFileSync(join(sourceSkillsDir, 'images-media/SKILL.md'), 'utf8'))) {
  fail('images-media: recommends deprecated Next.js priority prop without version handling');
}

const guide = readFileSync(join(root, 'templates/AGENTS.project.md'), 'utf8');
if (Buffer.byteLength(guide) > 32 * 1024) fail('project AGENTS guide exceeds Codex 32 KiB instruction budget');
if (!readFileSync(join(root, 'SECURITY.md'), 'utf8').includes('AGENTS.md')) {
  fail('SECURITY.md must cover the installed AGENTS.md floor');
}

const allProfileSkills = new Set([...sourceSkills, 'tailwind']);
const temp = mkdtempSync(join(tmpdir(), 'codex-frontend-skills-quality-'));
try {
  for (const profile of ['css-modules', 'tailwind', 'minimal']) {
    const output = join(temp, profile);
    execFileSync('node', ['scripts/build-codex.mjs', '--profile', profile, '--output-root', output], { cwd: root, stdio: 'ignore' });
    const selected = new Set(readdirSync(join(output, '.agents/skills')));
    for (const skill of selected) {
      const source = readFileSync(join(output, '.agents/skills', skill, 'SKILL.md'), 'utf8');
      for (const [index, line] of source.split('\n').entries()) {
        const conditional = /(active styling|profile|if .*installed|when .*installed|no styling skill)/i.test(line);
        for (const match of line.matchAll(/`([a-z][a-z0-9-]+)`/g)) {
          if (allProfileSkills.has(match[1]) && !selected.has(match[1]) && !conditional) {
            fail(`${profile}/${skill}:${index + 1}: references absent skill ${match[1]}`);
          }
        }
      }
    }
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}

if (failures.length) {
  failures.forEach((message) => console.error(`FAIL  ${message}`));
  process.exit(1);
}
console.log(`OK  Codex prompt quality: ${sourceSkills.length} source skills and 3 profiles`);
