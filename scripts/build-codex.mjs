#!/usr/bin/env node
// Build a profile-specific Codex distribution from Codex-native sources.
//
//   node scripts/build-codex.mjs
//   node scripts/build-codex.mjs --check
//   node scripts/build-codex.mjs --profile tailwind --output-root /tmp/output
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const valueAfter = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] && !process.argv[index + 1].startsWith('--')
    ? process.argv[index + 1]
    : fallback;
};
const check = process.argv.includes('--check');
const profile = valueAfter('profile', 'css-modules');
const outputRoot = resolve(valueAfter('output-root', root));
if (!/^[a-z0-9-]+$/.test(profile)) throw new Error(`Invalid styling profile name: ${profile}`);
if (check && (profile !== 'css-modules' || outputRoot !== resolve(root))) {
  throw new Error('--check validates only the committed css-modules distribution');
}

const profileDir = join(root, 'profiles', profile);
const profilePath = join(profileDir, 'profile.json');
if (!existsSync(profilePath)) throw new Error(`Unknown styling profile: ${profile}`);
const profileConfig = JSON.parse(readFileSync(profilePath, 'utf8'));
const interfaces = JSON.parse(
  readFileSync(join(root, 'platforms', 'codex', 'skill-interfaces.json'), 'utf8'),
);
const failures = [];

const guideFor = () => {
  let guide = readFileSync(join(root, 'templates', 'AGENTS.project.md'), 'utf8');
  const stylingLine = /^- Styling:.*$/m;
  const stylingRow = /^\| Styles, design tokens, responsive \| \`css-modules\` \|$/m;

  if (profile === 'tailwind') {
    guide = guide.replace(
      stylingLine,
      '- Styling: **Tailwind CSS v4** with \`@theme\` tokens. Do not concatenate dynamic class names; follow the \`tailwind\` skill.',
    ).replace(stylingRow, '| Styles, tokens, responsive | \`tailwind\` |');
  } else if (profile === 'minimal') {
    guide = guide.replace(
      stylingLine,
      '- Styling: follow the repository’s established system. Do not introduce a styling framework or inline styles without explicit approval.',
    ).replace(stylingRow, '');
  }
  return guide;
};

const writeOrCheck = (path, content) => {
  if (check) {
    if (!existsSync(path) || readFileSync(path, 'utf8') !== content) {
      failures.push(`${relative(root, path)} is stale or missing`);
    }
    return;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
};

const copyTree = (sourceDir, targetDir) => {
  for (const entry of readdirSync(sourceDir)) {
    const source = join(sourceDir, entry);
    const target = join(targetDir, entry);
    if (statSync(source).isDirectory()) {
      copyTree(source, target);
    } else if (check) {
      if (!existsSync(target) || Buffer.compare(readFileSync(source), readFileSync(target)) !== 0) {
        failures.push(`${relative(root, target)} is stale or missing`);
      }
    } else {
      mkdirSync(dirname(target), { recursive: true });
      cpSync(source, target);
    }
  }
};

const openAiYaml = (skill) => {
  const metadata = interfaces[skill];
  if (!metadata) throw new Error(`Missing Codex interface metadata for skill: ${skill}`);
  for (const key of ['display_name', 'short_description', 'default_prompt']) {
    if (!metadata[key]) throw new Error(`Missing ${key} for skill: ${skill}`);
  }
  if (metadata.short_description.length < 25 || metadata.short_description.length > 64) {
    throw new Error(`short_description for ${skill} must be 25-64 characters`);
  }
  if (!metadata.default_prompt.includes(`$${skill}`)) {
    throw new Error(`default_prompt for ${skill} must mention $${skill}`);
  }
  return [
    'interface:',
    `  display_name: ${JSON.stringify(metadata.display_name)}`,
    `  short_description: ${JSON.stringify(metadata.short_description)}`,
    `  default_prompt: ${JSON.stringify(metadata.default_prompt)}`,
    '',
  ].join('\n');
};

const excluded = new Set(profileConfig.excludes?.skills ?? []);
const skills = new Map(
  readdirSync(join(root, '.agents', 'skills'))
    .filter((name) => !excluded.has(name))
    .map((name) => [name, join(root, '.agents', 'skills', name)]),
);
for (const added of profileConfig.adds?.skills ?? []) {
  const source = join(profileDir, added);
  skills.set(basename(source), source);
}

// The repository root has maintenance guidance. A built consumer distribution
// gets the profile-specific project guide; do not overwrite the repository's
// own AGENTS.md when checking or refreshing its source tree.
if (outputRoot !== resolve(root)) writeOrCheck(join(outputRoot, 'AGENTS.md'), guideFor());
writeOrCheck(join(outputRoot, '.codex', 'hooks.json'), `${JSON.stringify({ hooks: {} }, null, 2)}\n`);

for (const [skill, source] of skills) {
  const target = join(outputRoot, '.agents', 'skills', skill);
  copyTree(source, target);
  const metadata = join(target, 'agents', 'openai.yaml');
  if (!existsSync(join(source, 'agents', 'openai.yaml'))) writeOrCheck(metadata, openAiYaml(skill));
}
copyTree(join(root, '.codex', 'agents'), join(outputRoot, '.codex', 'agents'));

if (check && failures.length) {
  failures.forEach((failure) => console.error(`FAIL  ${failure}`));
  process.exit(1);
}
console.log(
  check
    ? `OK  Codex distribution is fresh (${profile}: project guide, skills, agents, metadata)`
    : `OK  Codex distribution built (${profile}: project guide, skills, agents, metadata)`,
);
