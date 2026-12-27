# Delivery checkpoints

| Milestone | Status | Verified evidence and remaining work |
|---|---|---|
| A · shell and identity | Partial | Live passkeys and nine private tables verified. Google sign-in was owner-tested in Testing mode. Resend is configured. External delivery needs a mailbox check. |
| B · data workflow | Verified | Six formats including flat Parquet. Sparse XLSX import and worksheet recovery added. File limits depend on format. |
| C · dashboards and SQL | Core verified | Device reload, aggregate query and exports checked. Advanced sizing and additional SQL grammar remain limited. |
| D · AI, ML and sharing | Partial | Verified CPU inference, Redis hits, live access isolation and snapshot revocation. Optional WebGPU generation failed. |
| E · quality | Partial | 46 unit checks and 11 local browser tests passed. See TEST_RESULTS. Two production accounts passed isolation and deletion. Restore testing pending. |
| F · publication | Partial | Vercel Git deployments verified from main. GitHub Actions succeeded on 32c8c62. Verify each new run separately. |
| G · evidence and documents | Verified | Earlier private Word and PDF files preserved unchanged during the latest engineering release. |

## Resume point

Use main tracking origin/main. Public site https://insighthub-mhdkaifkhan.vercel.app. Read DEPLOYMENT.md and KNOWN_LIMITATIONS.md first. The private academic files are in academic/ in the original workspace. Re-run the hosted checks after any credential or deployment change. Record results and refresh affected document sections.
