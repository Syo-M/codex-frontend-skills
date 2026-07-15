# Release checklist

A missing item is **NOT CONFIGURED**, never a pass.

The broad live values below are preserved pre-2.0 baselines. Version 2.0.0 also has the targeted regression recorded in [EVALUATION.md](EVALUATION.md), but not a full-series remeasurement.

| Check | Current evidence |
|---|---|
| Codex distribution and installer | PASS — local `node scripts/verify.mjs` |
| Default activation series | PASS — 90/90 valid and PASS |
| Over-trigger negatives | PASS — 9/9 clean |
| Custom-agent delegation | PASS — 21/21 initiated and completed |
| Blinded outcome quality | PASS — 10/10 PASS, 92.7% |
| Model-pinned comparison | MEASURED — Terra completes delegation; Mini does not |
| Next.js / Astro / Tailwind positive triggers | PASS — 3/3, 3/3, 12/12 |
| Framework negative/outcome coverage | NOT CONFIGURED |
| Controlled with/without-skills causal uplift | NOT CONFIGURED — tracked separately from application outcome and not inferred from activation |
| Version 2.0.0 targeted live regression | PASS — Terra 18/18 valid and PASS; over-trigger 3/3 clean |
| Version 2.0.0 full 30-prompt/90-run regression | NOT CONFIGURED |

Before a release, run the verification suite, validate the intended evidence reports, and record any remaining limits in [EVALUATION.md](EVALUATION.md).
