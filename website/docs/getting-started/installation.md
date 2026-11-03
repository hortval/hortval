---
sidebar_position: 1
title: Installation
---

# Installation

Four commands, in this order. Each one is useless before the one above it, and
none of them guesses what the previous should have said.

| | Command | What it does |
|---|---|---|
| 1 | `hortval init` | asks a few questions and writes a configuration |
| 2 | `hortval install -f <config>` | puts the binary, the configuration and the data tree in place, with their rights, and registers the Windows services |
| 3 | `hortval cold-start init --plan=<plan>` | opens a 7-day evaluation window — or [install your licence](license.md) instead |
| 4 | `hortval serve -f <config>` | starts the registered service and shows you its boot |

Step 2 is **Windows only**, and so is running Hortval as a service. Windows is
the platform Hortval is deployed on; read [Linux and macOS](#linux-and-macos)
before you plan anything there.

:::tip In a hurry
`hortval init` ends by printing these very commands, filled in with your own
paths and plan. Paste them in order.
:::


## Requirements

| Requirement | Detail |
|---|---|
| **OS** | Windows Server 2016+ (production), Linux (dev/test) |
| **ADCS** | Active Directory Certificate Services, accessible from the Hortval host |
| **certreq.exe** | Not required by the default native connector. Only needed if you select the `adcs-cli` connector (ships with Windows). |
| **Network** | Hortval must be reachable by ACME clients (HTTPS, port 443 or custom) |
| **Database** | SQLite (default, no setup), PostgreSQL, or SQL Server |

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

Hortval keeps its runtime files — database, TLS cache, logs, identifiers — in a
**data directory**. The defaults are `%ProgramData%\hortval` on Windows and
`/var/lib/hortval` on Linux.

**On Windows you do not create it.** `hortval install` creates the tree and sets
its permissions, which is most of what the command is for: the service account
needs write access to some of it and no access to the rest, and getting that by
hand is where installations go wrong.

On Linux, create it and give your service account write access:

```bash
mkdir -p /var/lib/hortval
```

## Step 1 — Write a configuration

```bash
hortval init
```

The wizard asks for the public URL, the database, the DNS zones you will issue
for, and your certificate authority — then writes a configuration and re-reads
it to check the file it just produced is one the server accepts. On Windows it
also asks which account the service will run under.

It ends by printing the remaining commands, filled in with your own paths.

Writing the YAML by hand instead: [Minimal configuration](minimal-configuration.md).

## Step 2 — Put it in place

Windows, from an **elevated** console:

```powershell
hortval install -f C:\hortval\config.yml
```

Details, flags and account kinds: [Windows service](#windows-service) below.
There is no equivalent step on Linux or macOS — see
[Linux and macOS](#linux-and-macos).

## Step 3 — Activate

The installation is in place and **not licensed yet**. A server with no licence
starts, creates its database and this installation's key, and then stops.

Two ways to go from there, and you only need one:

```powershell
hortval cold-start init --plan=pro          # a 7-day evaluation window
hortval license install /path/to/hortval.lic   # or the licence you already have
```

**No `-f`.** Once step 2 has run, these commands read the installed
configuration — and on an installation that declares a service account they are
carried out *by that account*, through the control service `install` registered.
You type them as yourself, from an elevated console.

That matters more than it looks: running them as yourself against the raw
configuration would record **you** as the installation's expected identity, and
the service would be refused when it starts.

Choosing between the two, and registering a key online:
[License](license.md).

## Step 4 — Start it, and see it work

```bash
hortval serve -f /path/to/config.yml
```

On an installation that declares a service account, this does not run the server
in your console: it **starts the registered service and shows you its boot**,
line by line, and `Ctrl+C` stops it. So you see a refusal — a missing licence, a
template that will not enrol — where you typed the command, instead of going to
look for it in the event log.

The boot is armed, so a reboot would also bring it up. Typing this is how you
watch the first one.

Then check the machine agrees — it reports both what you can do and what the
service account can:

```bash
hortval diag
```

Finally, issue something: [First certificate](first-certificate.md).

## Reference — deploying as a service

What step 2 does, in detail, and what to do instead on Linux. In production the
binary must not run from an interactive shell: it has to restart with the host,
survive operator sessions, and log to a managed sink.

### Windows service

Hortval runs under a **dedicated service account**, and `hortval install`
registers it for you.

:::info Native service support ships in v0.9.6
**v0.9.5 cannot be started by the Service Control Manager**: it does not
implement the SCM handshake, so a service created with `sc.exe` fails with
**error 1053** and is killed after about thirty seconds, leaving the shutdown
drain unfinished and `db.sqlite-wal` / `db.sqlite-shm` files behind. On that
release, run `hortval serve -f <config>` in a console or under a wrapper.

**From v0.9.6 the procedure below is the real one.** Hortval answers the SCM,
reports its startup progress, drains on stop, and asks for the longer
preshutdown window so a machine restart does not cut it short. Startup messages
go to the Windows event log — including the framed refusal banners — so there is
no stderr to capture any more.
:::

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

It does **not** start the service now — that is step 4.

`-f` is required and never searched for: the search would read the service
account's own profile, so the same command would mean two different things
depending on who typed it.

**Safe to run again.** Every step checks what is already in place, so a run that
stopped halfway is finished by repeating the same command.

| Flag | What it does |
|---|---|
| `--data-dir <d>` | where the data tree goes, instead of the default under `%ProgramData%` |
| `--install-dir <d>` | where the binary goes |
| `--no-start` | register without arming the boot, so a reboot will not bring the service up |
| `--skip <steps>` | leave a step to you; it is still reported. `hortval install -h` lists the names |
| `--password-stdin` | read the account password from a pipe, for an unattended install |

#### Which account, and what it needs typed

| Kind | Password | Notes |
|---|---|---|
| **gMSA** (recommended) | none — the directory holds it | Nothing to type, nothing to rotate |
| domain account | yours to supply | Piped with `--password-stdin`, or you are prompted |
| `NetworkService` | none | No directory needed. It enrolls as the **machine** account, so the template must grant Enroll to the computer |
| `LocalService` | none | Authenticates to nothing on the network — usable only with the built-in test PKI |

With a gMSA or a built-in account there is no password to give, and
`--password-stdin` is then ignored with a line saying so rather than silently.

For an unattended install with a domain account:

```powershell
$pw | hortval install --password-stdin -f C:\hortval\config.yml
```

The password never appears on the command line, so it reaches neither the
process list nor your shell history.

#### What it exits with

| Code | Meaning |
|---|---|
| `0` | installed, and the environment answered for it |
| `1` | refused before acting, or a step failed and the machine is intact where it stopped — run it again to finish |
| `2` | malformed command, or the configuration is invalid; nothing was touched |
| `5` | installed, and the **environment** refuses: an enrollment right, an unreachable database, a firewall. The boot is deliberately **not** armed — fix what is reported and run it again |

#### Creating the service by hand instead

If your change process forbids an installer, create it yourself — the trailing
`$` and the empty password are how a gMSA is declared:

```powershell
sc.exe create Hortval `
  binPath= "C:\hortval\hortval.exe serve -f C:\hortval\config.yml" `
  obj= "EXAMPLE\hortval$" password= "" start= auto
sc.exe description Hortval "ACME server for internal ADCS"

# Give the drain a window that survives a machine restart. Without this,
# Windows allows a service ten seconds by default — shorter than the drain
# Hortval is configured for, and a restart then cuts it, silently.
hortval service preshutdown --name Hortval --timeout 120s

sc.exe start Hortval
```

You then own the data directory's permissions and the rights below, which
`hortval install` would have set for you.

:::note `sc` is not `sc.exe` in PowerShell
`sc` is an alias for `Set-Content`. Type `sc.exe`, and keep the space after
`binPath=` and `start=` — that spacing is `sc.exe` syntax, not a typo.
:::

Under a service the configuration must be **named**: `-f` is mandatory, and
Hortval refuses to start without it. The directories searched when it is absent
do not mean the same thing under the service account as they do in your session.

Where gMSA is not available, use an ordinary domain account dedicated to
Hortval, with its password held in your secret store.

That account needs the following, and nothing beyond. `hortval install` sets
the first two for you; the rest is yours, because it lives in Active Directory
and on your network:

- **Log on as a service** (`SeServiceLogonRight`) — the service will not start without it *(set by `hortval install`)*
- Write access to the work directory *(set by `hortval install`)*
- Enroll permission on the ADCS certificate template
- Network access to the ADCS host
- Read access to the database, when it is not SQLite on this host
- (only with the `adcs-cli` connector) Read and execute on `certreq.exe` and `certutil.exe` in the Windows system directory

Reusing an existing administrative account defeats the point: enrollment on one
template is the only right Hortval needs on your PKI, and whatever else the
account carries is available to anything that reaches the service.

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
that means the data directory, the node marker and the audit log belong to
whoever ran the command, and nothing else can open them. Install as root and then
start a unit under `User=hortval`, and the server refuses to boot — on the node
marker it cannot read. Install as the account, and the question never comes up.
The unit itself is yours; we do not ship one, because we do not test one.

### After deployment

- Logs land in the Windows Event Log and in the configured log file. See [Logging](../administration/logging.md) for tuning log format and per-service levels, and for keeping stderr captured.
- Make sure your monitoring picks up restarts and license-related warnings — see [License enforcement](../administration/license-enforcement.md) for the events emitted at boot and on every refused order.
- Plan for backups of the work directory (database + audit log) — see [Backup and restore](../administration/backup.md).
