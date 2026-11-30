---
sidebar_position: 14
title: "Windows Service Account, Names and Operator Groups"
sidebar_label: "Windows services"
description: "The service section tells the installer which account the two Windows services run under, their names, and which groups may start, administer or audit them."
---

# Windows services

Hortval runs as a Windows service. The installer registers **two** of them under the same account: the resident service that answers ACME, and a *control* service that exists so administrative commands run under that account rather than under whoever typed them.

The `service:` section tells the installer what to register, and who may start it. It is **Windows only** — there is no service manager elsewhere. Without `service.account`, nothing is registered and every command runs in the console, under the account that typed it.

To start, stop and check the services day to day, see [Start, stop, status](../administration/start-stop-status.md).

```yaml
service:
  account: 'LAB\gmsa-t0core$'
  name: hortval
  ctrl-name: hortval-ctrl
  operators: 'S-1-5-21-1392218957-823177774-536599661-1111'   # LAB\Hortval-Operators
```

| Key | Default | What it is |
|---|---|---|
| `account` | none | the account both services run under — the **name** only |
| `name` | `hortval` | the resident service |
| `ctrl-name` | `hortval-ctrl` | the control service, one registration for every command |
| `operators` | none | the **SID** of the group that runs the installation: start, stop, and every Hortval command. Put the group's name in the comment beside it |
| `admins` | none | the **SID** of the group that also owns the binary. Same form as `operators` |
| `auditors` | none | the **SID** of the group that reads the evidence and nothing else. Same form as `operators` |
| `adcs-preflight` | `boot` | when Hortval may run `certutil.exe` to read your CA and your certificate template — see below |

## adcs-preflight: when certutil may run

