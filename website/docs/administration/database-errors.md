---
title: "Database Connection Errors at Hortval Start"
sidebar_label: "Database errors"
description: "Fix the database errors that stop Hortval: an unreadable password file, a refused login, a database it may not open, or a server it cannot reach."
---

# Database connection errors

When Hortval cannot open its PostgreSQL or SQL Server database, it stops before changing
anything and prints a frame whose title names the cause:

| title | what failed |
|---|---|
| [`DATABASE PASSWORD UNREADABLE`](#password-unreadable) | Hortval could not read `database-password.yml`, so it did not connect |
| [`DATABASE REFUSED THE LOGIN`](#refused-the-login) | the server refused the login or its password |
| [`DATABASE REFUSED ACCESS`](#refused-access) | SQL Server accepted the login, which may not open the database |
| [`DATABASE UNREACHABLE`](#unreachable) | the network, the server certificate, or a PostgreSQL database that does not exist |

The examples below were produced by `hortval database migrate`, run as an administrator
with a test configuration. Run by the service, the frame names the service account.

Once the cause is fixed, [`hortval database check`](../configuration/database.md#database-check)
tests the connection again as the service account, without starting Hortval.

## `DATABASE PASSWORD UNREADABLE` {#password-unreadable}

`database-password.yml` is missing beside the installed configuration, or the account
cannot read it:

```
==============================================================================
  HORTVAL — CANNOT START (DATABASE PASSWORD UNREADABLE)
==============================================================================

  Hortval could not read the password it connects with, so it did not try
  to connect.

    the database password is missing: C:\cygwin64\home\t0core-adm\doc-lab\errs\database-password.yml does not exist. `hortval install` writes it; with SQL Server, integrated authentication needs none

  Nothing has been changed: Hortval stops before touching anything.

  What to do:
    1. Check that LAB\t0core-adm
       (S-1-5-21-1392218957-823177774-536599661-1108) may read that file.
    2. `hortval install` writes it, with that right: running it again repairs
       both.

==============================================================================
```

A file that does not hold one line `password: '<the password>'`, value between quotes,
gives the same title, with this reason:

```
    database-password.yml cannot be read: it must hold one line, password: '<the password>'
```

Run `hortval install -f <config>` again with the password on
[`--secrets-stdin`](../getting-started/installation.md#unattended-install): it writes the file
and gives the service account the right to read it.

## `DATABASE REFUSED THE LOGIN` {#refused-the-login}

The server was reached and refused the login: the password Hortval holds is not the
login's, or the login does not exist. SQL Server reports error `18456`:

```
==============================================================================
  HORTVAL — CANNOT START (DATABASE REFUSED THE LOGIN)
==============================================================================

  Hortval reached its database server, and the server refused the login
  hvtest.

    reported by the server: mssql: login error: Login failed for user 'hvtest'. (SQL Server error 18456)

  Nothing has been changed: Hortval stops before touching anything.

  What to do:
    1. Check that the login hvtest exists on the server, and that its
       password is the one Hortval holds.
    2. `hortval install` asks for the password and writes it again.

==============================================================================
```

With PostgreSQL, the line is
`pq: password authentication failed for user "hvtest" (28P01)`.

After a password change on the server, run `hortval install -f <config>` again with the
new password on `--secrets-stdin`: it replaces `database-password.yml`.

## `DATABASE REFUSED ACCESS` {#refused-access}

SQL Server only. The login reached the server and may not open the database named in
`dsn`: no database has that name, or the login has no user in it. The frame gives the
statements that create the user:

```
==============================================================================
  HORTVAL — CANNOT START (DATABASE REFUSED ACCESS)
==============================================================================

  Hortval reached its database server as the login hvtest, and may not
  open the database.

    reported by the server: mssql: login error: Cannot open database "hvtest" that was requested by the login. Using the user default database "master" instead. (SQL Server error 4063)

  The login reached the server and may not open that database: either no
  database of that name exists on this server (check the name in
  database.dsn), or the login has no user in it. A login is a server-level
  principal; reaching a database needs a user inside it:

    USE <database>;
    CREATE USER [hvtest] FOR LOGIN [hvtest] WITH DEFAULT_SCHEMA = <schema>;
    ALTER ROLE db_owner ADD MEMBER [hvtest];

  DEFAULT_SCHEMA is where Hortval creates its tables and reads them;
  without it, the user gets dbo.

  The login is the one database.dsn names.

  db_owner is what Hortval needs to migrate its own schema at boot; with
  database.noddl your DBA applies the schema and no DDL right is required.

  Nothing has been changed: Hortval stops before touching anything.

  What to do:
    1. Check the database name in database.dsn, or create the database user
       shown above, then run the command again.

==============================================================================
```

The same error comes back for a database name that does not exist on the server. Check
the name in `dsn` first. To create the database, its schema and the user, see
[Installation → With PostgreSQL or SQL Server](../getting-started/installation.md#external-database).

## `DATABASE UNREACHABLE` {#unreachable}

Hortval did not get a connection. The `reported by the driver` line says why:

```
==============================================================================
  HORTVAL — CANNOT START (DATABASE UNREACHABLE)
==============================================================================

  Hortval could not connect to its database.

    reported by the driver: tls: failed to verify certificate: x509: cannot validate certificate for 192.168.161.30 because it doesn't contain any IP SANs

  Nothing has been changed: Hortval stops before touching anything.

  What to do:
    1. Check that the database is running and reachable from this machine.
    2. Check the host, the port and the database name in the configuration —
       they are what the driver used above.
    3. If it is reachable, check that LAB\t0core-adm
       (S-1-5-21-1392218957-823177774-536599661-1108) may connect to it.

==============================================================================
```

| `reported by the driver:` | cause | fix |
|---|---|---|
| `… connectex: No connection could be made because the target machine actively refused it.` | nothing listens on that host and port | check the server is running, the port in `dsn`, the firewall |
| `tls: failed to verify certificate: x509: cannot validate certificate for 192.168.161.30 because it doesn't contain any IP SANs` | `dsn` names the server by a name or address its certificate does not carry | write the name in the certificate: [PostgreSQL](../configuration/database-tls-postgresql.md#name-mismatch), [SQL Server](../configuration/database-tls-sqlserver.md#name-mismatch) |
| `x509: certificate signed by unknown authority` | this machine does not trust the CA that issued the server certificate | [PostgreSQL](../configuration/database-tls-postgresql.md#unknown-authority), [SQL Server](../configuration/database-tls-sqlserver.md#unknown-authority) |
| `pq: database "nosuchdb" does not exist (3D000)` | PostgreSQL: no database has that name | check the name in `dsn`, or create it |
