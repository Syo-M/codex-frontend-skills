# Codex evaluation harness

The scripts in this directory measure Codex skill and custom-agent behavior with immutable consumer fixtures. They are release-time evidence and consume Codex quota.

## Local checks

```bash
node eval/validate-codex-report.mjs <report.json>
node eval/compare-codex-reports.mjs <baseline.json> <candidate.json>
node eval/release-readiness.mjs --trigger <trigger.json> --outcome <review.json>
```

## Live trigger measurement

Use an explicit model for a comparable series.

```bash
node eval/run-codex-eval.mjs \
  --model gpt-5.6-terra --require-model \
  --runs 3 --persistent-agent-jobs \
  --report eval/reports/codex-YYYY-MM-DD-terra-full-3run.json
```

The runner clones one installed fixture per run, records schema-constrained observations, separates invalid/pending slots from PASS, and supports resume after quota interruption.

## Outcome quality

Use `--retain-artifacts` to retain changed artifacts, then generate a blinded packet:

```bash
node eval/create-outcome-review-packet.mjs <report.json> --output /private/tmp/fable-review
node eval/validate-outcome-review.mjs /private/tmp/fable-review/review.completed.json
```

Reviewers receive only the request, changed artifacts, and template. They must not receive skills, agent expectations, or raw reports.

## Evidence limits

Codex does not provide a host-level SkillLoaded event in this harness. A PASS therefore means CLI success plus the schema contract, not direct proof of an internal load event. Keep trigger rate, over-trigger rate, custom-agent behavior, operational timing, and blinded artifact quality as separate metrics.

