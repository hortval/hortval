---
sidebar_position: 2
title: "Database Settings for SQLite, PostgreSQL and SQL Server"
sidebar_label: "Database"
description: "Hortval stores its ACME state in SQLite by default, or in PostgreSQL or SQL Server. See the driver, DSN and connection settings for each."
---

# Database

Hortval stores all ACME state (accounts, orders, challenges, certificates, audit logs) in a relational database.

## Supported Drivers

| Driver | Key | Versions | Notes |
|---|---|---|---|
| SQLite | `sqlite` | built in | Default. No setup required. Single host only — an Active / Passive pair cannot share it. |
| PostgreSQL | `postgres` | 14 to 19 | Can be shared by a cold Active / Passive pair, with only one instance running at a time — see [Deployment topology](../administration/deployment-topology.md). |
| SQL Server | `sqlserver` | 2017 to 2025 | Same as PostgreSQL. SQL Server 2017 only with a certificate configured on the instance — see [SQL Server TLS](./database-tls-sqlserver.md#sql-server-2017). |

## Configuration

To create the database, its schema and Hortval's account before installing, follow
[Installation → With PostgreSQL or SQL Server](../getting-started/installation.md#external-database).

```yaml
database:
  driver: postgres
  dsn: "postgres://hortval@db01.corp.local:5432/hortval?sslmode=verify-full&sslrootcert=system&search_path=hortval"
  ping-timeout-sec: 5
  max-idle-conn: 5
  max-conn: 10
  conn-max-lifetime: 2m
  conn-max-idle-time: 1m
```

### SQLite (default)

If `database` is omitted entirely, Hortval uses SQLite in the directory
`%WORKDIR%/db.sqlite`, holding `db.sqlite`.

```yaml
# Explicit SQLite config
database:
  driver: sqlite
  # The directory; db.sqlite is created inside it.
  dir: "C:\\ProgramData\\hortval\\db.sqlite"
```

:::caution `path` became `dir` in 0.9.6
`database.path` named the file. `database.dir` names the directory holding it,
and the file inside keeps the name it had. A configuration carrying `path` will
not load.

Nothing is renamed: create the directory and move the three files into it —
`db.sqlite`, `db.sqlite-wal` and `db.sqlite-shm`. Move all three, or the database
reads as absent. See [Upgrading](../upgrading.md).
:::

### PostgreSQL

```yaml
database:
  driver: postgres
  dsn: "postgres://hortval@db01.corp.local:5432/hortval?sslmode=verify-full&sslrootcert=system&search_path=hortval"
```

`dsn` must name the database, a `search_path` with one schema (see [Schema](#schema)),
and `sslmode`. How to encrypt the connection and verify the server is on
[PostgreSQL TLS](./database-tls-postgresql.md).

### SQL Server

```yaml
database:
  driver: sqlserver
  dsn: "sqlserver://hortval@sql01.corp.local:1433?database=hortval&encrypt=true"
```

`dsn` must name the database — not `master` — and `encrypt`. How to encrypt the
connection and verify the server is on [SQL Server TLS](./database-tls-sqlserver.md).

### The password: `database-password.yml` {#database-password}

`dsn` carries the user, never the password: a `dsn` holding one is refused.
`hortval install -f <config>` asks for the password and writes it to
`database-password.yml`, beside the installed configuration:

```yaml
password: '<the password>'
```

The value is between quotes. A file Hortval cannot read that way stops it with
[`DATABASE PASSWORD UNREADABLE`](../administration/database-errors.md#password-unreadable).

For an unattended install, give it on standard input with `--secrets-stdin` — see
[Installation](../getting-started/installation.md#unattended-install).

#### Windows integrated authentication

On Windows, Hortval can connect to SQL Server as the account it runs under, so there is
no SQL password at all. Add `authenticator=winsspi` and leave the user out:

```yaml
database:
  driver: sqlserver
  dsn: "sqlserver://sql01.corp.local:1433?database=hortval&encrypt=true&authenticator=winsspi"
```

There is then no `database-password.yml`.

The identity used is the **account of the Hortval process**, so it is the one
that needs a SQL Server login and permissions on the database: the commands that
create them are in
[Installation → With PostgreSQL or SQL Server](../getting-started/installation.md#external-database).
A domain account or a group Managed Service Account (gMSA) — see
[Installation](../getting-started/installation.md#windows-service) for the account
model.

:::caution `LocalSystem` presents itself as the machine account
A service created with `sc.exe` and no `obj=` runs as `LocalSystem`, which
authenticates to SQL Server as `DOMAIN\MACHINE$`. Grant that, and every service
on the host inherits database access. Give Hortval its own account.
:::

Windows only — the provider is compiled into the Windows binary alone. Linux and
macOS builds use username and password.

#### Check that it is really Kerberos

An integrated connection can fall back to **NTLM with no error at all**: it
connects, and everything appears to work.

Hortval therefore reports the method it obtained, once, at startup:

```
INFO  SQL Server: integrated authentication  account=DOMAIN\svc-hortval auth_scheme=KERBEROS
WARN  SQL Server: the connection fell back to NTLM because no Service Principal Name …
```

`hortval database check` reports it too, on its `Connection` line:

```
Connection: OK — connected as LAB\t0core-adm — integrated authentication (KERBEROS)
```

If the account cannot read `sys.dm_exec_connections`, Hortval says that too
rather than staying silent — an absent line would be ambiguous.

To check independently, or from a DBA session, run this against the instance as
the account Hortval runs under:

```sql
SELECT SUSER_SNAME(), auth_scheme
FROM sys.dm_exec_connections
WHERE session_id = @@SPID;
```

`KERBEROS`, together with the expected account name, is the answer you want.

`NTLM` means the connection is integrated but no **Service Principal Name** is
registered. It works — and it will keep working, until the day your domain
restricts NTLM. Hortval then stops connecting, and the outage looks like a
Hortval problem rather than what it is: a dependency that was there from the
first day and that nothing ever reported. NTLM is also relayable where Kerberos
is not, and the account Hortval uses holds schema and write rights on your
certificate store.

Either way the SQL password is out of `config.yml` — that part of the benefit
does not depend on which one you got.

The SPN belongs to the account the **SQL Server service** runs under, which is
the machine account when that service runs as `LocalSystem` or `NetworkService`:

```powershell
setspn -S MSSQLSvc/sqlserver01.example.com:1433 EXAMPLE\SQLSERVER01$
setspn -S MSSQLSvc/sqlserver01:1433             EXAMPLE\SQLSERVER01$
```

If `setspn` cannot bind to a domain controller — some hardened domains reject
its LDAP bind — the ActiveDirectory module writes the same attribute over ADWS:

```powershell
Set-ADComputer -Identity SQLSERVER01 -ServicePrincipalNames @{
    Add = 'MSSQLSvc/sqlserver01.example.com:1433', 'MSSQLSvc/sqlserver01:1433'
}
```

An SPN carries a **port**. One registered for a port the instance does not
listen on matches nothing, and the connection quietly falls back to NTLM — so
fix the port the instance listens on first, register the SPN second.

:::note A local connection never proves anything
Connecting from the machine that hosts SQL Server goes over shared memory or
named pipes, and reports `NTLM` even when everything is configured correctly.
Run the check from another host — which is also how Hortval will connect.
:::

## What `validate` refuses in `dsn`

`hortval validate` lists each problem on its own line. For PostgreSQL:

```
  - database.dsn: sslmode is required, one of disable, allow, prefer, require, verify-ca, verify-full (see sslmode in the PostgreSQL client documentation)
  - database.dsn holds a password: remove it from the dsn. `hortval install -f <config>` asks for the password and writes it to database-password.yml, beside the installed configuration; for an unattended install, give it on standard input with --secrets-stdin, as database-password: '<the password>'
  - database.dsn names a passfile: remove it from the dsn. `hortval install -f <config>` asks for the password and writes it to database-password.yml, beside the installed configuration; for an unattended install, give it on standard input with --secrets-stdin, as database-password: '<the password>'
  - database.dsn names no database: add dbname=<database>, or the database after the host in a URL
  - database.dsn: search_path is required, naming the schema Hortval uses, for example search_path=public
  - database.dsn: search_path="a,b" names several schemas; name one: in a list, a missing schema is skipped and the tables are created in the next one
```

For SQL Server:

```
  - database.dsn: encrypt is required, for example sqlserver://sql01.example.com:1433?database=hortval&encrypt=true (see encrypt in the go-mssqldb documentation)
  - database.dsn names no database, for example sqlserver://sql01.example.com:1433?database=hortval&encrypt=true; without one, the account's default database is used, often master
  - database.dsn: database=master is a system database; create a database for Hortval
```

The refusals on `sslmode`, `sslrootcert` and `encrypt` values are listed on the two TLS
pages.

## Check the database: `hortval database check` {#database-check}

`hortval database check` asks the server which encryption it offers, compares it with
what `dsn` asks for, then connects for real, with the password. Then it creates a table,
writes a row and reads it back, the way a schema upgrade would — except under
`noddl`, where your DBA creates the tables. That table is created in a
transaction that is always rolled back, so nothing is left; run it again after any change
to the server's certificate or to `dsn`.

It answers for the **service account** when the configuration declares one: that account
is the one that will connect, and the only one besides its administrators that can read
`database-password.yml`. It therefore runs once `hortval install` has registered the
control service.

```powershell
& "C:\Program Files\Hortval-doc\hortval.exe" database check -f C:\ProgramData\hortval-doc\config.yml
```

```
Config: C:\ProgramData\hortval-doc\config.yml
Answered as: LAB\gmsa-t0core$ (S-1-5-21-1392218957-823177774-536599661-1106)
Encryption: the server at t0-core.lab.local:55441 offers: encrypted, certificate verified
            the dsn asks for: encrypted, certificate verified
Connection: OK — connected as hortval on database hortval, schema hortval
Tables: OK — a table was created, written and read back, then rolled back
```

An account that may connect but not create tables fails on the `Tables:` line, with exit
code `1`:

```
Connection: OK — connected as hortval on database hortval, schema hortval
Tables: FAILED — cannot create a table: pq: permission denied for schema hortval at column 14 (42501)
  This account must be able to create tables where it connects: Hortval creates and upgrades its own schema at start. Grant that right, or set database.noddl and have your DBA apply the schema.
```

The warnings it can print:

```
  WARNING: the dsn does not verify the server's certificate, though it can be verified: another server could stand in for it
  WARNING: the dsn verifies the server's certificate, which cannot be verified from here: the connection will fail
  WARNING: the server requires strict encryption, which the dsn does not ask for: the connection will fail
  WARNING: the server requires encryption, which the dsn does not ask for: the connection will fail
  WARNING: the dsn asks for encryption and the server does not encrypt: the connection will fail
  WARNING: the dsn does not encrypt, though the server can: the password and the data cross the network in clear
  WARNING: the dsn does not encrypt, though the server can: if the server accepts it, the password and the data cross the network in clear; if it requires encryption, the connection will fail
```

The two forms of the last warning differ because SQL Server says whether it requires
encryption before signing in, and PostgreSQL only at authentication.

When the certificate cannot be verified, a line before the warning says why — the name
connected to is not in the certificate, or this machine does not trust the CA that issued
it:

```
Encryption: the server at 192.168.161.30:55434 offers: encrypted, certificate not verified
            the dsn asks for: encrypted, certificate verified
  Its certificate is issued for t0-core.lab.local, not for "192.168.161.30": connect by that name to have it verified.
  WARNING: the dsn verifies the server's certificate, which cannot be verified from here: the connection will fail
Connection: FAILED — tls: failed to verify certificate: x509: cannot validate certificate for 192.168.161.30 because it doesn't contain any IP SANs
```

When Hortval itself cannot open the database, the frame it prints is explained in
[Database connection errors](../administration/database-errors.md).

A warning does not change the exit code; a failed connection does. Options and exit codes:
[`hortval database check`](../reference/cli.md#database-check).

## Fields

| Field | Default | Description |
|---|---|---|
| `driver` | `sqlite` | Database driver: `sqlite`, `postgres`, `sqlserver` |
| `dsn` | — | Connection string. **PostgreSQL and SQL Server only** — not accepted for SQLite, which uses `dir`. Never carries the password, which goes in `database-password.yml` |
| `dir` | `%WORKDIR%/db.sqlite` | **Since 0.9.6.** Directory holding the database (SQLite only). The file inside is always `db.sqlite` |
| `path` | — | **Until 0.9.5.** Replaced by `dir`; a configuration carrying it will not load. See [Upgrading](../upgrading.md) |
| `noddl` | `false` | The application account holds no schema rights. Hortval never issues DDL: it checks the schema at startup, refuses to run if anything is missing, and `hortval database migrate` writes the SQL for your DBA instead of applying it. See [Migrations](../administration/migrations.md). |
| `ping-timeout-sec` | `10` | Timeout for the startup connectivity check |
| `max-idle-conn` | `2` (SQLite), `5` (others) | Maximum idle connections |
| `max-conn` | `10` | Maximum open connections |
| `conn-max-lifetime` | `2m` (PostgreSQL / SQL Server), unset for SQLite | Hard cap on a pooled connection's total lifetime. The default sits **strictly below** typical firewall / NAT idle timeouts (5–15 min) so the pool recycles **before** the network drops a stale connection — otherwise the next use surfaces as `Read: EOF`. `0` disables the cap. |
| `conn-max-idle-time` | `1m` (PostgreSQL / SQL Server), unset for SQLite | A connection idle in the pool longer than this is closed. Complements `conn-max-lifetime` for hosts that drop idle sockets aggressively. `0` disables. |

## Migrations

The schema travels inside the binary — no external SQL files. A restart applies
**additive** migrations on its own; anything that cannot be undone by doing
nothing waits for an explicit `hortval database migrate`. See
[Migrations](../administration/migrations.md) for the full contract, the `--sql`
output, and the `noddl` mode.

## Schema

Hortval writes to the schema its database account resolves to, and says which
one at every start:

```
Database schema in use  schema=public
```

Two instances sharing a database **and a schema** share their data. That is an
Active / Passive pair; it is also what an accident looks like from the
database's side. For two separate installations, give each one a schema.

On PostgreSQL, `dsn` must declare it with `search_path`, naming **one** schema:

```yaml
database:
  driver: postgres
  dsn: "postgres://hortval@db01.corp.local:5432/shared?sslmode=verify-full&sslrootcert=system&search_path=hortval"
```

A list is refused: in a list, a missing schema is skipped and the tables are created
in the next one. Setting the schema through `options` is refused too:

```
  - database.dsn: options sets search_path; declare the schema with search_path= alone
```

The `PGOPTIONS` environment variable can set a schema too. `hortval validate` does not
read the environment. [`hortval database check`](#database-check) does, and refuses a
schema that differs from the one in `dsn`, with exit code `1`:

```
Connection: FAILED — the PGOPTIONS environment variable sets search_path="other", and database.dsn sets search_path="hortval": remove it from PGOPTIONS, or make the two identical
```

`database check` runs as the service account, so it reads that account's environment.

On SQL Server the schema comes from the database user, not the connection
string — use one user per installation, each with its own `DEFAULT_SCHEMA`.

## Schema Reference

See [Database schema](../administration/schema.md) for what the database holds and what in it is sensitive.
