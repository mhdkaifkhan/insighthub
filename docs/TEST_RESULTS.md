# Verification record

## Release gate following 32c8c62

Node 24.22.3 and pnpm 11.25.0. Type checking, ESLint, a production build and the production dependency audit passed. All 46 unit tests and all 11 local Playwright scenarios passed, with no skips. The final Edge suite took 54.5 seconds. Earlier runs exposed an exact-label worksheet selector timeout and an intermittent tablet chart overflow. The revised test uses the accessible combobox role and checks actual canvas width after resizing.

- Authentication includes local email verification, password reset and rejection of invalid or reused tokens, foreign-origin and callback rejection, passkey session continuity, revoked session rejection, two-user isolation, stale snapshot denial and disposable account removal. Google redirect checks used an isolated test client and stopped before consent. The owner reported a successful Google sign-in on the prior deployment.
- Import coverage includes styled XFD1048576, offset headers, Unicode, sparse data, duplicate headers, mixed values, Excel dates, malformed archives, invalid first-sheet recovery, genuine excess width and a CSV above 2 MiB.
- The dark theme route sweep covered the landing page, account page, five public information pages and 13 studio routes at 1440, 820 and 390 CSS pixels. Selected landing, overview, privacy, account and import screens received automated accessibility checks. Keyboard theme selection and Escape navigation passed. No claim of full accessibility conformance.
- Runtime role inspection returned no superuser, role creation, database creation, inheritance or row-security bypass privileges. Anonymous and authenticated browser roles lacked schema usage and direct table reads. No database policy change was made.
- Three local runs formatting 10,000 values measured 267, 217 and 232 ms before reusing Intl.NumberFormat and 19, 4 and 4 ms afterward. This microbenchmark does not predict network or end-user latency.
- Public GitHub Actions [run 52025249796](https://github.com/mhdkaifkhan/insighthub/actions/runs/52025249796) passed for 32c8c62. Check the new revision separately.

Outstanding manual tests include the actual reported workbook, physical passkeys, Google consent after release, provider linking with disposable identities, external verification and reset delivery, elapsed token expiry and optional GPU generation. See DEPLOYMENT.md.

## Production revision f03efff8

The Mumbai deployment reached READY. Edge registered two separate passkey users with virtual CTAP2 authenticators on the public domain. Sign-out and reauthentication preserved identity. The API denied foreign reads and deletes (404), admin access (403) and stale writes (409). Revocation made the aggregate URL return 404. Both account deletions returned 200. Supabase confirmed zero users, passkeys, datasets and shares afterward and no direct browser read access across nine tables. Upstash reported a cache hit.

The guest run reported zero console or request errors. CPU inference found zero missing order dates among 1,605 rows. A real Parquet file passed preview, duplicate removal and CSV/XLSX download. Forecast MAE was 510.04 and the report measured 73,746 bytes. Anonymous status took 186 ms on the first timed request and 96 ms warm p95 across twenty subsequent requests. This excludes signed-in query latency. Google, external mail, physical authenticator compatibility and optional GPU generation remain unverified.

## Local checks

| Command | Observed outcome |
| --- | --- |
| pnpm install | Dependencies installed and WASM copied by postinstall. |
| node scripts/migrate.mjs | Local SQLite identity and library schema created. |
| pnpm test | 38 Vitest checks passed, including real workbook selection and SQLite WASM. |
| pnpm lint | Passed after replacing internal location navigation. |
| pnpm typecheck | Passed when run separately from build. |
| pnpm build | Next.js 16.5.3 production compilation, route generation and type validation passed. |
| pnpm e2e | 6 passed in 46.3 seconds. |
| pnpm audit --prod | No known vulnerabilities reported after addressing ExcelJS transitive dependencies. |
| node scripts/scan.mjs | Indexed source passed filename and secret-pattern checks before publication. |

The Edge tests covered account verification with a test mailbox, cross-owner reads and deletes, revocation, anonymous access, cross-origin denial, password reset, duplicate removal, SQL totals, reloads, model output, report generation and calculation fallback. Axe WCAG A/AA checks and overflow assertions passed on the landing and overview at 1440×960 and 390×844. This scope excludes a full assistive-technology audit.

## Earlier public smoke runs

The first production release returned HTTP 200 and Brotli HTML. The clean Edge session completed all guest scenarios in scripts/smoke.mjs without observed console errors or non-aborted request failures. It counted 1,605 rows, reloaded a third chart, ran a forecast with 144 train and 36 holdout dates, obtained MAE 510.04, generated a 73,746-byte PDF, imported a synthetic CSV, deduplicated it, and downloaded CSV and XLSX. The anonymous account-status route measured 410 ms on the first timed request and 104 ms p95 across the next 20 sequential requests. This workload excludes signed-in database operations.

In an independent inference run, one download failed with a closed connection. A retry reached Local model ready after 89.5 seconds. The GPU device was then lost, and no completed inference response was verified. The follow-up release adds bounded recovery.

The separate Supabase verification returned eight application and identity tables, no SELECT access for anon or authenticated browser roles, and a private bucket. Hosted identity, production tenant testing and restore exercises remain open. Screenshots are in docs/screenshots.

## Release verification

The updated preview health check returned 200 and a no-store response. The production rebuild of application revision 9d2d043 reached READY in approximately 61 seconds. A second smoke run confirmed the original count, forecast error, report size and downloads with no browser errors. First anonymous status request 736 ms, subsequent 20-request p95 135 ms. The Vercel error and fatal log query covering the previous 30 minutes returned no matching entries. The separate model experiment is outside this browser smoke suite.

A further Edge attempt on the reduced-context release reported GPUDeviceLostInfo during initialization after 93.5 seconds. The page displayed the model failure state and offered the independent calculation tools. The optional WebGPU model remains unverified.
