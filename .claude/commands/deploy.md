---
description: Walk through the production build and AWS deploy checklist.
argument-hint: "[staging|prod]"
---

Target environment: **$ARGUMENTS** (defaults to `staging` if blank).

Pre-flight:
1. Confirm we're on `main` and the working tree is clean.
2. `pnpm typecheck && pnpm lint && pnpm test:run && pnpm test:e2e`
3. `pnpm build` — confirm bundle size budgets are not exceeded.
4. Inspect `dist/` — no source maps for prod, env vars baked at build time only via `VITE_*`.

Deploy:
5. Push `dist/` via the GitHub Actions workflow `frontend-deploy`. Watch the run; do **not** trigger a manual S3 sync.
6. Confirm CloudFront invalidation completed.
7. Smoke-test the deployed URL: login, dashboard, one rostering action.

Post-deploy:
8. Verify Sentry shows the new release; no new error spike in the first 15 minutes.
9. Note any rollback steps in the deploy log.

Stop and ask me before doing anything destructive (cache purge of all paths, IAM changes, etc.).
