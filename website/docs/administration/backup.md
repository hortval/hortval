---
sidebar_position: 4
title: "Backing Up and Restoring the ACME Server Database"
sidebar_label: "Backup & restore"
description: "hortval backup create snapshots the SQLite database while the server runs; backup verify checks the copy. See what else to back up and how to restore."
---

# Backup &amp; restore

Hortval stores all persistent state in a single database plus a small set of
files in the workdir. This page covers SQLite, the default driver. Postgres
and SQL Server users should follow their standard DBA tooling — see the
[Other databases](#other-databases) section.

## What to back up

| Path | Contents | Backup method |
|---|---|---|
| `<database.dir>/db.sqlite` (+ `-wal`, `-shm`) | Default SQLite database. With the default settings it is `<workdir>/db.sqlite/db.sqlite` — a directory and a file of the same name. | `hortval backup create` (NOT raw copy) |
| `<workdir>/server-certificate-cache/` | TLS bundles for the ACME endpoint | File copy |
| `<workdir>/fakepki/` | Fake PKI CA + key (only if running the fake authority) | File copy |
| `<workdir>/server_id` | **This node&#39;s identity.** One small file. Restore it, or the first start refuses and asks you to run `hortval node join`. | File copy |
| `<state-dir>/` | **What the installation records about itself**: `identity.json` (the installation it belongs to, the account it runs as, the machine it was set up on) and `version_history`. By default `%CONFIGDIR%/state`. Without `identity.json`, a start on a database that holds an installation refuses and asks for `hortval node join`. | Directory copy |
| `<audit.dir>/` | The audit trail (when enabled): every segment **and** `last.audit.json`. A directory, not a file, and by default outside the workdir — `%CONFIGDIR%/audit`. | Directory copy |
| `config.yml` | Server configuration | File copy |
| Let&#39;s Encrypt cache | `tls-certificate-manager.lets-encrypt.cache-dir`, may be outside workdir | File copy if configured |

Two things in the workdir must stay out of your backup set: `<workdir>/adcs/`,
which is transient (CSR scratch files written by the `adcs-cli` connector and
recreated on demand; the native connector writes nothing there), and
`instance.lock`, which says an installation is running and belongs to the
machine, not to the data.

The DB file itself must never be copied raw with the server running: the
`-wal` and `-shm` companion files contain uncommitted writes and the result
is corrupt. Always use `hortval backup create`, which calls SQLite&#39;s
`VACUUM INTO` to produce a self-contained snapshot.

## `hortval backup create`

```
hortval backup create [-f <config>] --output <path>
                       [--check none|quick|full]   (default: quick)
                       [--allow-incomplete]
```

The command:

1. Loads the same config as the running server.
2. Runs the integrity check selected by `--check`.
3. If the check fails and `--allow-incomplete` is not set: exits non-zero
   without producing a file.
4. If the check fails and `--allow-incomplete` is set: prints a warning,
   produces the backup, and exits with code `7` — *produced, and suspect*. The
   file exists and may still be the best available, so treat it neither as a
   clean backup nor as none.
5. Refuses if `--output` already exists — a file, or a symbolic link, which
   counts as something being there:

   ```text
   D:\backups\db.sqlite already exists; refusing to overwrite. Pick another
   path, or move the existing file aside
   ```

6. Checks there is room for a second copy, both files coexisting for the
   duration of the snapshot.
7. Takes the snapshot with SQLite&#39;s `VACUUM INTO` inside the working
   directory, then copies it to `--output`. The live database is only read, and
   the server can keep running.

```text
Backup written to D:\backups\db.sqlite (size=299008, check=quick, duration=12ms)
```

:::warning The check is on the LIVE database, not on the file produced
`--check` runs before the snapshot, against the database the server is using.
It tells you the source was sound; it does not certify the copy.

**Check the copy right after the export**, with `hortval backup verify --input
<path>`: it opens the file read-only, needs no configuration and no
installation, and answers on any machine with this binary. That is the only
thing that tells you the file you just wrote is readable and complete — a
truncated write, a full destination volume or a network share that dropped
halfway all produce a file that exists.
:::

:::note On an installation with a service account, your console writes the file
`backup create` is handed to the control service, which reads the database under
the service account and streams the copy back to your console. The file is
written by **your** account and owned by it: `--output` must be a path you can
write, and the service account needs no right on it.
:::

| Exit | Meaning |
|---|---|
| `0` | the backup was produced, and its integrity check passed |
| `1` | nothing was produced: the configuration could not be read, the destination could not be written, or the check failed without `--allow-incomplete` |
| `2` | bad invocation |
| `7` | produced, and suspect: the check failed and `--allow-incomplete` was given |
| `69` | the command did not run: handing it to the control service failed (Windows) |
| `72` | this binary is not the one the control service runs: use the installed binary (Windows) |

### Choosing `--check`

| Level | SQL | Catches | Cost |
|---|---|---|---|
| `none` | (skip) | nothing | ~0 |
| `quick` | `PRAGMA quick_check` | B-tree, page and header corruption | cheaper than `full` |
| `full` | `PRAGMA integrity_check` | the same, plus index/content cross-checks and FK validity | seconds on a nominal database |

**No hard write-lock during the check.** In WAL mode an integrity check is a
read transaction — writers continue working. The visible cost is *WAL
pressure*: the checkpoint is deferred while the check runs, so the `-wal` file
grows for its duration.

Recommended cadence:

- `quick` every 4 hours during business hours
- `full` once a day (typically overnight)
- `none` only when the produced file is verified afterwards — and verify it
  whatever level you choose: the two checks answer about different files

### `--allow-incomplete`

Use this when a database is degrading and you want a snapshot for forensic
purposes even if integrity checks fail. The exit code **`7`** is the signal that
the backup exists but is suspect — your scheduled task should treat it as a
distinct outcome from `0` (clean success) and `1` (no backup produced).

## `hortval backup verify`

```
hortval backup verify --input <path>
                       [--check quick|full]   (default: full)
                       [--schema]
```

Runs against a backup file directly, without needing the server&#39;s config:

- Opens the file in read-only mode.
- Runs the integrity PRAGMA selected by `--check`.
- With `--schema`: also checks that the canonical Hortval tables exist
  (catches "this is not a Hortval DB" or partial backup).
- Exits `0` when the file verifies, `1` when it does not or cannot be read —
  that is this command&#39;s answer, not a misuse of it — and `2` on a bad
  invocation.

```text
Backup "D:\backups\db.sqlite" OK (check=full, schema)
```

This enables a fast-backup pattern: run `backup create --check none` for
speed, then verify the produced file in the background:

```bash
hortval backup create -f config.yml --output backup.sqlite --check none
hortval backup verify --input backup.sqlite --check full --schema
```

## Procedure example (Windows Task Scheduler)

Name a fresh `--output` on every run: the command refuses an existing file. A
timestamp in the name is the usual way.

```bat
1. hortval.exe backup create -f C:\ProgramData\hortval\config.yml ^
                              --output D:\backups\db-%DATE%.sqlite
2. xcopy C:\ProgramData\hortval\workdir\server-certificate-cache D:\backups\server-certificate-cache /E /I /Y
3. xcopy C:\ProgramData\hortval\workdir\fakepki D:\backups\fakepki /E /I /Y
4. copy  C:\ProgramData\hortval\workdir\server_id D:\backups\server_id
5. xcopy C:\ProgramData\hortval\state D:\backups\state /E /I /Y
6. xcopy C:\ProgramData\hortval\audit D:\backups\audit /E /I /Y
7. copy  C:\ProgramData\hortval\config.yml D:\backups\config.yml
8. hortval.exe backup verify --input D:\backups\db-%DATE%.sqlite --schema
```

Step 8 is what certifies the file that was just written, and it is the step to
make your task fail on: a non-zero exit there means the copy is not usable,
whatever the export said. Step 3 is conditional — skip it if you are not using
the fake PKI. Step 6 is
conditional on the audit trail being enabled, and it is an `xcopy`: the trail is
a directory of segments plus `last.audit.json`, and a copy without that record
is incomplete. If your Let&#39;s Encrypt cache sits outside the workdir, copy it
too.

## Restore (manual procedure)

There is no `restore` command: the procedure is a few file moves, on the
machine the backup was taken on — `identity.json` records that machine, and a
start elsewhere refuses.

1. Stop the service: `& "C:\Program Files\Hortval\hortval.exe" stop`. It
   watches the service drain until it is down; on a service already stopped it
   returns `70` and does nothing.
2. Move the failed database aside — with the default settings, the three files
   `db.sqlite`, `db.sqlite-wal` and `db.sqlite-shm` in `<workdir>\db.sqlite\`.
   Do **not** delete them yet.
3. Copy the backup in their place, under the name the configuration expects
   (`db.sqlite` by default).
4. **Delete any stale `-wal` and `-shm` files** at the destination — those from
   the failed instance are no longer consistent with the restored database.
5. Restore `server-certificate-cache/`, `server_id`, the state directory and
   (if applicable) `fakepki/` from the backup. Without `server_id` or
   `identity.json` the first start refuses (exit `1`):

   ```
   Refusing to start.

   This server has never been attached to installation INST-NT8TYB-MVRGN1-FR9R37-CKXTCA-PBNBZW, which owns the database it is configured to use.
   ```

   With the file put back from the backup, the start succeeds.
6. Restore the audit directory, with every segment and `last.audit.json`.
7. Start the service: `& "C:\Program Files\Hortval\hortval.exe" start`.
8. Read the startup log to confirm the license, the schema and the first
   request.
9. `hortval audit verify -f <config>` to check the trail end to end, including
   the position the database attests.

### If the service will not start afterwards: check the file permissions

The files you just put in place belong to **you**, not to the service account.
On Windows the workdir normally grants full access to the local Administrators
group and modify rights to the service account — a file copied in by an
administrator keeps the rights it was copied with, and the service may no
longer be able to write it.

The symptom is a service that starts and stops immediately, or a startup that
refuses on the database, the audit log or the workdir without naming a
permission.

`hortval install` is safe to run again, and this is what it is for: every step
checks what is already in place, so repeating it puts the rights back without
touching anything that is already correct.

```powershell
& "C:\Program Files\Hortval\hortval.exe" install -f C:\ProgramData\hortval\config.yml
```

### Changing the account the service runs under

The new account owns nothing yet, and the files still carry the old one's
rights. Declare the new account in `service.account` of the installed
configuration, `C:\ProgramData\hortval\config.yml`, then, in an elevated console:

```powershell
& "C:\Program Files\Hortval\hortval.exe" stop
& "C:\Program Files\Hortval\hortval.exe" install -f C:\ProgramData\hortval\config.yml --override-service-account
& "C:\Program Files\Hortval\hortval.exe" start
```

`install` refuses while the service runs. Without the flag it refuses with:

```
⚠ blocked     : declared-account this installation expects another account
install: declared-account: this working directory belongs to an installation that expects another account.

  it expects  : S-1-5-21-1392218957-823177774-536599661-1106
  you declared: NT AUTHORITY\NetworkService (S-1-5-20)
```

With it, the installation keeps its key, and the checks run again as the new
account:

```
done          : declared-account now expects NT AUTHORITY\NetworkService (S-1-5-20)
done          : directories      re-posed the descriptors of 9 directories and of the files they hold
done          : services         registered what was missing and aligned the rest on NT AUTHORITY\NetworkService
done          : logon-right      granted SeServiceLogonRight to NT AUTHORITY\NetworkService
...
environment   : 9 of 9 checks on this machine pass for NetworkService (S-1-5-20), identified on network as LAB\T0-CORE$ (S-1-5-21-1392218957-823177774-536599661-1105). On the certificate authority: 4 of 4 pass
installation  : INST-NT8TYB-MVRGN1-FR9R37-CKXTCA-PBNBZW
```

`--override-service-account` re-points the installation at the account the
configuration declares, and writes again the rights of every configured
directory and of the files they hold. Without it, `install` refuses an
installation that records another account. The new account needs the same
rights on the template and the CA as the old one: see
[Installation → What the service account needs](../getting-started/installation.md#what-the-service-account-needs).

## 3-2-1-1 baseline

A safe backup posture for a production Hortval:

- **3** copies of the data
- on **2** different storage media
- with **1** copy offsite
- and **1** copy offline or immutable

A test restore on a regular cadence (quarterly minimum) is the only way to
prove your backup chain actually works. A backup that has never been
restored is a hope, not a backup.

## Other databases

### PostgreSQL

Out of scope for `hortval backup`. Use standard PostgreSQL tooling:

- `pg_dump` for logical, point-in-time snapshots that are portable across
  PG versions.
- `pg_basebackup` plus WAL archiving for physical backups with PITR.

The workdir (certificate cache, fakepki, node identity), the audit directory
and the configuration still need the file-copy procedure above; only step 1
changes.

### SQL Server

Out of scope for `hortval backup`. Use standard SQL Server tooling:

- `BACKUP DATABASE` T-SQL with maintenance plans driven by SQL Server Agent.
- Full / differential / log backup chains depending on your RPO.

The workdir procedure is identical to SQLite.

## PII and retention

The Hortval database and audit trail contain potentially personal data
(account contact addresses, validation source IPs, user agents). Backups
are subject to the same data-protection obligations as the live data —
encrypt them at rest, restrict access, and apply a retention policy that
matches your compliance requirements.
