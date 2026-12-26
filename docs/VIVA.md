# InsightHub interview and viva questions

### 1. Why does InsightHub start with a guest workspace?

A guest can test an analysis without creating a server record or uploading a personal file.

### 2. How does the retail demo stay reproducible?

A fixed seed drives the fictional transaction generator in lib/sample.ts. The generated table has 1,605 rows.

### 3. What is an immutable original?

It is the parsed source table preserved alongside the edit recipe. Materialization derives a working table without rewriting the original.

### 4. How does undo work?

It removes the last step and replays the remaining operations in order.

### 5. Why does the order of cleaning operations matter?

Trimming text can turn two previously different records into duplicates. Deduplicating before trimming yields a different result.

### 6. How is zero treated?

It is an observed value, contributes to counts and means, and survives a missing-value filter.

### 7. How does the parser handle inconsistent JSON keys?

It forms the union of the records’ own keys and fills absent properties with null.

### 8. Why reject nested JSON?

A nested array requires a flattening rule and a decision about record granularity. The current representation supports scalar cells.

### 9. How are spreadsheet inputs bounded?

The worker checks the file size, archive index, expanded XML bytes, worksheet dimensions and cell count before accepting the table.

### 10. Why reject formulas on import?

A cached result may be stale and the browser importer cannot reproduce every spreadsheet calculation. The user can convert formulas to values.

### 11. Why is CSV quoting insufficient for export safety?

A spreadsheet can interpret a quoted field as a formula. The exporter also prefixes formula-like strings with an apostrophe.

### 12. How does the numeric type detector work?

It checks every observed value against a finite numeric representation. A mixed column remains text.

### 13. Why use n minus one for variance?

The field profile reports a sample variance after estimating the sample mean. One observation cannot produce that estimate.

### 14. How is the 90th percentile of 0 through 4 computed?

The zero-based rank is 3.6. Linear interpolation between 3 and 4 produces 3.6.

### 15. What happens when a field is constant?

Its sample variance is zero when there are enough records. Correlation is undefined because its standard deviation is zero.

### 16. What is pairwise deletion?

Each correlation uses observations for which both selected fields contain numeric values. Different column pairs can have different sample sizes.

### 17. What does the mode represent when values tie?

The application displays the first encountered value among the most frequent observations.

### 18. What is the cost of profiling a numeric field?

Counting is linear. Sorting for quantiles generally takes O(n log n) comparisons and a separate array of observed values.

### 19. How are outlier fences constructed?

Subtract a selected multiple of the IQR from Q1 and add the same multiple to Q3. Values outside those bounds are flagged.

### 20. Why separate anomaly detection from capping?

A rare value can reflect a legitimate event. Applying a cap changes the analysis and requires an explicit cleaning decision.

### 21. Why standardize before clustering?

Raw Euclidean distance would allow a high-magnitude feature such as revenue to dominate a smaller feature such as units.

### 22. How does K-means choose starting centers?

It selects the first point and repeatedly chooses the point farthest from its nearest selected center.

### 23. When does clustering stop?

It stops when assignments stabilize or the loop reaches fifty iterations.

### 24. Why does the forecast use chronological validation?

Later observations should be unseen when fitting a model intended to estimate the future.

### 25. What did the deployed forecast measure?

On 180 observed sales dates, the first 144 trained the evaluation model. The last 36 produced MAE 510.04 in daily revenue units.

### 26. Why refit after holdout evaluation?

The evaluation score remains fixed while the final projection can use all available observations.

### 27. How are absent dates treated?

They are omitted. Treating every absent day as zero sales would assert information the dataset does not contain.

### 28. What is a suitable forecast improvement?

Compare the current trend against a previous-day baseline over several expanding chronological windows.

### 29. How does the builder choose initial fields?

It looks for a date, categorical dimension and numeric measure. The sample uses dates, channels and revenue.

### 30. What does a nonnumeric measure produce?

The grouped chart falls back to counts. The chart title identifies the aggregation.

### 31. How is a layout accessible without dragging?

Move buttons change item order and a resize button toggles the available widths.

### 32. Why use a query worker?

The query runs off the UI thread and the parent can terminate it at the time limit.

### 33. Which database can a user query?

Only the in-memory SQLite database reconstructed from the active table. No server pool is passed to the worker.

### 34. Why bind values when loading SQLite?

Parameters keep cell values separate from the SQL statement, including quotes and delimiters in imported text.

### 35. What limits query results?

The worker requests at most 501 rows to detect truncation, returns at most 500 and checks serialized output size.

### 36. How is the question grounded in actual data?

The model selects an allowed intent. A deterministic function calculates the answer using the selected field.

### 37. What happens if the model emits an unknown intent?

The interface asks the user to select a calculation. It does not treat model output as executable instructions.

### 38. What did the GPU test establish?

The adapter passed the initial feature check and loaded the model. Device loss interrupted generation, so response quality remains unverified.

### 39. Where is a managed password hashed?

Better Auth invokes a server-side Argon2id adapter configured with a memory cost of 19,456 KiB, two passes and parallelism one.

### 40. How does the library enforce ownership?

It derives the owner from a verified session and binds that identifier in each private dataset operation.

### 41. How was cross-account isolation checked?

Independent authenticated clients attempted to read, delete and revoke one another’s records. The unauthorized requests returned 404.

### 42. What information enters a public snapshot?

A reviewed title, selected field name, total count and up to twelve category counts of at least three observations each.

### 43. Why can a grouped view still be sensitive?

Names, rare categories or a title can reveal personal information even when raw rows are excluded.

### 44. How does revocation work?

The owner deletes the share record. A new public lookup then returns an unavailable page. Earlier copies cannot be recalled.

### 45. What does the recorded p95 describe?

It is the nineteenth sorted observation among twenty warm anonymous account-status requests. It excludes private database operations.

### 46. How would you recover from a bad release?

Restore the last compatible deployment, verify health and repeat the smoke checks. Repair database changes separately using a reviewed migration.
