---
sidebar_position: 1
title: "Changelog of Every Release Since Certeasy 0.9.0"
sidebar_label: "Changelog"
description: "Every Hortval release, and the Certeasy releases before it: what each one adds, fixes and breaks, and what to do when you upgrade."
---

# Changelog

## v0.9.6 - 2026-12-02

*Installs as a Windows service, checks every certificate before it is delivered,
and signs its audit trail.*

### Highlights

- **An installer.** `hortval install` puts the binary, the configuration, the
  data and its rights, and the two Windows services in place, under a dedicated
  service account; `hortval uninstall` takes them away. See
  [Installer and Windows service](#installer-and-windows-service).
- **Every certificate the CA returns is checked before it is delivered.** One
  that fails is revoked and its authority blocked. `hortval adcs check` reads the
  template as the service account sees it. See [What the CA returns](#what-the-ca-returns).
- **A signed audit trail**, verified from the files alone with the fingerprint of
  its key. See [Audit trail](#audit-trail).
- **PostgreSQL and SQL Server connections are checked for their encryption**, and
  the password leaves the configuration. See [Databases](#databases).
- **One ACME account for a whole fleet**, one issuance policy for ECDSA and RSA
  clients, and validation timeouts you set. See [ACME](#acme).
- **`hortval diag`** says why a service does not start, as the service account
  sees the machine.

### What this release gives you

#### Installer and Windows service

- **`hortval install` puts the whole installation in place**, from an elevated
  console: the binary, the configuration, the data tree with its access lists,
  the two Windows services, and the licence or cold-start window you chose.
  Hortval runs under a dedicated service account, a gMSA if you choose, not
  LocalSystem. Every step checks what is already in place before it acts, so
  running `install` again puts the rights back without touching what is correct.
  See [Installation](../getting-started/installation.md).

  `hortval uninstall` undoes it. With no flag it deletes the two services and
  keeps the data, the configuration, the binary and the rights; the report lists
  what is left and the command that would take it. See
  [`hortval uninstall`](../administration/uninstall.md).

- **The commands that read or change an installation run as its service
  account.** With `service.account` declared, the console hands the command to
  the control service, which runs it under that account and stops; the output and
  the exit code come back to your console. Exit `69` means the hand-over failed,
  `72` that this binary is not the one the service runs. Three groups, given by
  SID, say who may do what: `service.operators` run Hortval's commands,
  `service.admins` also replace the binary, `service.auditors` read the evidence.
  See [Commands run as the service account](../configuration/service.md#commands-run-as-the-service-account).

- **Hortval runs as a Windows service.** It answers the Service Control Manager,
  reports progress while it starts, drains on stop, and asks for the
  `PRESHUTDOWN` phase so a machine restart does not cut the drain short. The
  drain budget it announces is the one you configured in
  `workers.drain-timeout`.

  A failed start says why. Followed by `hortval start`, the refusal is that
  command's exit code. Without a console following it, as at a machine restart,
  `sc query` shows `WIN32_EXIT_CODE 1066` with the code in `SERVICE_EXIT_CODE`.

  The `service:` section, the account it runs as and the group you can allow to
  start it: [Windows services](../configuration/service.md).

- **`hortval service preshutdown`** reads, and sets, the window Windows grants a
  service at machine shutdown. The default for a service nobody configured is ten
  seconds — shorter than the drain most installations want, and nothing reports
  the truncation. `hortval install` sets it from the configuration, and
  `--set` realigns it after a timeout changes: see
  [The machine shutdown window](../administration/shutdown.md#the-machine-shutdown-window).

- **`hortval diag` checks what a start needs** — the directories, the identity,
  the database, the configuration's rules, the CA and the template — for you
  and for the service account, and changes nothing. The same checks run at every
  start of the service. See [diag](../administration/diag.md).

- **`service.adcs-preflight` says when `certutil.exe` may run**: at every start
  (`boot`, the default), only when you ask (`on-demand`), or `never`. See
  [When certutil may run](../configuration/service.md#adcs-preflight-when-certutil-may-run).

- **`hortval uninstall --rights --account <account>`** removes the right to log on
  as a service from the account you name, and needs no configuration. See
  [The right to log on as a service](../administration/uninstall.md#the-right-to-log-on-as-a-service).

- **A second node is declared before it serves.** On a passive node, the start
  is refused until `hortval node join` has run on it; a machine renamed, migrated
  or moved to another domain is declared with `hortval node rename`. See
  [Node identity](../administration/deployment-topology.md#node-identity).

- **Under the service manager, the log goes to a file, and warnings to the Windows
  event log.** `stderr` and `stdout`, the default, resolve to the log file in
  `logs.dir` (`%CONFIGDIR%/logs`): the SCM attaches no console, so a write to
  stderr fails without anyone seeing it. On Windows, whenever the log goes to a
  file, its warnings and errors are also copied to the event log, source
  `Hortval`; the new key `logs.eventlog-level` sets that copy to `warn`, `error` or
  `off`. Nothing is redirected under NSSM, a scheduled task or a redirected
  `.bat`, where stderr is a real pipe somebody arranged. Lines written before the
  configuration is read still go to the event log. See
  [Where logs go](../administration/logging.md#where-logs-go).

- **The log file rotates by default, and nothing is deleted.** A new segment starts
  at 100 MB (`logs.rotate.max-size-mb`) and when the UTC day changes (new key
  `logs.rotate.daily`); `logs.rotate.max-backups` defaults to `-1`, which deletes
  no segment. Segments are named `hortval.<UTC time>Z.ms<nnn>.log`; a single
  `hortval.log` is written only with `max-size-mb: 0`. Set `max-backups` to bound
  disk usage. See [Rotation](../administration/logging.md#rotation).

- **`logs.format` decides from the destination when you leave it empty**: text on
  the event log, json everywhere else. A value you write is honoured everywhere.
  See [Logging](../administration/logging.md).

#### What the CA returns

- **Every certificate the CA returns is checked before it is delivered**: the
  key it certifies, its names, its usages, whether it is a CA certificate, its
  signature, whether it authenticates as a directory account, its issuance
  policies and its critical extensions. A certificate that fails is not
  delivered: it is revoked at the CA, and its authority is blocked until you
  unlock it. In `pki` mode, Hortval's own HTTPS certificate goes through the same
  check. See [What the authority returns](../configuration/authorities.md#what-the-authority-returns).

- **`hortval authority`** shows the state of each authority and the certificates
  refused under it, revokes those certificates, unlocks an authority, and asks
  the CA for a test certificate with `issue`. `hortval adcs check --issue` runs
  the same test after its checks. See [Refused certificates and blocked
  authorities](../administration/authority.md).

- **`hortval adcs check` reads the template's usages and issuance policies.** A
  template that grants more than the authority issues is reported as `[!!]`, and
  one that needs a CA manager's approval as `[WARN]`. See
  [Preflight your setup](../configuration/adcs.md#preflight-your-setup-hortval-adcs-check).

- **`hortval adcs check` answers as the service account**, and checks that it may
  enroll on the certificate template, groups expanded the way the CA expands
  them. A template it may not enroll on is a `[FAIL]`, exit `1`. `--operator`
  probes as you. `hortval install` runs the same check. See
  [Enrollment rights](../configuration/adcs.md#enrollment-rights).

- **Hortval serves ECDSA and RSA clients from one issuance policy.** An authority
  can now declare the key its own template signs, so two pinned templates no
  longer need a policy each with the DNS scope copied into both:
  [Serving both EC and RSA clients](../configuration/adcs.md#serving-both-ec-and-rsa-clients).

  Existing configurations keep working unchanged.

- **`acme.account-key` sets which keys an ACME account may use.** A list of key
  types and a minimum RSA size. Left out, it accepts what Hortval already accepted,
  so no client is refused. A narrower setting applies to existing accounts too, and
  `hortval status` counts the accounts it would refuse before you restart. The
  first start of 0.9.6 records the key type of existing accounts, by itself. See
  [ACME account keys](../configuration/acme.md#acme-account-keys).

#### Audit trail

- **Every audit line is signed**, and a trail can be checked without the
  database: `hortval audit verify -dir <directory> -trust <fingerprint>`.
  `hortval audit keys` prints the fingerprint in use. The key rotates on its own
  within a month, and each rotation means handing the new fingerprint over. See
  [The signing key](../administration/audit.md#the-signing-key).

#### Databases

- **The connection to PostgreSQL and SQL Server is checked for what it protects.**
  `hortval database check` asks the server which encryption it offers, compares it
  with `dsn`, names a setting that will fail or is weaker than the server allows,
  then connects and tries to create a table, in a transaction it rolls back.
  `hortval install` runs the same check as the service account before it writes to
  the database. `hortval init` probes the server before asking for credentials and
  writes the level it measured. See [PostgreSQL TLS](../configuration/database-tls-postgresql.md)
  and [SQL Server TLS](../configuration/database-tls-sqlserver.md).

- **The PostgreSQL and SQL Server password is kept out of `database.dsn`.**
  `hortval install` asks for it and writes it to `database-password.yml`, or reads it
  with `--secrets-stdin` for an unattended install. `dsn` states its encryption with
  `sslmode` (PostgreSQL) or `encrypt` (SQL Server); PostgreSQL names one schema with
  `search_path`, SQL Server a database other than `master`. See
  [Database](../configuration/database.md#database-password).

- **Every start names the database schema it writes to**:
  `Database schema in use  schema=…`. Two instances sharing a schema share their
  data, so give each installation its own. See [Schema](../configuration/database.md#schema).

- **One schema migration, additive**: it stores the part of an error the client
  is shown on orders, authorizations and challenges, and indexes the
  pending-authorization quota per account. A restart applies it. With
  `database.noddl: true`, `hortval database migrate --sql` writes the script for your DBA
  before the upgrade: [Migrations](../administration/migrations.md).

- **Supported database versions**: PostgreSQL 14 to 19, SQL Server 2017 to 2025.
  SQL Server 2017 only with a certificate configured on the instance: the one it
  generates for itself is refused.

#### ACME

- **One ACME account can serve a whole fleet**, such as cert-manager on a
  Kubernetes cluster. The per-account defaults of `rate-limiting` are raised:

  | key | before | now |
  |---|---|---|
  | `order-creation.orders-per-account-per-hour` | 20 | 100 |
  | `order-creation.order-burst` | 5 | 20 |
  | `order-creation.san-budget-per-account-per-hour` | 100 | 300 |
  | `pending-authorizations.max` | 30 | 300 |

  A configuration that sets these keys keeps its values.

- **An identical `newOrder` receives the pending order** of the same account
  instead of a new one, when that order has at least one hour left and all its
  authorizations are still pending. It consumes no order token, no name budget
  and no pending-authorization quota, and the audit trail records `order.reuse`:
  [Order reuse](../configuration/rate-limiting.md#order-reuse).

- **Validation timeouts are yours to set**, in the new
  [`acme`](../configuration/acme.md) section, and they follow one shape: you set what
  **one** attempt at **one** thing may spend, and a separate key caps the whole.
  `dns-query-timeout` is one query to one server, `dns-resolve-timeout` caps a whole
  lookup; `http-requests-timeout` and `alpn-handshake-timeout` bound one address,
  `probe-timeout` caps the probe phase of one attempt. Nothing divides a budget, so
  adding a second DNS server to a zone doubles the room for resolution instead of
  halving each query, and declaring a fourth address does not shorten the probes of
  the first three.

- **How many addresses one attempt probes is yours to set**, with
  [`acme.probe-max-addresses`](../configuration/acme.md#how-addresses-are-probed),
  and **how far a redirect may go**, with `acme.http-redirect-max-hops` and
  `acme.http-redirect-ports`, where an entry is a port, an inclusive range such as
  `8000-9000`, or simply `http` and `https`. And **whether a redirect to another host
  may be validated on that host's own addresses**, with
  `acme.http-redirect-allow-other-address` — off by default, because off means a redirect
  can never make Hortval contact a machine it would not already have contacted. The defaults — 32 addresses, 5 hops, port 443 — suit a normal
  deployment; the ports are the one to look at if your internal targets answer
  elsewhere. Port 80 is not a setting: §8.3 fixes the first request of a challenge
  there, and a redirect back to it is always allowed.

- **How deep an alias chain may go is yours to set**, with
  [`acme.cname-max-hops`](../configuration/acme.md#aliases-and-cname-chains). A
  challenge name is often a CNAME to an edge host, which may itself be a CNAME —
  the number says how many of those links resolution follows, and it defaults to
  the 5 that was fixed before. A CNAME loop is now reported as a loop, with the
  chain it walked, instead of being reported as an address your `resolved-ip-policy`
  had refused.

- **A client can deactivate an authorization** (RFC 8555 §7.5.2). Its order, if
  still `pending` or `ready`, becomes `invalid`; the audit trail records
  `authorization.deactivate`. Caddy does this for an order it abandons.

- **The terms of service are yours to set.** `acme.terms-of-service` names the
  URL of your certificate policy: it is announced in the directory, and an
  account request that does not agree to it is refused. Left empty, the default,
  no agreement is asked. See [ACME](../configuration/acme.md).

#### Operating it

- **Every command's help was rewritten for whoever runs the product.** Each one
  now states what it CHANGES — or that it changes nothing — whether it is safe
  to run again, and what is left behind if it stops partway. Design rationale,
  internal references and ticket numbers are gone from all of them.

  `hortval -hh` opens with **the words this product uses** — the resident, the
  control service, a zone, a corridor, the marker, a window — each explained
  once, in one place. Several commands were readable only if you already knew
  those words.

  Two corrections worth naming, because they may change what you do:
  `hortval service credentials` now says plainly that it does NOT change the
  account's password, only what the services are told it is — change it in your
  directory first. And `hortval install` and `hortval uninstall` no longer claim
  that elevation is always required: it is needed to register the services, so a
  configuration that declares no service account does not need an elevated
  console.

- **In `files` mode, each reload of the server certificate is written to the
  log**, and a certificate and key pair that cannot be used is reported once for
  each change. See [TLS certificate manager](../configuration/tls.md).

### Fixes

- **A request with a bad signature was refused with a type RFC 8555 does not
  define.** Every JWS refusal was `400 badJWS`. A signature that does not verify,
  or a malformed JWS, is now `400 malformed`, with the cause in the detail; a
  signature algorithm the server does not verify is `400 badSignatureAlgorithm`,
  with the `algorithms` it accepts; an account the server cannot read is
  `500 serverInternal`, to be retried. lego, certbot and acme.sh are unaffected.

- **An `http-01` challenge answered with a redirect to `https` could never be
  validated.** The probe spoke only port 80 and followed at most one hop, on the same
  host — so `return 301 https://$host$request_uri`, which most guides and control
  panels produce, made the challenge impossible on an installation nothing else was
  wrong with, and no number of retries changed it.

  Redirects are now followed, in both directions, up to
  `acme.http-redirect-max-hops`. A redirect that **drops** the challenge path has it
  put back on the target, so the form written without `$request_uri` works too; one
  that keeps the token is followed unchanged, so a dedicated ACME responder still
  works. The address being validated is the only one contacted, whatever name the
  redirect gives. See [Redirects](../configuration/acme.md#redirects).

- **A cluster whose first nodes were silent was never validated at all.** An attempt
  probed addresses until its budget ran out, and a node that accepts the connection
  and then says nothing consumed the whole of it — so an attempt reached two
  addresses, and the same two every time, the DNS order being stable. The node
  holding the token was never reached, however often the client retried.

  Each address now has its own budget, an attempt is capped in time and in number of
  addresses, and what it has probed is remembered: the next attempt continues with
  the addresses tried least. A name with 40 addresses is covered in two attempts.
  See [How addresses are probed](../configuration/acme.md#how-addresses-are-probed).

- **The probe timeouts you set could only be lowered, never raised.**
  `http-requests-timeout` and `alpn-handshake-timeout` bounded the whole validation,
  but each individual probe also
  carried fixed internal limits — five seconds to connect, five to wait for
  response headers. Against a loaded farm that needed longer, raising the
  configured value changed nothing and no message said why. The probes now have no
  deadline of their own: the value you set is the only one that applies.

- **A cluster declared on a single record could only ever renew its first node.**
  Where a name resolved to several addresses, validation probed one of them — the
  one the DNS server happened to list first — and gave up if the challenge was not
  there. On a farm the ACME client places its token on one node, so whether the
  certificate was issued depended on the order the DNS server returned, and that
  order rotates. Every resolved address is now probed until one answers
  correctly, several at a time, and an attempt that cannot reach them all records how
  far it got so the next one continues from there.

- **A DNS server reachable over only one address family stopped all validation.**
  When `dns-server` names a host rather than an address, and that host resolves to
  both an IPv4 and an IPv6 address, the query used to go out over whichever family
  the operating system preferred. A broken route on that family produced no error
  to fall back on — only a read timeout, repeated until the attempt budget ran out
  — so nothing was issued, and the message never mentioned the family or the
  address. Both families are now tried at once, and the message names the one that
  stayed silent.

- **A target that accepted a TLS connection and then stayed silent could stop
  issuance for everyone.** In `tls-alpn-01`, the handshake had no deadline: a host
  that completed the TCP connection and never spoke TLS held a worker
  indefinitely, and enough of them left the queue with no worker free. Nothing was
  logged. The handshake is now bounded by the validation budget.

- **A DNS server that stops answering is reported.** A server reachable over one
  family only, or a query that fails while another family answers, now produces a
  warning naming the server — the information needed to take it out of rotation. A
  name that simply does not exist is not a warning: it is reported on the
  challenge, where the client reads it.

- **An order of more than 30 names was refused every time** with the default
  limits, although the default issuance policy accepts 100. The defaults now
  admit three orders of 100 names.

- **A client that failed before answering its challenge piled up pending
  orders**, one per run — certbot on a timer while port 80 is taken. Each kept
  its authorizations on the account's quota. The identical order is now handed
  back.

- **A failed challenge ends its authorization and its order at once.** The first
  attempted challenge that fails makes the authorization `invalid`, whatever its
  other challenges, and the order with it (RFC 8555 §7.1.6). A client that tried
  TLS-ALPN-01 and failed waited for the order to expire before trying again; it
  now sees the failure and can retry with another challenge. The authorizations
  of a failed order no longer count against `pending-authorizations.max`.

- **An order larger than a per-account limit on its own** is refused with
  `400 malformed` ("split it into smaller orders"), not with a `429` that invited
  the client to retry.

- **An account request without agreement to the terms was refused with a type
  that does not exist** (`termsOfServiceRequired`). It is now
  `userActionRequired` (RFC 8555 §7.3.3), with the terms in `instance` and a
  detail that says which option of the client accepts them.

- **An account the server does not know answered `400 badJWS`.** It now answers
  `400 accountDoesNotExist` (RFC 8555 §7.3), which is what a client acts on: after
  a reinstallation, Caddy registers a new account by itself; certbot, lego and
  acme.sh need the gesture on their page.

- **`finalize` on an order that is not `ready` answers `403 orderNotReady`** in
  every case (RFC 8555 §7.4). An order that was `processing`, `valid` or
  `invalid` answered `200`.

- **`server.max-body-bytes` had no effect.** It now applies to every request,
  and a request larger than the limit is refused with `413` (`malformed`).

- **`license force-grace` no longer offers a window on a licence the licensing
  service has withdrawn.** Its help promised one, but the command refused such a
  licence and the start ignored the window. A withdrawn licence is replaced with
  `hortval license refresh`.

- **A graceful stop on SQLite took five seconds and lost its last writes**: the
  final audit checkpoint, and the result of the jobs still running, which then
  ran again at the next start. The stop is now immediate, and those writes are
  kept.

- **A malformed DNS answer, or what a client's target sent back, could stop the
  server**, and the same input could stop it again after the restart. The
  lookup or the probe that met it now fails on its own, and the server goes on.

- **SQL Server: a connection whose transaction was cancelled went back to the
  pool** before its `ROLLBACK` was acknowledged, and the next request could run
  on it. Such a connection is now discarded.

### Security

- **The Go toolchain moves from 1.26.9 to 1.26.11.** It carries two
  standard-library advisories. `GO-2026-6809` adds a refusal list to
  certificate verification, so a known-compromised intermediate no longer
  verifies; Hortval verifies certificates on its outbound HTTPS, the licence
  backend among them. `GO-2026-6859` concerns the HTTP server and is not
  reachable from Hortval's code; it is taken all the same.

- **Six dependencies updated, and each was reviewed before it was taken**:
  `golang.org/x/net` v0.62.0, `golang.org/x/crypto` v0.58.0, `golang.org/x/sys`
  v0.50.0, `golang.org/x/text` v0.44.0, `golang.org/x/sync` v0.25.0,
  `github.com/miekg/dns` v1.1.73. The review
  reads the code diff rather than the release notes, checks the repository each
  version was published from, and verifies that no new supplier entered the
  binary — it carries the same set of modules as before, with only those six
  versions moved. The SBOM shipped beside each artefact states that set.

### Breaking changes

**Hortval now installs and runs as a Windows service.** An installation run from
a folder moves to the service once, keeping its data, its ACME accounts and its
licence: follow
[Upgrading → From a folder to the service, step by step](../upgrading.md#from-a-folder-to-the-service-step-by-step).
The configuration changes below are part of that procedure, and
`hortval validate -f <config>` names each one. If nothing at your site scripts
Hortval, the last group does not concern you.

#### In your configuration

- **`workdir` may not be the directory holding the configuration.** Put it
  below: `workdir: "%CONFIGDIR%/workdir"`, which is what `hortval init` writes.
- **`database.path`, `audit.path` and `logs.file` become `database.dir`,
  `audit.dir` and `logs.dir`**, each naming the directory that holds the files.
  The audit trail and the application log now default to `%CONFIGDIR%/audit` and
  `%CONFIGDIR%/logs`. Nothing is moved for you.
- **`database.dsn` is refused for SQLite.** Use `database.dir`.
- **An issuance policy's `max-san` may not exceed the per-account limits.** A
  configuration copied from the full example of earlier releases (`max-san: 50`
  with `pending-authorizations.max: 30`) is affected. Raise the limit the message
  names, or remove the `rate-limiting` keys you did not mean to set: the new
  defaults fit any `max-san` up to 300.
- **Three settings few configurations carry are refused**: a DNS profile whose
  `mode` is not `local`, or with `authoritative: true` and no `dns-server`; Any
  Purpose or Certificate Request Agent in an EKU list; `server.max-body-bytes`
  below `524288`.

#### Beyond the configuration

- **An existing SQLite database moves into its directory**, or the server does
  not start; `hortval validate` does not see it. See
  [Move the SQLite database into its new directory](../upgrading.md#move-the-sqlite-database-into-its-new-directory).
- **A certificate whose usages are not exactly those of its authority is
  refused**, and the authority is blocked. By default an authority issues Server
  Authentication alone, so a template that adds Client Authentication stops
  issuance. Run `hortval adcs check` after installing: see
  [The template's usages must be those the authority issues](../upgrading.md#the-templates-usages-must-be-those-the-authority-issues).
- **The 0.9.5 audit trail is not checked by this release**, which signs every
  line. Keep the old trail as an archive, with the 0.9.5 binary to verify it.
- **An order and its authorizations live 24 hours, not 7 days.** Where the
  DNS-01 record is placed by hand, the client must answer within that time.
- **`hortval uninstall --all` keeps the right to log on as a service**, which
  other services may use. `hortval uninstall --rights` removes it.

#### Only if you scripted Hortval

- **Exit codes follow one table.** Every command returns `0` when it did what
  was asked, `1` when it refused before acting, `2` for a bad invocation, `3`
  when it refused and a flag overrides the refusal (a preview without
  `--confirm` included), and `4` when a step acted and a later one stopped.
  `5`–`7` and `69`–`72` mean what each command's help says. The `Exit codes:`
  block of `hortval <command> -h` is authoritative. A script that treats any
  non-zero exit as a failure keeps working.

  <details>
  <summary>The exit codes that changed</summary>

  | situation | was | now |
  |---|---|---|
  | `hortval validate` refuses the configuration, or cannot find or read it | `2` | `1` |
  | `hortval database migrate` stopped partway; running it again finishes | `1` | `4` |
  | `hortval backup create --allow-incomplete` produced a backup whose integrity check failed | `2` | `7` |
  | `hortval cold-start extend` or `hortval license force-grace` without `--confirm`: a preview, nothing written | `0` | `3` |
  | `hortval init -o <file>` where the file already exists | `1` | `3` |
  | `hortval license install` / `refresh`: the licence verifies, but its entitlements do not fit the configuration | `1` | `3` |
  | `hortval service eventlog`: the event log source is not registered | `1` | `6` |
  | a Windows-only command naming a service it cannot open, or run on a host with no service manager | `2` | `1` |

  </details>

- **`hortval migrate` is now `hortval database migrate`**, with the same flags
  and exit codes. `hortval migrate` answers `unknown command`, exit `2`.
- **A command is required.** `hortval` on its own, or `hortval -f config.yml`,
  no longer starts the server: it prints the short help and exits `2`. Start it
  with `hortval serve -f <config>`, as the registered services do.
- **An argument a command does not take is refused**, with exit `2`.
  `hortval serve config.yml` answers *did you mean `-f config.yml` ?*
- **`hortval -h` lists the commands; `hortval -hh` prints everything.** A script
  reading the full top-level help should call `-hh`.
- **`boot.log` is no longer written.** Read the configured log, or the Windows
  event log when Hortval runs as a service.
- **Audit lines changed format.** `schema` is `"2"`, `mac` became `sig`,
  `prev_mac` became `prev`, and each line carries `server_id`. A parser reading
  the old fields must read the new ones.
- **The audit trail is cut into 50 MB segments by default**
  (`audit.rotate.max-size-mb` was `0`). A collector watching the file
  `audit.log` should watch its directory: closed segments sit beside it.

## v0.9.5.1 - 2026-10-09

*A security patch on v0.9.5.*

It carries the Go toolchain and nothing else — no feature, no schema change, no
configuration change. Upgrading from v0.9.5 is a binary replacement and a
restart; rolling back is the same gesture in reverse.

### Security

Built with the **Go 1.26.9 toolchain**, which closes advisories in the HTTP/2 and
TLS paths of the standard library. Those are paths Hortval serves on — HTTP/2 is
negotiated on the ACME listener — and paths it calls out on, in the HTTP clients
it uses to reach an authority or to refresh a license. **Remote, unauthenticated
denial of service.** No data exposure and no authentication bypass. Details of
the underlying mechanisms are deliberately omitted while deployments upgrade.

The toolchain a binary was built with is readable from the artefact itself:
`go version hortval-v0.9.5.1-<os>-<arch>`.

### Upgrading from v0.9.5

Replace the binary and restart. The configuration, the database schema and the
installed license are untouched, so there is nothing to plan beyond the restart
itself.

## v0.9.5 - 2026-08-22

**The first Hortval release.** One idea runs through it: the server no longer
guesses where anything is. Every path it uses is one you wrote, ambiguity is
refused instead of resolved silently, and each refusal names what it wanted and
prints the exact line to paste.

If you are coming from Certeasy v0.9.4 and you pass `-f` with absolute paths,
your configuration needs nothing — jump to
[Upgrading](#upgrading-from-v094--what-changes-for-an-existing-configuration)
for the case-by-case.

### What this release gives you

- **Hortval, under its own name.** The command, the binary and the release
  artefacts are `hortval` / `hortval-<version>-<os>-<arch>`. Every invocation
  changes with it: the `ExecStart` of a systemd unit, the `binPath=` of a Windows
  service, your runbooks and your monitoring.

  Nothing inside the ACME protocol carries the name, so **ACME clients are
  unaffected** — no account, order or certificate needs anything done to it, and
  no client configuration changes. The configuration file keeps its name and every
  one of its keys.

- **Nothing is guessed any more.** Seven lookups and settings that used to resolve
  silently now refuse, and say what to write instead. This is the release, not a
  side effect of it — see [Breaking changes](#breaking-changes) for the list and
  [Upgrading](#upgrading-from-v094--what-changes-for-an-existing-configuration)
  for what to do.

- **The Windows binary is signed with Authenticode**, timestamped so the
  signature outlives the signing certificate. Verify with
  `Get-AuthenticodeSignature`; the signer is SAFE PIC TECHNOLOGIES. Note that
  **SmartScreen still appears** — what changes is that it now names the publisher
  instead of saying "Unknown publisher". Linux and macOS binaries remain covered
  by `SHA256SUMS` for integrity only. See
  [Verifying release binaries](../security/verifying-binaries.md).

- **SQL Server integrated authentication.** Add `authenticator=winsspi` to your
  `database.dsn` and drop the credentials: Hortval connects as the Windows account
  it runs under, and no SQL password sits in `config.yml`. Windows only, and it
  needs a domain account. **Hortval reports which method it obtained at startup**
  and warns when the connection falls back to NTLM — which happens silently, and
  succeeds, when no Service Principal Name is registered on the SQL Server
  service account. See [Database](../configuration/database.md).

- **`hortval validate` now checks the filesystem**, and `--no-disk` skips it. It
  looks at what it can — does a working directory's parent exist, is an
  installation already sitting where a path resolves — because the machine you
  validate on is usually the machine that will serve. Two things it deliberately
  does not do: it never writes anything, and it never checks writability. A
  filesystem failure it cannot attribute is reported as a **warning**, not a
  verdict, because `validate` runs as the account that typed it while the server
  runs as its service account — guessing another identity's permissions produces
  confident wrong answers.

- **New `%CONFIGDIR%` token, valid in `workdir`**, expanding to the directory
  holding the configuration file. It exists because `workdir` is the one path that
  could not use `%WORKDIR%` — it *is* the working directory. `hortval init` now
  proposes `%CONFIGDIR%/workdir` instead of `./workdir`, so a generated
  configuration means the same directory wherever it is later started from.

- **A `letsencrypt` bundle now always serves an ECDSA P-256 certificate.**
  Previously the key type was decided by whichever client connected first, and
  then served to everyone: `autocert` indexes its cache by key type and holds
  both, but the certificate manager keeps one certificate per bundle, so the first
  handshake settled it for the life of the process. If a client of yours needs
  RSA, use `mode: pki` or `mode: files`, where `key.type` is yours to set.

### Not yet: running as a Windows service — this ships in v0.9.6

**v0.9.5 cannot be started by the Windows Service Control Manager.** The SCM
handshake is not implemented: `sc.exe start` fails with error 1053, and the
process is killed after about thirty seconds with its shutdown drain unfinished,
leaving `db.sqlite-wal` / `db.sqlite-shm` behind.

Run it in a console, or under a wrapper that performs the handshake on its behalf
(a scheduled task, or NSSM — neither is validated against Hortval yet). Native
service support, the Windows event log, and a `hortval diag` subcommand to prove
where the messages went are the headline of **v0.9.6**. See
[Installation → Windows service](../getting-started/installation.md#windows-service).

This is stated here rather than left to be discovered: on the platform Hortval
targets, "runs as a service" is what deployment means.

### Breaking changes

All of them are the same rule — **a value that was guessed is now demanded** —
and each refusal prints what to write. Only the last row is a rename rather than
a refusal.

| What | v0.9.4 did | v0.9.5 does |
|---|---|---|
| `workdir` absent | picked a location for you | **refuses.** Why, and the conventional value per platform: [`workdir`](../configuration/overview.md#workdir) |
| a path setting holding a relative path | resolved it against the current directory | **refuses** unless absolute or anchored with `%WORKDIR%` / `%CONFIGDIR%` |
| `config.yml` in the current directory | loaded it, ahead of everything else | **not searched at all** — the current directory of a service created by `sc.exe` is `C:\Windows\System32`, and any directory a lesser account can write to selected the database, the working directory, the audit destination and the outbound proxy |
| two candidate configuration files | loaded one, ignored the other | **refuses**, naming both |
| a configuration file that exists but cannot be read | selected it, then failed to open it | **skipped and reported**; a readable one is used with a warning |
| `%WORKDIR%` in `audit.path`, `logs.file`, `letsencrypt.cache-dir`, `local-cert-file`, `local-key-file` | taken literally — it created a directory actually *named* `%WORKDIR%` | **resolved** |
| an unrecognised name in `logs.services` | silently ignored, so the level you asked for never applied | **refuses**. `Certeasy-acme-server` → `acme-server`, `cert-easy-main` → `main` |

Two lookups also changed order without changing any outcome, since ambiguity is
now refused either way: configuration is looked for under `hortval` before
`certeasy` (the `certeasy` directories are still read, with a warning naming
both; they go away in v2), and machine-wide directories are searched before
per-user ones on every platform.

**The licensing backend moved to `api.hortval.com`.** If your egress is filtered
by hostname, allow it before upgrading — otherwise online licence checks fail and
the deployment slides into its degraded states. Offline installations are
unaffected.

### Upgrading from v0.9.4 — what changes for an existing configuration

Nothing to do if you pass `-f` and every path in your configuration is absolute.
Otherwise, find your case:

| Your v0.9.4 setup | v0.9.4 did | v0.9.5 does | What to do |
|---|---|---|---|
| `-f <path>` on the command line | loads it | same | nothing |
| No `-f`, `config.yml` in the **current directory** | loaded it | **refuses**, and lists where it looked | pass `-f`, or move the file |
| No `-f`, `config.yml` next to the binary | loaded it | same | nothing |
| No `-f`, `config.yml` in `/etc/certeasy` or `%PROGRAMDATA%\certeasy` | loaded it | loads it **and warns** | rename the directory to `hortval` before v2 |
| Two candidate files in two directories | loaded the first, ignored the other | **refuses**, names both | pass `-f`, or delete one |
| `config.yml` **and** `config.yaml` side by side | `.yml` won | **refuses**, names both | pass `-f`, or delete one |
| A config file that exists but cannot be read | was selected, then failed to open | **skipped**, and reported; another readable file is used with a warning | fix the permissions |
| `workdir: ./workdir` (or any relative path) | resolved against the working directory | **refuses**; if a live installation sits where it resolves, prints the exact line to write | use that line, or an absolute path, or `%CONFIGDIR%/…` |
| `workdir` not set, old directory holds data | `%ProgramData%\certeasy` / `/var/lib/certeasy` | **refuses**, and names the three ways out | move it, or name it with `workdir:`, or delete it if it is a leftover |
| `workdir` not set, nothing in the old directory | `%ProgramData%\certeasy` / `/var/lib/certeasy` | `%ProgramData%\hortval` / `/var/lib/hortval` | nothing |
| `workdir` set to an absolute path | resolved | same, and the rename check is skipped | nothing |
| `database.path: %WORKDIR%/db.sqlite` | resolved | same | nothing |
| `audit.path`, `logs.file`, `letsencrypt.cache-dir`, `local-cert-file`, `local-key-file` with `%WORKDIR%` | **taken literally** — created a directory actually named `%WORKDIR%` under the working directory | resolved | delete any stray `%WORKDIR%` directory once the real files are in place |
| `certreq-path` / `certutil-path` | resolved from the Windows system directory, relative refused | **unchanged** | nothing |
| `logs.services` naming a service | applied it | **refuses** an unrecognised name (they were silently ignored); `Certeasy-acme-server` → `acme-server`, `cert-easy-main` → `main` | rename the keys |

The wizard is affected too: `certeasy init` used to write `workdir: ./workdir`,
which v0.9.5 refuses. A configuration generated by v0.9.4's wizard therefore
needs its `workdir` line changed — the startup message tells you what to write.

See [Minimal configuration](../getting-started/minimal-configuration.md) for the full
search order, and [Configuration overview](../configuration/overview.md) for the
anchor tokens. If you are coming from a release older than v0.9.4, work through
[Upgrading](../upgrading.md) first — it collects everything that changed since v0.9.1.

### Rolling back to v0.9.4

**You can.** Nothing in this release prevents going back:

- A configuration fixed for v0.9.5 stays readable by v0.9.4, provided you used
  the absolute paths the startup message hands you. The `%CONFIGDIR%` token is
  new and v0.9.4 would take it literally — it only appears in configurations
  generated by `hortval init`, that is on fresh installs, which have nothing to
  roll back to.
- No schema migration ships in this release, so the database is unchanged.

Keep this in mind if you edit by hand: anchoring a path with a token that
v0.9.4 does not substitute is what would close the door. An absolute path never
does.

## v0.9.4 - 2026-08-04

We re-review the Certeasy codebase internally whenever materially more capable
code-analysis tooling becomes available. This release is the outcome of such a
review, run in July 2026 with the then-current generation of Claude and triaged
by hand. Every finding was assessed, and the ones that could affect a running
deployment are fixed here. Two breaking changes had to be introduced in the
product's configuration along the way; both are described below.

The review also recorded what was attacked and held. That part never appears in
a changelog, which is a shame, because it is what a security review is actually
for:

- **No finding permits private key compromise, customer data exfiltration, or
  remote code execution.**
- **CSR validation verifies the signature** rather than assuming proof of
  possession, and parses the request **twice** — once with the standard library,
  once with a strict hand-written ASN.1 pass — then compares the resulting SAN
  sets byte for byte, as a defence against parser differentials. Subject
  Alternative Names are restricted to `dNSName`: `otherName`/UPN, `rfc822Name`,
  URI and IP addresses are refused outright. This makes the ESC1/ESC6
  escalation vector **structurally impossible to request rather than filtered**
  — a distinction that matters on an ADCS deployment. It bounds what a client
  can ask for, not what your CA can issue; the template remains yours to
  harden. See [Certificate security model](../security/certificate-model.md).
- **JWS algorithm confusion has no landing point.** The verifier is selected on
  key type, each verifier re-reads the protected header and requires an exact
  algorithm with a matching curve, and there is **no HMAC verifier and no `none`
  verifier anywhere in the code** — so the classic "sign with HS256 using the
  public key as the secret" attack has nothing to reach.
- **No IDOR.** Every endpoint that takes an object identifier — account, order,
  finalize, authorization, challenge, certificate — compares the object's owning
  account against the authenticated one before returning anything. No handler
  fetches by identifier without that check. The single unscoped lookup in the
  codebase is reachable only on the certificate-key revocation path — which
  RFC 8555 §7.6 requires — and only after the embedded key has been matched byte
  for byte against the certificate's public key.
- **No SQL injection.** Every query is a compile-time constant with
  placeholders; there is no `LIKE` query anywhere in the repository and every
  `ORDER BY` is a literal.

A dedicated security page covering the threat model and host hardening is in
preparation.

### Security

This release resolves findings from an internal security review. Details of the
underlying mechanisms are deliberately omitted while deployments upgrade.

- **A specially crafted request could cause a denial of service** (remote,
  unauthenticated). Fixed. No data exposure and no authentication bypass.
- **Order identifiers are now canonicalised when the order is created**, and
  non-DNS identifier types are rejected explicitly. Previously an identifier was
  stored as submitted, so what was validated could differ from what was stored.
  This is a conformance fix (RFC 8555 §8.4) rather than an exploitable one:
  reaching the divergent case required write access to the DNS zone, which
  already allows obtaining the same certificate through the normal `dns-01`
  path. It is corrected because a stored value that diverges from the validated
  one is a hazard for future changes, not because it granted anything.
- **Valid requests could be rejected under normal operation.** A defect in the
  replay-protection bookkeeping refused nonces that were still valid. **Any
  deployment with two or more concurrent ACME clients was affected
  continuously**, without anyone attacking it — clients recovered by retrying as
  the protocol requires, so the symptom was extra round-trips and latency rather
  than visible failures. Single-client deployments were never affected.
- **Log and audit files are now owner-only** (`0600`, directories `0700`),
  matching the rest of the product. This matters as soon as `audit.path` points
  outside the working directory: the audit trail records account identifiers,
  source IPs, user agents and decisions. **On Windows this has no effect**:
  access there is governed by the NTFS permissions inherited from the containing
  folder — set that folder's ACL at install time. The mode bits apply on Linux
  and macOS.
- **Audit log rotation could destroy history.** A failed rotation — an antivirus
  holding the file, a full disk, a permissions problem — could discard a
  generation of history without archiving anything, and without reporting it.
  Rotation was rewritten: it now fails without touching existing files, reports
  the reason on stderr, and retries later. See *Breaking changes* for the
  consequence on file naming.
- Updated `golang.org/x/text` and `golang.org/x/crypto`.

### Rate limiting

Two changes here, and the second is new behaviour rather than a new setting.

- **The per-IP request ceiling now applies to every endpoint**, and is checked
  before any cryptographic work. Previously only four endpoints consulted it;
  the rest — including the polling a client does while waiting for validation —
  were unmetered. Because the ceiling now sees a client's full traffic, its
  defaults were raised accordingly: `requests-per-minute` from `200` to `1200`,
  `burst` from `20` to `100`. If you had tuned these values down, review them:
  issuing a single 3-name certificate costs at least 18 requests.
- **New `abuse` limiter, enabled by default.** It does not cap requests; it
  *marks* an IP that behaves in a way no conformant client does — a signature
  that does not verify, or an attempt on a resource belonging to another
  account. A marked IP is then refused on everything until it recovers, which
  takes about thirty seconds of good behaviour. Ten such events are tolerated
  first, so a client that slips once is unaffected.

  Marks are **weighted**. A request for an identifier that simply does not exist
  counts a quarter, because it has an innocent reading — a client returning to a
  URL whose resource has since been cleaned up gets the same answer as someone
  probing at random. Four such misses make one abuse, so occasional ones cost
  nothing while systematic probing still blocks. Routine outcomes count nothing
  at all, `badNonce` in particular: it happens to every client whenever the
  server restarts. See the configuration reference for the full table.

- **Account creation now allows a deployment wave.** `account-creation` moves
  from `5`/hour with a burst of `2` to `10`/hour with a burst of `10`. Creating
  an account is a once-per-machine-for-life event, so legitimate traffic arrives
  in bursts when you provision, not at a steady rate — and a burst smaller than
  the hourly allowance refused the third machine of a batch deployed behind a
  single NAT address. The sustained ceiling, which is what actually bounds
  abuse, only doubles.

If your clients reach Certeasy through a reverse proxy, set `trusted-proxies` in
the `server` section so the limiters see real client addresses. Whitelisting the
proxy would exempt every client behind it.

### Schema and migrations

A restart is rarely something a human decided — a crash, a reboot, a service
manager or a failed health check all restart the process, and none of them is a
moment when someone is standing by with a backup. Certeasy now applies on its own
only what doing nothing could have survived.

- **A restart applies additive migrations only.** Anything that cannot be undone
  by rolling the binary back stops startup and names what is pending. Nothing
  changes today for an existing deployment: every migration currently shipped is
  additive.
- **New command `certeasy migrate`**, with `--confirm` to acknowledge a backup and
  `--sql` to write the statements instead of running them.
- **New setting `database.noddl`** for accounts that hold no schema rights.
- **A database newer than the binary, or left mid-upgrade, is refused** rather
  than started on.

See [Migrations](../administration/migrations.md) for the full contract, the exit
codes and the `noddl` workflow.

### Breaking changes

- **The `adcs-cli` connector takes `certreq.exe` and `certutil.exe` from the
  Windows system directory** (typically `C:\Windows\System32`) instead of
  looking them up through `%PATH%`. An unset key, or a bare file name with or
  without the `.exe` extension, resolves there — existing configurations keep
  working. Set a full path to run a copy kept elsewhere, for instance on a path
  carved out of an EDR policy. A path relative to the working directory
  (`tools\certutil.exe`) is now refused at startup and by `certeasy validate`.
  The native connector is unaffected: it runs in-process over COM and starts no
  external binary.
- **ADCS `ca-name` and `certificate-template` are refused when they contain a
  control character or a colon, or start with a dash.** Those characters
  delimit fields in the request sent to the CA, so a value carrying one changes
  the request rather than naming it. Ordinary names — `PKI01\Lab-Issuing-CA`,
  `Web Server v2` — are unaffected.
- **A `dns-validation-profiles` entry with neither `allow-cidrs` nor
  `deny-cidrs` is refused at startup**, and by `certeasy validate`. An empty
  `resolved-ip-policy` accepted every address DNS returned — link-local and cloud
  metadata (`169.254.169.254`) included. Unset is not the same as deliberately
  open, so it is refused instead of defaulted. Add the networks your targets live
  on, or `allow-cidrs: ["0.0.0.0/0", "::/0"]` if you accept any address on
  purpose. This applies to every profile whatever challenge you use: challenge
  types cannot be restricted per profile, so a profile that has only ever seen
  `dns-01` still offers the paths this policy guards. Configurations produced by
  `certeasy init`, and the shipped examples, already carry the block.
- **A `fake` authority with no `common-name`, no `password`, a `key-size` below
  2048 or a non-positive `validity` is refused at startup**, and by
  `certeasy validate`. That driver parsed its configuration without checking any
  field, so these were accepted and then failed later — after the database had
  been migrated — or produced a CA that expired the second it was created.

- **`audit.rotate.max-backups` no longer exists and a configuration containing
  it is refused at startup.** The audit log is a compliance artifact: deleting it
  by file count is not a setting. Remove the key from your configuration before
  upgrading. Retention will return as a *duration*, which is the unit a
  compliance requirement is actually written in.
- **External rotation of the audit file (logrotate, Scheduled Task) is no longer
  supported.** A third party renaming or truncating the file breaks the
  tamper-evident chain, and Certeasy cannot distinguish that from tampering.
  Certeasy segments the file itself; remove any logrotate rule targeting
  `audit.path`. Earlier documentation recommended `copytruncate` here — that
  recommendation was wrong and is withdrawn.
- **With rotation enabled, `logs.file` and `audit.path` are naming bases, not
  files.** Segments are written beside them as
  `<name>.<UTC timestamp>.<discriminant>.<ext>` — for example
  `certeasy.20260726T091702Z.ms123.log` — and are **never renamed**. Configure log
  collectors with the containing folder and a `*.log` pattern rather than the
  path in `file`; following the live file interactively now means picking the
  newest segment.
  This also means existing `logrotate` rules on `logs.file` become inert.
  Rationale: a rotation now creates exactly one file and mutates nothing else,
  and a closed segment is immutable — which is what makes archival, and the
  audit chain, safe. It also removes a long-standing annoyance for log
  collectors, which previously saw duplicate or missing lines at every rotation.

### Fixes

- **On a shared database, Certeasy could build its schema in the wrong place.**
  Where a table of the same name already existed in another schema — a `jobs` or
  a `servers` belonging to a different application — Certeasy could take it for
  its own and then read and write that application's data. SQL Server
  deployments using a schema other than `dbo` were affected. Certeasy no longer
  asks the question that made this possible.
- **The schema in use is reported at every start**, and any of Certeasy's tables
  found outside it are named. Two instances sharing a database *and* a schema
  share their data — a valid multi-node deployment, and an accident that looks
  identical from the database's side. See
  [Migrations](../administration/migrations.md).

### Documentation

- **The migrations page was rewritten** — it described a schema silently brought
  up to date at every start, with nothing ever to run by hand. Neither is true
  any more.
- The database configuration page gained the `noddl` setting and a section on
  schema selection.
- The rate-limiting page described the whitelist incorrectly: it stated that
  `order-creation` still applied to a whitelisted IP. It does not — a whitelisted
  IP also bypasses that limiter. The behaviour is unchanged; only the
  documentation was wrong. The limits that remain in force for a whitelisted IP
  are the account-scoped ones: `duplicate-certificate`, `failed-validation` and
  `pending-authorizations`.

### Improvements

- **Security controls that are switched off are now announced at startup.**
  Disabling the audit log or a rate limiter is a legitimate choice; doing it
  without a trace is not. Certeasy logs one warning per disabled control, naming
  the setting and its consequence. A default configuration stays silent — a
  warning that fires on a healthy install is noise.

---

## v0.9.3 - 2026-07-09

### New features

- **ADCS certificate revocation**: ACME revocations now propagate to the backing Microsoft ADCS CA (CRL / OCSP), not just Certeasy's own database. RFC 8555 §7.6 authorization is supported with both the account key (`kid`) and the certificate key (`jwk`). Propagation can be turned off per authority with `disable-ca-revocation: true` (for service accounts without the required CA role, or air-gapped deployments). Note: revoking on the CA needs the **Certificate Manager** role — a higher privilege than enrollment.
- **`certeasy adcs check`** — a read-only preflight for ADCS authorities: checks that the CA is reachable, that the certificate template is published, and reports the template's key requirement. Use it to diagnose ADCS setup before starting the server (or to hand support a clear status).
- **Configurable server-certificate key**: a `pki`-mode bundle in the TLS certificate manager now accepts an explicit `key:` — `type: rsa` with `size:` (bits), or `type: ecdsa` with `curve:` (`P-256`/`P-384`/`P-521`). Set it when the CA template mandates a specific key. In particular, an ADCS template that requires **RSA 4096** previously rejected Certeasy's default ECDSA key and prevented startup; setting `key.type: rsa` with `key.size: 4096` resolves it. The default is unchanged (ECDSA P-256).

### Improvements

- **`certeasy init` — ADCS onboarding**: the wizard now defaults to ADCS, lists the CA's published certificate templates so you select the exact one (no typos, only published templates), and reads the template's key requirement to set the server-certificate key automatically — falling back to asking you when the template cannot be read.
- **Clearer ADCS denial messages**: when the CA denies a request, Certeasy now surfaces the actual reason (for example, "the public key does not meet the template's key size requirement", `CERTSRV_E_KEY_LENGTH`) with an actionable hint, instead of an opaque `CR_DISP_DENIED`. The diagnosis is keyed on the CA's error code, so it stays accurate regardless of the CA's display language.

### Security

- Updated the Go toolchain to **1.26.5** to address **GO-2026-5856** (an Encrypted Client Hello privacy leak in the standard library's `crypto/tls`).

---

## v0.9.2 - 2026-06-17

### New features

- **Native ADCS connector** (now the default for `type: adcs`): Certeasy enrolls against ADCS **in-process**, without launching `certreq.exe`. This removes the child-process (LOLBin) signature that strict EDRs flag, making Certeasy eligible for more hardened deployment perimeters. Existing `type: adcs` configurations switch to it automatically on upgrade — no change required.
- **`certeasy validate`** — a configuration check in the spirit of `nginx -t`. `certeasy validate -f <config>` parses and validates a configuration statically, with no side effects (no database, no network, no file writes). `serve` now runs the same validation as a fail-fast boot gate, so an invalid configuration is rejected before startup instead of failing halfway through.

### Improvements

- `certeasy init` now lets you choose the ADCS connector (native in-process, or `certreq.exe`) when generating a configuration.

### Changes

- The `certreq.exe`-based integration remains available as an opt-in fallback under `type: adcs-cli`.
- The unused `cert-util-timeout` ADCS option is no longer documented; it is still accepted in existing configurations but has no effect.
- **ADCS request timeout**: `default-timeout` now defaults to **4 minutes** and is honored as configured. Previously a legacy behavior capped the effective ADCS wait at **30 seconds** regardless of `default-timeout`; that cap is removed. Keep `default-timeout` below `workers.max-job-duration` (default 5m) — Certeasy warns at startup if it is greater than or equal.

### Fixes

- `certeasy init` generated an ADCS authority block with incorrect field names; it now emits the correct `ca-name` / `certificate-template` schema.
- **SQL Server backends**: upgraded the SQL Server driver to go-mssqldb v1.10.0, which improves connection handling when a query is cancelled or times out. Recommended for all SQL Server deployments.
- **DNS validation profiles**: the zone `protocol` field (`udp` / `tcp`) is now honored. It was previously parsed but ignored (DNS lookups were always UDP-first with a TCP fallback); set `protocol: tcp` to force DNS validation over TCP on networks where UDP/53 is unavailable.

---

## v0.9.1 - 2026-06-10

### New features

- `certeasy init` command — interactive (and scriptable) wizard to generate a `config.yml`.
- Database connection: new `conn-max-lifetime` and `conn-max-idle-time` options.

### Improvements

- Readable text output for one-shot subcommands (`license`, `backup`, `audit`, `cold-start`). The `serve` daemon keeps its structured JSON output.
- All displayed and logged dates are in UTC.
- Richer startup banner: installation ID and license ID.

### Changes

- The `--grace` and `--cold-start-plan` flags are removed. The boot mode (valid license, post-expiration, cold-start, refusal) is now determined automatically from persistent state.
- License registration is validated by the portal; a portal refusal is surfaced verbatim to the operator.
- A license retired by the portal enters a grace window before boot is refused.

### Fixes

- Shutdown stability: removed a possible SQLite panic and a goroutine leak on the ACME rate limiter.

---

## v0.9.0 - 2026-05-31

Initial public release.

### Features

- ACME server (RFC 8555) covering account registration with key rollover, orders, authorizations, challenge validation, finalization, certificate retrieval, and revocation
- HTTP-01, DNS-01 and TLS-ALPN-01 challenge validation
- Wildcard certificates, including mixed `[apex, *.apex]` orders (RFC 8555 §7.1.4)
- ACME Renewal Information endpoint (RFC 9773, read-only) for client-driven renewal scheduling
- ADCS authority via `certreq.exe`
- Built-in fake PKI authority for local testing
- Issuance policies with DNS scope rules and signature constraints
- Policy bindings with `first_available` and `round_robin` strategies
- Server-side rate limiting per ACME account (duplicate-certificate)
- SQLite (default), PostgreSQL and SQL Server backends
- Async job engine with persistent retry and exponential backoff
- TLS certificate manager for the server's own certificate (`files` and `pki` modes)
- Structured logging with per-service level overrides and log rotation
- Tamper-evident ACME audit log (JSONL + HMAC chain, validated by the `audit verify` command)
- SQLite backup CLI (`backup create` / `backup verify`)
- License enforcement with strict boot and acknowledgement of degraded states
- Graceful HTTP shutdown
- Built-in mitigations against ESC-class attacks: DNS-only identity, Server Authentication EKU only by default

### Interoperability covered by automated tests

- ACME clients: certbot, lego, acme.sh, and a built-in protocol client
- Backends: ADCS, fake PKI
- Databases: SQLite, PostgreSQL, SQL Server
- Full clients × challenges × databases × backends matrix

---

:::note
Certeasy v0.9.x is a **stable release**, used for day-to-day issuance, renewal and revocation. The full **production-ready** label is reserved for the upcoming **v1.0**, which closes the known, non-blocking limitations below:

- **Certeasy cannot be started as a Windows service with `sc.exe`.** The Service Control Manager handshake is not implemented, so `sc.exe start` fails with error 1053 and the process is killed after about thirty seconds, leaving the shutdown drain unfinished. Run it in a console, or under a wrapper that performs the handshake. Planned for v1.0. See [Installation](../getting-started/installation.md).
- **Some startup log lines only reach stderr, never `logs.file`.** The file receives everything the audit, PKI, HTTP, license and worker services emit, but a few lines from the main service are written before the configured destination is installed. A *refused* startup writes nothing to the file at all. Under systemd those lines land in journald; under the Windows SCM they are lost. Planned for v1.0. See [Logging](../administration/logging.md).
- **No health or metrics HTTP endpoints yet.** Operational monitoring is limited to log scraping and database introspection for now; dedicated `/health` and metrics endpoints are planned for v1.0.
- **No automatic data retention or cleanup.** ACME tables (orders, authorizations, challenges, …) grow without bound. Operators running long-lived deployments should plan for manual maintenance until automated retention ships in v1.0.
- **RFC 9773 `replaces` field is accepted but not yet honored.** Clients can supply `replaces` on new orders without error, but the linkage to the previous certificate is not applied. The `renewalInfo` endpoint itself is fully functional; full `replaces` semantics are planned for v1.1.
- **External Account Binding (EAB)** is not supported and is not planned for v1.0. Single-tenant enterprise deployments do not need it; see the [roadmap](../intro/roadmap.md) for v2.0 timing.
- **Caddy** interoperability has not been formally validated in this release.
:::
