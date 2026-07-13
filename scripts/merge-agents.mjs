#!/usr/bin/env node
// Merge or verify generated Fable guidance in an existing AGENTS.md managed block.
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

const START = '<!-- fable-skills:start — managed by install-codex.sh -->';
const END = '<!-- fable-skills:end -->';
const current = readFileSync(targetPath, 'utf8');
const generated = readFileSync(generatedPath, 'utf8')
  .replace(/^<!-- GENERATED FILE[^\n]*-->\n?/, '')
  .trim();
const block = `${START}\n${generated}\n${END}`;
const starts = [...current.matchAll(new RegExp(START, 'g'))].map((match) => match.index);
const ends = [...current.matchAll(new RegExp(END, 'g'))].map((match) => match.index);
if (starts.length > 1 || ends.length > 1 || starts.length !== ends.length || (starts[0] ?? 0) > (ends[0] ?? Infinity)) {
  console.error(`${targetPath}: malformed or duplicate fable-skills managed blocks`);
  process.exit(1);
}

const start = starts[0] ?? -1;
const end = ends[0] ?? -1;
if (check) {
  if (start === -1 || current.slice(start, end + END.length) !== block) process.exit(1);
  console.log('AGENTS.md: managed Fable block is current');
  process.exit(0);
}

const next = start === -1
  ? `${current.trimEnd()}\n\n${block}\n`
  : `${current.slice(0, start)}${block}${current.slice(end + END.length)}`;
writeFileSync(targetPath, next);
console.log(start === -1 ? 'AGENTS.md: appended managed Fable block' : 'AGENTS.md: refreshed managed Fable block');
