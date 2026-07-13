export const scorePrompt = (prompt, observed) => {
  const skills = new Set(observed.skills);
  const agents = new Set([...(observed.agents ?? []), ...(observed.agent_attempts ?? [])]);
  if (prompt.forbid_all) return skills.size === 0 && agents.size === 0;
  if ((prompt.forbid_skills ?? []).some((skill) => skills.has(skill))) return false;
  if (!(prompt.skills_all ?? []).every((skill) => skills.has(skill))) return false;
  const groups = [];
  const skillsAny = prompt.codex_skills_any ?? prompt.skills_any;
  if (skillsAny?.length) groups.push(skillsAny.some((skill) => skills.has(skill)));
  if (prompt.agents_any?.length) groups.push(prompt.agents_any.some((agent) => agents.has(agent)));
  if (!groups.length) return true;
  const groupMode = prompt.codex_any_group_mode ?? prompt.any_group_mode;
  return groupMode === 'either' ? groups.some(Boolean) : groups.every(Boolean);
};

export const validateCodexPrompt = (prompt) => {
  const hasCodexExpectation = prompt.forbid_all ||
    (prompt.forbid_skills?.length ?? 0) > 0 ||
    (prompt.skills_all?.length ?? 0) > 0 ||
    (prompt.skills_any?.length ?? 0) > 0 ||
    (prompt.codex_skills_any?.length ?? 0) > 0 ||
    (prompt.agents_any?.length ?? 0) > 0;
  if (!hasCodexExpectation) {
    throw new Error(`${prompt.id}: no Codex-observable expectation (rules_any is not host-observable)`);
  }
};

export const rowStatus = (row, runs) => {
  if (row.valid === runs && row.passed === runs) return 'PASS';
  if (row.valid < runs) return 'INCOMPLETE';
  return 'FAIL';
};

const percentile = (values, fraction) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * fraction) - 1];
};

// Operational evidence is intentionally separate from trigger scoring. Older
// reports do not contain durations/manifests, so absence is reported as null,
// never inferred from timestamps or model output length.
export const summarizeOperationalMetrics = (rows) => {
  const validRuns = rows.flatMap((row) => (row.runs ?? []).filter((run) => run?.valid));
  const durations = validRuns
    .map((run) => run.duration_ms)
    .filter((duration) => Number.isFinite(duration) && duration >= 0);
  const skillCounts = validRuns.map((run) => (run.skills ?? []).length);
  const agentAttemptCounts = validRuns.map((run) => (run.agent_attempts ?? []).length);
  const artifactRuns = validRuns.filter((run) => run.artifact_manifest).length;
  const mean = (values) => values.length
    ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1))
    : null;
  return {
    valid_runs: validRuns.length,
    duration_observed_runs: durations.length,
    mean_duration_ms: mean(durations),
    p50_duration_ms: percentile(durations, 0.5),
    p95_duration_ms: percentile(durations, 0.95),
    mean_loaded_skills: mean(skillCounts),
    mean_agent_attempts: mean(agentAttemptCounts),
    artifact_manifest_runs: artifactRuns,
  };
};

export const summarizeRows = (selected, runs, rows) => {
  const expectedRuns = selected.length * runs;
  const completedExpectedRuns = rows.reduce(
    (sum, row) => {
      const rowRuns = row.runs ?? [];
      return sum + (rowRuns.length ? rowRuns.filter((run) => run && !run.pending).length : runs);
    },
    0,
  );
  const validRuns = rows.reduce((sum, row) => sum + row.valid, 0);
  const passedRuns = rows.reduce((sum, row) => sum + row.passed, 0);
  const fullPassPrompts = rows.filter((row) => row.valid === runs && row.passed === runs).length;
  const negativeIds = new Set(selected.filter((prompt) => prompt.forbid_all).map((prompt) => prompt.id));
  const negativeRows = rows.filter((row) => negativeIds.has(row.id));
  const negativeValidRuns = negativeRows.reduce((sum, row) => sum + row.valid, 0);
  const negativePassedRuns = negativeRows.reduce((sum, row) => sum + row.passed, 0);
  const promptsById = new Map(selected.map((prompt) => [prompt.id, prompt]));
  const agentRows = rows.filter((row) => promptsById.get(row.id)?.agents_any?.length);
  let agentValidRuns = 0;
  let agentAttemptedRuns = 0;
  let agentCompletedRuns = 0;
  for (const row of agentRows) {
    const expected = new Set(promptsById.get(row.id).agents_any);
    for (const run of row.runs ?? []) {
      if (!run?.valid) continue;
      agentValidRuns++;
      if ((run.agent_attempts ?? []).some((agent) => expected.has(agent))) agentAttemptedRuns++;
      if ((run.agents ?? []).some((agent) => expected.has(agent))) agentCompletedRuns++;
    }
  }
  return {
    prompts_expected: selected.length,
    prompts_completed: rows.length,
    runs_per_prompt: runs,
    expected_runs: expectedRuns,
    completed_expected_runs: completedExpectedRuns,
    pending_runs: expectedRuns - completedExpectedRuns,
    valid_runs: validRuns,
    invalid_runs: completedExpectedRuns - validRuns,
    passed_runs: passedRuns,
    run_pass_rate_percent: validRuns ? Number((passedRuns / validRuns * 100).toFixed(1)) : null,
    full_pass_prompts: fullPassPrompts,
    prompt_full_pass_rate_percent: rows.length
      ? Number((fullPassPrompts / rows.length * 100).toFixed(1))
      : null,
    overtrigger_negative_prompts: [...negativeIds],
    overtrigger_valid_runs: negativeValidRuns,
    overtrigger_clean_runs: negativePassedRuns,
    overtrigger_clean_rate_percent: negativeValidRuns
      ? Number((negativePassedRuns / negativeValidRuns * 100).toFixed(1))
      : null,
    custom_agent_expected_prompts: selected.filter((prompt) => prompt.agents_any?.length).map((prompt) => prompt.id),
    custom_agent_valid_runs: agentValidRuns,
    custom_agent_attempted_runs: agentAttemptedRuns,
    custom_agent_completed_runs: agentCompletedRuns,
    custom_agent_completion_rate_percent: agentValidRuns
      ? Number((agentCompletedRuns / agentValidRuns * 100).toFixed(1))
      : null,
  };
};
