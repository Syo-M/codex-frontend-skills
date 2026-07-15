# Codex Frontend Skills repository guide

This repository distributes Codex skills, custom agents, project guidance, profiles, and a Codex plugin. It is not a frontend application.

## Sources and generated output

- Treat `.agents/skills/`, `.codex/agents/`, `profiles/`, `templates/AGENTS.project.md`, and `platforms/codex/` as authoritative Codex sources.
- `plugins/codex-frontend-skills/` is generated. Rebuild it with `node scripts/build-codex-plugin.mjs`; do not edit it directly.
- `AGENTS.md` governs maintenance of this repository. `templates/AGENTS.project.md` is the guidance installed into consumer frontend projects.

## Verification

Run `node scripts/verify.mjs` before publishing. It validates the Codex distribution, installer behavior, evaluation tooling, profile fixtures, and committed evidence schemas.

Live evaluation spends Codex quota and is intentionally separate from local verification. Use an explicit model ID for comparable evidence:

```bash
node eval/run-codex-eval.mjs --model gpt-5.6-terra --require-model --runs 3
```

## Change control

Changes to skills, custom agents, installer behavior, generated plugin content, or evaluation contracts require explicit human sign-off and a `CHANGELOG.md` entry. Preserve evidence reports; never rewrite historical results to make a new source change look measured.

Do not infer a consumer project's framework, package manager, or test toolchain. The installed `AGENTS.md` and on-demand skills define that behavior for each consuming project.
