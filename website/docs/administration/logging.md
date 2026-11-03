---
sidebar_position: 1
title: Logging
---

# Logging

Hortval uses structured logging with configurable level, format, output, and per-service overrides.

:::caution Startup lines go to stderr, not to the log file
The configured destination is installed once the configuration has been read, so
the lines emitted before that point are written to **stderr** and never appear in
the log file. When startup is *refused*, the log file is not created at all and
everything — the JSON line and the human-readable message — goes to stderr.

Keep stderr captured wherever Hortval runs. Under systemd it is routed to
journald by default, so nothing is lost, only split across two places. Under the
Windows Service Control Manager stderr is attached to nothing and those lines are
lost; see [Installation](../getting-started/installation.md) for what that means
today.
:::

## Configuration

```yaml
logs:
  level: info
  format: json
  output: file
  dir: "C:\\ProgramData\\hortval\\logs"
  rotate:
    max-size-mb: 100
    max-backups: 10
  services:
    DB-Driver: warn
    acme-server: debug
  tags:
    instance: cert-srv-01
    region: eu-west
```

## Fields

| Field | Default | Description |
|---|---|---|
| `level` | `info` | Global log level: `debug`, `info`, `warn`, `error`, `off`. `off` (alias `none`) fully suppresses logs and is most useful as a per-service override. |
| `format` | *(empty)* | `json`, `text`, or left empty to let the destination decide — see [Where logs go](#where-logs-go). Anything else is refused at startup. |
| `output` | `stderr` | `stderr`, `stdout`, `file`, or `eventlog` (Windows). See [Where logs go](#where-logs-go). |
| `dir` | `<configdir>/logs` | **Since 0.9.6.** Directory holding the log. The file inside is always `hortval.log`, and rotated segments sit beside it — see [Rotation](#rotation). |
| `file` | — | **Until 0.9.5.** Replaced by `dir`; a configuration carrying it will not load. See [Upgrading](../upgrading.md) |
| `rotate.max-size-mb` | `0` | Size at which a new segment is started. `0` disables rotation: a single file grows indefinitely. |
| `rotate.max-backups` | `5` | Number of **closed** segments kept. `0` keeps only the one being written; `-1` never deletes. |
| `services` | empty | Per-service log level overrides |
| `tags` | empty | User-defined labels added to every log entry — useful for Grafana/Loki filtering |

## Where logs go

:::info Ships in v0.9.6
Running as a Windows service, `logs.output: eventlog`, and the format rule below
arrive with native service support.
:::

### Under the Windows Service Control Manager

A service started by the SCM **has no stderr**: the handle is closed, and a write
to it fails without an error anyone sees. So `stderr` and `stdout` resolve to the
**Windows event log** there, under the source `Hortval`. This is the same idea as
`stderr` landing in journald under systemd — one configuration reads the same on
every platform.

The resolution is narrow on purpose. It applies only when the SCM started the
process **directly**. Under NSSM, a scheduled task or a redirected `.bat`, stderr
is a real pipe somebody arranged, and nothing is redirected — write
`output: eventlog` explicitly if you want the event log in those cases.

`output: file` is never redirected: a path you named is a path you get.

Hortval states the outcome once at startup, because it cannot be read from the
YAML:

```
Logs destination resolved for this launch mode  configured=stderr effective=eventlog format=text
```

### The `format` rule

An **empty** `format` means "decide from the destination": `text` on the event
log, `json` everywhere else. A value you write is honoured everywhere, including
on the event log — if you ship it to a SIEM, write `format: json` and you get it.

The reason for the default: the event log is read by a person, in a viewer that
wraps every entry in its own boilerplate. JSON in there is unreadable at exactly
the moment a log is read in a hurry.

### Reading them

The source is not registered in the registry — that needs an elevated write, and
Hortval never performs one at runtime. Entries are therefore prefixed by *"The
description for Event ID '1' in Source 'Hortval' cannot be found…"*; the text
follows, intact. `Get-WinEvent -FilterHashtable` refuses an unregistered
provider, so filter another way.

**PowerShell 7** — filter by XPath, which the log service evaluates and which
does not need the provider to be registered:

```powershell
Get-WinEvent -LogName Application -MaxEvents 20 `
  -FilterXPath "*[System/Provider[@Name='Hortval']]" |
  Format-List TimeCreated, LevelDisplayName, Message
```

**Windows PowerShell 5.1** — `Get-EventLog` filters on the source directly:

```powershell
Get-EventLog -LogName Application -Source Hortval -Newest 20 |
  Format-List TimeGenerated, EntryType, Message
```

`Get-EventLog` was never ported to PowerShell 7, so reach for the first form
unless you know you are on 5.1.

What does **not** work is scanning a fixed number of recent entries and
filtering afterwards — `Get-WinEvent -MaxEvents 40 | Where-Object …` takes the
40 newest events from every source, and on a busy server Hortval's are already
past that window.

:::warning `debug` and the event log
The event log is a fixed-size ring shared with the whole system. At `level:
debug` Hortval writes an entry per database query — enough to push other
applications' events out of it. Use a per-service override, or `output: file`,
when you need debug on a service.
:::

### Startup banners

The framed blocks Hortval prints when it refuses to start — no licence, schema
mismatch, cold-start expired — follow the same destination as the rest. In a
console they go to stderr; under the SCM they arrive in the event log as a single
entry, frame included.

## Rotation

When `output: file` and `rotate.max-size-mb` is greater than zero, Hortval writes
dated segments in `dir` and never renames them:

```
logs.dir: C:\ProgramData\hortval\logs

C:\ProgramData\hortval\logs\
    hortval.log                            <- being written
    hortval.20260726T091702Z.ms123.log     <- closed
    hortval.20260726T104417Z.ms008.log     <- closed
```

The suffix is a UTC timestamp, so the alphabetical order of the file names is
their chronological order. A closed segment is never reopened, which is what
makes it safe to copy or archive.

**Configure your log collector with `dir` and a `*.log` pattern.** To follow the
live file interactively:

```powershell
Get-Content -Wait C:\ProgramData\hortval\logs\hortval.log
```

If a rotation cannot complete — an antivirus holding the file, a full disk, a
permissions problem — Hortval keeps writing to the current segment, reports the
reason on stderr (captured by the Windows service manager), and retries later.
Nothing is lost.

`max-backups` bounds disk usage at roughly `max-backups × max-size-mb`. It
defaults to **5**; before v0.9.4 it defaulted to `0`, which meant "keep nothing",
so enabling rotation silently discarded the log at each rotation.

:::note Permissions
On Windows, access to the log files is governed by the **NTFS permissions
inherited from the containing folder** — set that folder's ACL at install time.
On Linux and macOS, files are created `0600` and the directory `0700`, so a
collector running under its own account cannot read them without being granted
access out of band.
:::

## Per-Service Log Levels

You can set a different log level for each internal service. This is useful for debugging a specific component without flooding logs with debug output from everything else.

```yaml
logs:
  level: info
  services:
    acme-server: debug
    Async-Acme-Challenges: debug
```

Use `off` (or `none`) to fully silence a service — for example when a chatty driver is generating noise during dev or staging captures:

```yaml
logs:
  services:
    DB-Driver: off
    acme-server: warn
```

### Registered Service Names

:::caution An unrecognised name stops startup
Only the names below are accepted. Anything else — a typo, or a name from a
release before 0.9.5 — is refused at startup and by `hortval validate`, with the
accepted list in the message.

Until 0.9.5 it was silently ignored: the level fell back to the global default
and nothing said so, which is the worst way for a diagnostic setting to fail.
Two names changed in 0.9.5 and have **no alias** — `Certeasy-acme-server` became
`acme-server`, `cert-easy-main` became `main`.
:::

| Service Name | Description |
|---|---|
| `DB-Driver` | Database driver and query logs |
| `acme-server` | ACME HTTP request handling |
| `Async-Acme-Pki-Handler` | Async PKI job processing |
| `Async-Acme-Challenges` | Async challenge validation |
| `JWKS` | JWS key validation |
| `worker` | Job engine (lease, dispatch, backoff) |
| `http-server` | HTTP server lifecycle |
| `adcs-native` | ADCS authority operations — native in-process connector (default) |
| `adcs-cli` | ADCS authority operations — `certreq.exe` connector (`adcs-cli`) |
| `license` | License lifecycle (install, refresh, enforcement) |
| `node` | Node identity (`server_id`, servers table) |
| `resolver` | DNS resolution for challenge validation — address families, server reachability |
| `main` | Startup and shutdown: configuration, working directory, schema gate |
| `audit` | Tamper-evident audit log (open, rotate, chain recovery) |
| `fakepki` | Built-in test PKI — CA generation and issuance |
| `certmanager` | The server's own TLS certificate — acquisition, renewal, and the on-disk cache |

The list is exhaustive as of 0.9.6, and it has to be: a name absent from it is
refused. It is kept in step with the code by a test that scans every service
registration in the codebase, so it cannot quietly fall behind.

## Tags (Grafana/Loki labels)

`logs.tags` is a free-form map of `key: value` pairs added to **every** log entry. Use it to attach environment metadata that your log aggregator (Grafana/Loki, Splunk, Elastic…) can filter on.

```yaml
logs:
  tags:
    instance: cert-srv-01
    region: eu-west
    role: production
```

Each entry shows up as a top-level field in the JSON output, alongside `time`, `level`, `msg`, etc. There is no fixed list of allowed keys — pick whatever your stack expects.

:::note
The previous automatic `env` field is no longer added to log entries; it conflicted with the `env=` shown inside license-related log messages (license environment, e.g. `env=dev` / `env=prod`). If you want an environment label, set it explicitly under `tags`.
:::

## Log Rotation

Log rotation is supported when `output: file`. Configure `rotate` to limit disk usage:

```yaml
logs:
  output: file
  dir: "C:\\ProgramData\\hortval\\logs"
  rotate:
    max-size-mb: 100
    max-backups: 5
```

This keeps up to 5 rotated files of 100 MB each (500 MB total).

## Production Recommendations

- Use `format: json` for structured log ingestion (Splunk, Elastic, Loki…). Leaving it empty is the right choice when the same configuration runs both in a console and as a service.
- Use `output: file` with rotation to avoid filling disk
- Keep global level at `info` and only set `debug` on specific services when troubleshooting
- Route logs to your SIEM — the audit log entries contain account IDs, order IDs, and operation details
