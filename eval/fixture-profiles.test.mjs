#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { strictEqual } from 'node:assert';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const { prompts } = JSON.parse(readFileSync(join(here, 'golden-prompts.json'), 'utf8'));
const fixtures = {
  'vite-react': join(here, 'fixtures'),
  nextjs: join(here, 'fixtures-nextjs'),
  astro: join(here, 'fixtures-astro'),
};
for (const prompt of prompts.filter((prompt) => prompt.fixture_profile)) {
  const fixture = fixtures[prompt.fixture_profile];
  strictEqual(Boolean(fixture), true, `${prompt.id}: unknown fixture profile`);
  strictEqual(existsSync(join(fixture, 'package.json')), true, `${prompt.id}: fixture package missing`);
}
const nextPackage = readFileSync(join(fixtures.nextjs, 'package.json'), 'utf8');
const astroPackage = readFileSync(join(fixtures.astro, 'package.json'), 'utf8');
strictEqual(nextPackage.includes('"next"'), true, 'Next.js fixture must declare next');
strictEqual(astroPackage.includes('"astro"'), true, 'Astro fixture must declare astro');
strictEqual(existsSync(join(fixtures.nextjs, 'app', 'page.tsx')), true, 'Next.js App Router fixture missing page');
strictEqual(existsSync(join(fixtures.astro, 'src', 'pages', 'index.astro')), true, 'Astro page fixture missing');
console.log('OK  fixture profiles: Vite/Next.js/Astro prompts and scaffold evidence are valid');
