# API conventions (frontend)

## Where calls live
- All HTTP calls flow through `lib/api/client.ts` (axios instance with interceptors for auth, refresh, error mapping).
- Per-feature wrappers live in `features/<feature>/api/`. Components never call axios directly.

## TanStack Query
- Query keys are arrays, namespaced by feature: `['drivers', { stationId, cycleId }]`.
- Default `staleTime` 30s; opt out per query if the data is highly volatile.
- `useMutation` always invalidates the matching list query on success.
- Optimistic updates only when the server can be re-reconciled (e.g. assignment toggles).

## Errors
- Errors arrive as `Problem-Details` (RFC 7807). Map them via `toAppError()` in `lib/api/errors.ts`.
- Show user-visible errors via `toast.error(appError.message)`. Never swallow.
- 401 triggers refresh; second 401 forces logout.

## Types
- Server DTOs come from `lib/api/types.ts`, generated from the backend OpenAPI spec.
- Form-level shape comes from a Zod schema. Convert at the boundary: form → DTO via `schema.parse()`.
