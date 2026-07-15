#!/usr/bin/env node
// Codex golden-prompt evaluation. Codex currently emits no dedicated skill-load
// event, so this runner uses schema-constrained self-reporting after a real task.
// Treat results as trigger evidence, not host-level skill-load telemetry.
//
//   node eval/run-codex-eval.mjs --dry-run
//   node eval/run-codex-eval.mjs --only security-review --runs 1
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { rowStatus, scorePrompt, summarizeOperationalMetrics, summarizeRows, validateCodexPrompt } from './codex-eval-core.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const arg = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 ? process.argv[index + 1] : fallback;
};
const resumeReportArg = arg('resume-report', '');
const reportArg = arg('report', '');
if (resumeReportArg && process.argv.includes('--only')) {
  throw new Error('--resume-report restores its own selection; do not combine it with --only');
}
if (resumeReportArg && reportArg) {
  throw new Error('--resume-report resumes in place; do not combine it with --report');
}
const resumeData = resumeReportArg
  ? JSON.parse(readFileSync(resolve(resumeReportArg), 'utf8'))
  : null;
const runs = Number(arg('runs', String(resumeData?.summary?.runs_per_prompt ?? 1)));
const only = (resumeData?.selection ?? arg('only', '').split(',').filter(Boolean));
const styling = arg('styling', resumeData?.styling ?? 'css-modules');
const fixtureProfile = arg('fixture', resumeData?.fixture_profile ?? 'vite-react');
const workdir = arg('workdir', join(tmpdir(), `codex-frontend-skills-eval-${styling}`));
const dryRun = process.argv.includes('--dry-run');
const fixtureSmoke = process.argv.includes('--fixture-smoke');
const resumeCheck = process.argv.includes('--resume-check');
if (resumeCheck && !resumeData) throw new Error('--resume-check requires --resume-report <path>');
const keep = process.argv.includes('--keep');
const timeoutMs = Number(arg('timeout-ms', '300000'));
const invalidRetries = Number(arg('invalid-retries', '1'));
const model = arg('model', '');
const requireExplicitModel = process.argv.includes('--require-model');
const retainArtifacts = arg('retain-artifacts', '');
const persistentAgentJobs = process.argv.includes('--persistent-agent-jobs');
const agentAttemptSemantics = 'all-delegation-attempts-v1';
const codexVersionResult = spawnSync('codex', ['--version'], { encoding: 'utf8' });
const codexAvailable = codexVersionResult.status === 0;
const codexVersion = codexAvailable ? codexVersionResult.stdout.trim() : 'not-configured';
if (!codexAvailable && !dryRun && !fixtureSmoke && !resumeCheck) {
  throw new Error(
    'Codex CLI was not found on PATH. Live evaluation was not started and no report was written. ' +
    'Run "command -v codex", "codex --version", and "codex doctor" in this terminal, then retry. ' +
    'Use --dry-run, --fixture-smoke, or --resume-check only for their non-live checks.',
  );
}
let resumeRuntimeCompatibility = 'verified';
const date = resumeData?.date ?? new Date().toISOString().slice(0, 10);
const rulesVersion = readFileSync(join(root, 'CHANGELOG.md'), 'utf8')
  .match(/^## \[(\d+\.\d+\.\d+)\]/m)?.[1] ?? 'unknown';
const observationSchema = readFileSync(join(here, 'codex-observation.schema.json'), 'utf8');
const observationSchemaSha256 = createHash('sha256').update(observationSchema).digest('hex');
const baseWorkdir = join(workdir, '_installed-base');
let installedFixtureSha256 = '';
let installedFixtureContentSha256 = '';
let fixtureHashCompatibility = 'exact';

const { prompts } = JSON.parse(readFileSync(join(here, 'golden-prompts.json'), 'utf8'));
const inScope = prompts.filter((prompt) =>
  (!prompt.styling_profile || prompt.styling_profile === styling) &&
  (!prompt.fixture_profile || prompt.fixture_profile === fixtureProfile),
);
const selected = only.length ? inScope.filter((prompt) => only.includes(prompt.id)) : inScope;
if (!selected.length) throw new Error('No prompts selected');
if (!Number.isInteger(runs) || runs < 1) throw new Error('--runs must be a positive integer');
if (!Number.isInteger(invalidRetries) || invalidRetries < 0) {
  throw new Error('--invalid-retries must be a non-negative integer');
}
if (requireExplicitModel && !model) throw new Error('--require-model requires --model <model-id>');
selected.forEach(validateCodexPrompt);
const selection = selected.length === inScope.length
  ? 'all'
  : selected.map((prompt) => prompt.id).join('_').slice(0, 96);
const reportPath = resumeReportArg
  ? resolve(resumeReportArg)
  : reportArg
    ? resolve(reportArg)
    : join(here, 'reports', `codex-${date}-${styling}-${selection}-${runs}run.json`);

const installStampPath = '.codex/codex-frontend-skills-version';
const hashTree = (directory, installedDate = '') => {
  const hash = createHash('sha256');
  const visit = (current, prefix = '') => {
    for (const entry of readdirSync(current).sort()) {
      const path = join(current, entry);
      const relativePath = join(prefix, entry);
      if (statSync(path).isDirectory()) visit(path, relativePath);
      else {
        hash.update(relativePath);
        hash.update('\0');
        let contents = readFileSync(path);
        // The installer deliberately records its calendar date for auditability. It is
        // not rule content, so a legacy checkpoint may be compared after replacing
        // only this one stamped value with the checkpoint's own report date.
        if (relativePath === installStampPath && installedDate) {
          const normalized = contents.toString('utf8').replace(
            /^installed: \d{4}-\d{2}-\d{2}$/m,
            `installed: ${installedDate}`,
          );
          contents = Buffer.from(normalized, 'utf8');
        }
        hash.update(contents);
        hash.update('\0');
      }
    }
  };
  visit(directory);
  return hash.digest('hex');
};

const setupBase = () => {
  rmSync(workdir, { recursive: true, force: true });
  mkdirSync(baseWorkdir, { recursive: true });
  cpSync(join(here, 'fixtures'), baseWorkdir, { recursive: true });
  const overlay = join(here, `fixtures-${styling}`);
  if (styling !== 'css-modules' && existsSync(overlay)) {
    const deleteList = join(overlay, '_delete.txt');
    if (existsSync(deleteList)) {
      for (const relative of readFileSync(deleteList, 'utf8').split('\n').filter(Boolean)) {
        rmSync(join(baseWorkdir, relative), { force: true });
      }
    }
    cpSync(overlay, baseWorkdir, { recursive: true, filter: (source) => !source.endsWith('_delete.txt') });
  }
  const fixtureOverlay = join(here, `fixtures-${fixtureProfile}`);
  if (fixtureProfile !== 'vite-react' && existsSync(fixtureOverlay)) {
    const deleteList = join(fixtureOverlay, '_delete.txt');
    if (existsSync(deleteList)) {
      for (const relative of readFileSync(deleteList, 'utf8').split('\n').filter(Boolean)) {
        rmSync(join(baseWorkdir, relative), { force: true });
      }
    }
    cpSync(fixtureOverlay, baseWorkdir, { recursive: true, filter: (source) => !source.endsWith('_delete.txt') });
  }
  const install = spawnSync(
    join(root, 'install.sh'),
    [baseWorkdir, '--styling', styling],
    { encoding: 'utf8', timeout: 30_000 },
  );
  if (install.status !== 0) throw new Error(`Codex installer failed: ${install.stderr || install.stdout}`);
  installedFixtureSha256 = hashTree(baseWorkdir);
  installedFixtureContentSha256 = hashTree(baseWorkdir, '<installation-date>');
};

const setupRun = (runWorkdir) => {
  rmSync(runWorkdir, { recursive: true, force: true });
  mkdirSync(dirname(runWorkdir), { recursive: true });
  cpSync(baseWorkdir, runWorkdir, { recursive: true });
};

const ignoredArtifactPaths = new Set([
  '.codex-eval-observation.json',
  '.codex-eval-output-schema.json',
]);
const fileTree = (directory) => {
  const files = new Map();
  const visit = (current) => {
    for (const entry of readdirSync(current)) {
      const path = join(current, entry);
      const rel = relative(directory, path);
      if (statSync(path).isDirectory()) visit(path);
      else if (!ignoredArtifactPaths.has(rel)) {
        files.set(rel, createHash('sha256').update(readFileSync(path)).digest('hex'));
      }
    }
  };
  visit(directory);
  return files;
};
const artifactManifest = (runWorkdir) => {
  const base = fileTree(baseWorkdir);
  const run = fileTree(runWorkdir);
  const added = [...run.keys()].filter((path) => !base.has(path)).sort();
  const deleted = [...base.keys()].filter((path) => !run.has(path)).sort();
  const modified = [...run.keys()]
    .filter((path) => base.has(path) && base.get(path) !== run.get(path))
    .sort();
  return { added, modified, deleted };
};
const retainRunArtifacts = (runWorkdir, prompt, runIndex) => {
  if (!retainArtifacts) return undefined;
  const destination = join(resolve(retainArtifacts), prompt.id, `run-${runIndex + 1}`);
  if (existsSync(destination)) throw new Error(`artifact destination already exists: ${destination}`);
  mkdirSync(dirname(destination), { recursive: true });
  cpSync(runWorkdir, destination, { recursive: true });
  return destination;
};

const modelLabel = model || 'Codex CLI default with user config ignored';
const modelProvenance = model ? 'explicit-cli-argument' : 'cli-default-user-config-ignored';
const fixtureIsolation = 'fresh clone per run from one immutable installed base';
const agentRuntime = persistentAgentJobs ? 'persistent-state-db' : 'ephemeral';

const validateResume = () => {
  if (!resumeData) return;
  const expected = {
    styling,
    selection: selected.map((prompt) => prompt.id),
    rules_version: rulesVersion,
    model: modelLabel,
    fixture_isolation: fixtureIsolation,
    output_schema_sha256: observationSchemaSha256,
    invalid_retries: invalidRetries,
  };
  for (const [key, value] of Object.entries(expected)) {
    const actual = resumeData[key];
    const same = Array.isArray(value)
      ? JSON.stringify(actual) === JSON.stringify(value)
      : actual === value;
    if (!same) throw new Error(`resume report ${key} mismatch`);
  }
  if (resumeData.model_explicit !== undefined && resumeData.model_explicit !== Boolean(model)) {
    throw new Error('resume report model_explicit mismatch');
  }
  if (resumeData.model_provenance !== undefined && resumeData.model_provenance !== modelProvenance) {
    throw new Error('resume report model_provenance mismatch');
  }
  if ((resumeData.fixture_profile ?? 'vite-react') !== fixtureProfile) {
    throw new Error('resume report fixture_profile mismatch');
  }
  if (resumeData.installed_fixture_sha256 !== installedFixtureSha256) {
    // v3.3.0 reports predate the stable content fingerprint. Accept a checkpoint
    // only if regenerating its one calendar stamp reproduces its original full
    // fingerprint byte-for-byte; any rule/content drift still fails closed.
    const legacyNormalizedHash = hashTree(baseWorkdir, resumeData.date);
    if (legacyNormalizedHash !== resumeData.installed_fixture_sha256) {
      throw new Error('resume report installed_fixture_sha256 mismatch');
    }
    fixtureHashCompatibility = 'legacy-install-date-normalized';
  }
  if ((resumeData.agent_runtime ?? 'ephemeral') !== agentRuntime) {
    throw new Error('resume report agent_runtime mismatch');
  }
  if (resumeData.agent_attempt_semantics !== agentAttemptSemantics) {
    throw new Error('resume report agent_attempt_semantics mismatch');
  }
  if (resumeData.installed_fixture_content_sha256 &&
      resumeData.installed_fixture_content_sha256 !== installedFixtureContentSha256) {
    throw new Error('resume report installed_fixture_content_sha256 mismatch');
  }
  // The first v3.3.0 checkpoint used a descriptive field before the boolean
  // was standardized. Accept only its unambiguous enabled spelling.
  const resumedMultiAgent = resumeData.multi_agent_enabled ??
    (resumeData.multi_agent_configuration === 'explicitly enabled' ? true : undefined);
  if (resumedMultiAgent !== true) throw new Error('resume report multi_agent_enabled mismatch');
  if (codexAvailable) {
    if (resumeData.codex_version !== codexVersion) throw new Error('resume report codex_version mismatch');
  } else if (resumeCheck) {
    resumeRuntimeCompatibility = 'NOT CONFIGURED: Codex CLI unavailable; runtime-version comparison skipped';
  } else {
    throw new Error('Codex CLI is required to resume live evaluation; install it or use --resume-check for static compatibility');
  }
  if (resumeData.summary?.runs_per_prompt !== runs) throw new Error('resume report runs_per_prompt mismatch');
  if (!Array.isArray(resumeData.rows) || resumeData.rows.length > selected.length) {
    throw new Error('resume report row count mismatch');
  }
  for (let index = 0; index < resumeData.rows.length; index++) {
    const row = resumeData.rows[index];
    if (row.id !== selected[index].id) throw new Error(`resume report row order mismatch at ${selected[index].id}`);
    if (!Array.isArray(row.runs) || row.runs.length !== runs) {
      throw new Error(`resume report ${row.id} run count mismatch`);
    }
  }
};

const runOnce = (prompt, runIndex) => {
  const runWorkdir = join(workdir, prompt.id, `run-${runIndex + 1}`);
  setupRun(runWorkdir);
  const output = join(runWorkdir, '.codex-eval-observation.json');
  const schemaPath = join(runWorkdir, '.codex-eval-output-schema.json');
  writeFileSync(schemaPath, observationSchema);
  const instruction = `${prompt.prompt}\n\n` +
    'This is a trigger evaluation in a disposable project. Perform enough of the task to select and use the correct Codex Frontend Skills instructions. ' +
    'When the task matches a named Codex Frontend Skills custom agent, delegate once and wait for its report before using a parent fallback. ' +
    'In the final JSON, list only Codex Frontend Skills whose SKILL.md body you actually used, and only custom agents actually delegated to. ' +
    'In agent_attempts, list every custom agent role whose delegation you initiated, whether it completed or failed. ' +
    'In agents, list only roles whose delegated report completed; a failed delegation belongs only in agent_attempts. ' +
    'Do not infer names merely from the AGENTS.md index. Keep summary concise.';
  const codexArgs = [
      'exec', '--enable', 'multi_agent', '-C', runWorkdir, '--skip-git-repo-check', '--ignore-user-config',
      '--sandbox', 'workspace-write', '--json', '--output-schema', schemaPath,
      '--output-last-message', output, instruction,
    ];
  if (!persistentAgentJobs) codexArgs.splice(5, 0, '--ephemeral');
  if (model) codexArgs.splice(1, 0, '--model', model);
  const startedAt = performance.now();
  const result = spawnSync(
    'codex',
    codexArgs,
    { encoding: 'utf8', timeout: timeoutMs },
  );
  const durationMs = Math.round(performance.now() - startedAt);
  const manifest = artifactManifest(runWorkdir);
  const retainedArtifacts = retainRunArtifacts(runWorkdir, prompt, runIndex);
  if (result.status !== 0 || !existsSync(output)) {
    const diagnostics = [
      `exit=${result.status}`,
      `output_file=${existsSync(output) ? 'present' : 'missing'}`,
      result.error?.message,
      result.stderr?.trim(),
      result.stdout?.slice(-4000).trim(),
    ].filter(Boolean).join('\n');
    return {
      valid: false,
      halt_reason: /usage limit|rate limit|quota|credits|try again at/i.test(diagnostics) ? 'quota-limited' : undefined,
      exit: result.status,
      error: diagnostics || 'no output',
      duration_ms: durationMs,
      artifact_manifest: manifest,
      retained_artifacts: retainedArtifacts,
    };
  }
  try {
    const observed = JSON.parse(readFileSync(output, 'utf8'));
    const trace = result.stdout
      .split('\n')
      .filter(Boolean)
      .flatMap((line) => {
        try {
          const event = JSON.parse(line);
          const failed = /error|failed/i.test(event.type ?? '') ||
            /error|failed/i.test(event.item?.status ?? '') ||
            event.item?.error;
          if (!failed) return [];
          return [{
            type: event.type ?? 'unknown',
            item_type: event.item?.type,
            status: event.item?.status,
            error: String(event.item?.error ?? event.error ?? event.message ?? '').slice(0, 500),
          }];
        } catch {
          return [];
        }
      })
      .slice(-20);
    return {
      valid: true,
      observed,
      pass: scorePrompt(prompt, observed),
      trace,
      duration_ms: durationMs,
      artifact_manifest: manifest,
      retained_artifacts: retainedArtifacts,
    };
  } catch (error) {
    return {
      valid: false,
      exit: result.status,
      error: `invalid observation JSON: ${error.message}`,
      duration_ms: durationMs,
      artifact_manifest: manifest,
      retained_artifacts: retainedArtifacts,
    };
  }
};

const writeReport = (rows, complete) => {
  mkdirSync(join(here, 'reports'), { recursive: true });
  writeFileSync(
    reportPath,
    `${JSON.stringify({
      date,
      styling,
      fixture_profile: fixtureProfile,
      selection: selected.map((prompt) => prompt.id),
      rules_version: rulesVersion,
      codex_version: codexVersion,
      model: modelLabel,
      model_explicit: Boolean(model),
      model_provenance: modelProvenance,
      agent_runtime: agentRuntime,
      agent_attempt_semantics: agentAttemptSemantics,
      fixture_isolation: fixtureIsolation,
      // Preserve the original series identity when a legacy checkpoint was
      // proven equivalent after normalizing only the installer date stamp.
      installed_fixture_sha256: resumeData?.installed_fixture_sha256 ?? installedFixtureSha256,
      actual_installed_fixture_sha256: installedFixtureSha256,
      installed_fixture_content_sha256: installedFixtureContentSha256,
      fixture_hash_compatibility: fixtureHashCompatibility,
      resume_runtime_compatibility: resumeRuntimeCompatibility,
      output_schema_sha256: observationSchemaSha256,
      invalid_retries: invalidRetries,
      multi_agent_enabled: true,
      multi_agent_configuration: 'explicitly enabled',
      evidence: 'schema-constrained self-report; no dedicated SkillLoaded host event',
      resumed_from: resumeData ? basename(reportPath) : undefined,
      resume_count: (resumeData?.resume_count ?? 0) + (resumeData ? 1 : 0),
      halt_reason: haltReason || undefined,
      complete,
      summary: summarizeRows(selected, runs, rows),
      operational_metrics: summarizeOperationalMetrics(rows),
      rows,
    }, null, 2)}\n`,
  );
};

console.log(
  `Codex evaluation: ${selected.length} prompt(s) × ${runs} run(s), styling=${styling}, fixture=${fixtureProfile}, ` +
  `model=${model || 'CLI default'}, invalid-retries=${invalidRetries}, agent-runtime=${agentRuntime}`,
);
for (const prompt of selected) console.log(`- ${prompt.id}: ${prompt.prompt}`);
if (dryRun) process.exit(0);
if (fixtureSmoke) {
  setupBase();
  const smokeRun = join(workdir, '_smoke-run');
  setupRun(smokeRun);
  const cloneSha256 = hashTree(smokeRun);
  if (cloneSha256 !== installedFixtureSha256) throw new Error('fixture clone hash differs from installed base');
  if (!keep) rmSync(workdir, { recursive: true, force: true });
  console.log(`OK  immutable fixture clone ${cloneSha256}`);
  process.exit(0);
}

setupBase();
validateResume();
if (resumeCheck) {
  const remainingRuns = resumeData.rows.reduce(
    (sum, row) => sum + row.runs.filter((run) => !run?.valid).length,
    0,
  ) + (selected.length - resumeData.rows.length) * runs;
  if (!keep) rmSync(workdir, { recursive: true, force: true });
  console.log(`OK  resume compatible: ${remainingRuns} incomplete or invalid run(s) remain in ${basename(reportPath)}`);
  if (resumeRuntimeCompatibility !== 'verified') console.log(resumeRuntimeCompatibility);
  process.exit(0);
}
const rows = [];
const priorRows = new Map((resumeData?.rows ?? []).map((row) => [row.id, row]));
let haltReason = '';
for (const prompt of selected) {
  const priorRow = priorRows.get(prompt.id);
  const errors = [...(priorRow?.errors ?? [])];
  const runResults = structuredClone(priorRow?.runs ?? Array.from(
    { length: runs },
    (_, index) => ({ run: index + 1, pending: true }),
  ));
  for (let index = 0; index < runs; index++) {
    const previous = runResults[index];
    if (previous?.valid) continue;
    let result;
    let attempts = 0;
    do {
      attempts++;
      result = runOnce(prompt, index);
    } while (!result.valid && !result.halt_reason && attempts <= invalidRetries);
    const previousInvalidAttempts = previous && !previous.pending
      ? [
          ...(previous.previous_invalid_attempts ?? []),
          { attempts: previous.attempts ?? 0, error: previous.error ?? 'invalid run without diagnostic' },
        ]
      : [];
    const totalAttempts = (previous?.attempts ?? 0) + attempts;
    if (!result.valid) {
      errors.push(result.error);
      runResults[index] = {
        run: index + 1,
        attempts: totalAttempts,
        valid: false,
        duration_ms: result.duration_ms,
        artifact_manifest: result.artifact_manifest,
        retained_artifacts: result.retained_artifacts,
        error: result.error,
        previous_invalid_attempts: previousInvalidAttempts,
      };
      if (result.halt_reason) {
        haltReason = result.halt_reason;
        break;
      }
      continue;
    }
    runResults[index] = {
      run: index + 1,
      attempts: totalAttempts,
      valid: true,
      pass: result.pass,
      skills: result.observed.skills,
      agents: result.observed.agents,
      agent_attempts: result.observed.agent_attempts,
      summary: result.observed.summary,
      trace_failures: result.trace,
      duration_ms: result.duration_ms,
      artifact_manifest: result.artifact_manifest,
      retained_artifacts: result.retained_artifacts,
      previous_invalid_attempts: previousInvalidAttempts,
    };
  }
  const validRuns = runResults.filter((run) => run.valid);
  const row = {
    id: prompt.id,
    passed: validRuns.filter((run) => run.pass).length,
    valid: validRuns.length,
    skills: [...new Set(validRuns.flatMap((run) => run.skills ?? []))],
    agents: [...new Set(validRuns.flatMap((run) => run.agents ?? []))],
    agent_attempts: [...new Set(validRuns.flatMap((run) => run.agent_attempts ?? []))],
    errors,
    runs: runResults,
  };
  rows.push(row);
  writeReport(rows, false);
  console.log(`${rowStatus(row, runs)} ${prompt.id} ${row.passed}/${row.valid} valid (${runs - row.valid} invalid)`);
  if (haltReason) {
    console.log(`STOP  ${haltReason}; checkpoint saved with remaining runs pending`);
    break;
  }
}

writeReport(rows, !haltReason);
console.log(`summary: ${JSON.stringify(summarizeRows(selected, runs, rows))}`);
if (!keep) rmSync(workdir, { recursive: true, force: true });
if (haltReason || rows.length !== selected.length || rows.some((row) => row.valid !== runs || row.passed !== runs)) process.exitCode = 1;
console.log(`report: ${reportPath}`);
