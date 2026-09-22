---
sidebar_position: 12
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
  operators: 'LAB\Hortval-Operators'
```

| Key | Default | What it is |
|---|---|---|
| `account` | none | the account both services run under — the **name** only |
| `name` | `hortval` | the resident service |
| `ctrl-name` | `hortval-ctrl` | the control service, one registration for every command |
| `operators` | none | the group allowed to **start** the services |

## The password is never stored here

`account` carries a name and nothing else. The installer asks for the password once and registers both services in the same gesture, so the two cannot end up with different credentials — a divergence that would otherwise surface only at the next restart, on one service.

A [group managed service account](https://learn.microsoft.com/en-us/windows-server/security/group-managed-service-accounts/group-managed-service-accounts-overview) needs no password at all: the service manager fetches its secret from the directory. That is the account type we recommend, and this is one of the reasons.

## Service names

Both default to the values shown, so most installations write neither. Name them only when one machine hosts two installations, which is the case the two keys exist for.

The two names must differ. Hortval refuses a configuration where they collide — including the case where only one is set and it happens to equal the other one's default, because the second registration would silently replace the first.

## `operators` — who may start the services

Leave it out and the service manager's own default applies: **administrators only**. That default grants the right to start a service to no broad principal at all, so without this key an operator must be a machine administrator.

Naming a group is what makes the non-administrator model work. The installer then grants that group the right to start, query and — on the resident service — stop the two services.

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
