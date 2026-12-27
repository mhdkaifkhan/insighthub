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

## Authentication and provider acceptance

The default test path is local. The Playwright server uses isolated SQLite, a local mail sink, a fixture Google client for redirect checks and no Redis connection. Keep all fixture flags out of production. The production sender was checked against the intended Resend test identity. The provider permits delivery only to the registered Resend mailbox. Public email registration needs a verified sender domain and a new deployment. Do not use arbitrary recipients to test it.

Google sign-in remains in Testing. The owner verified a real sign-in before these changes. No Google consent or publishing action was performed during this release. Automatic linking of a new provider to an existing email identity is disabled. Use the original sign-in method. A passkey registration always starts a separate workspace. A verified Google account is not proof of a working mailbox integration.

For Google Auth Platform, open [Branding](https://console.cloud.google.com/auth/branding) in the project that owns the configured client. Confirm the application name, monitored support email, developer contacts and the following public links.

| Field | URL |
| --- | --- |
| Home | https://insighthub-mhdkaifkhan.vercel.app/ |
| Privacy | https://insighthub-mhdkaifkhan.vercel.app/privacy |
| Terms | https://insighthub-mhdkaifkhan.vercel.app/terms |
| Support | https://insighthub-mhdkaifkhan.vercel.app/contact |
| About | https://insighthub-mhdkaifkhan.vercel.app/about |
| Deletion | https://insighthub-mhdkaifkhan.vercel.app/delete-account |

In [Clients](https://console.cloud.google.com/auth/clients) confirm the web redirect URI in the table above. Check [Data Access](https://console.cloud.google.com/auth/scopes) for only the required identity scopes. Under [Audience](https://console.cloud.google.com/auth/audience) retain approved test users while testing. Check Google's actual authorized domain and ownership prompts. Use [Search Console](https://search.google.com/search-console) with a project owner or editor account if required. Never assert ownership of the hosting provider's parent domain. If Google will not accept the hosted subdomain, keep Testing enabled until a verifiable domain is available. The public pages alone cannot guarantee approval. Review [Google's branding guidance](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification) before the owner decides whether to submit branding or publish.

### Manual verification

1. In a private window open /account and sign in with an approved Google test identity. Reload /studio, check the same account, sign out and verify the personal library is no longer accessible. Do not link, reset or remove an existing owner identity for testing.
2. For [Resend testing](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain) use only the Resend account mailbox and only if it is a fresh, disposable InsightHub identity. If already associated with a real account, defer this step to a verified sender and dedicated recipient. Check delivery events in the Resend dashboard without sharing links or tokens.
3. Register using a unique test password, confirm access is blocked until verification, open the verification link within one hour, sign in and request recovery. On the disposable identity only, use the reset within 30 minutes, confirm the prior session is invalid and the same token cannot be reused. Request another link and wait over 30 minutes to confirm expiry. Remove only your disposable fixture.
4. For suspected delivery failures check sender verification, production scope and the latest redeployment. A generic acknowledgement does not prove receipt. Never paste mail links, headers or credentials into issue reports.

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
