---
title: "hortval diag: Checking What Each Account Can Do"
sidebar_label: "diag"
description: "hortval diag checks what each account can do by doing it, from reading the directories to reaching the CA and its template. It requests no certificate."
---

# `hortval diag`

`diag` checks what each account can actually do on this machine, by doing it:
read the directories, write a test file in the working directory, read the
database, check your configuration's rules, reach your CA and its template. It
requests no certificate. The same checks run at every start of the service.

Run it after a start that fails, or when you think a right is missing.

```powershell
& "C:\Program Files\Hortval\hortval.exe" diag
```

## Two halves

With a service account declared, the report has two halves: what **you** can do,
then what the **service account** can do — the second asked through the control
service, so it runs as that account.

```
diag          : you, the operator — `hortval diag remote` asks the service account
identity      : LAB\t0core-adm (S-1-5-21-...-1108)
configuration : C:\ProgramData\hortval\config.yml

  configuration          as configured
  audit-dir-read         as configured
  logs-destination       as configured
  state-dir-read         as configured  [2ms]
  service-start          as configured
  control-service-start  as configured

All 6 checks pass, for LAB\t0core-adm (S-1-5-21-...-1108).

diag          : the SERVICE account, through the control service
identity      : LAB\gmsa-t0core$ (S-1-5-21-...-1106)
configuration : C:\ProgramData\hortval\config.yml

  configuration          as configured
  configuration-valid    as configured  [1ms]
  workdir-write          as configured  [4ms]
  installation-identity  as configured  [3ms]
  audit-dir-write        as configured  [4ms]
  logs-dir-write         as configured
  database-zone          as configured  [1ms]
  database-connect       as configured  [4ms]
  adcs-template          as configured  [464ms]

All 9 checks pass, for LAB\gmsa-t0core$ (S-1-5-21-...-1106).
What each check did:  hortval diag --detail
```

A check that passes for you and fails for the service account is a
**permission** of that account, not a configuration error.

`hortval diag remote` prints the service account's half only. With no service
account declared, you are both, and both halves run in your console.

## `--detail`

Says what each check found, not only its verdict:

```
  workdir-write          as configured  [4ms]  created, wrote, flushed and removed a file in C:\ProgramData\hortval\workdir
  database-connect       as configured  [3ms]  readable at C:\ProgramData\hortval\workdir\db.sqlite\db.sqlite, 19 tables
  adcs-template          as configured  [608ms]  ca1: CA reachable, template published and usable by this account
```

## A failed check

The service account below is in a group the template denies Enroll to:

```
  adcs-template          NOT as configured  [407ms]  ca1: LAB\gmsa-t0core$ (S-1-5-21-...-1106) is DENIED enrollment on template "HV-v4cng-ec256-deny-l2": the template DENIES Enroll to S-1-5-21-...-1115, which this account holds — and a deny takes precedence over any grant (run `hortval adcs check` for the detail and the fix)

1 of 9 checks FAILED for LAB\gmsa-t0core$ (S-1-5-21-...-1106).
```

A failed line is not always a defect: for an account you deliberately gave few
rights, it can be the expected answer.

`diag` reads the **installed** configuration. Given another file with `-f`, the
service account's half is refused — the control service runs the installed one —
and only your half is printed.

## Exit codes

| Exit | Meaning |
|---|---|
| `0` | the report was produced — read it: a line may still say `FAILED` |
| `1` | nothing to report: the configuration could not be read, or `remote` was asked and there is no other account to ask |
| `2` | bad invocation |
| `69` | (Windows) handing the command to the control service failed |
| `72` | (Windows) this binary is not the one the control service runs: run the binary the service was registered with |

`0` with a failed line is deliberate: the command did its job, which is to
report. Read the lines.
