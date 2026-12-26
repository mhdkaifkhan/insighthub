# Known limitations

- The public site serves a guest workspace. Production database authentication, verification mail, password reset delivery, Google login, private persistence and public snapshot management require hosted credentials and a separate deployed test.
- Guest work is readable within its browser profile. Device storage can be erased or evicted. Signing out does not secure a shared browser profile against local access. Use the erase control and separate OS or browser profiles. Offline backup and multi-tab conflict resolution are limited.
- File inputs are capped at 2 MiB, 10,000 rows, 80 fields and 160,000 cells. JSON must be flat. Merged Excel cells and formulas require preparation. Parquet, legacy XLS and PDF imports are unsupported. A worker timeout and archive limits reduce resource usage. A hard browser process memory ceiling is unavailable.
- The SQL grammar supports one SELECT over dataset. Joins, arbitrary functions, subqueries and administrative statements are outside the supported subset. Results are limited to 500 rows.
- Charts use predefined aggregation, bounded category lists and two layout widths. The public view shares grouped counts only. Saved reports and dashboards reside on the device. Advanced calculated fields, freeform sizing and collaborative editing are absent.
- The assistant classifies six intents for one field. A GPU device loss interrupted generation after initialization. No verified inference accuracy is available. Direct calculations can be used independently.
- ML methods are simple baselines. Missing calendar dates are omitted. Forecast intervals, seasonality modelling and stability scores are future work.
- Fixed-size table pagination replaces virtualization. Redis caching, OpenTelemetry exporters, automatic rollback, offsite backups and full hosted load tests remain outstanding. The current UI uses a small set of accessible transitions. Automated accessibility coverage concerns the landing and overview pages.
- Vercel has no GitHub provider linked for this project. Source publication and deployment used separate authenticated integrations. A hosted CI run has yet to be confirmed.
