---
sidebar_position: 1
title: "Configuring Log Level, Format, Destination and Rotation"
sidebar_label: "Logging"
description: "Set the level, format, destination and rotation of Hortval's log: under the Windows service, rotated files plus a copy of warnings in the event log."
---

# Logging

Hortval uses structured logging with configurable level, format, output, and per-service overrides.

Run as a Windows service, Hortval writes its log to files in
`C:\ProgramData\hortval\logs\` by default, and copies the warnings and errors to the
Windows event log, source `Hortval`. See [Where logs go](#where-logs-go).

:::caution Startup lines do not go to the log file
The configured destination is installed once the configuration has been read.
The lines emitted before that point never appear in the log file: in a console
they go to **stderr**, and under the Windows service manager to the **Windows
event log**, source `Hortval`. When startup is refused before that point, the
log file is not written, and the whole refusal goes to that same place.
:::

## Configuration

```yaml
logs:
  level: info
  format: json
  output: file
  dir: "C:\\ProgramData\\hortval\\logs"
  eventlog-level: warn
  rotate:
    max-size-mb: 100
    daily: true
    max-backups: 30
  services:
    DB-Driver: warn
    acme-server: debug
  tags:
    instance: cert-srv-01
    region: eu-west
```

## Fields

`hortval init` writes no `logs` section, so the defaults below apply. `eventlog-level`
and `rotate.daily`, like every key of this section, are written by hand.

| Field | Default | Description |
|---|---|---|
| `level` | `info` | Global log level: `debug`, `info`, `warn`, `error`, `off`. `off` (alias `none`) fully suppresses logs and is most useful as a per-service override. |
| `format` | *(empty)* | `json`, `text`, or left empty to let the destination decide — see [The `format` rule](#the-format-rule). Anything else is refused at startup. |
| `output` | `stderr` | `stderr`, `stdout`, `file`, or `eventlog` (Windows). Under the Windows service manager, `stderr` and `stdout` mean the file. See [Where logs go](#where-logs-go). |
| `dir` | `%CONFIGDIR%/logs` | Directory holding the log files — see [Rotation](#rotation). |
| `eventlog-level` | `warn` | Windows only, when the log goes to a file: the lowest level copied to the Windows event log. `warn` copies warnings and errors, `error` copies errors, `off` copies nothing. Refused next to `output: eventlog`, which already receives every level, and by a binary built for Linux. |
| `rotate.max-size-mb` | `100` | Size at which a new segment is started. `0` turns rotation off: a single `hortval.log` grows indefinitely. |
| `rotate.daily` | `true` | Also start a new segment when the UTC day changes. |
| `rotate.max-backups` | `-1` | Number of **closed** segments kept. `-1` never deletes; `0` keeps only the one being written. |
| `services` | empty | Per-service log level overrides |
| `tags` | empty | User-defined labels added to every log entry — useful for Grafana/Loki filtering |

## Where logs go

### Under the Windows Service Control Manager

A service started by the SCM **has no stderr**. So `stderr` and `stdout` — the
default — resolve to the **log file** in `dir` there, and the warnings and errors
are copied to the **Windows event log**, source `Hortval`. One configuration reads
the same in a console and under the service manager.

The resolution applies only when the SCM started the process **directly**. Under
NSSM, a scheduled task or a redirected `.bat`, stderr is a real pipe somebody
arranged, and nothing is redirected.

Hortval states the outcome at startup, as a line of the log file:

```
{"time":"2026-11-30T15:44:35.1222026Z","level":"INFO","msg":"Logs destination resolved for this launch mode; warnings and errors are also copied to the Windows event log","server_id":"522397a3-19fd-471b-91b5-f29f155c100f","service":"main","configured":"stderr","effective":"file","format":"json"}
```

With `eventlog-level: error`, the line ends `errors are also copied to the Windows
event log`; with `off`, it stops at `for this launch mode`.

### The copy in the event log

On Windows, when the log goes to a file, each line at `eventlog-level` or above is
written to the file **and** to the event log: a warning as a `Warning` event, an
error as an `Error` event, in text. Hortval writes nothing below that level to the
event log, so an `Information` event from `Hortval` comes from a startup window,
not from the running server.

`output: eventlog` sends **every** line to the event log, and no file is written.
`eventlog-level` is then refused:

```
logs.eventlog-level is set with logs.output=eventlog, which already receives every level — remove logs.eventlog-level, or use logs.output=file to keep every line in a file and a copy of the warnings in the event log
```

### When the log directory cannot be written

If the service account cannot write in `dir`, Hortval refuses to start, with exit
code 1. `hortval start` shows the refusal, and the same lines go to the Windows
event log:

```
starting doclog and watching it boot — Ctrl+C stops it.

