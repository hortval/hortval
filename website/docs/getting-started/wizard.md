---
sidebar_position: 2
title: "ACME Server Quick Start and Setup Wizard"
sidebar_label: "Quick start with the wizard"
description: "Run hortval install with no configuration file on a domain-joined Windows server, answer the wizard's questions, and start the server it installs."
---

# Quick start with the wizard

On Windows, one command asks the questions, writes the configuration and puts
Hortval in place: `hortval install`, with no `-f`. This page follows that path
on a machine joined to the domain of the ADCS CA, up to a running server.

## Before you start

Each of these has its commands, in order, on
[Before you install](prerequisites.md).

- An **elevated** console: registering the services needs it.
- The binary, downloaded (see [Installation → Get the binary](installation.md#step-0--get-the-binary)).
- The **CA name**, as the `Config:` line of `certutil` shows it
  (`PKI.lab.local\LAB-RootCA`, or `PKI\LAB-RootCA`), and a published
  **certificate template** for server certificates. To create one that works,
  with the keys ACME clients send: [Templates that work](../configuration/adcs-templates.md).
- The **account the services will run under**. A group-managed service account
  (gMSA) needs no password, and its name ends with `$`: `LAB\gmsa-t0core$`. Its
  rights — on the template, on the CA, on this
  server — are listed in [Installation → What the service account needs](installation.md#what-the-service-account-needs).
- Optionally, a **group** whose members may start and stop the services without
  being administrators.

## Run it

From the directory that holds the download:

```powershell
.\hortval.exe install
```

It needs a console to answer in: with redirected input it refuses rather than
take the defaults. Press Enter to accept the default shown in `[brackets]`.

## The questions

In the order they come, with what was answered on a test machine (domain
`lab.local`, CA `PKI\LAB-RootCA`):

| question | answered | what it decides |
|---|---|---|
| Listen address | `[:443]` (default) | where the server listens |
| Public URL(s) as seen by ACME clients | `https://t0-core.lab.local` | the name in the server's own certificate and in every URL it hands out. Clients use `<this URL>/acme/directory` |
| Working directory | `[%CONFIGDIR%/workdir]` (default) | where the database and runtime files go, relative to the installed configuration |
| Allow clientAuth in client CSRs? | `[y/N]` (default No) | leave No. acme.sh is then run with `--extended-key-usage serverAuth` (see [acme.sh](../clients/acme-sh.md)). The answer also decides which templates are offered below |
| Authority name | `[ca1]` (default) | the identifier of the CA in the configuration |
| PKI authority backend | `2) adcs` | Microsoft ADCS. `fake` is a built-in test PKI, not for production |
| ADCS connector | `1) adcs` (default) | the in-process connector |
| ADCS CA name | `PKI\LAB-RootCA` | the wizard then lists the templates this CA publishes |
| Template | the number of the server template | the wizard checks it at once (see below) |
| Disable CA-side revocation? | `[y/N]` (default No) | No: a revocation through ACME is also made at the CA (needs the *Issue and Manage Certificates* right) |
| Zone #1 — DNS name | `[lab.local]` (default) | the DNS zone certificates may be issued for. Add more zones at the next prompt |
| Max subdomain depth | `[2]` (default) | how deep under the zone a name may be; the wizard prints examples |
| Wildcards | `1) None` (default) | whether `*.` names are allowed |
| Resolved-IP allow CIDR list | default private ranges | the addresses a validated name may resolve to |
| How should Hortval obtain its own TLS certificate? | `1) pki` (default) | the server's HTTPS certificate is issued by the same CA. Every ACME client must then trust that CA's root |
| Plan sizing: authorities, client servers, database | defaults (1, up to 25, `sqlite`) | each answer names the smallest plan that allows it; the database answer is the one used |
| SQLite directory | `[%WORKDIR%/db.sqlite]` (default) | where the SQLite database goes |
| Licensing — what do you want to do now? | `1) Open a 7-day cold-start window now` | the server can run for 7 days without a licence. The other choices install a `.lic` file, register a `CRT-…` key, or do nothing yet |
| Account the Windows services run under | `1) A group-managed account (gMSA)`, then `LAB\gmsa-t0core$` | the identity of the installation. Later commands run as it. Type the final `$`: without it, the name is taken for a domain account with a password |
| Group allowed to start the services | `LAB\Hortval-Operators` | its members can start and stop the services and run Hortval commands as the service account. Never a broad group such as Domain Users |
| Data directory | `1) C:\ProgramData\hortval` (default) | where the configuration, the database, the audit log and the logs go |
| How does this server reach the Hortval licence backend? | `1) Directly over HTTPS` (default) | a proxy, or no access at all (each licence renewal is then a file you install) |

With PostgreSQL or SQL Server, the wizard writes no password into the configuration, and
says so:

```
The database password is not in this file: `hortval install` asks for it.
```

Prepare the database first: see
[With PostgreSQL or SQL Server](installation.md#external-database).

With `sqlserver` as the database driver, the wizard asks where the instance is
and how Hortval signs in, then probes the instance and writes the encryption
level it measured:

```
SQL Server host [localhost]: DB.lab.local
SQL Server port [1433]:
SQL Server database name [hortval]:
How does Hortval authenticate to SQL Server?
  1) Windows service account (integrated, no secret in the file — Windows only)
  2) SQL credentials (user and password)
Choice [1]:
  The server answered: strict encryption required, certificate verified.
  Encryption: encrypt=strict — encrypted from the first byte, the certificate and name always verified (SQL Server 2022 and later).
```

Name the host as its certificate does (`DB.lab.local`, not `DB`). With the first
choice there is no password at all: the service account needs a login on the
instance, created before the installation.

Right after the template, the wizard reads the CA and the template, as you:

```
  [OK] CA "PKI\LAB-RootCA" reachable
  [OK] template "ACME-Template-Server" is published
  [OK] template requires ECDSA P-256 exactly
  note: enrollment rights are not checked here — they belong to the service
        account, asked further down. `hortval install` checks them as that account.
```

The key the template requires becomes the key of the server's own certificate.

## What it does next

Without another question, it:

1. writes the configuration and checks it with the same validator as
   `hortval validate`;
2. copies the binary to `C:\Program Files\Hortval\hortval.exe` and the
   configuration to `C:\ProgramData\hortval\config.yml`;
3. creates the data tree with its rights, and registers two services: `hortval`,
   which serves, and `hortval-ctrl`, which runs one command at a time for the
   service account and stops;
4. creates the database, opens the cold-start window, and prints the
   **installation key**, the number the licence portal asks for;
5. checks, **as the service account**, that it can work on this machine and
   enroll on the template;
6. arms the start at boot, and removes its working copy of the configuration:
   `C:\ProgramData\hortval\config.yml` is the one the service reads.

The run ends with the state of the installation:

```
done          : boot-arming      hortval now starts on its own at boot, delayed
...
configuration : C:\ProgramData\hortval\config.yml
service       : hortval
state         : STOPPED
runs as       : LAB\gmsa-t0core$
...
installation  : INST-YSAYB4-56M3G7-H849VK-N50RFN-5888CQ
                recorded on T0-CORE, for S-1-5-21-1392218957-823177774-536599661-1106
removed       : config-20261110T175518Z.yml — it was this command's working copy.
                C:\ProgramData\hortval\config.yml is the configuration this installation uses.
```

The service is **not started**: it starts at the next boot, or when you start it.
The exit code is `0`.

To keep a copy of the configuration the questions composed, name it with
`-o <path>`: that file is yours and stays.

:::warning `hortval install` creates no firewall rule
Before you start the server, open its listening port to the ACME clients: see
[Installation → Open the port to ACME clients](installation.md#step-3--open-the-port-to-acme-clients).
:::

## Start the server

`hortval` is not on the `PATH`; use the full path:

```powershell
& "C:\Program Files\Hortval\hortval.exe" start
```

`start` follows the boot and ends with:

```
hortval is running.
```

Check it at any time with `status`, which returns `0` when the service runs and
`6` when it is stopped:

```powershell
& "C:\Program Files\Hortval\hortval.exe" status
```

```
service       : hortval
state         : RUNNING
...
licence       : none
cold-start    : open until 2026-11-17 17:58 UTC (plan free)
```

## Register the licence

Within the 7 days, register the installation with the key from your account
portal:

```powershell
& "C:\Program Files\Hortval\hortval.exe" license register --env prod CRT-XXXXXX-XXXXXX-XXXXXX-XXXXXX-XXXXXX
```

The service can stay running. See [License](license.md) for the other ways
(`.lic` file, air-gapped).

## Then

- Deploy the CA's **root certificate** to the trust store of every ACME client.
- Issue a first certificate: [First certificate](first-certificate.md).

## `hortval init`

`hortval init` asks the configuration questions and only writes the file: it
installs nothing. Use it to prepare a configuration on one machine, review it,
then install it elsewhere with `hortval install -f <file>`.
