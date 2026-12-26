# Deployment and maintenance

[InsightHub](https://insighthub-mhdkaifkhan.vercel.app) runs on Vercel Hobby with Node 24 and Mumbai functions. Pushes to mhdkaifkhan/insighthub main trigger production builds. Vercel recorded Git as the source for f03efff8 and 02af162d and both reached READY. Check the deployment SHA and public alias before rerunning hosted verification. GitHub Actions is a separate check.

## Server configuration

Use protected Vercel settings. Keep independent values per environment. Never put server secrets into NEXT_PUBLIC variables.

| Variable | Value or purpose |
| --- | --- |
| BETTER_AUTH_URL | https://insighthub-mhdkaifkhan.vercel.app for production |
| BETTER_AUTH_SECRET | Unique high-entropy secret, at least 32 bytes, generated in a trusted secret manager |
| DATABASE_URL | TLS PostgreSQL connection for the private insighthub schema, with suitable server role permissions and search path |
| GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET | Authorized web client with exact callback https://insighthub-mhdkaifkhan.vercel.app/api/auth/callback/google |
| RESEND_API_KEY, EMAIL_FROM | Authorized mail API key and verified sender for verification and recovery |
| ADMIN_USER_ID | Optional verified account ID for aggregate counts |
| INSIGHTHUB_LOCAL, INSIGHTHUB_TEST_MAIL | Unset on hosted deployments. Used only in isolated localhost testing. |

The Mumbai Supabase project uses six identity and three application tables. The server connects using a restricted role through the session pooler with the published Supabase root CA in SUPABASE_DB_CA. Use separate migration credentials and keep direct browser grants disabled. The private bucket is reserved. Validated documents live in PostgreSQL.

The production Upstash Free instance uses UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. Only library listing metadata is cached for 20 seconds per user. Writes invalidate the listing. Cache failures may leave stale names temporarily. Session checks, data reads and public links always use PostgreSQL.

Run the production smoke script with the public origin. Set LIVE_PASSKEY_TEST=1 only for the hosted Playwright passkey test. This limits the suite to two synthetic users, which it deletes in cleanup. Verify the returned cleanup statuses and new fixture counts. Keep the default test suite on localhost.

## Release checklist

1. Review the diff, run the development checks and confirm the target project, source revision and environment. Check account quotas and ensure billing stays disabled.
2. For a new database, create the private schema and run the migration script with a role allowed to manage that schema. Inspect proposed changes against a nonproduction copy first. Use additive migrations, verify row counts and indexes, then release the compatible application. Keep destructive changes in a later release after the rollback window.
3. Deploy a preview with protected credentials. Test /api/health and the guest smoke path. For hosted identity, test an unverified account, two independent verified sessions, private library isolation, password reset, OAuth callback, snapshot read and revocation, then delete synthetic fixtures.
4. Stage production and verify the public hostname after release. Check anonymous metadata p95 separately from signed-in queries and cold starts. Inspect provider errors without copying private request data.

## Backup and recovery

A maintainer with a private destination can export the private schema with pg_dump in custom format over TLS. Encrypt the archive, restrict access and record its schema revision. Store any object contents separately from database metadata. Restore to a fresh nonproduction database with pg_restore, verify counts and foreign keys, and test synthetic sessions and ownership. Keep all dumps outside the repository. No automated backup destination is configured.

On a regression, use Vercel's deployment history to restore the previous compatible release when available. Otherwise redeploy the last tested source revision. Verify health and run the smoke suite. A code rollback cannot undo a database migration. Retain additive columns during rollback and use a reviewed forward repair if required. A restore exercise and automatic rollback remain unverified.

## Cost assumptions

The Supabase quote was $0/month. The personal hosting project is on Hobby. Free database projects may pause after inactivity. Recheck [Supabase limits](https://supabase.com/pricing) and [Vercel Hobby conditions](https://vercel.com/docs/plans/hobby) before expanding usage. No paid provider, model API or custom domain was activated.
