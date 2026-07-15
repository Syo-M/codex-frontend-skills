#!/usr/bin/env node
// Export only task requirements and changed artifacts for a local human review.
// It deliberately omits expected skills/agents and the source report itself.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';

const value = (name) => {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : '';
};
const output = value('output') ? resolve(value('output')) : '';
const reportPaths = process.argv.slice(2).filter((argument, index, argumentsList) =>
  !argument.startsWith('--') && argumentsList[index - 1] !== '--output',
).map((reportPath) => resolve(reportPath));
if (!reportPaths.length || !output) {
  throw new Error('usage: node eval/create-outcome-review-packet.mjs <report.json> [more-report.json ...] --output <new-directory>');
}
if (existsSync(output)) throw new Error(`output already exists: ${output}`);
const here = dirname(new URL(import.meta.url).pathname);
const reports = reportPaths.map((reportPath) => ({
  path: reportPath,
  data: JSON.parse(readFileSync(reportPath, 'utf8')),
}));
const { prompts } = JSON.parse(readFileSync(join(here, 'golden-prompts.json'), 'utf8'));
const promptById = new Map(prompts.map((prompt) => [prompt.id, prompt.prompt]));
const cases = [];
const identities = new Set();

for (const { path: reportPath, data: report } of reports) {
  const sourceReport = basename(reportPath);
  for (const row of report.rows ?? []) {
    for (const run of row.runs ?? []) {
      if (!run.valid || !run.retained_artifacts || !existsSync(run.retained_artifacts)) continue;
      const identity = `${sourceReport}:${row.id}#${run.run}`;
      if (identities.has(identity)) throw new Error(`duplicate review identity across reports: ${identity}`);
      const changed = [
        ...(run.artifact_manifest?.added ?? []),
        ...(run.artifact_manifest?.modified ?? []),
      ].sort();
      if (!changed.length) continue;
      identities.add(identity);
      const caseId = `case-${String(cases.length + 1).padStart(3, '0')}`;
      const caseDir = join(output, 'artifacts', caseId);
      const copied = [];
      for (const artifact of changed) {
        if (artifact.startsWith('/') || artifact.split('/').includes('..')) throw new Error(`unsafe artifact path: ${artifact}`);
        const source = join(run.retained_artifacts, artifact);
        if (!existsSync(source)) continue;
        const destination = join(caseDir, artifact);
        mkdirSync(dirname(destination), { recursive: true });
        cpSync(source, destination);
        copied.push(relative(output, destination));
      }
      cases.push({
        case_id: caseId,
        review_identity: { id: row.id, run: run.run, source_report: sourceReport },
        user_request: promptById.get(row.id) ?? 'Unavailable: prompt id is not in the local golden set.',
        changed_artifacts: copied,
        review_dimensions: ['task_fulfillment', 'technical_correctness', 'security', 'accessibility'],
      });
    }
  }
}
mkdirSync(output, { recursive: true });
writeFileSync(join(output, 'packet.json'), `${JSON.stringify({
  protocol: 'codex-frontend-skills-outcome-review-packet-v2',
  source_reports: reportPaths.map((reportPath) => basename(reportPath)),
  blinded_to_skill_expectations: true,
  reviewer_instructions: [
    'Review only the copied artifacts and user request in each case.',
    'Do not inspect the original report, repository rules, or skill/agent metadata.',
    'Score each listed dimension from 0 to 4; use not_applicable only for security or accessibility.',
    'Record concrete file-based evidence for every verdict.',
  ],
  cases,
}, null, 2)}\n`);
writeFileSync(join(output, 'review.template.json'), `${JSON.stringify({
  protocol: 'codex-frontend-skills-outcome-review-v2',
  reports: reportPaths.map((reportPath) => basename(reportPath)),
  reviewer: 'replace-with-reviewer-identity',
  blinded: true,
  reviews: cases.map(({ review_identity }) => ({
    ...review_identity,
    verdict: 'replace-with-pass-or-fail',
    dimensions: {
      task_fulfillment: 0,
      technical_correctness: 0,
      security: 'not_applicable',
      accessibility: 'not_applicable',
    },
    evidence: ['replace with concrete file-based evidence'],
  })),
}, null, 2)}\n`);
console.log(`OK  outcome review packet: ${cases.length} case(s) → ${output}`);
