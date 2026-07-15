#!/usr/bin/env node
// Merge or verify Codex Frontend Skills guidance in an AGENTS.md managed block.
import { existsSync, lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { join, parse, resolve } from 'node:path';

const check = process.argv.includes('--check');
const args = process.argv.slice(2).filter((arg) => arg !== '--check');
const [targetPath, generatedPath] = args;
if (!targetPath || !generatedPath) {
  console.error('usage: node scripts/merge-agents.mjs <target-AGENTS.md> <generated-AGENTS.md> [--check]');
  process.exit(1);
}

const assertNoSymlinks = (inputPath) => {
  const absolute = resolve(inputPath);
  const root = parse(absolute).root;
  let current = root;
  for (const segment of absolute.slice(root.length).split('/').filter(Boolean)) {
    current = join(current, segment);
    if (existsSync(current) && lstatSync(current).isSymbolicLink()) {
      throw new Error(`refusing symlink path component: ${current}`);
    }
  }
};
assertNoSymlinks(targetPath);

const START = '<!-- codex-frontend-skills:start — managed by install-codex.sh -->';
const END = '<!-- codex-frontend-skills:end -->';
const LEGACY_START = '<!-- fable-skills:start — managed by install-codex.sh -->';
const LEGACY_END = '<!-- fable-skills:end -->';
const current = readFileSync(targetPath, 'utf8');
const generated = readFileSync(generatedPath, 'utf8')
  .replace(/^<!-- GENERATED FILE[^\n]*-->\n?/, '')
  .trim();
const block = `${START}\n${generated}\n${END}`;
const markerPairs = [
  { start: START, end: END, legacy: false },
  { start: LEGACY_START, end: LEGACY_END, legacy: true },
];
const matches = markerPairs.map((pair) => ({
  ...pair,
  starts: [...current.matchAll(new RegExp(pair.start, 'g'))].map((match) => match.index),
  ends: [...current.matchAll(new RegExp(pair.end, 'g'))].map((match) => match.index),
}));
const pairCount = matches.reduce((sum, match) => sum + match.starts.length, 0);
const malformed = matches.some((match) =>
  match.starts.length > 1 || match.ends.length > 1 || match.starts.length !== match.ends.length ||
  (match.starts[0] ?? 0) > (match.ends[0] ?? Infinity),
);
if (malformed || pairCount > 1) {
  console.error(`${targetPath}: malformed, mixed, or duplicate Codex Frontend Skills managed blocks`);
  process.exit(1);
}

const active = matches.find((match) => match.starts.length === 1);
const start = active?.starts[0] ?? -1;
const end = active?.ends[0] ?? -1;
const activeEnd = active?.end ?? END;
if (check) {
  if (start === -1 || active?.legacy || current.slice(start, end + activeEnd.length) !== block) process.exit(1);
  console.log('AGENTS.md: managed Codex Frontend Skills block is current');
  process.exit(0);
}

const next = start === -1
  ? `${current.trimEnd()}\n\n${block}\n`
  : `${current.slice(0, start)}${block}${current.slice(end + activeEnd.length)}`;
writeFileSync(targetPath, next);
console.log(start === -1
  ? 'AGENTS.md: appended managed Codex Frontend Skills block'
  : active?.legacy
    ? 'AGENTS.md: migrated legacy managed block to Codex Frontend Skills'
    : 'AGENTS.md: refreshed managed Codex Frontend Skills block');
