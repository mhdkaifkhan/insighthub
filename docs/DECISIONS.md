# Decisions

- Next.js 16 with Node 24 and pnpm 11 keeps the UI and server in one deployment. The webpack build explicitly chooses ExcelJS's browser artifact.
- CSS variables, native controls, CSS Grid and accessible move buttons implement the compact layout. Fixed half-width and full-width cards keep keyboard and touch controls consistent.
- Browser SQLite WASM handles the supported single-table SELECT grammar. Its in-memory build and one disposable worker per query keep authentication metadata out of the playground. Flat Parquet imports use hyparquet in the import worker.
- Better Auth's native Kysely adapter and parameterized SQL keep local SQLite and production Postgres migrations aligned. The bounded dataset document fits one private database row. Storage is provisioned separately. The current workflow has no raw-file backup path.
- Library writes use database counters. Query and report histories stay on the client. Redis caches only private library metadata for 20 seconds per owner. Production account latency remains a separate measurement.
- A local Naive Bayes model classifies eight question types without a download. Ambiguous scores trigger clarification.
- Qwen2.5 0.5B Instruct is Apache 2.0. The quantized WebLLM weight shards total about 278 MB plus tokenizer, configuration and runtime. Loading is opt-in and requires WebGPU with shader-f16. See [model license](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct) and [quantized files](https://huggingface.co/mlc-ai/Qwen2.5-0.5B-Instruct-q4f16_1-MLC/tree/main).
