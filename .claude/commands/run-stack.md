---
description: Bring up the local dev stack (Docker infra, backend, frontend) and verify it's healthy.
argument-hint: ""
---

Bring up the full DSP Ops Portal local stack from the **frontend repo**.

Steps:
1. From the workspace root (`../`), confirm `docker-compose.yml` exists and run:
   ```bash
   cd .. && docker compose up -d
   ```
2. Wait for Postgres + Redis to be healthy (`docker compose ps` shows healthy).
3. In a second terminal, start the backend: `cd ../dsp-backend && pnpm dev`.
4. Wait for the log line `API listening on http://localhost:4000`.
5. In a third terminal (this one), start the frontend: `pnpm dev`.
6. Wait for Vite's `Local:` URL.
7. Open the URL in the browser, verify the login page loads.

If anything fails, surface the error and stop — don't keep retrying.
