# BroFarmAi frontend

Run `npm ci` and `npm run dev` from this directory. The original Vite proxy sends `/api` and `/predict` to the local Python server on 127.0.0.1:8001. `npm run build` creates the assets served by that server.

`src/pages/` contains routed agriculture and community screens, `src/api/` and `src/lib/` contain clients/local helpers, and `src/context/` contains account state. Public media remain in their original paths. Source code and bundled images are preserved.

See the [root README](../README.md) for model requirements, current security blockers and verification.
