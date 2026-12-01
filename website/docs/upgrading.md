---
sidebar_position: 1
title: "Upgrading from an Earlier 0.9.x Release to 0.9.6"
sidebar_label: "Upgrading"
description: "Every configuration change from v0.9.1 to v0.9.6 that needs an edit to config.yml, the behaviour changes that do not stop startup, and how to go back."
---

# Upgrading from an earlier 0.9.x

This page lists every configuration change between **v0.9.1** and **v0.9.6** that
requires you to edit your `config.yml`, and the ones that change behaviour without
saying so. Read it before replacing the binary.

:::info The product was renamed in v0.9.5
Releases up to v0.9.4 were called **Certeasy**; from v0.9.5 the product, the
command and the binary are **`hortval`**. This page uses the new name for
present-tense behaviour and the old one when it names something you already have
on disk. Nothing inside the ACME protocol carries the name, so your ACME clients
are unaffected.
:::

One thing makes an upgrade here different from most: **the configuration file
carries no version number, and it is never rewritten for you.** There is no
migration step and no compatibility shim. A key that no longer exists is not
ignored — the file fails to parse and the server does not start.

Before any upgrade, back up **the database, the installation directory and the
configuration**. Keep the database copy even for a release that does not seem to
need one: it is the only part you cannot rebuild.

## Moving from 0.9.5 to 0.9.6

From 0.9.6 Hortval installs and runs as a Windows service: the binary goes to
`C:\Program Files\Hortval`, the configuration and the data to
`C:\ProgramData\hortval`. The procedure below takes an installation run from
a folder of your own to the service. The sections after it detail each change
that stops startup; `hortval validate` names each one.

### From a folder to the service, step by step

The example starts from what `hortval init` 0.9.5 writes: `hortval.exe`,
`config.yml` and `workdir\` side by side in `C:\hortval`, the server started from
a console. Adapt the folder name to yours.

```
Before — 0.9.5, run by hand              After — 0.9.6, installed as a service

C:\hortval\                              C:\Program Files\Hortval\
├── hortval.exe        (0.9.5)           └── hortval.exe                  (0.9.6)
├── config.yml                           C:\ProgramData\hortval\
└── workdir\                             ├── config.yml                   (edited copy)
    ├── db.sqlite                        ├── workdir\
    ├── db.sqlite-wal                    │   ├── db.sqlite\               (now a directory)
    ├── db.sqlite-shm                    │   │   ├── db.sqlite
    ├── audit.log                        │   │   ├── db.sqlite-wal
    ├── server-certificate-cache\        │   │   └── db.sqlite-shm
    └── server_id                        │   ├── audit.log                (0.9.5 trail, archive)
                                         │   ├── server-certificate-cache\
C:\hortval\ stays as it was: it is the    │   └── server_id
way back to 0.9.5.                       ├── audit\                      (new signed trail)
                                         ├── logs\
                                         └── state\
