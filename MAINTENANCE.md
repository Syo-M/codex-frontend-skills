# Maintenance

## Before a release

1. Run `node scripts/verify.mjs`.
2. Rebuild the plugin with `node scripts/build-codex-plugin.mjs`.
3. Update `CHANGELOG.md`, `README.md`, and `EVALUATION.md` when claims or evidence change.
4. Run live evaluation only when the changed surface requires it; use `--model <id> --require-model` for comparable evidence.
5. Preserve raw reports. Do not overwrite prior reports or claim an unmeasured result.
6. Tag the matching semantic version and push the tag with `main`.

## Quarterly review

Recheck version-sensitive claims in skills against primary documentation for Next.js, Astro, Storybook, Vitest, Zod, React, Tailwind, and Codex. Update the relevant skill and changelog when facts drift.

## Production adoption

This distribution is not a substitute for repository-specific CI, protected branches, CODEOWNERS, threat modelling, secret scanning, SAST/DAST, or human review.

