---
title: "hortval uninstall and What Each Flag Removes"
sidebar_label: "Uninstall"
description: "hortval uninstall removes the two Windows services. Its flags also remove the data, the logs, the binary and the right to log on as a service."
---

# `hortval uninstall`

`uninstall` undoes what `hortval install` put in place. On Windows, with a
service account declared, run it from an **elevated** console. Without `-f`, it
acts on the installed configuration.

## With no flag: the services only

```powershell
& "C:\Program Files\Hortval\hortval.exe" uninstall
```

It stops the server — letting the work in flight finish — then deletes the two
services, `hortval` and `hortval-ctrl`. **Nothing else**: the data, the
configuration, the binary and the rights stay. The end of the report lists what
is left and the command that would take it:

```
still there   : C:\Program Files\Hortval
                C:\Program Files\Hortval\hortval.exe
                C:\ProgramData\hortval
                ...
                to take them too:

                  hortval uninstall --data --logs --binary --rights --log-source -f C:\ProgramData\hortval\config.yml
```

`hortval install -f <config>` then registers the services again on the same
data: the installation keeps its key and its licence.

## Flags

Each flag names what it removes; none implies another.

| Flag | Removes |
|---|---|
| `--data` | the database, the markers, the audit trail, the installed configuration, `install.log` and `version_history` |
| `--logs` | the log files |
| `--binary` | the installed binary and its directory |
| `--rights` | *Log on as a service* (`SeServiceLogonRight`) on the service account; with `--account <account>`, on the account you name, and no configuration is needed |
| `--log-source` | the event log source; events already written then show as raw data |
| `--all` | all of the above except `--rights` |
| `--install-dir <d>` | where the binary is, when the services are already gone and nothing names it any more |

A directory is removed only once it is empty. A file or directory that
`install` did not create is not removed: it is listed instead. The configuration
goes last, once nothing else is left.

## The right to log on as a service

`--all` leaves *Log on as a service* on the service account: nothing records who
granted it, and other services may run under the same account. Remove it
yourself, naming the account, once you know nothing else needs it:

```powershell
& "C:\Program Files\Hortval\hortval.exe" uninstall --rights --account ".\hv-svc-test"
```

```
removed       : revoked the right to log on as a service from .\hv-svc-test
```

`--account` needs no configuration, so it works after `--data` or `--all` has
removed the configuration. A second run finds nothing to do and returns `0`:

```
already gone  : .\hv-svc-test does not hold the right to log on as a service
```

## Removing everything

`--all` cannot remove the binary it is running from: Windows does not let a
running program delete itself. Run from the installed binary, it removes the
rest and returns `4`:

```
not removed   : binary           you are running this binary, and Windows does not let a running program delete itself
                    del "C:\Program Files\Hortval\hortval.exe"
not removed   : bin-dir          C:\Program Files\Hortval still holds hortval.exe
                    rmdir "C:\Program Files\Hortval"
...
2 steps need you — run the commands above.
```

To leave nothing, run it from **another copy** of the binary (the download, for
instance):

```powershell
.\hortval.exe uninstall --all
```

```
removed       : binary           removed C:\Program Files\Hortval\hortval.exe
removed       : bin-dir          removed C:\Program Files\Hortval and its install record
...
nothing left  : nothing of this installation is on this machine
```

The binary removed is the one the services run, read from their registration,
not the copy you typed the command with.

## Running it again

Something already gone counts as done: a run that stopped halfway is finished
by running it again, and on a machine where nothing is left it returns `0`.

## Exit codes

| Exit | Meaning |
|---|---|
| `0` | done — or there was nothing to remove |
| `1` | refused before acting; the machine is intact |
| `2` | bad invocation |
| `4` | partly done: what was removed stays removed, and what is left is named, with either a command to run or this command to run again |

## Linux

With no service account declared (the only mode on Linux), there are no
services to delete and no elevation is needed. Run it as the account that
installed:

```bash
sudo -u hortval hortval uninstall --all -f /var/lib/hortval/config.yml
```

A data directory you created yourself before installing (`install -d`) is left
in place, empty, and the report says why:

```
⚠ kept        : /var/lib/hortval is empty but was left in place: this account could not remove it (permission denied)
```

Remove it as the account that created it (`sudo rmdir /var/lib/hortval`).
