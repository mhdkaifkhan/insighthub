# Installation and developer guide

Use Node 24.x (at least 24.16), pnpm 11.25.0 and Git. Clone the public repository into a private development directory. Local data is plaintext and should stay out of shared or synced folders when working with sensitive inputs.

```sh
git clone https://github.com/mhdkaifkhan/insighthub.git
cd insighthub
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm dev
```

Both postinstall and the production build copy the installed SQLite WASM binary into public/engine. Use http://localhost:3000 for the default local origin. Next loads .env.local. For scripts invoked directly through Node, explicitly load configuration with `node --env-file=.env.local scripts/migrate.mjs` after checking the database target. The guest workspace needs no remote service.

## Source map

- app/studio resolves the section, components/Studio.tsx opens browser storage and coordinates the active dataset.
- lib/imports.ts, lib/worksheet.ts and lib/task.worker.ts implement the input boundary. Add a fixture before supporting another format.
- lib/data.ts materializes recipes. The ordered step schema is persisted, so preserve old operation names and column meanings across releases.
- components/Chart.tsx and Builder.tsx contain rendering and device layout state. The application uses public/base.css for shared styling.
- server/platform.mjs configures identity and database adapters. app/api/library/route.ts checks sessions, origin, request shape and ownership. server/schema.sql defines application tables.
- tests/unit and tests/e2e cover the main workflows. The test server uses an isolated loopback origin on port 3137. Its temporary mailbox and database contain synthetic credentials and stay under .local/test.

## Validation order

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm audit --prod
pnpm build
pnpm e2e
node scripts/scan.mjs
```

Windows tests use installed Microsoft Edge. Elsewhere run `pnpm exec playwright install --with-deps chromium` first. Run typecheck and build sequentially because Next regenerates its route types. Run the publication scan after staging and inspect the index. Use `node scripts/smoke.mjs https://insighthub-mhdkaifkhan.vercel.app` for the public guest check. Set SHOT_DIR to a private output folder to avoid overwriting tracked screenshots. The local browser suite writes to .local/browser-shots.
