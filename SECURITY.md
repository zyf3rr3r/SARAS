# Reporting a SARAS security issue

**[Report a vulnerability privately on GitHub](https://github.com/zyf3rr3r/SARAS/security/advisories/new)**

Use that form for suspected issues with account access, unpublished marks, submission files, grading integrity or the execution of submitted programs and SQL. Keep the details out of public issues and pull requests. If the form is unavailable, [open an issue](https://github.com/zyf3rr3r/SARAS/issues/new) asking for a private contact without describing the vulnerability.

## What to include

- Identify the affected commit or release candidate and the component you were using.
- Describe the role and assessment state involved. For example, say whether a score was provisional, confirmed or already released.
- Explain what you expected, what you observed and who could be affected.
- If you already have a reproduction, include the minimum steps using synthetic accounts and files. Remove tokens, passwords, private URLs, answer keys and identifying details from any evidence.

If you encounter a real record unexpectedly, stop accessing it. Report where it appeared without copying the record into GitHub. For an institutional incident, also follow the institution's reporting process.

## Scope and release status

The current review targets are `main` and the `v1.0.0-rc.1` candidate. Include the exact commit so maintainers can reproduce the behavior. Older development checkpoints do not have separate maintenance branches.

Use the [isolated practice environment](docs/guides/ISOLATED_DEMO.md) with synthetic work for local evaluation. This project is preparing for institutional use. Independent faculty validation, operational review and institutional authorization remain open. See the [roadmap](ROADMAP.md) for the remaining work.

Use [GitHub's private reporting guide](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately) for help with the form.
