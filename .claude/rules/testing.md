# Testing

## Tools
- **Vitest** — unit + component tests. Setup in `src/test/setup.ts`.
- **@testing-library/react** — query by role/label/text, not by test-id (test-ids are a last resort).
- **MSW** — mock the network at the boundary, not at the hook level.
- **Playwright** — E2E for critical user flows (login, build a roster, export dispatch).

## Conventions
- Co-locate unit tests: `Component.tsx` + `Component.test.tsx`.
- One `describe` per component/hook; use plain English `it("does X when Y")` strings.
- Test behavior, not implementation. Don't assert on internal state.
- Every bug fix gets a regression test before the fix lands.
- Coverage gate: lines 80%, branches 75%. Lower bars are an explicit decision, not a default.

## Critical paths to keep covered
- Auth flow (login, refresh, expired-token handling).
- Rostering Board: drag-drop assignment, conflict detection, bulk auto-assign.
- Route Import: upload → validate → commit.
- Dispatch Export: Excel + PDF generation paths.
