---
title: "Reference Environment Used in the Examples"
sidebar_label: "Reference environment"
description: "The Active Directory lab that every example on this site comes from: its machines, names, accounts and configuration. Replace them with your own."
---

# Reference environment

The examples on this site — configuration blocks, commands and the output they
print — come from one Active Directory environment. Its names and identifiers
are the same on every page: replace them with yours.

## The machines

```
 ┌─────────────────────────┐        ┌────────────────────────────────┐
 │ DC1                     │        │ PKI                            │
 │ Active Directory, DNS   │        │ ADCS — CA "PKI\LAB-RootCA"     │
 │ domain LAB (lab.local)  │        │ templates                      │
 │ gMSA, groups            │        │   ACME-Template-Server         │
 └────────────┬────────────┘        │   ACME-Template-Server-RSA-KSP │
              │                     └───────────────┬────────────────┘
              │ Kerberos, LDAP                      │ enrollment (DCOM/RPC)
              │                                     │
 ┌────────────┴─────────────────────────────────────┴──────────────┐
 │ T0-CORE — member server, runs Hortval                            │
 │   services hortval, hortval-ctrl   run as LAB\gmsa-t0core$       │
 │   https://t0-core.lab.local        (ACME on port 443)            │
 │   binary  C:\Program Files\Hortval\hortval.exe                   │
 │   data    C:\ProgramData\hortval                                 │
 └───────────────────────────────┬──────────────────────────────────┘
                                 │ ACME (HTTPS) ↑   validation ↓ (HTTP-01 port 80,
                                 │                  TLS-ALPN-01 port 443, DNS-01)
 ┌───────────────────────────────┴──────────────────────────────────┐
 │ ACME clients — certbot, lego, acme.sh, Caddy                      │
 │ names under lab.local                                             │
 └───────────────────────────────────────────────────────────────────┘
```

`T0-CORE` is the name of that machine in the test environment; Hortval needs a
member server of the domain, with nothing particular about its name.

## Names and identifiers

| What | Name | SID |
|---|---|---|
| Domain | `LAB` (`lab.local`) | `S-1-5-21-1392218957-823177774-536599661` |
| Hortval server | `T0-CORE`, `t0-core.lab.local` | computer account `LAB\T0-CORE$`: `…-1105` |
| Service account (gMSA) of this server | `LAB\gmsa-t0core$` | `…-1106` |
| Group of Hortval's service accounts — holds the rights on the templates and the CA | `LAB\Hortval-ServiceAccounts` | `…-1118` |
| Administrators of the Hortval server — run `hortval init` and `install`; read the templates | `LAB\Admin-T0-CORE` | `…-1107` |
| Operators — start and stop the services, run Hortval's commands | `LAB\Hortval-Operators` | `…-1111` |
| Product administrators — also replace the binary | `LAB\Hortval-Administrators` | `…-1117` |
| Auditors — read the audit trail | `LAB\Hortval-Auditors` | `…-1116` |
| Certificate authority | `PKI\LAB-RootCA` | — |
| ECDSA P-256 template | `ACME-Template-Server` | — |
| RSA 3072 template | `ACME-Template-Server-RSA-KSP` | — |
| Names certificates are issued for | under `lab.local` | — |

Examples that are not about this environment — issuance policies, DNS profiles,
client names — use the domain `corp.internal`, with the Hortval server at
`https://acme.corp.internal`.

What each group may do is on [Windows services](../configuration/service.md);
the templates are described on [Templates that work](../configuration/adcs-templates.md).

## The accounts

On a domain controller, with the Active Directory PowerShell module, under the
account that creates the gMSA.

A gMSA needs a KDS root key, created once per forest. Check whether the forest
has one:

```powershell
Get-KdsRootKey
```

If it lists a key, do not create another: go on to the gMSA. Only an account
with rights on the forest's configuration sees the keys: under another account
the command returns nothing even when a key exists, so an empty answer proves
nothing there.

If the forest has no KDS root key, create it **the day before** you install
Hortval. It becomes usable 10 hours after it is created — until then
`New-ADServiceAccount` refuses to create the gMSA:

