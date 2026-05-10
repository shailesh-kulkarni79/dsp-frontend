# DSP Ops Portal — Frontend

> **Project:** DSP Rostering & Dispatch Management System (web app)
> **Repo role:** Frontend SPA. Pairs with `dsp-backend`.

## Stack
- **React 18** + **Vite** + **TypeScript** (strict)
- **Tailwind CSS** + **shadcn/ui** + **lucide-react**
- **TanStack Query** (server state) + **Zustand** (client state)
- **React Router v6**
- **React Hook Form** + **Zod** (forms + validation)
- **Vitest** + **@testing-library/react** + **Playwright** (E2E)

## Folder layout (feature-first)
```
src/
  app/                 # router, providers, root layout
  components/ui/       # shadcn primitives
  components/common/   # cross-feature shared components
  features/<feature>/  # api/, components/, hooks/, types.ts, schema.ts, routes.tsx
  lib/                 # api client, query client, formatters, rbac
  hooks/               # cross-cutting hooks
  styles/              # tailwind globals
  test/                # test setup
```
A feature folder is the unit of ownership: pages, components, queries, schemas, and tests live together.

## Conventions
- TypeScript `strict: true`. No `any` without a comment justifying it.
- Network calls go through `lib/api/client.ts` (axios with interceptors). Never call `fetch` from a component.
- Server state via TanStack Query; client state via Zustand. Don't put server data in Zustand.
- Forms use React Hook Form + a Zod schema co-located in `features/<feature>/schema.ts`.
- All errors surface through a single `<ErrorBoundary>` + a toast helper. No silent catches.
- RBAC checks use `<Can permission="..." />` and the `useCan()` hook. Never hide buttons by role name string.
- Accessibility is a build requirement, not a polish step. Keyboard-first on the Rostering Board.

## What this app is (and isn't)
- It replaces the **Excel** workflows around DSP daily ops.
- It does **not** replace **Sling** or the **Amazon DSP Portal**. Imports from those tools are read-only inputs.
- Refer to `dsp-backend` API at `/api/v1/*`. Spec lives in `dsp-backend/openapi.yaml`.

## Local commands
```
pnpm dev          # vite dev server
pnpm test         # vitest watch
pnpm test:run     # vitest one-shot
pnpm test:e2e     # playwright
pnpm typecheck    # tsc --noEmit
pnpm lint         # eslint
pnpm build        # production bundle
```

## Modular instructions
See `.claude/rules/` for code style, testing, API conventions, state management, accessibility.
