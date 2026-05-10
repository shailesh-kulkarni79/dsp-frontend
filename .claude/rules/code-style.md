# Code style

- TypeScript **strict**. No implicit `any`, no non-null assertions in new code.
- Prefer **named exports**; default exports only for pages used in router.
- Functional components only. No class components.
- Component props get an explicit `Props` type; don't inline destructured types.
- File names: `PascalCase` for components (`RosteringBoard.tsx`), `camelCase` for everything else.
- Hooks start with `use`, return `{ data, isLoading, error, ... }` — match TanStack Query's shape.
- Tailwind classes: group `[layout] [box] [typography] [color] [state] [responsive]`. Use the `cn()` helper for conditionals.
- ESLint and Prettier are non-negotiable; format on save.
- Comments explain *why*, not *what*. If the code needs a *what* comment, refactor the code.
