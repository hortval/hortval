---
title: "ACME Server Prerequisites on Windows, with Commands"
sidebar_label: "Before you install"
description: "Prepare an Active Directory domain for Hortval: the gMSA, its groups, the DNS name, the ADCS template, and the checks to run before hortval install."
---

# Before you install

What to put in place before `hortval install`, in order, with the command for
each step and the command that checks it. The path is the one of a domain with
one Hortval server, a group-managed service account (gMSA) and an ADCS CA.

The names are those of the [reference environment](../reference/reference-environment.md):
domain `LAB` (`lab.local`), Hortval server `T0-CORE`, CA `PKI\LAB-RootCA`.
Replace them with yours.

| | Where | What | Checked by |
|---|---|---|---|
| 1 | a domain controller | [the service account and its groups](#1-the-service-account-and-its-groups) | `Get-ADServiceAccount`, `Get-ADGroupMember` |
| 2 | the DNS server | [the name ACME clients use](#2-the-name-acme-clients-use) | `Resolve-DnsName` |
| 3 | the CA | [the certificate template and the rights on the CA](#3-the-certificate-template-and-the-rights-on-the-ca) | `certutil -catemplates` |
| 4 | the Hortval server | [the account installed, the CA reachable](#4-on-the-hortval-server) | `Test-ADServiceAccount`, `certutil -ping` |
| 5 | the database server | [the database](#5-the-database), unless you keep SQLite | `hortval install` |
| 6 | the Hortval server | [the firewall rule](#6-the-firewall-rule), once `install` has run | `Test-NetConnection` from another machine |

## 1. The service account and its groups

On a domain controller, with the Active Directory module for Windows PowerShell,
under an account that may create service accounts.

A gMSA needs a KDS root key, which a forest has once. Check that yours has one:

```powershell
Get-KdsRootKey
```

```
...
EffectiveTime          : 8/20/2026 6:11:50 AM
CreationTime           : 8/20/2026 4:11:50 PM
IsFormatValid          : True
DomainController       : CN=DC1,OU=Domain Controllers,DC=lab,DC=local
...
```

If it lists no key, create one first: see
[Reference environment → The accounts](../reference/reference-environment.md#the-accounts).

Create the gMSA, and name the Hortval server as the only computer that may
retrieve its password:

```powershell
New-ADServiceAccount -Name gmsa-t0core `
  -DNSHostName gmsa-t0core.lab.local `
  -PrincipalsAllowedToRetrieveManagedPassword (Get-ADComputer T0-CORE)
```

The command prints nothing when it succeeds. Read the account back:

```powershell
Get-ADServiceAccount gmsa-t0core -Properties PrincipalsAllowedToRetrieveManagedPassword
```

```
DistinguishedName                          : CN=gmsa-t0core,CN=Managed Service Accounts,DC=lab,DC=local
Enabled                                    : True
Name                                       : gmsa-t0core
ObjectClass                                : msDS-GroupManagedServiceAccount
...
PrincipalsAllowedToRetrieveManagedPassword : {CN=T0-CORE,CN=Computers,DC=lab,DC=local}
SamAccountName                             : gmsa-t0core$
SID                                        : S-1-5-21-1392218957-823177774-536599661-1106
```

`SamAccountName` ends with `$`: that is the name to give Hortval,
`LAB\gmsa-t0core$`.

Put the account in a group. The rights on the template and on the CA go to that
group, not to the account:

```powershell
New-ADGroup -Name Hortval-ServiceAccounts -GroupScope Global -GroupCategory Security
Add-ADGroupMember -Identity Hortval-ServiceAccounts -Members (Get-ADServiceAccount gmsa-t0core)
```

Neither prints anything. Check the membership:

```powershell
Get-ADGroupMember Hortval-ServiceAccounts | Select-Object Name, SID
```

```
Name        SID
----        ---
gmsa-t0core S-1-5-21-1392218957-823177774-536599661-1106
```

Create the groups that manage Hortval. Operators start and stop the services
and run Hortval's commands; product administrators also replace the binary;
auditors read the audit trail. What each group may do is on
[Windows services](../configuration/service.md).

```powershell
New-ADGroup -Name Hortval-Operators      -GroupScope Global -GroupCategory Security
New-ADGroup -Name Hortval-Administrators -GroupScope Global -GroupCategory Security
New-ADGroup -Name Hortval-Auditors       -GroupScope Global -GroupCategory Security
```

## 2. The name ACME clients use

ACME clients reach Hortval by the name in its public URL, and the server's own
certificate carries that name. When it is the name of the machine
(`t0-core.lab.local`), the DNS already has it and there is nothing to create.

For a name of its own, check first that it is free:

```powershell
Resolve-DnsName acme.lab.local
```

```
Resolve-DnsName : acme.lab.local : DNS name does not exist
```

Create the alias on the DNS server of the zone, and read it back:

```powershell
Add-DnsServerResourceRecordCName -ZoneName lab.local -Name acme -HostNameAlias t0-core.lab.local
Get-DnsServerResourceRecord -ZoneName lab.local -Name acme
```

```
HostName                  RecordType Type       Timestamp            TimeToLive      RecordData
--------                  ---------- ----       ---------            ----------      ----------
acme                      CNAME      5          0                    01:00:00        t0-core.lab.local.
```

Then resolve it from the Hortval server:

```powershell
Resolve-DnsName acme.lab.local
```

```
Name                           Type   TTL   Section    NameHost
----                           ----   ---   -------    --------
acme.lab.local                 CNAME  3600  Answer     t0-core.lab.local

Name       : t0-core.lab.local
QueryType  : A
TTL        : 1200
Section    : Answer
IP4Address : 192.168.161.30
```

## 3. The certificate template and the rights on the CA

On the CA. Follow [Creating a template](../configuration/adcs-templates.md#creating-a-template)
from its first step to *Grant the rights on the CA*. At the end:

- a template duplicated from **Web Server** is published on the CA;
- `LAB\Hortval-ServiceAccounts` has **Read** and **Enroll** on the template;
- the account that will run `hortval install` has **Read** on the template;
- `LAB\Hortval-ServiceAccounts` has **Request Certificates** on the CA, and
  **Issue and Manage Certificates** for revocations to reach the CA.

## 4. On the Hortval server

In an elevated console, on a server that is a member of the domain:

```powershell
(Get-CimInstance Win32_ComputerSystem).PartOfDomain
```

```
True
```

`Install-ADServiceAccount` belongs to the Active Directory module for Windows
PowerShell. This command installs the module, and changes nothing when it is
already there:

```powershell
Install-WindowsFeature RSAT-AD-PowerShell
```

```
Success Restart Needed Exit Code      Feature Result
------- -------------- ---------      --------------
True    No             NoChangeNeeded {}
```

Install the gMSA on the server, then test it:

```powershell
Install-ADServiceAccount gmsa-t0core
Test-ADServiceAccount gmsa-t0core
```

```
True
```

Read the name of the CA. It is the `Config:` line, and the value Hortval asks
for:

```powershell
certutil
```

```
Entry 0:
  Name:                         "LAB-RootCA"
...
  Config:                       "PKI.lab.local\LAB-RootCA"
...
CertUtil: -dump command completed successfully.
```

Check that the CA answers from this server:

```powershell
certutil -config "PKI.lab.local\LAB-RootCA" -ping
```

```
Connecting to PKI.lab.local\LAB-RootCA ...
Server "LAB-RootCA" ICertRequest2 interface is alive (62ms)
CertUtil: -ping command completed successfully.
```

Check that the CA publishes the template:

```powershell
certutil -config "PKI\LAB-RootCA" -catemplates | findstr /i "ACME-Template-Server"
```

```
ACME-Template-Server: ACME-Template-Server -- Auto-Enroll: Access is denied.
```

The line shows that the template is published. `Access is denied.` is about your
account, which has *Read* on the template and not *Enroll*: see
[Publish the template on the CA](../configuration/adcs-templates.md#publish-the-template-on-the-ca).

## 5. The database

SQLite, the default, needs nothing. With PostgreSQL or SQL Server, create the
database, its schema and Hortval's account before `hortval install`: see
[Installation → With PostgreSQL or SQL Server](installation.md#external-database).

## 6. The firewall rule

`hortval install` creates no firewall rule. Once it has put the binary in place,
open the listening port: see
[Installation → Open the port to ACME clients](installation.md#step-3--open-the-port-to-acme-clients).

## Then

- Get the binary and check it: [Installation → Get the binary](installation.md#step-0--get-the-binary).
- Install by answering the questions: [Quick start with the wizard](wizard.md).
- Or install a configuration you wrote: [Installation](installation.md).
