# Accessibility

- Target **WCAG 2.1 AA**.
- Every interactive element must be reachable and operable with a keyboard. Tab order matches visual order.
- The Rostering Board must be **fully keyboard-driven** (assign, move, conflict-resolve). Drag-drop has a keyboard equivalent.
- All icons that carry meaning have `aria-label`. Decorative icons are `aria-hidden`.
- Focus is visible at all times. Don't suppress the focus ring.
- Color is never the only signal — pair color with an icon or text label (status pills, conflict highlights).
- Modals trap focus; pressing Esc closes them; focus returns to the trigger.
- Forms expose `aria-invalid` + an associated `<label>` and error text; never rely on placeholder as label.
