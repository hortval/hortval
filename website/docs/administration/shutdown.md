---
sidebar_position: 5
title: "Graceful Shutdown, Drain Timeouts and Exit Codes"
sidebar_label: "Graceful shutdown"
description: "Hortval drains in-flight requests and jobs on SIGTERM, Ctrl+C or a Windows service stop, within two timeouts, and reports why it stopped through its exit code."
---

# Graceful shutdown

Hortval stops cleanly on `SIGTERM` (Linux) and on **Ctrl+C / Ctrl+Break in a
console** (Windows). This page describes the behaviour you can rely on, the two
timeouts that bound it, and how to tune them.

As a Windows service, a stop — `hortval stop`, `sc.exe stop`, a machine
shutdown — drains the same way. For a machine shutdown, Windows grants the
service a separate window, its *preshutdown timeout*; see
[The machine shutdown window](#the-machine-shutdown-window).

## What happens on stop signal

- The HTTP listener stops accepting new connections, and in-flight HTTP
  requests are allowed to finish.
- At the same time, the jobs engine stops claiming new jobs, and the jobs
  already running (challenge validation, PKI polling, ADCS calls) are allowed
  to finish so their result is recorded.
- Then the audit trail writes its last records, the database is closed, and
  the log is closed — in that order, so nothing written during the drain is
  lost.
- The process exits.

The HTTP drain and the jobs drain run **in parallel**: a stop takes as long as
the longer of the two, not their sum. A job queued by a request that arrives
during the drain stays in the database and runs at the next start.

If a request or a job is still running when its timeout expires, it is
interrupted and the stop carries on. A job interrupted that way is picked up
again at the next start: the jobs queue is durable.

## The two timeouts

| Setting | Default | What it bounds |
|---|---|---|
| `server.shutdown-timeout` | `30s` | How long Hortval waits for in-flight HTTP requests to finish before forcing the listener to close. |
| `workers.drain-timeout` | `30s` | How long Hortval waits for in-flight async jobs to finish before forcing them to stop. |

The two are independent: either may be the longer one, and `hortval validate`
accepts any pair.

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

## The machine shutdown window

On Windows, a machine shutdown gives the service a window of its own: the
service's *preshutdown timeout*, stored in its registration. What the
configuration needs is:

```
window = the longer of server.shutdown-timeout and (workers.drain-timeout + 5s), plus 10s
```

With the defaults, that is `30s + 5s + 10s` = **45 s**. The 5 s let the last
job writes finish; the 10 s cover closing the audit trail, the database and the
log.

Read the current window:

```powershell
& "C:\Program Files\Hortval\hortval.exe" service preshutdown
```

```
hortval: preshutdown timeout is 45s
```

The window lives in the registration, not in `config.yml`. `hortval install -f`
raises it when the configuration needs more, and says so:

```
done          : preshutdown      a machine shutdown now leaves hortval 1m10s to drain
```

It never shortens a longer one:

```
ok            : preshutdown      a machine shutdown already leaves hortval 1m10s to drain, and 45s is what its budget needs
```

To set it to exactly what the installed configuration needs, in either
direction, run from an elevated console:

```powershell
& "C:\Program Files\Hortval\hortval.exe" service preshutdown --set
```

```
hortval: preshutdown timeout is 1m10s
hortval: preshutdown timeout set to 45s
``` See
[Workers → Windows: a machine shutdown has its own budget](../configuration/workers.md#windows-a-machine-shutdown-has-its-own-budget).

## Tuning

- **Slow PKI backend (ADCS enrollment latency).** Raise `workers.drain-timeout`
  (e.g. `60s`) so a final issuance has time to complete before the engine is
  forced down, then realign the machine shutdown window.
- **Fast rotation, ephemeral instances.** The defaults are appropriate; don't
  lower them below `10s` or you will routinely interrupt healthy work.
- **Under a supervisor other than the Windows service manager**, keep both
  timeouts below that supervisor's own stop deadline (`TimeoutStopSec` for
  systemd, `90s` by default): it kills the process when it expires.

## In-flight ACME requests

An ACME request already being answered is allowed to finish, for up to
`shutdown-timeout`. Challenge validation and PKI polling are jobs, bounded by
`drain-timeout`. To cap how long one response may take, use
`server.write-timeout` (default `30s`).

A job that was queued but not yet started stays in the database and runs at the
next start. A certificate finalized just before a stop is issued then. A client
that was polling for it during the stop fails (certbot:
`Connection refused`, exit `1`).

## Exit codes

Hortval says why it stopped through its exit code — in a console on every
platform, and, as a Windows service, through the fields a service manager reads.

| Code | Meaning |
|---|---|
| `0` | Stopped cleanly, after having served. |
| `1` | Refused to start, or stopped on an error. The reason is on stderr and in the configured log: an invalid configuration, a database this binary will not touch, a licence that does not permit boot. |
| `2` | The command line was wrong — an unknown flag, or a `--trace` file that could not be opened. |
| `4` | Stopped before it ever served: Ctrl+C arrived while it was still starting. In a console only, when Hortval runs outside the service manager. |

`hortval start`, which starts the registered service and follows its boot, has
codes of its own (`69` to `72`), and answers `1` when the service is stopped
during the boot it follows: see
[Start, stop, status](start-stop-status.md#start).

### As a Windows service

These are **service-specific** codes, not Win32 error codes. A stopped service
reports two fields, `WIN32_EXIT_CODE` and `SERVICE_EXIT_CODE`:

- `1066` (`ERROR_SERVICE_SPECIFIC_ERROR`) in `WIN32_EXIT_CODE` means the code is
  in `SERVICE_EXIT_CODE`, from the table above. A service that dies without
  anyone stopping it shows this, including a start that fails at a machine
  restart.
- `0` in both fields follows a stop someone asked for, even during the start, so
  the recovery actions do not restart a service you just stopped. It also
  follows a start that `hortval start` was following and that refused for good:
  that command's exit code gives the refusal.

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
