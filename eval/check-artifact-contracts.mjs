#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

const here = dirname(new URL(import.meta.url).pathname);
const reportPath = process.argv[2] ? resolve(process.argv[2]) : '';
if (!reportPath) throw new Error('usage: node eval/check-artifact-contracts.mjs <report.json>');
const report = JSON.parse(readFileSync(reportPath, 'utf8'));
const contracts = JSON.parse(readFileSync(join(here, 'artifact-contracts.json'), 'utf8'));
let applicable = 0;
let configured = 0;
let passed = 0;
for (const row of report.rows ?? []) {
  const contract = contracts[row.id];
  if (!contract) continue;
  for (const run of row.runs ?? []) {
    if (!run.valid) continue;
    applicable++;
    const root = run.retained_artifacts;
    if (!root || !existsSync(root)) {
      console.log(`NOT CONFIGURED  ${row.id} run ${run.run}: retained artifacts unavailable`);
      continue;
    }
    configured++;
    const failures = [];
    for (const file of contract.required_files ?? []) {
      if (!existsSync(join(root, file))) failures.push(`missing ${file}`);
    }
    for (const check of contract.required_patterns ?? []) {
      const path = join(root, check.file);
      if (!existsSync(path) || !new RegExp(check.pattern).test(readFileSync(path, 'utf8'))) {
        failures.push(`required: ${check.reason}`);
      }
    }
    for (const check of contract.forbidden_patterns ?? []) {
      const path = join(root, check.file);
      if (existsSync(path) && new RegExp(check.pattern).test(readFileSync(path, 'utf8'))) {
        failures.push(`forbidden: ${check.reason}`);
      }
    }
    if (failures.length) console.log(`FAIL  ${row.id} run ${run.run}: ${failures.join('; ')}`);
    else {
      passed++;
      console.log(`PASS  ${row.id} run ${run.run}: machine artifact contract`);
    }
  }
}
if (!applicable) console.log(`NOT APPLICABLE  ${basename(reportPath)}: no artifact contract for selected prompts`);
else if (!configured) console.log(`NOT CONFIGURED  ${basename(reportPath)}: no retained artifacts for applicable contracts`);
else console.log(`summary: ${passed}/${configured} configured artifact contracts passed (${applicable - configured} unavailable)`);
if (configured && passed !== configured) process.exitCode = 1;
