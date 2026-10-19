---
sidebar_position: 14
title: Windows Services
---

# Windows Services

Hortval runs as a Windows service. The installer registers **two** of them under the same account: the resident service that answers ACME, and a *control* service that exists so administrative commands run under that account rather than under whoever typed them.

The `service:` section tells the installer what to register, and who may start it. It is **Windows only** — there is no service manager elsewhere, and `serve` never reads this section. The whole section is optional: an installation upgraded from 0.9.5 has none of it, and nothing is claimed or rewritten on its behalf.

```yaml
service:
  account: 'LAB\gmsa-hortval$'
  name: hortval
  ctrl-name: hortval-ctrl
  operators: 'S-1-5-21-1392218957-823177774-536599661-1111'   # LAB\Hortval-Operators
```

| Key | Default | What it is |
|---|---|---|
| `account` | none | the account both services run under — the **name** only |
| `name` | `hortval` | the resident service |
| `ctrl-name` | `hortval-ctrl` | the control service, one registration for every command |
| `operators` | none | the **SID** of the group allowed to **start** the services. Since 0.9.6; put the group's name in the comment beside it |
| `adcs-preflight` | `boot` | when Hortval may run `certutil.exe` to read your CA and your certificate template. Since 0.9.6 — see below |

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

A [group managed service account](https://learn.microsoft.com/en-us/windows-server/security/group-managed-service-accounts/group-managed-service-accounts-overview) needs no password at all: the service manager fetches its secret from the directory. That is the account type we recommend, and this is one of the reasons.

## Service names

Both default to the values shown, so most installations write neither. Name them only when one machine hosts two installations, which is the case the two keys exist for.

The two names must differ. Hortval refuses a configuration where they collide — including the case where only one is set and it happens to equal the other one's default, because the second registration would silently replace the first.

## `operators` — who may start the services

Leave it out and the service manager's own default applies: **administrators only**. That default grants the right to start a service to no broad principal at all, so without this key an operator must be a machine administrator.

Naming a group is what makes the non-administrator model work. The installer then grants that group the right to start, query and — on the resident service — stop the two services.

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