```

With PostgreSQL or SQL Server there is no database file in `workdir\`: the
database stays where it is. **Back it up before the first 0.9.6 start**, which
updates its schema; the rest of the procedure is the same.

**Before you start: the service account.** 0.9.5 ran under the account that
started it from the console. The 0.9.6 services run under the account
`service.account` names, which needs its own rights: on the certificate
template, on the CA, and the right to log on as a service, which `install`
grants. Prepare it first — a gMSA, or a dedicated domain account whose password
`install` asks for — with the rights listed in
[Installation → What the service account needs](./getting-started/installation.md#what-the-service-account-needs),
and the three groups that manage Hortval. The commands are on
[Reference environment → The accounts](./reference/reference-environment.md#the-accounts).
After adding the account to the group that holds the rights on the template,
the service must start afresh to see it.

**1. Stop 0.9.5 and back up.** Stop the server with Ctrl+C in its console. Copy
`C:\hortval\config.yml` aside, and the whole `C:\hortval` folder if you can: the
steps below copy from it and never change it, so it remains your way back (see
[Going back to 0.9.5](#going-back-to-095)).

**2. Create the installation directory, and copy the configuration and the
working directory into it**, in PowerShell. `C:\ProgramData\hortval` must not
exist yet: `New-Item` refuses if it does, and the copy would land inside the
existing directory.

```powershell
New-Item -ItemType Directory C:\ProgramData\hortval
Copy-Item C:\hortval\config.yml C:\ProgramData\hortval\config.yml
Copy-Item C:\hortval\workdir C:\ProgramData\hortval\workdir -Recurse
```

`workdir: "%CONFIGDIR%/workdir"` follows the configuration: with the
configuration in `C:\ProgramData\hortval`, the working directory is
`C:\ProgramData\hortval\workdir`.

**3. Put the SQLite database into its directory** (SQLite only):

```powershell
Set-Location C:\ProgramData\hortval\workdir
New-Item -ItemType Directory moved
Move-Item db.sqlite, db.sqlite-wal, db.sqlite-shm moved
Rename-Item moved db.sqlite
```

A `db.sqlite` left as a file stops the start (`db.sqlite exists and is not a
directory, so database.dir cannot be created there`); `hortval validate` does
not see it.

**4. Edit the copy, `C:\ProgramData\hortval\config.yml`.**

- Under `database:`, delete the `path:` line: the database is now in the
  directory `database.dir` names, `%WORKDIR%/db.sqlite` by default. Do the same
  for `audit.path` and `logs.file` if you set them — see
  [Three keys name a directory, not a file](#three-keys-name-a-directory-not-a-file).
- Under the authority's `configuration:`, delete `default-timeout: 10m`. The 0.9.5
  wizard wrote it, and 0.9.6 warns that it is longer than a job may run
  (`default-timeout (10m0s) >= workers.max-job-duration (5m0s)`); without the
  line, the default is 4 minutes.
- Declare the key your template signs, on the issuance policy or on the
  authority. For the ECDSA P-256 template of
  [Templates that work](./configuration/adcs-templates.md):

  ```yaml
  issuance-policies:
    - name: default
      dns:
        allow:
          - ".corp.internal/2"
      signature:
        allowed-algorithms:
          - ECDSA-SHA256
        allowed-ec-curves:
          - P-256
  ```

  Without it, `install` sets everything up but does not arm the start, and
  returns `5`:

  ```
  issuance policies: allows ECDSA P-384, RSA 3072, which NO authority
    bound to it accepts (they accept ECDSA P-256) — a client using one
    of them will see its order go invalid
  ```
- Add the `service:` section: the account the services run under and the three
  groups, each SID with its name in a comment — see
  [Windows services](./configuration/service.md). On any machine of the domain,
  this prints the SID of one group; run it for each of the three:

  ```powershell
  ([Security.Principal.NTAccount]'LAB\Hortval-Operators').Translate([Security.Principal.SecurityIdentifier]).Value
  ```

  ```
  S-1-5-21-1392218957-823177774-536599661-1111
  ```

  ```yaml
  service:
    account: 'LAB\gmsa-t0core$'
    operators: 'S-1-5-21-1392218957-823177774-536599661-1111'   # LAB\Hortval-Operators
    admins: 'S-1-5-21-1392218957-823177774-536599661-1117'      # LAB\Hortval-Administrators
    auditors: 'S-1-5-21-1392218957-823177774-536599661-1116'    # LAB\Hortval-Auditors
  ```

Run `.\hortval.exe validate -f C:\ProgramData\hortval\config.yml` **with the
0.9.6 binary** until it answers `OK`. It stops at the first key it no longer
knows:

```
config invalid: invalid YAML: root.database.path: key retired — use database.dir, the directory holding the database
```

**5. Install, from the 0.9.6 binary, in an elevated console:**

```powershell
.\hortval.exe install -f C:\ProgramData\hortval\config.yml
```

It recognises the data of the server you ran by hand and keeps it, finds the
configuration already in place, and registers the services. The installation
key, the licence or the cold-start window, and the ACME accounts are those of
0.9.5:

```
state         : an instance has already served from C:\ProgramData\hortval\workdir, and it carries no installation journal — either it predates that journal, or it was started by hand before being installed as a service. Its data is kept: every step below examines what it finds before touching anything.
ok            : config           C:\ProgramData\hortval\config.yml already holds the same bytes
⚠ not ours    : C:\ProgramData\hortval\workdir\audit.log — left untouched, nothing declares it
installation  : INST-W14VQB-YKJ51C-VTPX6T-85WRRM-XZFAQ4
licence       : none
cold-start    : open until 2026-11-20 09:45 UTC (plan free)
done          : boot-arming      hortval now starts on its own at boot, delayed
```

The 0.9.5 `audit.log` is left as it is: see
[Keep the 0.9.5 audit log as an archive](#keep-the-095-audit-log-as-an-archive).

**6. Start the service, with the installed binary:**

```powershell
& "C:\Program Files\Hortval\hortval.exe" start
```

From then on, run every command with the installed binary, and edit
`C:\ProgramData\hortval\config.yml`. A command that hands work to the services —
`start`, `database migrate`, `diag`, `backup create`… — refuses from a different binary, with
exit code `72`. Keep `C:\hortval` with the 0.9.5 binary as long as you keep the
0.9.5 audit log.

**7. ACME clients need no change.** 0.9.6 serves the directory at the root, as
0.9.5 did, and at `/acme/directory`; the root shows its HTML page only to a
browser. A certbot account registered on 0.9.5 with `--server https://<host>/`
renews on 0.9.6 as it is.

