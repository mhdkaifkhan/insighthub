# Verification record

## Local checks

| Command | Observed outcome |
| --- | --- |
| pnpm install | Dependencies installed and WASM copied by postinstall. |
| node scripts/migrate.mjs | Local SQLite identity and library schema created. |
| pnpm test | 36 Vitest checks passed, including real workbook selection and SQLite WASM. |
| pnpm lint | Passed after replacing internal location navigation. |
| pnpm typecheck | Passed when run separately from build. |
| pnpm build | Next.js 16.5.3 production compilation, route generation and type validation passed. |
| pnpm e2e | 5 passed in 45.8 seconds. Updated release passed again in 39.4 seconds. |
| pnpm audit --prod | No known vulnerabilities reported after addressing ExcelJS transitive dependencies. |
| node scripts/scan.mjs | Indexed source passed filename and secret-pattern checks before publication. |

The Edge tests covered account verification with a test mailbox, cross-owner reads and deletes, revocation, anonymous access, cross-origin denial, password reset, duplicate removal, SQL totals, reloads, model output, report generation and calculation fallback. Axe WCAG A/AA checks and overflow assertions passed on the landing and overview at 1440×960 and 390×844. This scope excludes a full assistive-technology audit.

## Public smoke run

The first production release returned HTTP 200 and Brotli HTML. The clean Edge session completed all guest scenarios in scripts/smoke.mjs without observed console errors or non-aborted request failures. It counted 1,605 rows, reloaded a third chart, ran a forecast with 144 train and 36 holdout dates, obtained MAE 510.04, generated a 73,746-byte PDF, imported a synthetic CSV, deduplicated it, and downloaded CSV and XLSX. The anonymous account-status route measured 410 ms on the first timed request and 104 ms p95 across the next 20 sequential requests. This workload excludes signed-in database operations.

In an independent inference run, one download failed with a closed connection. A retry reached Local model ready after 89.5 seconds. The GPU device was then lost, and no completed inference response was verified. The follow-up release adds bounded recovery.

The separate Supabase verification returned eight application and identity tables, no SELECT access for anon or authenticated browser roles, and a private bucket. Hosted identity, production tenant testing and restore exercises remain open. Screenshots are in docs/screenshots.

## Release verification

The updated preview health check returned 200 and a no-store response. The production rebuild of application revision 9d2d043 reached READY in approximately 61 seconds. A second smoke run confirmed the original count, forecast error, report size and downloads with no browser errors. First anonymous status request 736 ms, subsequent 20-request p95 135 ms. The Vercel error and fatal log query covering the previous 30 minutes returned no matching entries. The separate model experiment is outside this browser smoke suite.

A further Edge attempt on the reduced-context release reported GPUDeviceLostInfo during initialization after 93.5 seconds. The page displayed the model failure state and offered the independent calculation tools. Successful local inference remains unverified.