time=2026-11-30T20:17:03.863Z level=WARN msg="Logs are NOT going where the configuration asks" service=main err="logx: create segment C:\\ProgramData\\hortval-doclog\\logs\\hortval.20261130T201703Z.ms857.log: open C:\\ProgramData\\hortval-doclog\\logs\\hortval.20261130T201703Z.ms857.log: Access is denied." configured=file until_then=eventlog
time=2026-11-30T20:17:03.926Z level=ERROR msg="Failed to install logging" server_id=522397a3-19fd-471b-91b5-f29f155c100f service=main err="logx: create segment C:\\ProgramData\\hortval-doclog\\logs\\hortval.20261130T201703Z.ms925.log: open C:\\ProgramData\\hortval-doclog\\logs\\hortval.20261130T201703Z.ms925.log: Access is denied."

Logging could not be installed, so nothing after this would be recorded
  Why, under the service account : hortval diag remote
  Why, under yours               : hortval diag


doclog started, refused its boot, and stopped (exit 1).
```

`hortval install -f <config> --force` gives the service account its rights on `dir`
again, and removes a deny entry on it.

### The `format` rule

An **empty** `format` means "decide from the destination": `text` on the event
log, `json` everywhere else, the log file included. A value you write is honoured
everywhere, including on the event log — if you ship it to a SIEM, write
`format: json` and you get it.

The reason for the default: the event log is read by a person, in a viewer that
wraps every entry in its own boilerplate. JSON in there is unreadable at exactly
the moment a log is read in a hurry.

### Reading them

`hortval install` registers the event log source `Hortval` (its `event-source`
step). With the source registered, each event shows its level and its message:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Application'; ProviderName='Hortval'} -MaxEvents 20 |
  Format-List TimeCreated, LevelDisplayName, Message
```

```
TimeCreated      : 11/30/2026 4:23:03 PM
LevelDisplayName : Warning
Message          : COLD-START MODE: plan=free, 167h21m0s remaining before shutdown (window ends 2026-12-07 15:44 UTC).
                   Install a license, or run `hortval cold-start extend --confirm` for 7 more days.
                   server_id=522397a3-19fd-471b-91b5-f29f155c100f  service=license
```

Without the source — after `hortval uninstall --log-source`, or before the first
`install` — `-FilterHashtable` refuses the provider
(`There is not an event provider on the localhost computer that matches "Hortval".`),
and an event read by XPath has an empty `Message` and an empty level. The text is
still in the event, as its first property:

```powershell
Get-WinEvent -LogName Application -MaxEvents 20 `
  -FilterXPath "*[System/Provider[@Name='Hortval']]" |
  ForEach-Object { $_.Properties[0].Value }
```

```
jobs engine stopped  server_id=bdef352b-1290-4ea4-8925-e13fdc2b4f89  service=worker
```

**Windows PowerShell 5.1** — `Get-EventLog` filters on the source directly:

```powershell
Get-EventLog -LogName Application -Source Hortval -Newest 20 |
  Format-List TimeGenerated, EntryType, Message
```

Without the source, it prefixes each message with Windows' own notice:

```
Message       : The description for Event ID '1' in Source 'Hortval' cannot be found.  The local computer may not have
                the necessary registry information or message DLL files to display the message, or you may not have
                permission to access them.  The following information is part of the event:'jobs engine stopped
                server_id=bdef352b-1290-4ea4-8925-e13fdc2b4f89  service=worker'
