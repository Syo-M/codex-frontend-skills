# Codex Frontend Skills

CodexでReact、Next.js、Vite、Astroのフロントエンド開発を安全かつ一貫して進めるための、22個のスキル、4つのread-only中心のcustom agent、導入ガイド、評価ハーネスです。

対象は実装だけではありません。セキュリティ、アクセシビリティ、テスト、依存追加、リリース前確認までを、必要な時だけロードするスキルとして配布します。

## Features

- Codex-native: `AGENTS.md`、`.agents/skills/`、`.codex/agents/`、Codex pluginを使用
- Profiles: CSS Modules（既定）、Tailwind CSS v4、minimal
- Safety floor: 入力検証、CSRF、SSRF、secrets、uploads、HTML sinks、LLM-bound contentを常設ガイドと`frontend-security`で扱う
- Verification: 配布物、インストーラ、スキル品質、profiles、評価器をローカルで検証
- Evidence: モデル固定のライブ発動とブラインド成果物レビューを公開

## Install

```bash
git clone https://github.com/Syo-M/codex-frontend-skills.git
cd codex-frontend-skills
./install.sh /path/to/your-project --styling css-modules
```

既存の`AGENTS.md`がある場合は、Codex Frontend Skills管理ブロックとして安全に追記します。旧`fable-skills`管理ブロックは次回インストール時に新しい識別子へ自動移行され、既存スキルは既定で上書きしません。

```bash
./install.sh /path/to/your-project --styling tailwind
./install.sh /path/to/your-project --styling minimal
./install.sh /path/to/your-project --check
./install.sh /path/to/your-project --force
```

## Included skills

| Area | Skills |
|---|---|
| Frameworks | `react-patterns`, `nextjs`, `vite-react`, `astro` |
| UI | `css-modules`, `tailwind` (profile), `design-system`, `motion`, `images-media`, `codex-imagegen`, `data-viz`, `new-component` |
| Quality | `a11y`, `frontend-security`, `testing-vitest`, `storybook`, `testing-playwright`, `visual-regression`, `pre-ship` |
| Operations | `governance`, `tooling`, `i18n`, `retro` |

Custom agents: `security-reviewer`, `a11y-auditor`, `dependency-vetter`, `test-author`。

## Quality evidence

The broad figures below are the published **pre-2.0 baseline** for internal quality, activation behavior, and delivered artifact quality. Version 2.0.0 adds a targeted Terra regression of **18/18 valid and PASS**, including **3/3 clean** over-trigger negatives; its full 90-run remeasurement remains NOT CONFIGURED. These figures do **not** establish causal uplift over Codex without this distribution; controlled with/without-skills uplift is also **NOT CONFIGURED**.

- Internal rubric: **93.0 / 100.0**（Engineering 94.0 / Security 94.0 / AI/Codex use 91.0）
- Codex persistent-agent activation: **90/90 valid, 90/90 PASS**
- Over-trigger negatives: **9/9 clean**
- Expected custom-agent delegation: **21/21 initiated and completed**
- Blinded retained-artifact review: **10/10 PASS**, applicable four-dimension score **92.7%**
- Model-pinned comparison: `gpt-5.6-terra` is **12/12 PASS** with **12/12** delegations completed. `gpt-5.4-mini` passes the same task contracts **12/12** but delegates **0/12** times.
- Framework-positive live coverage with Terra: Next.js **3/3**, Astro **3/3**, Tailwind subset **12/12**
- Version 2.0.0 targeted Terra regression: Vite+React changed-surface subset **15/15**, Next.js **3/3**, combined **18/18 PASS**

Read [EVALUATION.md](EVALUATION.md) for methodology, report paths, and limits. These are model-run evidence, not a guarantee that every project or model will behave identically.

## Verify and evaluate

```bash
node scripts/verify.mjs

# Live evaluation consumes Codex quota.
node eval/run-codex-eval.mjs \
  --model gpt-5.6-terra --require-model \
  --runs 3 --persistent-agent-jobs
```

The verification suite is local and does not invoke a model. Live reports and blinded-review artifacts are stored under `eval/reports/` and `eval/reviews/`.

## Security and scope

Codex Frontend Skills is an instruction and review layer, not a replacement for code review, CI, branch protection, secret scanning, SAST/DAST, or organization-specific threat modelling. Read [SECURITY.md](SECURITY.md) before production adoption.

## Contributing and releases

Read [MAINTENANCE.md](MAINTENANCE.md) and [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md). Changes to skills, agents, installer behavior, plugin output, and evaluation contracts require explicit maintainer approval and a changelog entry.

## License

[MIT](LICENSE)
