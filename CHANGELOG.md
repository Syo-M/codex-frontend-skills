# Changelog

## [2.0.0] - 2026-07-15

### Added

- Added Codex-focused Vinext/Sites guidance, hydration-ready form patterns, localized schema-validation examples, and explicit UI-skill precedence.
- Added a machine-readable pre-ship evidence manifest contract that keeps automated evidence, human checks, and unconfigured gates distinct.
- Added model-pinned v2.0.0 targeted regression evidence: 18/18 valid and PASS with 3/3 clean over-trigger negatives.
- Added the model-pinned v2.0.0 full activation series: 90/90 valid and PASS, 9/9 clean over-trigger negatives, and 21/21 expected custom-agent delegations completed.

### Changed

- Renamed the product to Codex Frontend Skills and the generated plugin to `codex-frontend-skills`; the installer migrates legacy managed `AGENTS.md` blocks while preserving consumer content.
- Separated application outcome evidence from controlled harness-uplift evidence so unmeasured causal claims remain NOT CONFIGURED.

### Fixed

- Added the missing deterministic adversarial-safety battery to the normal verification suite so the release-readiness security gate is executable and cannot silently drift out of CI coverage.

### Migration

- Reinstall into existing projects to replace legacy managed-block and install-stamp identifiers. Historical evaluation reports and review files remain immutable and retain their original protocol names.

## [1.0.1] - 2026-07-13

### Fixed

- Made the blinded outcome-packet unit test self-contained. It no longer depends on a developer machine's retained artifacts under `/private/tmp`, so GitHub Actions validates the packet behavior consistently.

## [1.0.0] - 2026-07-13

First public Codex-only release.

### Added

- 22 Codex skills, four custom agents, CSS Modules/Tailwind/minimal profiles, a managed project `AGENTS.md` installer, and a generated `codex-frontend-skills` plugin.
- Codex-only verification, installation matrix, fixture profiles, trigger-report validation, artifact contracts, outcome-review packets, model comparison, and release-readiness tooling.
- Published live evidence for Terra, Mini, Next.js, Astro, Tailwind, and blinded retained-artifact review.

### Changed

- Promoted `.agents/skills/`, `.codex/agents/`, profile definitions, and the project-guide template to the authoritative distribution sources.
- Removed the former cross-platform generation path and all non-Codex distribution surfaces.
