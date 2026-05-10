---
description: Review the current uncommitted changes for code quality, tests, types, and accessibility.
argument-hint: "[optional path or feature name]"
---

Review the staged + unstaged changes in this repo.

If $ARGUMENTS is provided, scope the review to that path or feature folder.

Walk this checklist and report findings as a punch list (done / fix / consider):

1. **Types** — `pnpm typecheck` passes. No new `any`. Zod schemas align with API types.
2. **Lint & format** — `pnpm lint` passes. No disabled rules.
3. **Tests** — every changed component/hook has a unit test. Critical flows have a Playwright spec. `pnpm test:run` passes.
4. **State** — server state is in TanStack Query, not Zustand. Cache keys are stable and namespaced.
5. **Network** — calls go through `lib/api/client.ts`. Errors surface via the toast helper.
6. **A11y** — keyboard navigable, roles/labels correct, focus visible, color contrast AA.
7. **Performance** — no unnecessary re-renders; lists are virtualized when > 200 rows; heavy work is memoized.
8. **RBAC** — gated UI uses `<Can>` / `useCan()`, not raw role strings.
9. **Boundaries** — feature folders don't import from each other directly; shared code lives in `components/common` or `lib`.

End with a short "Ready to merge?" verdict.
