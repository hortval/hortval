---
sidebar_position: 2
title: "Database Schema: What It Holds and What Is Sensitive"
sidebar_label: "Database schema"
description: "What the Hortval database holds, how its schema versions work, and which of its contents are sensitive. Change its tables only through Hortval."
---

# Database schema

Hortval's schema travels inside the binary. A restart applies additive changes
on its own; anything heavier waits for an explicit
[`hortval database migrate`](./migrations.md). On a database where Hortval may not issue
DDL (`database.noddl: true`), `hortval database migrate --sql` writes the script for your
DBA. Which schema an installation uses, and how to give two installations one
each, is on the same page: [Migrations](./migrations.md).

Hortval owns its tables: change them only through Hortval, and treat them as a
whole when you back up or restore — see [Backup & restore](./backup.md).

## What the database holds

| Family | What it holds |
|---|---|
| ACME accounts | each client's public key, its `mailto:` contacts if it gave any, and the IP address it registered and last updated from |
| ACME orders, authorizations, challenges | the names requested, the state of each validation, and the error a failed validation returned |
| Certificates | the issued chain (public), its serial, validity and revocation state. **No private key**: the client generates its key and keeps it |
| Jobs and PKI requests | challenge validations and CA submissions waiting or running; a job queued at a stop runs at the next start |
| Licence and cold-start | the licence, its state and the cold-start window |
| Nodes | the servers attached to the installation (`hortval audit list-servers`) |
| Audit state | where the audit trail stands, and the audit **signing key** — its private half included |
| Configuration and schema version | a record of the issuance policies orders were created under, and the version of each part of the schema — see below |

## Schema versions

The table `model_version` records each schema change applied to this database:
one row per part of the schema and per version.

| Column | Content |
|---|---|
| `name` | the part of the schema: `ACME`, `Audit`, `Config`, `JOBS`, `License`, `Node`, `REQUESTS` |
| `version` | the version of that part |
| `checksum` | the fingerprint of the change as the binary carries it |
| `applied_at` | when it was applied (UTC) |
| `dirty` | `1` while a change is being applied; a row left at `1` means it stopped partway |

```
version | name    | applied_at                   | dirty
1       | ACME    | 2026-11-12T06:41:49.9878671Z | 0
2       | ACME    | 2026-11-12T06:41:49.9916576Z | 0
1       | Audit   | 2026-11-12T06:41:49.9928244Z | 0
...
```

A row left at `dirty = 1` stops the next start; what to do is in
[Migrations → If a migration fails](./migrations.md#if-a-migration-fails). A
checksum that differs from the binary's also stops the start: a change already
applied does not match the one this binary carries.

The table does not name the binary that applied each change. The file
`version_history`, in the installation's state directory
(`C:\ProgramData\hortval\state` by default), records every install and every
start, with the version and the fingerprint of the binary; match its dates with
`applied_at`:

```
2026-11-12T06:41:48Z started install dev
2026-11-12T06:41:50Z done install dev sha256:ead9654da43e9ad04c62d3030b299bec949cc594fb96ab81c97ab435af0d392b
2026-11-12T06:41:52Z ran dev
```

## What is sensitive in it

- The **audit signing key**. Whoever holds a copy of the database can sign audit
  lines as this installation: protect a database backup like the key itself.
- **Personal data**: account contacts and source IP addresses. See
  [GDPR](../security/gdpr.md).

Client private keys are never in it.