### `workdir` may not be the directory holding the configuration

The service must be able to write its working directory and must not be able to
write the configuration it runs under, so one directory cannot be both. If your
`workdir` points at the directory your `config.yml` sits in, move it below:

```yaml
workdir: "%CONFIGDIR%/workdir"
```

That is what `hortval init` writes, and what the default has always been.

### Three keys name a directory, not a file

| Until 0.9.5 | From 0.9.6 | The file inside |
|---|---|---|
| `database.path` | `database.dir` | `db.sqlite` |
| `audit.path` | `audit.dir` | `audit.log` |
| `logs.file` | `logs.dir` | `hortval.log` |

The name inside each directory is fixed, so the directory is what carries the
permissions and every rotated segment inherits them. A configuration carrying one
of the old keys does not load; the binary names the replacement.

### Move the SQLite database into its new directory

`database.dir` defaults to `%WORKDIR%/db.sqlite` — a *directory* with the name the
file used to have. If you never set `database.path`, that name is already taken by
the database, and startup stops with `db.sqlite exists and is not a directory`.

**The file inside keeps its name, so nothing is renamed.** Go to the working
directory first — `C:\ProgramData\hortval\workdir` for an installed service:

```powershell
Set-Location C:\ProgramData\hortval\workdir
New-Item -ItemType Directory moved
Move-Item db.sqlite, db.sqlite-wal, db.sqlite-shm moved
Rename-Item moved db.sqlite
```

Move **all three files**. `-wal` and `-shm` take their names from the database, and
a database opened without its `-wal` has lost every transaction not yet
checkpointed.

### Keep the 0.9.5 audit log as an archive

From 0.9.6 every audit line is signed, and this release does not check a trail
written before it: the 0.9.5 trail is chained, not signed. Leave `audit.log` and
its dated segments where they are — do not move them into `audit.dir` — and keep
the 0.9.5 binary to check them. `audit.dir` starts a new trail.

The application log needs no gesture: move its files into `logs.dir` if you want
them beside the new ones.

### `database.dsn` is not accepted for SQLite

Use `database.dir`.

### An issuance policy's `max-san` must fit the per-account limits

A policy whose `max-san` is above `rate-limiting.pending-authorizations.max` or
`rate-limiting.order-creation.san-budget-per-account-per-hour` is refused, when
that limit is enabled. A policy without `max-san` accepts 100 names, so a limit
set below 100 is refused too:

