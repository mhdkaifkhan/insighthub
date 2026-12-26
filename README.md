# InsightHub

**Turn data into decisions.** Import a small spreadsheet, inspect its quality, clean a working copy and check a chart against SQL in the same browser.

[Open the studio](https://insighthub-mhdkaifkhan.vercel.app/studio) · [User manual](docs/USER_MANUAL.md) · [Architecture](docs/ARCHITECTURE.md) · [Test evidence](docs/TEST_RESULTS.md)

![Production guest workspace with synthetic retail data](docs/screenshots/production-workspace.png)

## What works

| Workflow | Current status |
| --- | --- |
| Guest library and five file formats | Browser persistence, preview and worksheet selection. Public CSV workflow and local XLSX fixtures verified. |
| Cleaning and statistics | Fourteen operations, undo, missingness, quantiles, frequencies, Pearson correlation and histogram. |
| Dashboards | Ten widget choices including KPIs, drag or button movement, two widths, filters, device autosave and PNG export. |
| SQL | Single-table SQLite WASM worker, restricted SELECT, highlighted editor, history, chart and CSV. |
| Modelling | Chronologically evaluated linear forecast, IQR anomalies and standardized K-means. |
| Reporting | Local snapshots, printable PDF, CSV and Excel. |
| Account services | Better Auth, Argon2id, private copies and revocable grouped views tested locally. Public deployment supports guest access while credentials are pending. |
| Assistant | Direct calculations work. WebLLM loaded during testing, then the browser lost its GPU device during generation. |

## Run locally

Use Node 24.16 or later in the 24.x series and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm dev
```

Open [localhost:3000](http://localhost:3000). The guest experience needs no provider secrets. The local migration creates an ignored SQLite database. Run the integration tests to exercise managed accounts with a test-only mailbox.

## Maintain

See the [installation and development guide](docs/DEVELOPMENT.md), [deployment runbook](docs/DEPLOYMENT.md), [known limitations](docs/KNOWN_LIMITATIONS.md) and [milestone checklist](docs/PROGRESS.md). The [portfolio notes](docs/PORTFOLIO.md) include a walkthrough and presentation structure. [Interview questions](docs/VIVA.md) cover implementation trade-offs.

Created by [Mohmmad Kaif](https://github.com/mhdkaifkhan) · [LinkedIn](https://www.linkedin.com/in/mohmmad-kaif-72904a314/) · [MIT](LICENSE)