```

`hortval install` registers the source again.

`Get-EventLog` was never ported to PowerShell 7, so reach for the first form
unless you know you are on 5.1.

What does **not** work is scanning a fixed number of recent entries and
filtering afterwards — `Get-WinEvent -MaxEvents 40 | Where-Object …` takes the
40 newest events from every source, and on a busy server Hortval's are already
past that window.

:::warning `debug` and the event log
The event log is a fixed-size ring shared with the whole system. With
`output: eventlog` and `level: debug`, Hortval writes an entry per database query —
enough to push other applications' events out of it. Keep `output: eventlog` at
`info` or above; for debug, use the log file.
:::

### Startup banners

The framed blocks Hortval prints when it refuses to start — no licence, schema
mismatch, cold-start expired — follow the same destination as the rest. In a
console they go to stderr. Under the SCM they go to the log file, and are copied to
the event log as an `Error` event; a refusal before the configuration is read goes
to the event log only.

## Rotation

When the log goes to a file, Hortval writes dated segments in `dir` and never
renames them. It starts a new segment when the one being written reaches
`max-size-mb`, and when the UTC day changes (`daily`):

```
hortval.20261130T154434Z.ms572.log     <- closed when the UTC day changed
hortval.20261201T001714Z.ms495.log     <- being written
install.log
```

`install.log` is written by `hortval install`, not by the server.

The name carries the UTC time the segment was opened, so the alphabetical order of
the file names is their chronological order. A restart continues the segment being
written. A closed segment is never reopened, which is what makes it safe to copy or
archive.

**Configure your log collector with `dir` and a `hortval.*.log` pattern**, which leaves `install.log` out. To follow
the segment being written:

```powershell
Get-ChildItem C:\ProgramData\hortval\logs\hortval.*.log | Sort-Object Name | Select-Object -Last 1 | Get-Content -Wait -Tail 2 -Encoding UTF8
```

```
{"time":"2026-11-30T16:24:11.3700612Z","level":"INFO","msg":"Started successfully — the boot is complete and this server is now serving. Point your ACME clients at https://t0-core.lab.local:9743/acme/directory","server_id":"522397a3-19fd-471b-91b5-f29f155c100f","service":"main"}
{"time":"2026-11-30T16:24:11.3806119Z","level":"WARN","msg":"COLD-START MODE: plan=free, 167h20m0s remaining before shutdown (window ends 2026-12-07 15:44 UTC). Install a license, or run `hortval cold-start extend --confirm` for 7 more days.","server_id":"522397a3-19fd-471b-91b5-f29f155c100f","service":"license"}
```

The file is UTF-8: without `-Encoding UTF8`, Windows PowerShell 5.1 shows `—` as `�?`.

With `max-size-mb: 0`, rotation is off: Hortval writes a single
`hortval.log`, which grows indefinitely.

If a rotation cannot complete — an antivirus holding the file, a full disk, a
permissions problem — Hortval keeps writing to the current segment, reports the
reason, and retries later. Nothing is lost. Under the Windows service manager the
reason is also copied to the Windows event log, as a warning from the source
`Hortval`.

Hortval deletes no segment by default (`max-backups: -1`). Set `max-backups` to
bound disk usage at roughly `max-backups × max-size-mb`. With this configuration,
up to 30 closed segments of 100 MB are kept, 3 GB in all:

```yaml
logs:
  output: file
  dir: "C:\\ProgramData\\hortval\\logs"
  rotate:
    max-size-mb: 100
    max-backups: 30
```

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
Only the names below are accepted. Anything else is refused at startup and by
`hortval validate`, with the accepted list in the message.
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

To label the environment, set it under `tags`: no `env` field is added for you.

## Production Recommendations

- Use `format: json` for structured log ingestion (Splunk, Elastic, Loki…). Leaving it empty is the right choice when the same configuration runs both in a console and as a service.
- Use `output: file` with rotation to avoid filling disk
- Keep global level at `info` and only set `debug` on specific services when troubleshooting
- Route logs to your SIEM. The audit trail is separate, signed, and has its own page: [Audit log](audit.md)
