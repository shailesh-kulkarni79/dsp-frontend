---
name: deploy
description: Auto-invoked when the user wants to ship the frontend. Runs the pre-flight checklist and walks the AWS deploy via GitHub Actions.
---

# Frontend deploy runbook

This is the controlled path to ship the SPA. Don't shortcut steps.

## Pre-flight
1. Confirm branch = `main`, working tree is clean.
2. `pnpm typecheck && pnpm lint && pnpm test:run && pnpm test:e2e`
3. `pnpm build` — fail if bundle exceeds budgets in `vite.config.ts`.
4. Confirm `VITE_API_BASE_URL` for the target environment is set in the GitHub Actions secret, not in committed config.

## Deploy
5. Trigger the `frontend-deploy` workflow with input `target=<staging|prod>`.
6. Watch the run. The workflow will:
   - Build with the env-specific vars.
   - Sync `dist/` to the S3 origin bucket.
   - Invalidate the CloudFront distribution.
7. Wait for invalidation `Completed`.

## Smoke test (manual)
8. Hit the deployed URL.
9. Login → Dashboard renders → open Rostering Board → no console errors.

## Post-deploy
10. Watch Sentry release page for 15 minutes.
11. If error rate spikes > 2× baseline, roll back via the workflow's `rollback` job (re-deploy the prior tag).
