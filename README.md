# InsightHub

**Turn data into decisions.** Import a small spreadsheet, inspect its quality, clean a working copy and check a chart against SQL in the same browser.

[Open the studio](https://insighthub-mhdkaifkhan.vercel.app/studio) · [User manual](docs/USER_MANUAL.md) · [Architecture](docs/ARCHITECTURE.md) · [Test evidence](docs/TEST_RESULTS.md)

![Production guest workspace with synthetic retail data](docs/screenshots/production-workspace.png)

## What works

| Workflow | Current status |
| --- | --- |
| Guest library and six file formats | Browser persistence, preview and sheet selection. CSV and flat Parquet verified on the public site. |
| Cleaning and statistics | Fourteen operations, undo, missingness, quantiles, frequencies, Pearson correlation and histogram. |
| Dashboards | Ten widget choices including KPIs, drag or button movement, two widths, filters, device autosave and PNG export. |
| SQL | Single-table SQLite WASM worker, restricted SELECT, highlighted editor, history, chart and CSV. |
| Modelling | Chronologically evaluated linear forecast, IQR anomalies and standardized K-means. |
| Reporting | Local snapshots, printable PDF, CSV and Excel. |
| Account services | Live passkeys, private PostgreSQL copies, owner-specific Redis listings and revocable summaries. Google sign-in is in Testing. Email registration and recovery were tested locally. Resend delivery is restricted to its account mailbox. |
| Assistant | Local Naive Bayes inference for eight calculations including daily endpoint changes and pairwise Pearson correlation. Optional WebLLM remains hardware-dependent. |

## Input and privacy

Import CSV, TSV or XLSX up to 5 MiB, or JSON, NDJSON or flat Parquet up to 2 MiB. Tables support up to 10,000 rows, 80 columns and 160,000 cells. The independent account request limit is 3,000,000 bytes. Original file bytes stay in the browser. Saving a private copy uploads the original table and its transformation recipe.

[About](https://insighthub-mhdkaifkhan.vercel.app/about) · [Privacy](https://insighthub-mhdkaifkhan.vercel.app/privacy) · [Terms](https://insighthub-mhdkaifkhan.vercel.app/terms) · [Support](https://insighthub-mhdkaifkhan.vercel.app/contact) · [Deletion](https://insighthub-mhdkaifkhan.vercel.app/delete-account)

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