Hortval reads your CA and your certificate template through `certutil.exe`, and
it does so on both ADCS connectors — the default in-process one included. Three
read-only invocations, listed in full on the
[Antivirus & EDR](../administration/antivirus-edr.md#what-hortval-does-on-the-host)
page.

```yaml
service:
  adcs-preflight: boot        # the default
```

| Value | `hortval diag`, and every start | `hortval adcs check`, `hortval init` |
|---|---|---|
| `boot` *(default)* | asks | asks |
| `on-demand` | does not ask, and says so | asks |
| `never` | does not ask, and says so | **refuses, with exit code 3** |

With `boot`, every start of the service reports whether that account can enroll
on that template — **before** the server tries to obtain its own certificate and
dies on `CERTSRV_E_TEMPLATE_DENIED`, a symptom that reads like a product defect.
The check never refuses a start: an unreachable CA is a transient fault, and
Hortval has no way to tell it from a real one, so it reports and carries on.

:::tip Why you might set `never`
`certutil.exe` is one of the most-watched binaries on Windows — it is a
dual-use tool, and some endpoint-protection products terminate it or the process
that spawned it. If that is your situation, `never` stops Hortval from spawning
it anywhere, including in `hortval adcs check`, whose whole purpose it is. A
switch that left one command out would be one you could not rely on. It exits
**3** there — refused, and a flag overrides it — so a script can tell that
apart from a clean run. `hortval adcs check --force` probes this once anyway,
without you editing the installed configuration of a running machine.

Before you reach for it, read
[how to scope an exclusion precisely](../administration/antivirus-edr.md#the-certutilexe-row-deserves-its-own-paragraph):
your EDR is watching `-urlcache`, `-encode` and `-decode`, and Hortval uses none
of them. Excluding those arguments rather than the binary keeps the protection
you actually want.
:::

`hortval install` does not stop for it either: with `never`, the post-install
check is skipped and reported, so the boot is still armed. An operator who asks
for "no certutil" does not get an installation that refuses to start.

**What `never` costs, and it is stated in the output rather than implied:**
nothing is then known about your CA or your template — not whether the CA
answers, not what key the template requires, not whether the service account may
enroll. Every report says that instead of passing in silence.

An unrecognised value is **refused** at load, naming the three it accepts.
`hortval validate` refuses it exactly as `serve` does.

## The password is never stored here

`account` carries a name and nothing else. The installer asks for the password once and registers both services in the same gesture, so the two cannot end up with different credentials — a divergence that would otherwise surface only at the next restart, on one service.

When the password of a domain account changes, change it in Active Directory
first, then give it to both services, from an elevated console, with the
installed configuration:

```
hortval service credentials -f C:\ProgramData\hortval\config.yml
```

It asks for the new password once, checks it against the account, and writes it
to both services. Nothing is restarted: the running server picks the new
password up at its next start. A successful run prints:

```
verified      : .\hv-svc-test accepted the password
written       : hortval-ctrl
proved        : hortval-ctrl started with the new secret
written       : hortval
done          : hortval takes the new secret at its next start; it is serving on the token it already holds
```

A password the account does not accept is refused, and nothing is written:

```
That is not .\hv-svc-test's password, so nothing was written — the registrations still hold what they held.
```

`--password-stdin` reads the password from standard input,
for an unattended rotation. Exit code `0`: written to both services and checked;
`1`: refused, nothing written; `4`: written to one service only — the console
names which, and running the command again finishes it. The command does not
change the password in the directory, nor the account: changing the account is
`hortval install -f <config> --override-service-account`.

On a gMSA there is nothing to give, and the command says so (exit code `1`):

```
LAB\gmsa-t0core$ has no password: the directory holds its secret, or it has none at all. There is nothing to rotate.
```

A [group managed service account](https://learn.microsoft.com/en-us/windows-server/security/group-managed-service-accounts/group-managed-service-accounts-overview) needs no password at all: the service manager fetches its secret from the directory. That is the account type we recommend, and this is one of the reasons.

## Service names

Both default to the values shown, so most installations write neither. Name them only when one machine hosts two installations, which is the case the two keys exist for.

The two names must differ. Hortval refuses a configuration where they collide — including the case where only one is set and it happens to equal the other one's default, because the second registration would silently replace the first.

## `operators` — who may start the services

Leave it out and the service manager's own default applies: **administrators only**. That default grants the right to start a service to no broad principal at all, so without this key an operator must be a machine administrator.

Naming a group is what makes the non-administrator model work. The installer then grants that group the right to start, stop and query **both** services. `service.operators` requires `service.account`: without a service there is nothing to grant it on, and `hortval validate` refuses the configuration.

### The value is a SID, and the name goes in the comment

```yaml
service:
  operators: 'S-1-5-21-1392218957-823177774-536599661-1111'   # LAB\Hortval-Operators
```

The server never asks the directory at startup, so it stores the group's
identity rather than its label. A SID is also stable: a group renamed in the
directory keeps it.

The comment is not decoration — Hortval reads it and prints it, so the group
appears in reports and refusals by the name you gave it. Keep the two together on
one line.

`hortval init` resolves the group and writes the whole line. To get a SID
yourself:

```powershell
powershell -NoProfile -Command "(New-Object System.Security.Principal.NTAccount('LAB\Hortval-Operators')).Translate([System.Security.Principal.SecurityIdentifier]).Value"
```

`hortval install` refuses a name and hands back the finished line to paste.

:::info The SID and the comment are checked against each other
`hortval validate` resolves the SID and warns when the directory gives it a
different name than the comment says. The running server does the same, in the
background, so it never delays a start and says nothing when the directory
cannot be reached.

A renamed group is the harmless case — update the comment. The case worth the
warning is a SID changed while the comment still names the legitimate group,
which would hand the installation to another group with nothing to show it.
:::

:::warning Members of this group are administrators of the installation
Starting the control service runs **any Hortval subcommand** under the service account: reading and writing its database, its audit log and its working directory.

How far that reaches depends on one thing you control: **keep the service account out of the local Administrators group.** Do that, and this group's power stops at the Hortval installation and goes no further. Put the service account in it, and everything above becomes machine administration granted to whoever is in this group.

Within the installation, though, the power is total. Name a dedicated group.
:::

### Principals that are refused

A group that effectively means "everyone" is rejected, because granting it would hand the installation to every account it covers:

| Principal | |
|---|---|
| `Everyone`, `Anonymous`, `Authenticated Users` | every account, including machine accounts |
| `Interactive`, `BUILTIN\Users`, `BUILTIN\Guests` | anyone who can log on |
| `Pre-Windows 2000 Compatible Access` | historically contains `Everyone` |
| `Domain Users`, `Domain Guests` | the whole domain |
| `Domain Computers` | every machine account in the domain — the one people forget |

The check is made on the **security identifier**, not on the name, so it works the same on a Windows installed in any language. What it cannot see is nesting: a group of your own that *contains* `Domain Users` is accepted. Resolving group membership would require reaching a domain controller, and a check that fails when the directory is briefly unreachable is a check that gets turned off.

### The group also needs a way onto the machine

Starting a service requires a local token, so members of the operators group need a logon right on the host — interactively, or by remote desktop, or through remoting. Without it they are stopped before Hortval is ever involved, by an error that names neither Hortval nor any permission:

```
1385: Logon failure: the user has not been granted the requested logon type at this computer.
```

**Hortval does not grant that right**, and that is deliberate. *Who may log on to this server* is not *who may start this service*; the first is an organisational decision, and taking it silently on your behalf would widen a privilege well beyond what installing a certificate service implies. Grant it yourself, to the same group, through Group Policy or local security policy.

## `admins` and `auditors` — two more groups

```yaml
service:
  account: 'LAB\gmsa-t0core$'
  operators: 'S-1-5-21-1392218957-823177774-536599661-1111'   # LAB\Hortval-Operators
  admins: 'S-1-5-21-1392218957-823177774-536599661-1117'      # LAB\Hortval-Administrators
  auditors: 'S-1-5-21-1392218957-823177774-536599661-1116'    # LAB\Hortval-Auditors
```

Both keys take a SID with the name in the comment, exactly like `operators`, and
the same broad principals are refused. Each is optional.

| | operators | admins | auditors |
|---|---|---|---|
| start and stop both services | yes | yes | no |
| run Hortval commands through the control service | yes | yes | no |
| change the configuration (`config.yml` directory) | yes | yes | no |
| read the audit trail, the logs, the state directory | yes, and write | yes, and write | **read only** |
| replace the installed binary (`C:\Program Files\Hortval`) | no | **yes** | no |
| open a private key | no | yes | no |

`admins` is not the machine's Administrators group: it is the group that owns
*this installation*, and it may update its binary without being a machine
administrator. The machine's administrators and `SYSTEM` keep full access
everywhere.

`auditors` separates reading the trail from being able to switch it off: an
operator can edit `audit.enabled`, an auditor cannot. Its members check the trail
from the files, with `hortval audit verify -dir <directory> -trust <fingerprint>`
— see [Who may verify](../administration/audit.md#who-may-verify).

`hortval init` and `hortval install` write each group as its SID followed by its
name in a comment: keep it that way. The comment is what Hortval prints in its
reports and refusals — without it they show the SID. Hortval also compares it
with the group's name in the directory, for the three keys, and warns when they
differ: either the group was renamed, or the SID now points at another group.
`hortval validate`, the end of the `install` report and the server's log carry
the warning:

```
warning: service.operators: S-1-5-21-1392218957-823177774-536599661-1111 is LAB\Hortval-Operators in the directory, but the comment beside it says LAB\Wrong-Operators. Either the group was renamed — update the comment — or the SID was changed, which would let another group run any Hortval command under the service account
warning: service.admins: S-1-5-21-1392218957-823177774-536599661-1117 is LAB\Hortval-Administrators in the directory, but the comment beside it says LAB\Wrong-Admins. Either the group was renamed — update the comment — or the SID was changed, which would let another group replace the binary this installation runs
warning: service.auditors: S-1-5-21-1392218957-823177774-536599661-1116 is LAB\Hortval-Auditors in the directory, but the comment beside it says LAB\Wrong-Auditors. Either the group was renamed — update the comment — or the SID was changed, which would let another group read the audit trail
```

The check needs Windows and a reachable directory; it does not refuse anything.

A name instead of a SID is refused with the command that resolves it:

```
service.auditors: LAB\Hortval-Auditors is a name, and this key takes a SID — the server must not ask the directory at startup.
```

## Commands run as the service account

With `service.account` declared, a Hortval command that reads or changes the
installation does not run under the account that typed it. The console hands it
to the **control service** (`ctrl-name`), which runs that one command under the
service account and stops; the output and the exit code come back to your
console. Being stopped is the control service's normal state.

| Run through the control service | Run in your console |
|---|---|
| `license install`, `register`, `refresh`, `acknowledge-degraded`, `force-grace` | `install`, `uninstall` |
| `cold-start init`, `extend`, `switch`, `status` | `init`, `validate` |
| `database migrate`, `database check` | `start`, `stop`, `status` (its database half goes through the control service) |
| `backup create` — the service account reads the database; your console writes the file, which your account owns | `backup verify` |
| `audit verify`, `list-servers`, `keys`, `rotate-key`, `revoke-key` | every `service` sub-command |
| `node join`, `rename` | `version` |
| `diag`, `adcs check` | |

Only one command runs at a time. Two exit codes belong to this hand-over, on
every command of the left column:

| Exit | Meaning |
|---|---|
| `69` | the command did not run: handing it to the control service failed |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Run the binary the service was registered with, or put this one in its place ([Replacing an installed binary](../upgrading.md#replacing-an-installed-binary)) |

Any other code is the command's own. The codes of `start` and `stop` are on
[Start, stop, status](../administration/start-stop-status.md).

### Interrupting a command

The command runs in the control service, so the only way to interrupt it is to
stop that service. **Ctrl+C asks first**:

```
You asked to interrupt. The only way to do that is to STOP hortval-ctrl,
which ends the command it is running — there is nothing to leave in the
background, the work happens in that service.

Stop it? [y/N] (Ctrl+C again to stop without answering)
```

`y` stops it; a second Ctrl+C stops it without answering; anything else carries
on, and the next Ctrl+C asks again. With no console to ask on — a script — Ctrl+C
stops it at once. What the command had already done stays done.

From another console, `hortval service cancel` interrupts the command the control
service is running. It needs no elevation for members of `operators` or
`admins`:

```powershell
& "C:\Program Files\Hortval\hortval.exe" service cancel
```

Interrupting a `database migrate` leaves the schema half-applied, so it is refused unless
you add `--force`.

| Exit | Meaning |
|---|---|
| `0` | the command is interrupted — or none was running |
| `1` | refused: nothing is registered under that name, the configuration could not be read, or stopping failed |
| `2` | bad invocation |
| `3` | the command running is a `database migrate`; `--force` overrides |
