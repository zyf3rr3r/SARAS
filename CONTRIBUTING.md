# Contributing to SARAS

A useful first contribution is a small example that reveals a grading mistake. Suppose a rubric asks for the total of a column. A formula that adds each cell once should earn credit. A typed total or a formula that omits a row should fail that criterion, even if the displayed value happens to match.

## Choose a change

Check [open issues](https://github.com/zyf3rr3r/SARAS/issues) and the [roadmap](ROADMAP.md). For a bug, describe the role, the workflow, the expected behavior and what happened. Include the commit and the smallest **synthetic** example that reproduces the problem. Use [private reporting](SECURITY.md) for suspected vulnerabilities or exposure of grades.

For a change to grading policy, describe the rubric and the proposed outcome before changing the implementation. Keep policy decisions separate from fixes to how the checker applies an existing rule.

## Set up a local checkout

Fork the repository, clone your fork and create a short-lived branch from `main`. Use Node.js 22.12 or later and the pinned pnpm 10.4.1. Keep the lockfile and the files in `patches/` together.

```sh
git switch -c fix/spreadsheet-total
pnpm install --frozen-lockfile
pnpm exec vite --host 127.0.0.1
```

Vite alone displays the sign-in screen. See the [local setup guide](docs/guides/RUN_SARAS.md) for PHP, Composer and Python requirements. For a working account, follow the [practice environment guide](docs/guides/ISOLATED_DEMO.md#local-requirements-and-isolation). Use a separate test database and generated credentials. Keep real student work, reviewer packets, database exports and local configuration out of Git.

## Find the relevant files

| Change | Start here | Evidence to include |
| --- | --- | --- |
| Student upload or tracking | [Student pages](client/src/pages/student) | Behavior after a failed request and a successful retry |
| Rubric scoring | [Grading tests](server-backend/tests/Unit/GradingAccuracyTest.php) | A correct example and a similar incorrect one, with expected marks |
| Document extraction | [Python parsers](server-backend/scripts/parsers) | A minimal synthetic file or a test that generates one |
| Access to results | [Feature tests](server-backend/tests/Feature) | What each role can see before and after release |
| Setup or documentation | [Guides](docs/guides) | The command you checked and the outcome |

## Verify your change

Run the checks that cover your change. Run the frontend and spreadsheet parser checks from the repository root.

```sh
npm run check
npm test
npm run build
python -B -m unittest discover -s server-backend/scripts/parsers -p "test_*.py" -v
```

For backend changes, follow the [isolated test instructions](docs/guides/RUN_SARAS.md#isolated-tests). The full PHP suite uses in-memory SQLite and a temporary MySQL container. Browser tests create separate SQLite files and synthetic accounts.

For changes to scoring, write down the expected marks before running the checker. Add a regression test, then run [the grading rehearsal](docs/guides/ISOLATED_DEMO.md#check-grading-accuracy) with `npm run demo:accuracy`. It uses local Docker images and does not need Ollama. Explain any changed marks. Keep the reference key independent of the implementation.

## Open a pull request

1. Review `git diff --check` and `git diff --cached`. Remove credentials, personal records, generated reports and unrelated changes.
2. Open a pull request against `main`. Describe the issue and the user-visible change. Include synthetic before-and-after examples for grading fixes.
3. List the commands you ran and their results. Call out any checks you could not run. For a visual change, include screenshots of the affected views using sample accounts only.

The [CI workflow](.github/workflows/ci.yml) runs TypeScript, Vitest and the isolated PHP suite. See the [security policy](SECURITY.md) before sharing logs, uploads or screenshots.
