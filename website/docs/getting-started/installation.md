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
without asking; the licence then comes after (step 3 below).

Registering the services is **Windows only**. Read [Linux and macOS](#linux-and-macos)
before you plan anything there.

## Requirements

| Requirement | Detail |
|---|---|
| **OS** | Windows Server 2016+ (production), Linux (dev/test) |
| **ADCS** | Active Directory Certificate Services, accessible from the Hortval host, with a published certificate template — see [Templates that work](../configuration/adcs-templates.md) |
| **certreq.exe** | Not required by the default native connector. Only needed if you select the `adcs-cli` connector (ships with Windows). |
| **Network** | Hortval must be reachable by ACME clients (HTTPS, port 443 or custom) |
| **Database** | SQLite (default, no setup), PostgreSQL, or SQL Server |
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

## Step 3 — Start it

`install` does not start the service: it arms the start at boot. Start it now:

```powershell
& "C:\Program Files\Hortval\hortval.exe" start
```

`start` follows the boot in your console and ends with `hortval is running.`
A refusal at boot — a missing licence, a template that will not enroll — is
printed there.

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
| Access to the database, when it is not SQLite on this host | your database server | you — see [Database](../configuration/database.md) |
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

- Logs land in the Windows Event Log and in the configured log file. See [Logging](../administration/logging.md) for tuning log format and per-service levels, and for keeping stderr captured.
- Make sure your monitoring picks up restarts and license-related warnings — see [License enforcement](../administration/license-enforcement.md) for the events emitted at boot and on every refused order.
- Plan for backups of the work directory (database + audit log) — see [Backup and restore](../administration/backup.md).
