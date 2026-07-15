#!/usr/bin/env node
// Generates the Codex plugin from Codex-native repo skills.
// Custom agents remain project configuration under .codex/agents because the
// current Codex plugin structure does not define an agents component.
import {
  cpSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
const outputRoot = join(root, 'plugins', 'codex-frontend-skills');
const legacyOutputRoot = join(root, 'plugins', 'fable-frontend');
const failures = [];

const version = readFileSync(join(root, 'CHANGELOG.md'), 'utf8')
  .match(/^## \[(\d+\.\d+\.\d+)\]/m)?.[1];
if (!version) throw new Error('Cannot read a semver version from CHANGELOG.md');

const manifest = {
  name: 'codex-frontend-skills',
  version,
  description:
    'Codex-native frontend workflows for React, Next.js, Vite, Astro, accessibility, security, and testing.',
  author: {
    name: 'Syo-M',
    url: 'https://github.com/Syo-M',
  },
  repository: 'https://github.com/Syo-M/codex-frontend-skills',
  license: 'MIT',
  keywords: ['frontend', 'react', 'nextjs', 'astro', 'security', 'a11y', 'testing'],
  skills: './skills/',
  interface: {
    displayName: 'Codex Frontend Skills',
    shortDescription: 'Frontend implementation, review, and testing workflows',
    longDescription:
      'Reusable Codex skills for frontend architecture, implementation, accessibility, security, testing, and pre-ship verification.',
    developerName: 'Syo-M',
    category: 'Developer Tools',
    capabilities: [],
    defaultPrompt: [
      'Build this frontend change using the relevant Codex Frontend Skills.',
      'Review this frontend change for security and accessibility.',
      'Run the Codex Frontend Skills pre-ship verification workflow.',
    ],
  },
};

const writeOrCheck = (path, expected) => {
  if (check) {
    if (!existsSync(path) || readFileSync(path, 'utf8') !== expected) {
      failures.push(`${relative(root, path)} is stale or missing`);
    }
    return;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, expected);
};

const copyTree = (sourceDir, targetDir) => {
  if (!check) mkdirSync(targetDir, { recursive: true });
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

writeOrCheck(
  join(outputRoot, '.codex-plugin', 'plugin.json'),
  `${JSON.stringify(manifest, null, 2)}\n`,
);
// Do not use the committed .agents/ tree as the plugin source. It is a derived
// intermediate; doing so can make both generated trees stale in the same way
// while --check incorrectly reports the plugin as fresh. Generate an isolated
// Codex distribution directly from authoritative sources for every build/check.
if (check && existsSync(legacyOutputRoot)) {
  failures.push('plugins/fable-frontend is a retired plugin directory; rebuild to migrate it');
} else if (!check) {
  rmSync(legacyOutputRoot, { recursive: true, force: true });
}

const generatedRoot = mkdtempSync(join(tmpdir(), 'codex-frontend-skills-plugin-'));
try {
  execFileSync(
    'node',
    [join(root, 'scripts', 'build-codex.mjs'), '--profile', 'css-modules', '--output-root', generatedRoot],
    { cwd: root, stdio: 'pipe' },
  );
  copyTree(join(generatedRoot, '.agents', 'skills'), join(outputRoot, 'skills'));
} finally {
  rmSync(generatedRoot, { recursive: true, force: true });
}

if (check && failures.length > 0) {
  for (const failure of failures) console.error(`FAIL  ${failure}`);
  process.exit(1);
}

console.log(
  check
    ? `OK  Codex plugin is fresh (codex-frontend-skills v${version})`
    : `OK  Codex plugin generated (codex-frontend-skills v${version})`,
);
