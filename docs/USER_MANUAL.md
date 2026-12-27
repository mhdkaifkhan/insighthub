# User manual

1. Choose **Explore demo** for the synthetic retail data. The top selector changes the active dataset. Use the sun and moon control to switch themes.
2. Open **Import studio**, select or drop a CSV, TSV, JSON, NDJSON, Excel or flat Parquet file, and check the preview. Use the encoding selector if text looks wrong. For Excel, select another sheet if the first one is rejected. The first populated row becomes the header. Fully empty rows and columns are omitted, and duplicate or blank headers receive distinct names. Check the preview before saving. For each format, give the dataset a name and choose **Add to library**.
3. In **Cleaning studio**, select an operation and field. Compare the proposed rows with the original. Apply the transformation to persist it. Undo rolls back one step. CSV and XLSX exports use applied steps.
4. In **Data explorer**, select a numeric field to inspect its histogram and quartiles. Select another numeric field to calculate pairwise correlation. A constant field has undefined correlation.
5. In **Dashboard builder**, expand Configure chart to change the dimension and measure. Drag the handle or use the arrow buttons. Filters operate before aggregation. Use the chart download control for PNG.
6. In **SQL playground**, run the following example against Retail sales. Double quotes delimit names, single quotes delimit text. Use Ctrl+Enter to run.
   
   ```sql
   SELECT "Channel", SUM("Revenue") AS "Total"
   FROM dataset GROUP BY "Channel" ORDER BY SUM("Revenue") DESC
   ```

7. Select **Machine learning** to inspect outliers, cluster two numeric features or forecast daily sums. The forecast score is mean absolute error on the final chronological holdout. Inspect the units and consider seasonality before using a projection.
8. In **Insight AI**, choose a field. Ask a question such as “How many values are missing?” for local CPU inference. For a trend choose a date and a measure. For correlation choose two numeric fields. Use calculation tools directly or load the optional browser model. Clear chat history from the history panel.
9. **Reports** stores a field summary. Use Print / save PDF and choose a PDF destination. Use landscape for wide tables.
10. From **Account**, create a passkey once and keep it backed up. Choose **Sign in with a passkey** to return. Creating another passkey account starts a separate workspace. After signing in, save a private copy from **Dataset library**. In **Shared dashboards**, review every label, check consent and publish. Revoke links from the same screen. Device erasure and account deletion are separate actions in **Account & privacy**.
