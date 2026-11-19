---
title: "Starting, Stopping and Checking the Windows Service"
sidebar_label: "Start, stop, status"
description: "hortval start, stop and status run a Windows installation day to day. They act on the service that serves ACME and read the installed configuration without -f."
---

# Start, stop, status

Three commands run the installation day to day. On Windows, with a service
account declared, they act on the **resident** — the `hortval` service, which
serves ACME. Its companion, the **control service** `hortval-ctrl`, runs one
administrative command at a time for the service account and stops: being
stopped is its normal state.

Once Hortval is installed, these commands need no `-f`: they read the installed
configuration. `hortval` is not on the `PATH`; the examples use the full path.

## `start`

```powershell
& "C:\Program Files\Hortval\hortval.exe" start
```

It starts the registered service and follows its boot in your console, then
ends with:

```
hortval is running.
```

A refusal at boot — no licence, a template that will not enroll — is printed
there. `start` is another name for `serve`. With no service account declared,
there is no service: the server runs in this console, under your account, until
you stop it.

`install` does not start the service; it arms the start at boot.

| Exit | Meaning |
|---|---|
| `0` | started |
| `1` | it refused, or it failed — or no service is registered under that name: `hortval install` is what finishes that installation |
| `2` | bad invocation |
| `69` | the service never started, never reported, or Windows refused the start |
| `70` | nothing was attempted: it was already running |
| `71` | it stopped watching before it said how the start went |
| `72` | this binary is not the one the service runs: run the binary the service was registered with, or put this one in its place ([Replacing an installed binary](../upgrading.md#replacing-an-installed-binary)) |

On a service that is already running:

```
hortval is already running.

  Windows says   : An instance of the service is already running.

A start on a running service is refused — the same answer `sc.exe start`
gives. Nothing was done, and there is no boot to show: this one already
happened.
```

`--retry-on-failure` lets Windows restart the installation when its boot
refuses; without it, a start that refused stays stopped.

## `stop`

```powershell
& "C:\Program Files\Hortval\hortval.exe" stop
```

```
stopping hortval — Ctrl+C stops watching, not the drain.

hortval stopped in under a second.
```

It stops the service named by the configuration and waits until the work in
flight is finished. Nothing is removed, and the next start needs no repair.
There is no `--name`: a mistyped name cannot stop another installation.

The groups named by `service.operators` and `service.admins` may stop and start
the services without elevation; an administrator who is in neither needs an
elevated console.

| Exit | Meaning |
|---|---|
| `0` | stopped |
| `1` | refused, or it could not be stopped; nothing was left half-done |
| `2` | bad invocation |
| `70` | nothing was attempted: it was already stopped |
| `71` | it stopped watching before the service was down — the drain carries on |

With no service account declared, there is no service and `stop` refuses: stop
the server with `Ctrl+C` in the console that runs it.

## `status`

```powershell
& "C:\Program Files\Hortval\hortval.exe" status
```

```
configuration : C:\ProgramData\hortval\config.yml
service       : hortval
state         : RUNNING
process       : 10996
runs as       : LAB\gmsa-t0core$
command       : "C:\Program Files\Hortval\hortval.exe" serve -f C:\ProgramData\hortval\config.yml
start         : automatically (delayed)
...
control       : hortval-ctrl, STOPPED — its ordinary state: it runs one command and stops
installation  : INST-G692WB-35RHPF-KN9KFT-7RZA2K-CAVDAZ
...
schema        : up to date
licence       : installed, expires 2027-05-10 17:47 UTC
```

It changes nothing. The first half — the services, how they start, what Windows
does after a failure, the installation key — is read from Windows and from
disk, so it answers even where the server refuses to start. The second half —
schema, licence, cold-start window — needs the database; if that fails, the
first half is still printed.

| Exit | Meaning |
|---|---|
| `0` | running |
| `1` | nothing to report on: the configuration could not be read, no service account is declared, or nothing is registered under that name |
| `2` | bad invocation |
| `6` | not running — the report was produced, and that is its verdict |

A script reads `6` as "stopped", not as a failure of the command.

For what an account can actually do on this machine, use
[`hortval diag`](diag.md); `status` reports a state.
