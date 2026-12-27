# Portfolio materials

## Full Stack Developer résumé

Built and deployed InsightHub with Next.js, TypeScript, Web Workers and WebAssembly. Implemented Better Auth sessions, Argon2id hashing, owner-scoped database queries and revocable aggregate links. Verified account isolation and recovery in local integration tests and tested the public guest experience in Edge.

## Data Analyst résumé

Developed a browser analytics studio with reproducible cleaning recipes, exploratory statistics, interactive charts and SQL. Evaluated a daily trend on 180 synthetic sales dates using a 36-date chronological holdout. Implemented IQR anomaly detection and standardized K-means clustering.

## Repository description

Browser-based analytics studio for cleaning data, inspecting distributions, running isolated SQL and building dashboards with explainable ML baselines.

## LinkedIn announcement draft

I built InsightHub to answer a practical question. When a dashboard total changes after cleaning, can I show exactly which operation changed it?

My demo starts with a small CSV containing a duplicate. I remove the duplicate, check the result in SQL and export the cleaned table. A second example uses 1,605 synthetic sales records to explore revenue and evaluate a chronological forecast.

Building it taught me to separate browser analysis from account storage, test ownership with independent users and measure the limits of local AI inference. The public guest studio is available now. Passkey accounts and CPU inference are live. Google is in Testing and email delivery is restricted to a single test mailbox.

Try the [demo](https://insighthub-mhdkaifkhan.vercel.app) or explore the [source](https://github.com/mhdkaifkhan/insighthub).

## Presentation outline

1. The duplicate-row problem and the decision it changes.
2. Browser, worker and server boundaries.
3. File validation and immutable transformation history.
4. Statistical assumptions and independent SQL checks.
5. Dashboard filters and accessible layout controls.
6. Forecast holdout and clustering interpretation.
7. Identity, ownership and reviewed publication.
8. Live test evidence, hardware limitations and next steps.

## Five-minute demonstration

- **0:00–0:40** Open the public guest studio. Identify the sample as synthetic and read its 1,605-row count.
- **0:40–1:30** Import a CSV with Group and Amount values North/0, North/10, North/10 and South/20. Review the preview and remove duplicates.
- **1:30–2:10** Run `SELECT SUM("Amount") AS "Total" FROM dataset`. Explain why the result is 30. Show the effect of undo.
- **2:10–3:05** Return to Retail sales. Inspect Revenue, view its distribution, then add a dashboard widget, resize it and reload.
- **3:05–4:00** Forecast seven days. Explain the 144/36 split and why the error is expressed in revenue units.
- **4:00–4:35** Generate a report. Demonstrate a direct calculation in Insight AI and explain the hardware-dependent inference path.
- **4:35–5:00** Show the local account isolation test and production limitations. Close with a comparison of the source rows, recipe and exported result.
