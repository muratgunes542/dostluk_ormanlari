# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
# DEMO seed safety

In development, the server defaults to `file:demo-preview.db`; the Vite startup log and `/api/health` expose only the safe database label. It never falls back to `local.db`. Run `npm run db:migrate` to apply migrations in numeric order to this isolated preview database.

DEMO seed is opt-in and idempotent. It does not run during application startup. To run it, first apply migrations to a disposable test database, then set `ENABLE_DEMO_DATA=true`, set `TURSO_DATABASE_URL` to that database, and repeat the exact same value in `DEMO_SEED_TARGET`. The seed refuses `local.db` and backup paths. Production additionally requires `DEMO_SEED_SECURITY_APPROVAL=true` and `DEMO_SEED_PRODUCTION_CONFIRM=true`; production seeding is not part of the release workflow.

`npm run db:seed-demo` runs the explicit seed command. DEMO visibility is controlled by the ADMIN DEMO page and is enforced in server read queries. Standard research exports remain REAL-only. Production purge is separately disabled unless both `ENABLE_DEMO_PURGE=true` and `DEMO_PURGE_SECURITY_APPROVAL=true` are explicitly configured; the ADMIN confirmation steps still apply.

Migrations 004 and 005 add the visibility setting and durable, one-use purge previews. They have only been applied by the isolated test suite here; no local or production database was migrated.
