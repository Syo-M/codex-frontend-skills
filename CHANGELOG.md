# Changelog

## [1.0.1] - 2026-07-13

### Fixed

- Made the blinded outcome-packet unit test self-contained. It no longer depends on a developer machine's retained artifacts under `/private/tmp`, so GitHub Actions validates the packet behavior consistently.

## [1.0.0] - 2026-07-13

First public Codex-only release.

### Added

- 22 Codex skills, four custom agents, CSS Modules/Tailwind/minimal profiles, a managed project `AGENTS.md` installer, and a generated `fable-frontend` plugin.
- Codex-only verification, installation matrix, fixture profiles, trigger-report validation, artifact contracts, outcome-review packets, model comparison, and release-readiness tooling.
- Published live evidence for Terra, Mini, Next.js, Astro, Tailwind, and blinded retained-artifact review.

### Changed

- Promoted `.agents/skills/`, `.codex/agents/`, profile definitions, and the project-guide template to the authoritative distribution sources.
- Removed the former cross-platform generation path and all non-Codex distribution surfaces.
