---
description: Add a shadcn/ui component and any peer deps.
argument-hint: "<component-name>"
---

Add the shadcn/ui component **$ARGUMENTS** via the CLI:

```bash
pnpm dlx shadcn@latest add $ARGUMENTS
```

After the install:
- Confirm the file landed in `src/components/ui/$ARGUMENTS.tsx`.
- If the component pulled in a new Radix primitive, list it.
- Show me a 5-line usage example with a real prop set.
- Do **not** modify the component's source unless I ask. shadcn components are vendored — keep the diff small so we can re-pull updates later.
