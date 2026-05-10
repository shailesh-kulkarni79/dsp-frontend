---
description: Investigate and fix a tracked issue.
argument-hint: "<issue-id-or-url>"
---

Investigate and fix the issue: **$ARGUMENTS**.

Steps:
1. Read the issue (or ask me for the description if you can't fetch it).
2. Search the repo for the relevant feature folder. Confirm the suspected root cause before editing.
3. Reproduce with a failing unit or E2E test FIRST. Run it to confirm it fails.
4. Implement the minimal fix. No drive-by refactors.
5. Re-run the failing test, then `pnpm test:run && pnpm typecheck && pnpm lint`.
6. Open the smallest possible diff. Reference the issue in the commit message.

Report what changed, what didn't, and why.
