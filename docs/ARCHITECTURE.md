# Architecture

The Next.js App Router serves a React workspace, a public aggregate viewer and Node route handlers. Heavy chart, model and workbook code loads on demand. The landing illustration samples an analytic surface.

```mermaid
flowchart LR
  File --> Parser[Browser worker]
  Parser --> Preview --> IDB[IndexedDB originals + steps]
  IDB --> Analytics --> Charts
  Analytics --> SQL[Disposable SQLite WASM worker]
  Analytics --> Reports
  Question --> CPU[Naive Bayes] --> Intent
  Question --> WebLLM --> Intent[Allowed intent] --> Analytics
  IDB -->|Explicit save| API[Next.js API]
  API --> Auth[Better Auth]
  API --> Cache[Owner-scoped Redis listing]
  API --> DB[(Private PostgreSQL schema)]
  DB --> Aggregate --> Link[Public snapshot]
```

## Boundaries

The local development adapter uses Node SQLite. PostgreSQL uses a private search path, pooled connections and parameterized statements. Better Auth owns user, account, session, verification, passkey and rateLimit tables. Account deletion cascades to datasets and quotas, and deleting a dataset cascades to its links. Personal library reads and writes bind the authenticated owner. Publication requires the version reviewed by the client. An administrator can request a separate aggregate count. The private schema relies on restricted SQL grants and server ownership checks. The nine private tables do not currently use PostgreSQL row-level security. Never expose them via public API grants. Public lookup reads only a precomputed JSON projection keyed by a random UUID.

Dataset bodies are validated tables and step arrays. Source file bytes stay in browser memory. Device copies use IndexedDB, while layout and history keys are scoped by browser workspace. Browser storage is accessible to someone using the same browser profile. Query workers receive one materialized table and have no authentication database handle. Explicit row, cell and output limits bound normal work.

Model inference classifies a question into one of eight intents. Only the question enters inference. Typed functions calculate the selected field's statistics. Generated text has no route to SQL execution, navigation or outbound tools.
