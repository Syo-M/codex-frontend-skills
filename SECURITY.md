# Security Policy

This repository distributes Codex instructions, skills, custom agents, an installer, and a plugin. These are security-sensitive because a weakened instruction can affect every consuming project.

## Supported version

Only the latest tagged release is supported. Pin a tag rather than tracking `main`.

## Reporting a vulnerability

Use GitHub's private **Report a vulnerability** flow. Include the affected file, an unsafe behavior, and a minimal reproduction. Do not publish an unfixed exploit in an issue.

This project is maintained by one person, so acknowledgement and remediation targets are best-effort. Organizations adopting it should assign independent owners for security review and release approval.

## Change control

Changes to skills, custom agents, project guidance, profiles, installer behavior, plugin output, and evaluation contracts require explicit human approval, review, and a `CHANGELOG.md` entry.

The installed `AGENTS.md` provides the always-on security floor. Task-specific security guidance lives in `.agents/skills/frontend-security/`. Custom reviewers use read-only sandboxes where supported, but consumers must still use protected branches, CI, dependency controls, secret scanning, and project-specific security testing.

## Incident response

1. Rotate leaked secrets immediately.
2. Pin or remove compromised dependencies, then investigate affected builds.
3. Record overrides for sensitive changes in the pull request or incident log.

