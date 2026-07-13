#!/usr/bin/env node
import { deepStrictEqual, strictEqual, throws } from 'node:assert';
import { readFileSync } from 'node:fs';
import { rowStatus, scorePrompt, summarizeOperationalMetrics, summarizeRows, validateCodexPrompt } from './codex-eval-core.mjs';

const outputSchema = readFileSync(new URL('./codex-observation.schema.json', import.meta.url), 'utf8');
strictEqual(outputSchema.includes('"uniqueItems"'), false, 'Codex response_format rejects uniqueItems');

const observed = (skills = [], agents = [], agentAttempts = []) => ({
  skills,
  agents,
  agent_attempts: agentAttempts,
  summary: 'test',
});

strictEqual(scorePrompt({ skills_all: ['a', 'b'] }, observed(['a', 'b'])), true);
strictEqual(scorePrompt({ skills_all: ['a', 'b'] }, observed(['a'])), false);
strictEqual(scorePrompt({ skills_any: ['a', 'b'] }, observed(['b'])), true);
strictEqual(scorePrompt({ agents_any: ['reviewer'] }, observed([], ['reviewer'])), true);
strictEqual(scorePrompt({ agents_any: ['reviewer'] }, observed([], [], ['reviewer'])), true);
strictEqual(
  scorePrompt(
    { skills_any: ['a'], agents_any: ['reviewer'], any_group_mode: 'either' },
    observed(['a']),
  ),
  true,
);
strictEqual(scorePrompt({ forbid_skills: ['nextjs'] }, observed(['nextjs'])), false);
strictEqual(scorePrompt({ forbid_all: true }, observed()), true);
strictEqual(scorePrompt({ forbid_all: true }, observed(['a'])), false);
strictEqual(rowStatus({ valid: 3, passed: 3 }, 3), 'PASS');
strictEqual(rowStatus({ valid: 1, passed: 1 }, 3), 'INCOMPLETE');
strictEqual(rowStatus({ valid: 3, passed: 2 }, 3), 'FAIL');
strictEqual(
  scorePrompt(
    { agents_any: ['reviewer'], codex_skills_any: ['fallback'], codex_any_group_mode: 'either' },
    observed(['fallback']),
  ),
  true,
);

validateCodexPrompt({ id: 'skill', skills_any: ['a'] });
validateCodexPrompt({ id: 'negative', forbid_all: true });
throws(
  () => validateCodexPrompt({ id: 'rule-only', rules_any: ['styling'] }),
  /no Codex-observable expectation/,
);

const selected = [
  { id: 'positive', skills_any: ['a'] },
  { id: 'negative', forbid_all: true },
  { id: 'pending', skills_any: ['b'] },
];
const summary = summarizeRows(selected, 3, [
  { id: 'positive', valid: 3, passed: 2, runs: [] },
  { id: 'negative', valid: 2, passed: 2, runs: [] },
]);
deepStrictEqual(summary, {
  prompts_expected: 3,
  prompts_completed: 2,
  runs_per_prompt: 3,
  expected_runs: 9,
  completed_expected_runs: 6,
  pending_runs: 3,
  valid_runs: 5,
  invalid_runs: 1,
  passed_runs: 4,
  run_pass_rate_percent: 80,
  full_pass_prompts: 0,
  prompt_full_pass_rate_percent: 0,
  overtrigger_negative_prompts: ['negative'],
  overtrigger_valid_runs: 2,
  overtrigger_clean_runs: 2,
  overtrigger_clean_rate_percent: 100,
  custom_agent_expected_prompts: [],
  custom_agent_valid_runs: 0,
  custom_agent_attempted_runs: 0,
  custom_agent_completed_runs: 0,
  custom_agent_completion_rate_percent: null,
});

deepStrictEqual(summarizeRows([
  { id: 'agent', agents_any: ['reviewer'] },
], 2, [{
  id: 'agent',
  valid: 2,
  passed: 2,
  runs: [
    { valid: true, agent_attempts: ['reviewer'], agents: ['reviewer'] },
    { valid: true, agent_attempts: ['reviewer'], agents: ['reviewer'] },
  ],
}]), {
  prompts_expected: 1,
  prompts_completed: 1,
  runs_per_prompt: 2,
  expected_runs: 2,
  completed_expected_runs: 2,
  pending_runs: 0,
  valid_runs: 2,
  invalid_runs: 0,
  passed_runs: 2,
  run_pass_rate_percent: 100,
  full_pass_prompts: 1,
  prompt_full_pass_rate_percent: 100,
  overtrigger_negative_prompts: [],
  overtrigger_valid_runs: 0,
  overtrigger_clean_runs: 0,
  overtrigger_clean_rate_percent: null,
  custom_agent_expected_prompts: ['agent'],
  custom_agent_valid_runs: 2,
  custom_agent_attempted_runs: 2,
  custom_agent_completed_runs: 2,
  custom_agent_completion_rate_percent: 100,
});

deepStrictEqual(summarizeRows([
  { id: 'first', skills_any: ['a'] },
  { id: 'second', skills_any: ['b'] },
], 3, [{
  id: 'first',
  valid: 1,
  passed: 1,
  runs: [
    { valid: true, pass: true },
    { valid: false, error: 'quota reached' },
    { pending: true },
  ],
}]), {
  prompts_expected: 2,
  prompts_completed: 1,
  runs_per_prompt: 3,
  expected_runs: 6,
  completed_expected_runs: 2,
  pending_runs: 4,
  valid_runs: 1,
  invalid_runs: 1,
  passed_runs: 1,
  run_pass_rate_percent: 100,
  full_pass_prompts: 0,
  prompt_full_pass_rate_percent: 0,
  overtrigger_negative_prompts: [],
  overtrigger_valid_runs: 0,
  overtrigger_clean_runs: 0,
  overtrigger_clean_rate_percent: null,
  custom_agent_expected_prompts: [],
  custom_agent_valid_runs: 0,
  custom_agent_attempted_runs: 0,
  custom_agent_completed_runs: 0,
  custom_agent_completion_rate_percent: null,
});

deepStrictEqual(summarizeOperationalMetrics([
  { runs: [
    { valid: true, duration_ms: 100, skills: ['a'], agent_attempts: [] },
    { valid: true, duration_ms: 300, skills: ['a', 'b'], agent_attempts: ['reviewer'], artifact_manifest: {} },
    { valid: false },
  ] },
]), {
  valid_runs: 2,
  duration_observed_runs: 2,
  mean_duration_ms: 200,
  p50_duration_ms: 100,
  p95_duration_ms: 300,
  mean_loaded_skills: 1.5,
  mean_agent_attempts: 0.5,
  artifact_manifest_runs: 1,
});

console.log('OK  Codex evaluation scoring and summary tests passed');
