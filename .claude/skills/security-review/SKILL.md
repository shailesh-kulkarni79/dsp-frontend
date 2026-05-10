---
name: security-review
description: Auto-invoked when the user asks for a security review of frontend changes. Audits for XSS, CSRF, token handling, dependency CVEs, and secret leakage.
---

# Frontend security review

Use this when reviewing changes for security risk.

## Steps
1. **Surface area** — list the files touched. Flag any new dependency added.
2. **XSS** — search for `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, `document.write`. Each occurrence needs justification.
3. **Token storage** — auth tokens live in **httpOnly cookies** managed by the backend, not in `localStorage` or `sessionStorage`. Flag any deviation.
4. **CSRF** — state-changing requests use the CSRF token header set by the backend. Verify `lib/api/client.ts` adds it.
5. **Open redirects** — any `window.location.assign()` or `<a href>` built from user input must be validated against an allow-list.
6. **Dependencies** — run `pnpm audit --prod`. Flag highs and criticals; suggest specific upgrades.
7. **Secrets** — grep the diff for `sk-`, `AKIA`, `Bearer `, `password`, hardcoded URLs to private infra. Anything found blocks the merge.
8. **Build artifacts** — confirm source maps are not shipped to prod (vite.config: `build.sourcemap` is `false` or `'hidden'` for prod).

## Output
Return a markdown report:
- **Findings** (Severity, File:Line, Issue, Recommendation)
- **Verdict** — `PASS` / `PASS-WITH-NOTES` / `BLOCK`
