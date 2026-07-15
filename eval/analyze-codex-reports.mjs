#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { summarizeOperationalMetrics } from './codex-eval-core.mjs';

const paths = process.argv.slice(2).map((path) => resolve(path));
if (!paths.length) throw new Error('usage: node eval/analyze-codex-reports.mjs <report.json> [...]');
const reports = paths.map((path) => ({ path, report: JSON.parse(readFileSync(path, 'utf8')) }));
const skillFrequency = new Map();
const agentAttemptFrequency = new Map();
const failures = new Map();
for (const { report } of reports) {
  for (const row of report.rows ?? []) {
    for (const run of row.runs ?? []) {
      if (!run.valid) continue;
      for (const skill of run.skills ?? []) skillFrequency.set(skill, (skillFrequency.get(skill) ?? 0) + 1);
      for (const agent of run.agent_attempts ?? []) agentAttemptFrequency.set(agent, (agentAttemptFrequency.get(agent) ?? 0) + 1);
      if (!run.pass) {
        const item = failures.get(row.id) ?? { prompt: row.id, failed_runs: 0, observed_skills: new Set(), observed_agents: new Set() };
        item.failed_runs++;
        for (const skill of run.skills ?? []) item.observed_skills.add(skill);
        for (const agent of [...(run.agents ?? []), ...(run.agent_attempts ?? [])]) item.observed_agents.add(agent);
        failures.set(row.id, item);
      }
    }
  }
}
const ranked = (map) => [...map.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
console.log(JSON.stringify({
  analysis_protocol: 'codex-frontend-skills-local-trend-v2',
  reports: reports.map(({ path, report }) => ({
    report: basename(path),
    summary: report.summary ?? 'NOT CONFIGURED: legacy report has no summary',
    operational_metrics: summarizeOperationalMetrics(report.rows ?? []),
  })),
  skill_frequency: ranked(skillFrequency),
  agent_attempt_frequency: ranked(agentAttemptFrequency),
  priority_failures: [...failures.values()]
    .map((item) => ({ ...item, observed_skills: [...item.observed_skills], observed_agents: [...item.observed_agents] }))
    .sort((a, b) => b.failed_runs - a.failed_runs || a.prompt.localeCompare(b.prompt)),
}, null, 2));
