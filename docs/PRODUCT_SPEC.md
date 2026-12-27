# InsightHub product specification

A student, analyst or developer can inspect a small structured file, reproduce each cleaning decision, and explain an aggregate result to a colleague. Guest work stays in the current browser profile. Account users explicitly save copies and review grouped counts before publishing.

The primary walkthrough uses 1,605 fictional retail transactions from January through June 2025. The seeded generator in lib/sample.ts records sales channel, region, category, order date, units and revenue. It makes no claim about a real business.

The product supports six input formats with a 5 MiB cap for CSV, TSV and XLSX and 2 MiB for JSON, NDJSON and flat Parquet. Device workspaces hold twelve datasets, each with up to forty steps. Dashboard layouts hold up to eight widgets. The reporting workflow retains twenty statistical snapshots per workspace. A published view includes a title, grouping field, total and up to twelve grouped counts. The audience can see only its snapshot.

Success means that the user can trace a chart to rows, distinguish missing observations from zero, reproduce an aggregate in SQL, and recover from a rejected input. See ACCEPTANCE_CRITERIA.md for release gates.
