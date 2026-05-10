# State management

| Kind of state | Tool | Examples |
|---|---|---|
| Server data | **TanStack Query** | drivers, rosters, vehicles, reports |
| Client UI state | **Zustand** | selected filters, modal open/close, sidebar collapse |
| Form state | **React Hook Form** | every form |
| URL state | **React Router** + `useSearchParams` | filters that should be shareable / reloadable |

Rules:
- Don't duplicate server state in Zustand.
- Filters that survive reload belong in the URL.
- A Zustand store is a feature concern; keep it inside `features/<feature>/store.ts`. No god store.
- Selectors only — never read the whole store in a component.
