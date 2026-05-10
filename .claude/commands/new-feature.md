---
description: Scaffold a new feature folder with routes, components, hooks, schema, and tests.
argument-hint: "<feature-name>"
---

Scaffold a new feature called **$ARGUMENTS** under `src/features/$ARGUMENTS/`.

Create:
- `routes.tsx` — exported route objects, lazy-loaded.
- `components/` — page-level + presentational components.
- `hooks/` — `useXxxQuery`, `useXxxMutation` (TanStack Query).
- `api/` — typed wrappers around `lib/api/client.ts`. One file per resource.
- `schema.ts` — Zod schemas for forms + API DTOs (single source of truth).
- `types.ts` — derived TS types via `z.infer<>`.
- `__tests__/` — at least one unit test per component and hook.
- `index.ts` — public exports only.

Wire the routes into `app/router.tsx`. Add a navigation entry in `components/common/Sidebar.tsx` if the feature is user-facing. Use existing shadcn primitives — do not introduce new UI libraries.

Run `pnpm typecheck && pnpm lint && pnpm test:run` and fix anything broken. Report what you scaffolded.