```powershell
Add-KdsRootKey -EffectiveImmediately
```

To install the same day, date the key 10 hours back and force its replication
to every domain controller first — a domain controller that has not received it
cannot give the gMSA its password:

```powershell
Add-KdsRootKey -EffectiveTime ((Get-Date).AddHours(-10))
repadmin /syncall /AdeP
```

The gMSA, whose password the Hortval server may retrieve:

```powershell
New-ADServiceAccount -Name gmsa-t0core `
  -DNSHostName gmsa-t0core.lab.local `
  -PrincipalsAllowedToRetrieveManagedPassword (Get-ADComputer T0-CORE)
```

`-DNSHostName` is required by `New-ADServiceAccount` for a gMSA; Hortval does not
use it. `-PrincipalsAllowedToRetrieveManagedPassword` names the server that runs
Hortval: only that computer can use the account.

One gMSA per server, and one group holding every service account Hortval runs
under — a domain account with a password included: the rights on the templates
and on the CA go to that group, not to each account.

```powershell
New-ADGroup -Name Hortval-ServiceAccounts -GroupScope Global -GroupCategory Security
Add-ADGroupMember -Identity Hortval-ServiceAccounts -Members (Get-ADServiceAccount gmsa-t0core)
```

![Members of Hortval-ServiceAccounts](/img/adcs/dsa-members.png)

The other members are the accounts the test environment also runs Hortval
under: `svc-t0core`, a domain account with a password, and `T0-CORE$`, the
computer account, which is the identity that enrolls when the service runs as
`NetworkService`.

The three groups that manage Hortval, global security groups:

```powershell
New-ADGroup -Name Hortval-Operators      -GroupScope Global -GroupCategory Security
New-ADGroup -Name Hortval-Administrators -GroupScope Global -GroupCategory Security
New-ADGroup -Name Hortval-Auditors       -GroupScope Global -GroupCategory Security
```

On the Hortval server, the gMSA is then installed and checked:

```powershell
Install-ADServiceAccount gmsa-t0core
Test-ADServiceAccount gmsa-t0core
```

```
True
```

Hortval's configuration names the groups by **SID**:

```powershell
(Get-ADGroup Hortval-Operators).SID.Value
```

```
S-1-5-21-1392218957-823177774-536599661-1111
```

The rights the service account needs on the template and on the CA are listed
in [Installation → What the service account needs](../getting-started/installation.md#what-the-service-account-needs).

## The configuration

`C:\ProgramData\hortval\config.yml`, as `hortval install -f` puts it in place:

```yaml
server:
  listen: ":443"
  url:
    - "https://t0-core.lab.local"

workdir: "%CONFIGDIR%/workdir"

database:
  driver: sqlite
  dir: "%WORKDIR%/db.sqlite"

service:
  account: 'LAB\gmsa-t0core$'
  operators: 'S-1-5-21-1392218957-823177774-536599661-1111'   # LAB\Hortval-Operators
  admins: 'S-1-5-21-1392218957-823177774-536599661-1117'      # LAB\Hortval-Administrators
  auditors: 'S-1-5-21-1392218957-823177774-536599661-1116'    # LAB\Hortval-Auditors

tls-certificate-manager:
  bundles:
    - name: server
      mode: pki
      authority: ca1
      key:
        type: ecdsa
        curve: P-256

dns-validation-profiles:
  - name: default
    zones:
      - suffixes:
          - "lab.local"
        system: true
    resolved-ip-policy:
      allow-cidrs:
        - "10.0.0.0/8"
        - "172.16.0.0/12"
        - "192.168.0.0/16"

authorities:
  - name: ca1
    type: adcs
    configuration:
      ca-name: "PKI\\LAB-RootCA"
      certificate-template: "ACME-Template-Server"
    signature:
      allowed-algorithms:
        - ECDSA-SHA256
      allowed-ec-curves:
        - P-256

issuance-policies:
  - name: default
    dns:
      allow:
        - ".lab.local/2"

policy-bindings:
  - policy: default
    authorities:
      - ca1
```

ACME clients use `https://t0-core.lab.local/acme/directory`, and trust the root
of `PKI\LAB-RootCA`.
