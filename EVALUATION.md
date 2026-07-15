# Codex evaluation

## Scope

This document records evidence for the Codex-only distribution in this repository. Trigger observations are schema-constrained Codex self-reports combined with CLI success; they are useful operational evidence but are not host-level SkillLoaded telemetry.

Version 2.0.0 changes the active skills and product identifiers. It has passed the local 28-gate verification suite, a model-pinned full activation series, and the targeted live regression described below. Older model-run figures remain preserved as pre-2.0 baselines.

## Version 2.0.0 full live activation series

Codex CLI 0.144.1, explicit `gpt-5.6-terra`, persistent agent jobs, three runs per prompt, and no automatic invalid-result retry loop:

| Metric | Result |
|---|---:|
| Prompts / runs | 30 × 3 = **90** |
| Valid and passed runs | **90/90 (100.0%)** |
| Full-pass prompts | **30/30 (100.0%)** |
| Over-trigger negatives | **9/9 clean (100.0%)** |
| Expected custom-agent delegation | **21/21 initiated and completed (100.0%)** |
| Mean / p95 wall-clock | 98.0 s / 205.2 s |

Report: `eval/reports/codex-2026-07-15-v2-terra-full-90run.json`.

Four first-pass slots were invalid because the selected model reported temporary capacity exhaustion. They were resumed in place with the same explicit model and runtime contract; all four completed as valid PASS runs. The final report is complete, records `resume_count: 1`, and preserves the invalid-attempt diagnostics rather than rewriting the original execution history. No task produced a valid FAIL.

## Version 2.0.0 targeted live regression

Codex CLI 0.144.1, explicit `gpt-5.6-terra`, persistent agent jobs, three runs per prompt, and no invalid-result retry loop:

| Measurement | Result |
|---|---:|
| Vite+React changed-surface subset | 5 prompts × 3 = **15/15 valid and PASS** |
| Over-trigger README negative | **3/3 clean** |
| Next.js App Router positive task | **3/3 valid and PASS** |
| Combined | **18/18 valid and PASS** |
| p95 wall-clock | Vite subset 346.1 s; Next.js 177.7 s |

Reports:

- `eval/reports/codex-2026-07-15-v2-terra-targeted-vite-15run.json`
- `eval/reports/codex-2026-07-15-v2-terra-targeted-nextjs-3run.json`

Two Vite slots first exceeded the original five-minute process timeout. They were resumed in place with a ten-minute ceiling and completed as valid PASS runs; the report retains the earlier invalid-attempt diagnostics. This targeted series supplements the full 30-prompt/90-run series with changed-surface and Next.js coverage. The selected prompts did not require custom-agent delegation, so delegation evidence comes from the full series.

## Published internal baseline (pre-2.0)

| Persona | Score / 100.0 |
|---|---:|
| Engineering | 94.0 |
| Security | 94.0 |
| AI / Codex use | 91.0 |
| **Equal-weight mean** | **93.0** |

The score is a structured internal assessment, not an independent certification. It is intentionally kept separate from trigger and outcome measurements.

## Published activation baseline (pre-2.0)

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

## Published model-pinned and framework baseline (pre-2.0)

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

## Application outcome vs harness causal uplift

These are intentionally separate scorecards:

| Evidence class | Current status | What it supports |
|---|---:|---|
| Application outcome quality | **92.7%**, 10/10 PASS | The retained implementations met the blinded review rubric. |
| Integrated application outcome | Project-specific; score belongs with that project's frozen report | The delivered application can be evaluated as a product outcome. |
| Harness causal uplift | **NOT CONFIGURED** | No same-model, same-prompt, same-fixture paired with/without-skills series has been completed. |

Do not convert an application score or activation rate into a harness-uplift score. A controlled comparison must use at least three paired seeds per task, blinded review, identical budgets and permissions, and the contract in `eval/controlled-ab.schema.json`; validate it with `eval/validate-controlled-ab.mjs`.

The historical Markdown reports under `eval/reports/` whose filenames begin with `v1.8.0` through `v3.0.0` are imported Claude-era evidence. They are retained for provenance and are not current Codex product measurements. JSON reports named `codex-*` are the Codex harness series.

## Limits and next evidence

- Framework evidence is positive-trigger coverage only; it does not yet include framework-specific negative prompts or blinded outcome samples.
- Version 2.0.0 full-series and targeted evidence is pinned to `gpt-5.6-terra`; it does not establish equivalent behavior for other models.
- Results are from one Codex CLI version and the recorded models. They should not be generalized to unmeasured model versions or custom configurations.
- Production adopters still need their own CI, ownership, security review, and project-specific acceptance tests.
- Causal harness uplift remains NOT CONFIGURED until the controlled A/B protocol above is completed.

## Reproduce

```bash
node scripts/verify.mjs
node eval/validate-codex-report.mjs eval/reports/codex-2026-07-15-v2-terra-full-90run.json
node eval/release-readiness.mjs \
  --trigger eval/reports/codex-2026-07-15-v2-terra-full-90run.json \
  --outcome eval/reviews/2026-07-13-outcome-quality-10cases.json
```
