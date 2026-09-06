---
sidebar_position: 5
title: Graceful shutdown
---

# Graceful shutdown

Hortval stops cleanly on `SIGTERM` (Linux) and on **Ctrl+C / Ctrl+Break in a
console** (Windows). This page describes the behaviour you can rely on, the two
timeouts that bound it, and how to tune them.

:::info Windows service support ships in v0.9.6
Everything below applies when Hortval is stopped by something it actually
receives. **In v0.9.5 the Service Control Manager is not one of them**: the SCM
handshake is not implemented, so the process is killed after about thirty
seconds with the drain unfinished, leaving `db.sqlite-wal` / `db.sqlite-shm`
behind. On that release, ship as a console process or under a wrapper.

**From v0.9.6 a service stop drains like any other.** Hortval also asks for the
`PRESHUTDOWN` phase, which is the only way a drain survives a machine restart —
and it declares the budget from your `workers.drain-timeout`, so what the
service manager waits for is what you configured. See
[Installation → Windows service](../getting-started/installation.md#windows-service)
for the one step that has no default worth keeping: `hortval service
preshutdown --timeout`.
:::

## What happens on stop signal

- The HTTP listener stops accepting new connections.
- In-flight HTTP requests are allowed to finish.
- Async work already claimed by the jobs engine (challenge validation,
  PKI polling, ADCS calls) is allowed to finish so its result is persisted.
- The audit log and the database stay open for the full drain so late writes
  are never lost.
- Once the drain is complete, the process exits.

If a handler or a job is still running when the timeouts below expire, the
process exits anyway and that work is interrupted. Jobs that were running at
that point are picked up on the next start (the jobs queue is durable).

## The two timeouts

| Setting | Default | What it bounds |
|---|---|---|
| `server.shutdown-timeout` | `30s` | How long Hortval waits for in-flight HTTP requests to finish before forcing the listener to close. |
| `workers.drain-timeout` | `30s` | How long Hortval waits for in-flight async jobs to finish before forcing them to stop. |

### Invariant

`server.shutdown-timeout` must be **less than or equal to**
`workers.drain-timeout`. Hortval refuses to start otherwise:

```
server.shutdown-timeout (45s) must be ≤ workers.drain-timeout (30s):
in-flight HTTP handlers can enqueue jobs after the engine has stopped
draining
```

If HTTP outlasts the jobs engine, late requests can produce jobs that nobody
runs until the next start. Keeping the HTTP timeout at most equal to the jobs
timeout closes that window. The defaults (`30s` / `30s`) already satisfy this.

## Configuration

```yaml
server:
  url:
    - https://acme.example.com
  listen: 0.0.0.0:8443
  shutdown-timeout: 30s

workers:
  workers: 16
  drain-timeout: 30s
```

Both fields accept Go duration syntax (`s`, `m`, `h`).

## Tuning

- **Slow PKI backend (ADCS enrollment latency).** Raise both timeouts
  together (e.g. `60s` / `60s`) so a final issuance has time to complete
  before the engine is forced down.
- **Fast rotation, ephemeral instances.** The defaults are appropriate; don't
  lower them below `10s` or you will routinely interrupt healthy work.
- **Stay below your service supervisor's own stop timeout.** Both systemd
  (`TimeoutStopSec`, default `90s`) and the Windows Service Control Manager
  send a hard kill after their own deadline. Keep `shutdown-timeout` and
  `drain-timeout` comfortably below it.

## In-flight ACME requests

A long ACME operation (challenge validation, PKI poll) is allowed to keep
running for the full `shutdown-timeout`. This is intentional — interrupting
mid-request would leave the order in an awkward state for the client. If you
need a hard ceiling on individual request duration, use `server.write-timeout`
(default `30s`).

## Exit codes

Hortval says why it stopped through its exit code — in a console on every
platform, and, as a Windows service, through the fields a service manager reads.

:::info Ships in v0.9.6
The `4` code and the Windows service reporting below arrive with native service
support. In v0.9.5, `serve` runs as a console process and uses `0`, `1` and `2`.
:::

| Code | Meaning |
|---|---|
| `0` | Stopped cleanly, after having served. |
| `1` | Refused to start, or stopped on an error. The reason is on stderr and in the configured log: an invalid configuration, a database this binary will not touch, a licence that does not permit boot. |
| `2` | The command line was wrong — an unknown flag, or a `--trace` file that could not be opened. |
| `4` | Stopped before it ever served. Something asked it to stop — a service stop, or Ctrl+C — while it was still starting. |

`4` exists so that "never started" is not reported as "ran, then stopped". A
service manager reads the code on its own, with no log in front of it: without a
distinct value, a boot interrupted after ten seconds looks exactly like a clean
overnight run.

### As a Windows service

These are **service-specific** codes, not Win32 error codes. A stopped service
reports two fields, and both matter:

- `WIN32_EXIT_CODE` is `1066` — `ERROR_SERVICE_SPECIFIC_ERROR`. It always means
  "the number that describes this failure is in the other field".
- `SERVICE_EXIT_CODE` carries the value from the table above.

A `WIN32_EXIT_CODE` of `0` means the service stopped with no error at all.

Two values you may see there are written by Windows, not by Hortval:

| Code | Meaning |
|---|---|
| `1053` | The service did not respond to the start or control request in time. |
| `1067` | The process terminated unexpectedly. |

Neither is something Hortval reports about itself; both describe the process
from the outside.

:::note Restart-on-failure needs one extra switch
Windows does not treat a clean stop with a non-zero code as a failure, so the
recovery actions configured on the service do not fire for it. If you want
Hortval restarted on a code from the table above, enable it explicitly:

```
sc failureflag hortval 1
```
:::

## After a restart

Run `hortval audit verify` if the audit log is enabled. The audit chain is
designed to resume cleanly across stop/start, but `verify` confirms that no
gap was introduced and reports the first break otherwise.

Jobs that were still running when the previous instance stopped are picked up
automatically once their lease expires (default `30s`). Nothing manual is
required.
