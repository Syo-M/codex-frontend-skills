#!/usr/bin/env node
// Verify Codex skill references and public documentation inventory.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('..', import.meta.url)));
const skills = new Set(readdirSync(join(root, '.agents/skills')));
const failures = [];
const fail = (message) => failures.push(message);

for (const path of ['AGENTS.md', 'templates/AGENTS.project.md', 'README.md', 'SECURITY.md']) {
  if (!existsSync(join(root, path))) fail(`missing required documentation: ${path}`);
}
const guide = readFileSync(join(root, 'templates/AGENTS.project.md'), 'utf8');
for (const match of guide.matchAll(/^\|[^|]+\|\s*`([a-z0-9-]+)`\s*\|$/gm)) {
  if (!skills.has(match[1])) fail(`project guide references unknown skill: ${match[1]}`);
}
const readme = readFileSync(join(root, 'README.md'), 'utf8');
for (const skill of skills) {
  if (!readme.includes(`\`${skill}\``)) fail(`README does not list skill: ${skill}`);
}
for (const path of ['.claude', '.claude-plugin', 'CLAUDE.md', 'core', 'plugin']) {
  if (existsSync(join(root, path))) fail(`Claude-only artifact remains: ${path}`);
}
if (failures.length) {
  failures.forEach((message) => console.error(`FAIL  ${message}`));
  process.exit(1);
}
console.log(`OK  Codex cross-references: ${skills.size} skills and public docs are consistent`);