```
issuance policy "corp-server" accepts up to 50 names per order, but rate-limiting.pending-authorizations.max is 30: an order of more than 30 names would be refused every time. Raise rate-limiting.pending-authorizations.max to at least 50, or lower the policy's max-san
```

A configuration copied from the full example of earlier releases has exactly
this: `max-san: 50` with `max: 30`. Raise the limit the message names, or remove
the `rate-limiting` keys you did not mean to set: the defaults are now `300` for
both. See [Rate limiting](./configuration/rate-limiting.md#limits-and-the-largest-order).

### The template's usages must be those the authority issues

Every certificate the CA returns is now checked before it is delivered. One
whose Extended Key Usages are not exactly those of its authority is refused,
and the authority is blocked. By default an authority issues Server
Authentication alone, so a template that adds Client Authentication, or any
other usage, stops issuance.

After installing, run `hortval adcs check` with the installed binary. A `[!!]`
line names what the template puts in every certificate, which the authority does
not issue, followed by what to do (here, the end of the line and what follows):

```
  [!!] template "ACME-Template-Server-DoNotUse": puts … clientAuth (1.3.6.1.5.5.7.3.2), … in every certificate, which authority "ca1" does not issue (ESC3, ESC1, ESC2)
       In certtmpl.msc, on this template's Extensions tab, set Application Policies to exactly what authority "ca1" issues. Then republish it on the CA, or the change is not picked up:
         certutil -config "PKI\LAB-RootCA" -SetCATemplates -ACME-Template-Server-DoNotUse
         certutil -config "PKI\LAB-RootCA" -SetCATemplates +ACME-Template-Server-DoNotUse
       Or, if the template is right, set issued-certificate.eku of authority "ca1" to what it grants.
```

`hortval adcs check` then exits `1`.

Change the template, or declare its usages in the authority's
`issued-certificate.eku` — see
[Authorities → What the authority returns](./configuration/authorities.md#what-the-authority-returns)
and [Fix the cause, then unlock](./administration/authority.md#fix-the-cause-then-unlock).

### Settings few configurations carry

`hortval validate` also refuses a DNS profile whose `mode` is not `local`, or
that sets `authoritative: true` without `dns-server`; Any Purpose or Certificate
Request Agent in `csr.allowed-extra-eku` or `issued-certificate.eku`; and
`server.max-body-bytes` below `524288`. Its message says what to write instead.

### Orders live 24 hours

An order and its authorizations expire after 24 hours, not 7 days. Where the
DNS-01 record is placed by hand, the client must answer within that time.

## Going back to 0.9.5

Back up before the upgrade: going back is restoring the 0.9.5 side, not
undoing what 0.9.6 did.

- **The configuration.** 0.9.5 refuses the keys 0.9.6 added — `service:`,
  `installer:`, `database.dir`, `audit.dir`, `logs.dir`, `state-dir`, an
  authority's `signature:` block — and returns `2`:

  ```
  config invalid: invalid YAML: invalid YAML: root.service: unknown field
  ```

  Keep your 0.9.5 configuration and run 0.9.5 with it.
- **The SQLite database.** It is now the file inside `database.dir`
  (`<workdir>/db.sqlite/db.sqlite` by default). Point the 0.9.5 `database.path`
  at that file, or move the three files back. 0.9.5 starts on it and says so:

  ```
  ACME: the database is ahead of this binary, but every version above it declares an older binary may run — v2:revertcompat, v3:revertcompat
  ```
- **The licence.** 0.9.5 reads the licence as it stood when 0.9.6 first started.
  A licence installed or renewed under 0.9.6 is not seen by 0.9.5.
- **The audit trail.** 0.9.5 cannot read a trail written by 0.9.6. Keep the
  segments of `audit.dir` as a closed archive, with the 0.9.6 binary to check them.
- **The services.** Remove them with the installed 0.9.6 binary,
  `hortval uninstall` with no flag: the services go, the data stays. See
  [Uninstall](./administration/uninstall.md).

## Earlier releases

The sections below cover the moves from 0.9.1 to 0.9.5.

## Check before you switch

The new binary can inspect your existing configuration without touching your
deployment. Download it, put it somewhere temporary, and point it at the
configuration the running service uses:

```bash
./hortval validate -f /etc/certeasy/config.yml
```

`validate` refuses exactly what `serve` refuses — that parity is guaranteed and
tested as of 0.9.4 — so a clean run means the file will load. Nothing is written,
no database is touched, and the running service is unaffected.

:::caution `validate` runs as you, the server runs as its service account
From 0.9.5 it also looks at the filesystem — does the working directory's parent
exist, is an installation already sitting where a path resolves. That check
answers *"can I see this?"*, never *"will the server be able to"*: you are
typing the command, the service runs under another account. So a failure to read
a directory is reported as a **warning**, not a verdict, and nothing checks
writability — guessing another identity's permissions produces confident wrong
answers.

`validate --no-disk` skips the filesystem entirely, for a config-only check on a
machine that will not run the server.
:::

Work through whatever it reports, then swap the binary.

:::note Coming from 0.9.1
`validate` was introduced in 0.9.2, so your *installed* binary does not have it.
Use the new one as shown above — that is the point of the check.
:::

## Configurations that no longer load

Each of these stops startup. `validate` reports them all.

### Remove `audit.rotate.max-backups`

The key no longer exists, and a file still containing it is refused. Deleting an
audit log by file count is not a setting: the log is a compliance artifact and the
chain that makes it tamper-evident cannot survive an eviction. Retention will
return measured in **duration**, which is the unit a compliance requirement is
written in.

```yaml
audit:
  rotate:
    max-size-mb: 100
    max-backups: 10     # delete this line
```

This is the only configuration key ever removed.

### Give every DNS validation profile a `resolved-ip-policy`

A profile with neither `allow-cidrs` nor `deny-cidrs` is refused. An empty policy
accepted every address DNS returned, link-local and cloud metadata
(`169.254.169.254`) included. Unset is not the same as deliberately open, so it is
refused rather than defaulted.

```yaml
dns-validation-profiles:
  - name: internal
    resolved-ip-policy:
      allow-cidrs:
        - "10.0.0.0/8"
        - "192.168.0.0/16"
```

Use `allow-cidrs` with `0.0.0.0/0` and `::/0` if you accept any address on purpose.

This applies to **every** profile whatever challenge you use — challenge types are
not restricted per profile, so a profile that has only ever served `dns-01` still
offers the paths this policy guards. Configurations produced by `certeasy init`,
and the shipped examples, already carry the block.

### Complete any `fake` authority

That driver used to parse its configuration without checking a single field, so
bad values were accepted and failed later — after the database had been migrated —
or produced a CA that expired the moment it was created. Now refused: an empty
`common-name`, an empty `password`, a `key-size` below 2048, or a non-positive
`validity`.

`key-size` must also be at least as strong as the strongest `min-rsa-bits` among
the issuance policies bound to that authority. A CA weaker than the certificates
it signs is a contradiction the server no longer accepts.

### Remove explicit zeros

A `0` written deliberately used to mean "no limit" in places where it silently
disabled a protection. It is now refused, and you get the default by omitting the
key instead.

| Section | Keys |
|---|---|
| `server` | `read-header-timeout`, `read-timeout`, `write-timeout`, `idle-timeout`, `shutdown-timeout`, `max-body-bytes` |
| `rate-limiting` | any quota under a section left `enabled: true` |
| `renewal-info` | `window-width`, `retry-after` |

`renewal-info.lifetime-fraction` must additionally sit strictly between 0 and 1.
Out-of-range values used to be clamped to two thirds without a word.

The `server` timeouts are worth a special look: before 0.9.4 their defaults were
computed into a copy that was then discarded, so a deployment that never set them
ran with **no deadlines at all**. Setting them correctly now is not a regression,
it is the first time the setting takes effect.

### Fix values that were never validated

| Key | Now required to be |
|---|---|
| `logs.output` | `stderr`, `stdout` or `file` — and `file` requires `logs.file` |
| `license.proxy-url` | a parseable `http`/`https` URL with a host |
| `license.timeout` | non-negative |
| `database.driver` | a driver that exists |
| `authorities[].configuration.ca-name`, `.certificate-template` | free of control characters and colons, not starting with a dash |
| `authorities[].configuration.certreq-path`, `.certutil-path` | absolute, or a bare file name |

Most of these were caught eventually — at the first online licence check, or after
the working directory and node marker had already been created. They are now
caught before anything happens.

For the ADCS binaries, a bare name such as `certutil.exe` resolves from the Windows
system directory and keeps working. A path relative to the working directory
(`tools\certutil.exe`) is refused. See
[ADCS authorities](./configuration/authorities.md).

## Changes that do not stop startup

These load fine and behave differently. They are the ones worth reading twice.

### Sections you filled in partially now work

Before 0.9.4, a configuration section was parsed into an empty structure, so
writing *part* of a section set everything you did not mention to zero:

- `audit:` with only `path:` meant `enabled: false` — **the audit log was off**
- `rate-limiting:` with only `whitelist:` meant every quota was zero — **every
  limiter was off**
- `database:` omitted entirely meant a nil configuration, which failed a cold start

Defaults are now applied first and your values written over them. If you were
affected, the upgrade turns these protections **back on**, and that is a change in
behaviour on your deployment even though you edited nothing. Check whether your
audit volume and your rate limits are what you intended.

### Rate limit ceilings see more traffic

The per-IP ceiling now applies to every endpoint rather than four of them, so its
defaults were raised to match: `requests-per-minute` from 200 to 1200, `burst` from
20 to 100. **If you tuned these values down, revisit them** — they now meter a much
larger population of requests, and a single 3-name certificate costs at least 18.

`account-creation` moves from 5/hour burst 2 to 10/hour burst 10.

### Log and audit files became naming bases

With rotation enabled, `logs.file` and `audit.path` name a *series*, not a file.
Segments are written beside them as `<name>.<UTC timestamp>Z.<discriminant>.<ext>`
and are never renamed.

Both keys were replaced in 0.9.6 by `logs.dir` and `audit.dir`, which name the
containing directory — see [Moving to 0.9.6](#moving-from-095-to-096). The segment naming
is unchanged.

Two consequences:

- **Point log collectors at the containing folder with a `*.log` pattern**, not at
  the path in `file`. Existing `logrotate` rules on `logs.file` become inert.
- **Remove any `logrotate` rule targeting `audit.path`.** External rotation of the
  audit file is no longer supported at all: a third party renaming or truncating it
  breaks the tamper-evident chain, and the server cannot tell that apart from
  tampering. Earlier documentation recommended `copytruncate` here; that
  recommendation was wrong and is withdrawn.

While you are editing these two keys, write them as **absolute paths**. A relative
one resolves against the process working directory, not against `workdir` — this
page's predecessor claimed otherwise. See
[Configuration overview](./configuration/overview.md) for what that costs on a Windows
service.

`logs.rotate.max-backups` also changed default from `0` to `5`. At `0` — the old
default — enabling rotation discarded history at every turn.

### Your ADCS connector may have changed underneath you

From 0.9.2, `type: adcs` means the **native** connector: in-process COM, no
`certreq.exe`, no child process. Configurations naming `adcs` were switched over
without a word at upgrade time.

If you need the old behaviour — an EDR policy that only trusts the signed Microsoft
binaries, for instance — say so explicitly:

```yaml
authorities:
  - name: corp-ca
    type: adcs-cli      # was the meaning of `adcs` before 0.9.2
```

`adcs-native` is available as an explicit spelling of the new default. See
[Antivirus and EDR](./administration/antivirus-edr.md) for which one suits your host.

In the same release, `default-timeout` started being honoured. A bug meant it was
overwritten with 30 seconds whenever `cert-util-timeout` was unset, which was the
normal case; requests that used to be cut off at 30 seconds now run to the
configured value, or to the 4-minute default.

## Moving to 0.9.5

Everything above still applies — 0.9.5 adds no new keys and removes none. What it
changes is the *name*, and where paths are allowed to point.

### You can still go back

The symmetry noted at the top of this page stops at 0.9.4. **A configuration
fixed for 0.9.5 still loads on 0.9.4**, provided you wrote absolute paths — which
is what the startup message hands you, ready to paste. Only `%CONFIGDIR%` closes
the door, and it appears solely in configurations generated by `hortval init`,
that is on fresh installs, which have nothing to roll back to. No schema
migration ships in this release either.

Worth knowing before you upgrade, not after: the moment you want a rollback is
rarely the moment you want to discover whether one is possible.

### The command is `hortval`

Update every invocation: the `ExecStart=` of a systemd unit, the `binPath=` of a
Windows service, your runbooks, your monitoring. Your `config.yml` keeps its name
and every key it has.

### Every path must be absolute or anchored

A relative path is now refused at startup and by `validate`, in all eight settings
that name one: `workdir`, `database.path`, `audit.path`, `logs.file`,
`local-pki-cache-dir`, `letsencrypt.cache-dir`, and a bundle's `local-cert-file` /
`local-key-file`.

Write an absolute path, or anchor it: `%WORKDIR%` in any of them except `workdir`
itself, which takes `%CONFIGDIR%` — the directory holding the configuration file.

```yaml
workdir: "%CONFIGDIR%/workdir"
database:
  path: "%WORKDIR%/db.sqlite"
```

From 0.9.6 the key is `database.dir`: see
[Three keys name a directory, not a file](#three-keys-name-a-directory-not-a-file).

The refusal names the setting, and when a live installation sits where the value
resolved, it prints the exact line to write.

This one catches more deployments than it looks. A configuration generated by the
0.9.4 wizard has `workdir: ./workdir`, and the shipped examples used `.workdir` —
the documented onboarding path produced exactly the file that now fails.

### `workdir` is required, and there is no default

Set it to an absolute path. A configuration that omits it does not start.

```yaml
workdir: 'C:\ProgramData\hortval'     # or /var/lib/hortval
```

The reason is the same one behind the rule above: this key decides where the
database, the node identity, the audit log and the CA key live, and that is not
something the binary should pick for you. It was the only path setting still
allowed to be guessed.

**The refusal tells you where your data is.** Until v2, startup looks at the
locations previous releases used — including the pre-rename `certeasy` ones —
and names any installation it finds, with the exact line to paste. If both hold
one, it says so and lets you choose. Nothing is moved for you.

An installation is recognised by its `server_id` marker. A directory holding
only a `logs/` folder is not one: a service that started once and failed leaves
exactly that.

### Configuration is no longer looked for in the current directory

It never should have been: running a command from any directory a less privileged
account could write to loaded *that* account's configuration, and the configuration
selects the database, the working directory, the audit destination and the outbound
proxy. Two candidate files is now a startup error too, rather than a silent
first-wins.

**Pass `-f <path>`** and neither concerns you. The `certeasy` configuration
directories are still read, with a warning, until v2.

### Per-service log levels: two names changed, and an unknown one now stops startup

If you set `logs.services`, check it. Two services were renamed, dropping the
product name they carried:

| Before | Now |
|---|---|
| `Certeasy-acme-server` | `acme-server` |
| `cert-easy-main` | `main` |

**There is no alias.** A configuration carrying an old name is refused at startup
and by `validate`, and the message lists the accepted names.

That refusal is the point. Until 0.9.5 an unrecognised key was **silently
ignored** — the level you asked for quietly fell back to the global default, and
the only symptom was logs quieter than you expected, at the moment you were
trying to diagnose something. A key that never applies is worse than a missing
one, because nothing distinguishes it from a working setting.

The examples on [Logging](./administration/logging.md) used the old name, so a
configuration copied from that page will not start. One edit, once.

### Two more, easy to miss

- **Allow egress to `api.hortval.com`.** The licensing backend moved. If your
  egress is filtered by hostname, an upgrade without this slides the deployment
  into its degraded licence states.
- **A `letsencrypt` bundle now always serves ECDSA P-256.** Before, the first
  client to connect decided the key type for everyone. If a client of yours needs
  RSA, use `mode: pki` or `mode: files`, where `key.type` is yours to set.

## What changed in which release

| | 0.9.1 → 0.9.2 | 0.9.2 → 0.9.3 | 0.9.3 → 0.9.4 | 0.9.4 → 0.9.5 | 0.9.5 → 0.9.6 |
|---|---|---|---|---|---|
| Keys removed | — | — | `audit.rotate.max-backups` | — | `database.path`, `audit.path`, `logs.file` (each replaced by a `dir` key) |
| Values now refused | zone `protocol` | — | 11 groups, see above | every relative path, unknown `logs.services` keys | `workdir` equal to the configuration's directory, `database.dsn` for SQLite, a `max-san` above a per-account limit |
| Behaviour changed | `adcs` connector, `default-timeout` | — | partial sections, rate limits, rotation | command name, `workdir` now required, config lookup, licence host, Let's Encrypt key type | runs as a Windows service, SQLite database in a directory, signed audit trail, per-account rate-limit defaults, 24-hour orders |
| Keys added | — | 7, all optional | 5, all optional | — | `state-dir`, the `service:` and `installer:` sections, among others — all optional |

**0.9.2 → 0.9.3 requires no configuration change.** It only added optional keys:
`disable-ca-revocation`, the certificate manager's `key` block, and a fake
authority's `certificate-validity`.

The one break in 0.9.2 is `dns-validation-profiles[].zones[].protocol`: a value
other than `udp`, `tcp` or empty was parsed and then ignored, and is now refused.
Note also that `tcp` came to mean TCP with **no UDP fallback**, where before the
setting did nothing at all.

## Replacing an installed binary

`hortval install` refuses to replace an installed binary with a different one,
and touches nothing:

```
install: C:\ProgramData\hortval\workdir holds a complete installation and you are running dev, the last completed installation recorded dev.
Replacing an installed product needs an update procedure, and there is none yet. Nothing has been touched.
```

To put another binary in place, keeping the configuration, the data and the
licence, run from the **new** binary, in an elevated console:

```powershell
.\hortval.exe uninstall --binary
.\hortval.exe install -f C:\ProgramData\hortval\config.yml
```

The first stops the server, letting the work in flight finish, then removes the
services and the installed binary:

```
removed       : services         stopped hortval and hortval-ctrl, allowing 45s to drain, then deleted them
removed       : binary           removed C:\Program Files\Hortval\hortval.exe
removed       : bin-dir          removed C:\Program Files\Hortval and its install record
```

The second copies the new binary and registers the services again on the same
data. The installation key, the licence and a cold-start window are kept:

```
done          : binary           copied this binary to C:\Program Files\Hortval\hortval.exe
ok            : config           C:\ProgramData\hortval\config.yml already holds the same bytes
done          : services         registered hortval and hortval-ctrl as LAB\gmsa-t0core$
...
installation  : INST-NT8TYB-MVRGN1-FR9R37-CKXTCA-PBNBZW
cold-start    : nothing to apply: a cold-start window is already open
```

The service is not started: run `start`. A service account with a password asks
for it again; a gMSA does not. If the new binary carries a schema change, the
start applies it as described in [After the upgrade](#after-the-upgrade).

## After the upgrade

Hortval applies additive database migrations on its own at startup and refuses
anything that a rollback could not undo, naming what is pending. Nothing in the
0.9.1 → 0.9.6 range is affected — every migration shipped so far is additive — but
the contract, the exit codes and the `noddl` workflow are described in
[Migrations](./administration/migrations.md).

For the full narrative of each release, see the [Changelog](./changelog/index.md).
