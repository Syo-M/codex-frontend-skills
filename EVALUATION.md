# Codex evaluation

## Scope

This document records evidence for the Codex-only distribution in this repository. Trigger observations are schema-constrained Codex self-reports combined with CLI success; they are useful operational evidence but are not host-level SkillLoaded telemetry.

## Internal rubric

| Persona | Score / 100.0 |
|---|---:|
| Engineering | 94.0 |
| Security | 94.0 |
| AI / Codex use | 91.0 |
| **Equal-weight mean** | **93.0** |

The score is a structured internal assessment, not an independent certification. It is intentionally kept separate from trigger and outcome measurements.

## Release-grade activation evidence

Persistent custom-agent jobs, immutable installed fixtures, and three runs per prompt:

| Metric | Result |
|---|---:|
| Prompts / runs | 30 × 3 = 90 |
| Valid runs | 90/90 |
| Passed runs | 90/90 (100.0%) |
| Full-pass prompts | 30/30 |
| Over-trigger negatives | 9/9 clean |
| Expected custom-agent delegation | 21/21 initiated, 21/21 completed |
| p95 wall-clock | 112.3 seconds |

Report: `eval/reports/codex-2026-07-12-css-modules-all-persistent-contract-v1-3run.json`.

That complete series used the CLI default with user configuration ignored. It is not retroactively labelled as a specific model.

## Model-pinned and framework evidence

All entries below used Codex CLI 0.144.1, `--model <id> --require-model`, `--persistent-agent-jobs`, and `--invalid-retries 0`.

| Measurement | Result |
|---|---|
| Terra, Vite+React, 4 prompts × 3 | 12/12 valid and PASS; custom agent 12/12 initiated and completed |
| Mini, same prompts and runs | 12/12 valid and PASS; custom agent 0/12 initiated and completed |
| Terra, Next.js App Router positive task | 3/3 valid and PASS |
| Terra, Astro islands positive task | 3/3 valid and PASS |
| Terra, Tailwind positive subset | 12/12 valid and PASS |

Reports:
- `eval/reports/codex-2026-07-13-terra-4prompt-3run.json`
- `eval/reports/codex-2026-07-13-mini-4prompt-3run.json`
- `eval/reports/codex-2026-07-13-nextjs-live-3run.json`
- `eval/reports/codex-2026-07-13-astro-live-3run.json`
- `eval/reports/codex-2026-07-13-tailwind-live-12run.json`

Terra is therefore the baseline for workflows requiring custom-agent delegation. Mini is not delegation-equivalent. The model-comparison subset has no negative prompts, so it does not measure cross-model over-trigger behavior.

## Blinded outcome quality

A reviewer received only each request, changed artifacts, and a review template; no rule text, expected skill, or original report.

- 10/10 reviewed cases: PASS
- Applicable task-fulfillment, technical-correctness, security, and accessibility score: 92.7%
- Saved review: `eval/reviews/2026-07-13-outcome-quality-10cases.json`

The review identified whitespace-only validation and visually weak modal treatment as minor quality differences. The relevant skills were strengthened and targeted trigger remeasurement passed 6/6. That follow-up is a trigger test, not a second blinded outcome review.

## Limits and next evidence

- Framework evidence is positive-trigger coverage only; it does not yet include framework-specific negative prompts or blinded outcome samples.
- The full 90-run series is not model-pinned. A future Terra-only full series would strengthen reproducibility.
- Results are from one Codex CLI version and the recorded models. They should not be generalized to unmeasured model versions or custom configurations.
- Production adopters still need their own CI, ownership, security review, and project-specific acceptance tests.

## Reproduce

```bash
node scripts/verify.mjs
node eval/validate-codex-report.mjs eval/reports/codex-2026-07-12-css-modules-all-persistent-contract-v1-3run.json
node eval/release-readiness.mjs \
  --trigger eval/reports/codex-2026-07-12-css-modules-all-persistent-contract-v1-3run.json \
  --outcome eval/reviews/2026-07-13-outcome-quality-10cases.json
```

