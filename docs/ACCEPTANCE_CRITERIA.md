# Release gates

1. Accept valid CSV, TSV, JSON arrays, NDJSON, flat Parquet and supported XLSX sheets. Reject malformed input before saving. Preserve zero and null.
2. Replay transformations and undo to the immutable original. Compare known moments, percentiles, correlation and holdout error against fixtures.
3. Reload a saved board, query the current table and verify a known aggregation. Bound time and output. Verify downloads.
4. Require verification for managed accounts. Prove two-account isolation, session revocation, public projection, revocation and deletion. Repeat with deployed credentials.
5. Check desktop and mobile layouts, keyboard navigation, axe results, browser errors, build, dependency audit and publication scan.
6. Verify the public site and capture fresh production evidence. Record provider limitations. Generate the academic documents only after the deployment gate passes.
