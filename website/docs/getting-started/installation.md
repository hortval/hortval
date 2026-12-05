---
sidebar_position: 1
title: "Installing the ACME Server as a Windows Service"
sidebar_label: "Installation"
description: "Install Hortval as a Windows service with hortval install. This page covers the requirements, the service account's rights, the licence and the first start."
---

# Installation

On Windows, one command puts Hortval in place: `hortval install`, from an
**elevated** console.

| | Command | What it does |
|---|---|---|
| 1 | `hortval install` | asks the configuration questions, then installs: binary, configuration, data tree with its rights, the two Windows services, and the licence or cold-start window you chose. See [Quick start with the wizard](wizard.md) |
| 2 | `hortval start` | starts the service and shows its boot |

Already have a configuration file? `hortval install -f <config>` installs it
without asking; the licence then comes after (step 2 below).

Registering the services is **Windows only**. Read [Linux and macOS](#linux-and-macos)
before you plan anything there.

## Requirements

The commands that put each requirement in place, and the ones that check it, are
on [Before you install](prerequisites.md).

| Requirement | Detail |
|---|---|
| **OS** | Windows Server 2016+ (production), Linux (dev/test) |
| **ADCS** | Active Directory Certificate Services, accessible from the Hortval host, with a published certificate template — see [Templates that work](../configuration/adcs-templates.md) |
| **certreq.exe** | Not required by the default native connector. Only needed if you select the `adcs-cli` connector (ships with Windows). |
| **Network** | Hortval must be reachable by ACME clients (HTTPS, port 443 or custom) |
| **Database** | SQLite (default, no setup), PostgreSQL 14 to 19, or SQL Server 2017 to 2025 — 2017 only with a certificate configured on the instance, see [SQL Server TLS](../configuration/database-tls-sqlserver.md#sql-server-2017) |
| **Service account** | A gMSA or a dedicated domain account, with the rights listed in [What the service account needs](#what-the-service-account-needs) — on the template, on the CA, on this server |

:::warning Deployment topology
Hortval is supported as a **single-instance** deployment, or as **cold Active / Passive** with manual switchover (PostgreSQL or SQL Server required, no SQLite). Running two Hortval instances concurrently against the same database is **not supported** and produces silent failure modes (`badNonce` errors, drifting rate limits, etc.). See [Deployment topology](../administration/deployment-topology.md) before deploying.
:::

## Step 0 — Get the binary

### Download

Download the latest release from the [releases page](https://github.com/hortval/hortval/releases).

Each release ships three binaries — `hortval-<version>-linux-amd64`, `hortval-<version>-darwin-arm64`, and `hortval-<version>-windows-amd64.exe`. The Windows binary is a single executable, no installer or runtime dependencies.

:::tip Verify your download
Each release ships a `SHA256SUMS` file. Verify the integrity of the binary before running it — see [Verifying release binaries](../security/verifying-binaries.md).
:::

### Where its files go

On Windows, `hortval install` puts:

- the binary in `%ProgramFiles%\Hortval`;
- the configuration and the whole data tree — database, TLS cache, logs, audit
  log — in `%ProgramData%\hortval`.

**You do not create them.** `install` creates the tree and sets its rights: the
service account can write the data tree and not the binary directory. Once
installed, `hortval <command>` without `-f` reads the same configuration as the
service.

## Step 1 — Write a configuration and install

```powershell
.\hortval.exe install
```

The questions, and what was answered on a test machine, are on
[Quick start with the wizard](wizard.md). `-o <path>` keeps a copy of the
configuration they compose.

To install a configuration you already have — written by `hortval init` on
another machine, or by hand from [Minimal configuration](minimal-configuration.md):

```powershell
.\hortval.exe install -f C:\hortval\config.yml
```

Details, flags and account kinds: [Windows service](#windows-service) below.

With PostgreSQL or SQL Server, prepare the database first: see
[With PostgreSQL or SQL Server](#external-database).

## Step 2 — Licence

If you chose the cold-start window or a licence in the questions, it is done.
After `install -f`, do it now, as yourself, from the elevated console:

```powershell
& "C:\Program Files\Hortval\hortval.exe" cold-start init --plan=pro                  # a 7-day evaluation window
& "C:\Program Files\Hortval\hortval.exe" license register --env prod <CRT-key>       # or register your key
```

**No `-f`**: these commands read the installed configuration, and on an
installation that declares a service account they are carried out *by that
account*, through the control service `install` registered. Choosing between
them, and the `.lic` file: [License](license.md).

## Step 3 — Open the port to ACME clients

:::warning `hortval install` creates no firewall rule
With the Windows firewall on, the server answers on its own machine and nowhere
else: until the listening port is open, no ACME client reaches it.
:::

Allow the listening port for the Hortval binary, from the elevated console:

```powershell
New-NetFirewallRule -DisplayName "Hortval ACME (HTTPS)" -Direction Inbound -Protocol TCP -LocalPort 443 -Program "C:\Program Files\Hortval\hortval.exe" -Action Allow
```

```
DisplayName                   : Hortval ACME (HTTPS)
Enabled                       : True
Profile                       : Any
Direction                     : Inbound
Action                        : Allow
...
PrimaryStatus                 : OK
```

## Step 4 — Start it

`install` does not start the service: it arms the start at boot. Start it now:

```powershell
& "C:\Program Files\Hortval\hortval.exe" start
```

`start` follows the boot in your console and ends with `hortval is running.`
A refusal at boot — a missing licence, a template that will not enroll — is
printed there.

Test the port **from another machine**. Run on the Hortval server itself, the
test succeeds even when the port is closed to everyone else:

```powershell
Test-NetConnection t0-core.lab.local -Port 443
```

```
TcpTestSucceeded : True
```

Without the rule of step 3, the same test ends with
`WARNING: TCP connect to (192.168.161.30 : 443) failed` and
`TcpTestSucceeded : False`.

Then check what the machine allows, for you and for the service account (see
[diag](../administration/diag.md); [Start, stop, status](../administration/start-stop-status.md)
covers the day-to-day commands):

```powershell
& "C:\Program Files\Hortval\hortval.exe" diag
```

```
diag          : you, the operator — `hortval diag remote` asks the service account
...
All 6 checks pass, for LAB\t0core-adm (S-1-5-21-...-1108).

diag          : the SERVICE account, through the control service
...
All 9 checks pass, for LAB\gmsa-t0core$ (S-1-5-21-...-1106).
What each check did:  hortval diag --detail
```

Finally, issue something: [First certificate](first-certificate.md).

## Reference — deploying as a service

What `install` does, in detail, and what to do instead on Linux. In production the
binary must not run from an interactive shell: it has to restart with the host,
survive operator sessions, and log to a managed sink.

### Windows service

Hortval runs under a **dedicated service account**, and `hortval install`
registers it for you.

Hortval answers the Service Control Manager, reports its startup progress,
drains on stop, and asks for the longer preshutdown window so a machine restart
does not cut it short. Startup messages, refusals included, go to the Windows
event log.

:::caution Do not run the service as LocalSystem — it will not even start
`sc.exe create` without `obj=` gives you LocalSystem, the highest local
privilege. Hortval listens on the network and holds the enrollment identity for
your CA, so that account is the wrong place for it. Give it an account whose only
privilege on the PKI is the one it needs.

And on a real CA this is not only hardening advice, it is a startup requirement:
Hortval obtains its own TLS certificate at boot, and as LocalSystem it asks with
the **machine account**, which is not enrolled on your template. The service then
starts, fails and stops — `WIN32_EXIT_CODE 1066`, `SERVICE_EXIT_CODE 1`, and the
reason in the event log.
:::

Enroll permission is granted in Active Directory, so the account has to be a
domain account. A **group Managed Service Account (gMSA)** is the best option:
Windows rotates its password and it is never typed anywhere.

```powershell
# Once, on a domain controller
New-ADServiceAccount -Name hortval -DNSHostName hortval.example.com `
  -PrincipalsAllowedToRetrieveManagedPassword "HORTVAL-HOST$"

# On the Hortval host
Install-ADServiceAccount -Identity hortval
```

Then declare it in your configuration and let Hortval install itself, from an
**elevated** console:

```powershell
hortval install -f C:\hortval\config.yml
```

It copies the binary and the configuration where they belong, creates the data
tree with its rights, registers the two Windows services, grants *Log on as a
service*, sets the recovery actions, asks for the longer preshutdown window and
**arms the boot** so the host brings the service up by itself. Each step is
reported as it runs.

It does **not** start the service — that is `hortval start`.

With `-f`, the file is never searched for: name it. Without `-f`, `install` asks
the questions itself; it needs a console to answer them, and refuses redirected
input.

**Safe to run again.** Every step checks what is already in place, so a run that
stopped halfway is finished by repeating the same command.

The main flags (`hortval install -h` lists them all):

| Flag | What it does |
|---|---|
| `-f <config>` | the configuration to install; without it the questions are asked |
| `-o <path>` | without `-f`: where to write the configuration the questions compose, and keep it |
| `--data-dir <d>` | where the configuration and the data tree go (default `%ProgramData%\hortval`) |
| `--install-dir <d>` | where the binary goes (default `%ProgramFiles%\Hortval`) |
| `--no-start` | register without starting, and leave the service on demand, so a reboot does not bring it up. Run `install` again without it when ready |
| `--force` | replace an installed configuration that differs from the one passed |
| `--skip <steps>` | leave a step to you; it is still reported. `hortval install -h` lists the names |
| `--secrets-stdin` | read the passwords from standard input, for an unattended install — see below |

#### Which account, and what it needs typed

| Kind | Password | Notes |
|---|---|---|
| **gMSA** (recommended) | none — the directory holds it | Nothing to type, nothing to rotate |
| domain account | yours to supply | Given with `--secrets-stdin`, or you are prompted |
| `NetworkService` | none | No directory needed. It enrolls as the **machine** account, so the template must grant Enroll to the computer |
| `LocalService` | none | Authenticates to nothing on the network — usable only with the built-in test PKI |

With a gMSA or a built-in account there is no password to give.

#### The database password {#database-password}

When the database needs a password, `install` asks for it and writes it to
`database-password.yml`, beside the installed configuration, readable by the service
account and the product administrators only. A file already there is kept. The
password never goes in `config.yml` — see
[Database](../configuration/database.md#database-password).

#### An unattended install: `--secrets-stdin` {#unattended-install}

`--secrets-stdin` reads the passwords from standard input instead of asking for them,
as YAML, one per line — only those this installation uses:

```
service-account-password: '<the password>'
database-password: '<the password>'
```

Each value is between quotes, single or double. A value without them is refused, and so
is a secret this installation has no use for:

```
install: --secrets-stdin must be YAML, one secret per line: database-password: '<the password>'
```

Pipe them into:

```
hortval install --secrets-stdin -f <config>
```

The passwords never appear on the command line, so they reach neither the process
list nor your shell history.

#### What it exits with

| Code | Meaning |
|---|---|
| `0` | installed, and the environment answered for it |
| `1` | refused before acting — nothing was touched: the configuration is invalid, or the `-o` path already exists |
| `2` | bad invocation — nothing was touched |
| `3` | refused, and `--ignore-dacl-check` overrides it: a configured directory looks unwritable by the service account. What the steps before it put in place stays |
| `4` | a step acted and a later one stopped: what is in place stays, and running it again finishes it. The console lists what was done before the stop |
| `5` | installed, and the **environment** refuses: an enrollment right on the template, an unreachable database, a firewall. The boot is **not** armed — fix what is reported and run it again |

#### What the service account needs

Give Hortval an account of its own — a gMSA, or a domain account dedicated to
it with its password in your secret store. Use one gMSA per server, put the
gMSAs in one group, and give the rights on the template and on the CA to that
group rather than to each account: a server added later only joins the group.
After adding an account to that group, or changing the group's rights, restart
the service: until then it enrolls with the groups it had when it started, and
the CA refuses with `CERTSRV_E_TEMPLATE_DENIED` (0x80094012) — while
`hortval adcs check`, which opens a new session, already reports the right.
The account needs the following, and nothing beyond:

| Right | Where | Who sets it |
|---|---|---|
| Retrieve the gMSA password (gMSA only) | Active Directory: this host in `PrincipalsAllowedToRetrieveManagedPassword`, then `Install-ADServiceAccount` on the host (above) | you |
| **Log on as a service** (`SeServiceLogonRight`) | this server | `hortval install`. A Group Policy that assigns this right replaces the local list: include the account there |
| Write to the data tree, no access to the binary directory | this server | `hortval install` |
| *Read* and *Enroll* on the certificate template | the template, in `certtmpl.msc` → Security | you — see [Templates that work](../configuration/adcs-templates.md#creating-a-template) and [ADCS → Permissions](../configuration/adcs.md#permissions-enrollment-vs-revocation) |
| *Request Certificates* on the CA | the CA, in `certsrv.msc` → Properties → Security | you |
| *Issue and Manage Certificates* on the CA — only to propagate revocations. *Manage CA* is not needed | the CA | you, or set `disable-ca-revocation: true` on the authority. Without it, an ACME revocation succeeds for the client but not at the CA — see [ADCS → Permissions](../configuration/adcs.md#permissions-enrollment-vs-revocation) |
| Network access to the CA host | your network | you |
| Access to the database, when it is not SQLite on this host | your database server | you — see [With PostgreSQL or SQL Server](#external-database) |
| (`adcs-cli` connector only) Read and execute on `certreq.exe` and `certutil.exe` | this server | already granted by Windows by default |

`install` checks these **as the service account** once its steps are done. A
missing one returns `5`, names it, and leaves the boot unarmed:

```
  HORTVAL — THIS INSTALLATION WILL NOT WORK YET
...
    adcs-template: ca1: LAB\gmsa-t0core$
      (S-1-5-21-...-1106) is DENIED
      enrollment on template "HV-v4cng-ec256-deny-l2": the template
      DENIES Enroll to S-1-5-21-...-1115,
      which this account holds — and a deny takes precedence over any
      grant (run `hortval adcs check` for the detail and the fix)
```

Fix it, then run `install` again, or check at any time with
[`hortval diag`](../administration/diag.md).

Do not reuse an administrative account: whatever else it carries is available
to anything that reaches the service.

### With PostgreSQL or SQL Server {#external-database}

SQLite needs none of this. With PostgreSQL or SQL Server, prepare the database before
`hortval install`, in this order.

**1. Create the database, its schema and Hortval's account.** Hortval creates its tables
in that schema the first time it starts; it does not create the schema.

On PostgreSQL, in `psql` as a superuser:

```sql
CREATE ROLE hortval LOGIN PASSWORD '<password>';
CREATE DATABASE hortval;
\c hortval
CREATE SCHEMA hortval;
GRANT USAGE, CREATE ON SCHEMA hortval TO hortval;
```

The account does not need to own the schema: the tables it creates are its own. Without
`CREATE` on the schema, the migration stops with `permission denied for schema hortval`.

On SQL Server, in `sqlcmd` as an administrator of the instance:

```sql
CREATE LOGIN hortval WITH PASSWORD = '<password>';
CREATE DATABASE hortval;
GO
USE hortval;
GO
CREATE SCHEMA hortval;
GO
CREATE USER hortval FOR LOGIN hortval WITH DEFAULT_SCHEMA = hortval;
ALTER ROLE db_owner ADD MEMBER hortval;
```

`DEFAULT_SCHEMA` is where Hortval creates and reads its tables; without it, they go to
`dbo`.

With [Windows integrated authentication](../configuration/database.md#windows-integrated-authentication),
which the questions of `hortval install` propose first for SQL Server, there is no SQL
account and no password: the login is the service account itself. Create the login
**first**: `CREATE USER` succeeds without it, and nothing says that the login is missing.

```sql
CREATE LOGIN [LAB\gmsa-t0core$] FROM WINDOWS;
CREATE DATABASE hortval;
GO
USE hortval;
GO
CREATE SCHEMA hortval;
GO
CREATE USER [LAB\gmsa-t0core$] FOR LOGIN [LAB\gmsa-t0core$] WITH DEFAULT_SCHEMA = hortval;
ALTER ROLE db_owner ADD MEMBER [LAB\gmsa-t0core$];
GO
USE master;
GO
GRANT VIEW SERVER STATE TO [LAB\gmsa-t0core$];
GO
```

`VIEW SERVER STATE` lets Hortval read how its connection authenticated, Kerberos or
NTLM, and report it. Without it, `hortval database check` answers
`authentication method unverified` — see
[Check that it is really Kerberos](../configuration/database.md#check-that-it-is-really-kerberos).

None of these commands prints anything when it succeeds. Check that the instance has
the login:

```sql
SELECT name, type_desc FROM sys.server_principals WHERE name = 'LAB\gmsa-t0core$';
GO
```

```
name                 type_desc
-------------------- -------------
LAB\gmsa-t0core$     WINDOWS_LOGIN

(1 rows affected)
```

**2. Give the database server a certificate**, so that Hortval encrypts the connection
and checks which server answers: see
[Turn TLS on in PostgreSQL](../configuration/database-tls-postgresql.md#turn-tls-on-in-postgresql)
or [Give SQL Server a certificate from your enterprise CA](../configuration/database-tls-sqlserver.md#enterprise-ca).
The database must accept connections before Hortval is installed, so this certificate
does not come from Hortval: request it from your CA.

**3. Write the configuration and validate it.** The `database` block names the
server by the name in its certificate; see [Database](../configuration/database.md):

```yaml
database:
  driver: postgres
  dsn: "postgres://hortval@db01.corp.local:5432/hortval?sslmode=verify-full&sslrootcert=system&search_path=hortval"
```

```powershell
.\hortval.exe validate -f C:\hortval\config.yml
```

**4. Install.** `hortval install -f C:\hortval\config.yml` asks for the database password
and writes it to `database-password.yml`, beside the installed configuration. For an
unattended install, see [`--secrets-stdin`](#unattended-install).

Before it writes anything to the database, `install` checks it as the service account:
the encryption, the connection, and the right to create tables, in a transaction it
rolls back:

```
database      : checked as LAB\gmsa-t0core$ (S-1-5-21-1392218957-823177774-536599661-1106)
                Encryption: the server at t0-core.lab.local:55441 offers: encrypted, certificate verified
                            the dsn asks for: encrypted, certificate verified
                Connection: OK — connected as hortval on database hortval, schema hortval
                Tables: OK — a table was created, written and read back, then rolled back
```

A refusal there returns `5`, leaves the boot unarmed, and says what to grant:

```
  Everything is installed, and LAB\gmsa-t0core$
  (S-1-5-21-1392218957-823177774-536599661-1106) cannot serve it as it
  stands:
    database: cannot create a table: pq: permission denied for schema
      hortval at column 14 (42501)
...
  What to do:
    1. Grant this account the right to create tables where it connects, or
       set database.noddl and have your DBA apply the schema.
```

Fix it, then run `install` again. The same check runs at any time with
[`hortval database check`](../configuration/database.md#database-check), as the service
account.

**5. If the database runs on this machine**, register it as a dependency of the service.

#### A database on the same machine {#local-database}

The installer does not register the database as a dependency of Hortval's service. In an
elevated console:

```powershell
sc.exe config hortval depend= MSSQLSERVER
```

```
[SC] ChangeServiceConfig SUCCESS
```

`hortval` is the name of the resident service; use yours if `service.name` changes it.
The database service is named:

| database | service name |
|---|---|
| SQL Server, default instance | `MSSQLSERVER` |
| SQL Server, named instance | `MSSQL$<instance>` |
| PostgreSQL | as its installer registered it, for example `postgresql-x64-17` |

Check the name with `Get-Service` before you write it. `sc.exe qc hortval` shows the
dependency on its `DEPENDENCIES` line.

With the dependency:

- at boot, Windows starts the database before Hortval;
- stopping the database by hand (`net stop MSSQLSERVER`) stops Hortval first.

At machine shutdown, Windows ignores dependencies, and there is nothing to add: Hortval
drains in the preshutdown phase, which ends before the database is asked to stop.
`sc.exe query hortval` shows `ACCEPTS_PRESHUTDOWN`; SQL Server shows only
`ACCEPTS_SHUTDOWN`. See [The machine shutdown window](../administration/shutdown.md#the-machine-shutdown-window).

:::caution Remove the dependency before you remove or rename the database service
Otherwise Hortval no longer starts:

```
[SC] StartService FAILED 1075:

The dependency service does not exist or has been marked for deletion.
```

Remove the dependency with:

```powershell
sc.exe config hortval depend= /
```
:::

### Linux and macOS

**Windows is the only platform Hortval is deployed on** — as the
[requirements](#requirements) say, Linux is dev and test. The Linux and macOS
binaries exist so you can run the product locally: try the ACME flow, read the
configuration reference against a real server, drive a client. That is what they
are for.

So, on those platforms:

- **Nothing registers a service.** No `systemd` unit, no `launchd` job, and no
  such deployment is supported. `hortval serve -f <config>` runs in the
  foreground, which is what the binaries are there for.
- **ADCS is out of reach.** Enrollment is Windows-only, with both connectors. Use
  the **fake PKI** authority instead — see
  [Configuration / Authorities](../configuration/authorities).

If you write a unit anyway, **run `hortval install` as the account that unit will
use** — not as root. There is no data-root default on this platform, so say
where it goes:

```bash
sudo install -d -o hortval -g hortval /var/lib/hortval
sudo -u hortval hortval install -f /etc/hortval/config.yml --data-dir /var/lib/hortval
```

Hortval never changes the owner of a file it creates, on any platform. On Linux
that means the data directory and everything in it — the installed
configuration, the node marker, the audit log — belong to whoever ran the
command, readable by nobody else. Install as root and then run the server as
`hortval`, and it stops at once:

```
"level":"ERROR","msg":"Failed to load configuration:","err":"open /var/lib/hortval/config.yml: permission denied"
```

Install as the account, and the question never comes up. Once installed, the
configuration to name is the installed copy, `/var/lib/hortval/config.yml`:

```bash
sudo -u hortval hortval cold-start init --plan=free -f /var/lib/hortval/config.yml
sudo -u hortval hortval serve -f /var/lib/hortval/config.yml
```
The unit itself is yours; we do not ship one, because we do not test one.

### After deployment

- Logs land in `C:\ProgramData\hortval\logs\`, with warnings and errors copied to the Windows event log. See [Logging](../administration/logging.md) for the format, rotation and retention, and per-service levels.
- Make sure your monitoring picks up restarts and license-related warnings — see [License enforcement](../administration/license-enforcement.md) for the events emitted at boot and on every refused order.
- Plan for backups of the work directory (database + audit log) — see [Backup and restore](../administration/backup.md).
