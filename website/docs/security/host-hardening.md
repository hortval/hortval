---
sidebar_position: 3
title: "Hardening the Hortval Server: Target Architecture"
sidebar_label: "Server hardening"
description: "Target architecture for the Hortval server: a dedicated member server, port 443 for ACME clients, a separate admin interface, its tier in Active Directory."
---

# Hardening the Hortval server

The server that runs Hortval holds an enrollment right on your CA: whoever
controls it obtains a server certificate for any name the certificate template
accepts. This page describes the architecture we recommend around it. It gives
directives, not commands: the firewall rules and the policies that implement
them depend on your own tooling.

## Target architecture

<svg
  viewBox="0 0 820 430"
  width="100%"
  preserveAspectRatio="xMidYMid meet"
  role="img"
  aria-label="Target architecture. ACME clients, Tier 1 servers and Linux hosts, reach the service interface of the Hortval server on port 443, and the server reaches them back on ports 80 and 443 to validate challenges. From the same interface the server reaches the issuing CA and the domain controllers in Tier 0, its database, and the DNS servers of its validation profiles. Administration stations reach a separate administration interface. In online mode it also reaches the licensing service, outside your network, over HTTPS. A firewall stands on every side. Workstations have no flow to the server."
  fontFamily="var(--ifm-font-family-base)"
  style={{display: 'block', maxWidth: '760px', margin: '1.75rem auto'}}
  xmlns="http://www.w3.org/2000/svg"
>
  <title>Target architecture of the Hortval server</title>
  <defs>
    <marker id="host-arrow" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto" markerUnits="strokeWidth">
      <path d="M0,0 L7,3 L0,6 Z" fill="var(--ifm-color-emphasis-600)" />
    </marker>
  </defs>

  <rect x="20" y="150" width="190" height="60" rx="8" fill="var(--ifm-background-surface-color)" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" />
  <text x="115" y="176" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ifm-font-color-base)">ACME clients</text>
  <text x="115" y="193" textAnchor="middle" fontSize="11" fill="var(--ifm-color-emphasis-700)">Tier 1 servers, Linux hosts</text>

  <rect x="20" y="290" width="190" height="56" rx="8" fill="var(--ifm-background-surface-color)" stroke="var(--ifm-color-emphasis-400)" strokeWidth="1.5" strokeDasharray="5 4" />
  <text x="115" y="314" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ifm-font-color-base)">Workstations, Tier 2</text>
  <text x="115" y="331" textAnchor="middle" fontSize="11" fill="var(--ifm-color-emphasis-700)">no flow to the server</text>

  <rect x="300" y="120" width="220" height="186" rx="10" fill="var(--ifm-background-surface-color)" stroke="var(--ifm-color-primary)" strokeWidth="2" />
  <text x="410" y="143" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ifm-font-color-base)">Hortval server</text>
  <text x="410" y="159" textAnchor="middle" fontSize="11" fill="var(--ifm-color-emphasis-700)">dedicated member server</text>

  <rect x="312" y="170" width="196" height="42" rx="6" fill="none" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" />
  <text x="410" y="195" textAnchor="middle" fontSize="12" fill="var(--ifm-font-color-base)">service interface</text>

  <rect x="312" y="250" width="196" height="42" rx="6" fill="none" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" />
  <text x="410" y="275" textAnchor="middle" fontSize="12" fill="var(--ifm-font-color-base)">administration interface</text>

  <rect x="600" y="40" width="200" height="164" rx="10" fill="none" stroke="var(--ifm-color-emphasis-400)" strokeWidth="1.5" strokeDasharray="5 4" />
  <text x="614" y="60" fontSize="11" fill="var(--ifm-color-emphasis-700)">Tier 0</text>
  <rect x="615" y="72" width="170" height="44" rx="8" fill="var(--ifm-background-surface-color)" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" />
  <text x="700" y="99" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ifm-font-color-base)">Issuing CA</text>
  <rect x="615" y="142" width="170" height="44" rx="8" fill="var(--ifm-background-surface-color)" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" />
  <text x="700" y="169" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ifm-font-color-base)">Domain controllers</text>

  <rect x="615" y="240" width="170" height="50" rx="8" fill="var(--ifm-background-surface-color)" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" />
  <text x="700" y="262" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ifm-font-color-base)">Database</text>
  <text x="700" y="278" textAnchor="middle" fontSize="11" fill="var(--ifm-color-emphasis-700)">when it is not local</text>

  <rect x="615" y="322" width="170" height="50" rx="8" fill="var(--ifm-background-surface-color)" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" />
  <text x="700" y="344" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ifm-font-color-base)">DNS servers</text>
  <text x="700" y="360" textAnchor="middle" fontSize="11" fill="var(--ifm-color-emphasis-700)">of the validation profiles</text>

  <rect x="320" y="14" width="180" height="52" rx="8" fill="var(--ifm-background-surface-color)" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" />
  <text x="410" y="36" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ifm-font-color-base)">Licensing service</text>
  <text x="410" y="52" textAnchor="middle" fontSize="11" fill="var(--ifm-color-emphasis-700)">outside your network</text>
  <line x1="410" y1="120" x2="410" y2="68" stroke="var(--ifm-color-emphasis-600)" strokeWidth="1.5" strokeDasharray="4 4" markerEnd="url(#host-arrow)" />
  <text x="446" y="98" textAnchor="start" fontSize="10.5" fill="var(--ifm-color-emphasis-800)">HTTPS, none in offline mode</text>

  <rect x="320" y="364" width="180" height="50" rx="8" fill="var(--ifm-background-surface-color)" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" />
  <text x="410" y="394" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ifm-font-color-base)">Administration stations</text>

  <line x1="210" y1="172" x2="310" y2="180" stroke="var(--ifm-color-emphasis-600)" strokeWidth="1.5" markerEnd="url(#host-arrow)" />
  <text x="256" y="142" textAnchor="middle" fontSize="10.5" fill="var(--ifm-color-emphasis-800)">ACME: 443</text>
  <line x1="312" y1="202" x2="212" y2="196" stroke="var(--ifm-color-emphasis-600)" strokeWidth="1.5" markerEnd="url(#host-arrow)" />
  <text x="244" y="236" textAnchor="middle" fontSize="10.5" fill="var(--ifm-color-emphasis-800)">validation: 80, 443</text>

  <line x1="508" y1="180" x2="613" y2="98" stroke="var(--ifm-color-emphasis-600)" strokeWidth="1.5" markerEnd="url(#host-arrow)" />
  <line x1="508" y1="190" x2="613" y2="166" stroke="var(--ifm-color-emphasis-600)" strokeWidth="1.5" markerEnd="url(#host-arrow)" />
  <line x1="508" y1="202" x2="613" y2="260" stroke="var(--ifm-color-emphasis-600)" strokeWidth="1.5" markerEnd="url(#host-arrow)" />
  <line x1="508" y1="210" x2="613" y2="340" stroke="var(--ifm-color-emphasis-600)" strokeWidth="1.5" markerEnd="url(#host-arrow)" />

  <line x1="410" y1="364" x2="410" y2="294" stroke="var(--ifm-color-emphasis-600)" strokeWidth="1.5" markerEnd="url(#host-arrow)" />
  <text x="446" y="333" textAnchor="start" fontSize="10.5" fill="var(--ifm-color-emphasis-800)">remote administration</text>

  <rect x="250" y="150" width="12" height="72" rx="2" fill="var(--ifm-color-emphasis-300)" stroke="var(--ifm-color-emphasis-700)" strokeWidth="1.2" />
  <rect x="555" y="122" width="12" height="172" rx="2" fill="var(--ifm-color-emphasis-300)" stroke="var(--ifm-color-emphasis-700)" strokeWidth="1.2" />
  <rect x="382" y="323" width="56" height="12" rx="2" fill="var(--ifm-color-emphasis-300)" stroke="var(--ifm-color-emphasis-700)" strokeWidth="1.2" />
  <rect x="382" y="88" width="56" height="12" rx="2" fill="var(--ifm-color-emphasis-300)" stroke="var(--ifm-color-emphasis-700)" strokeWidth="1.2" />

  <rect x="20" y="392" width="12" height="22" rx="2" fill="var(--ifm-color-emphasis-300)" stroke="var(--ifm-color-emphasis-700)" strokeWidth="1.2" />
  <text x="40" y="407" textAnchor="start" fontSize="10.5" fill="var(--ifm-color-emphasis-800)">firewall</text>
</svg>

- **A dedicated member server.** Hortval runs on a server of the domain that
  has no other role: not on the CA, not on a domain controller, not beside
  another application.
- **Port 443 only for ACME clients.** The ACME endpoint is the single port
  Hortval listens on, and the only one the client networks reach.
- **A separate administration interface.** Remote administration arrives on a
  second network interface, connected to the administration network, and on no
  other.
- **A firewall on every side.** The server sits in a network segment of its
  own. The flows from the clients, the flows to the CA, the domain controllers,
  the database and the DNS servers, and remote administration each cross a
  filtering point, and the firewall of the server itself applies the same
  table.
- **No flow from workstations.** A workstation is not an ACME client: nothing
  from the user networks reaches the server.

## Network flows

Everything else is closed, inbound and outbound.

| Direction | Peer | Flow | Interface |
|---|---|---|---|
| Inbound | ACME clients | HTTPS on the ACME port, 443 in this architecture | Service |
| Inbound | Administration stations | Remote Desktop, PowerShell remoting | Administration |
| Outbound | ACME clients | HTTP-01 on port 80, TLS-ALPN-01 on port 443 | Service |
| Outbound | DNS servers of the validation profiles | DNS | Service |
| Outbound | Issuing CA | Certificate enrollment (RPC) | Service |
| Outbound | Domain controllers | Kerberos, LDAP, DNS: what any member server needs | Service |
| Outbound | Database server | Only with PostgreSQL or SQL Server; SQLite is local | Service |
| Outbound | Licensing service | HTTPS to `api.hortval.com`; none in offline mode | Service |

The validation flows are the only ones whose destination a client chooses:
Hortval connects to the names a client asks a certificate for. Restrict them at
the firewall to the networks where your ACME clients live.

What leaves your network, and how offline mode removes it, is on
[Outbound connections & licensing](./outbound-connections.md).

## Two interfaces

- **The service interface** carries the ACME endpoint and every flow of the
  product. Set [`server.listen`](../configuration/server.md) to the address of
  this interface, so that the endpoint does not answer on the other one.
- **The administration interface** carries remote administration and nothing
  else: no product flow, no route to the CA or to the database through it. It
  accepts connections from the administration stations only.
- **The server does not route** between the two networks, and its name resolves
  to the service address only.

A server with two interfaces joins two networks without crossing the firewall
between them. Keeping the administration interface to administration alone is
what stops it from becoming a way around that firewall.

## Which tier

In a tiered Active Directory, the CA is Tier 0. The tier of the Hortval server
follows from what its compromise gives. We describe two architectures, and
recommend the first.

### What a compromised server gives

Whoever takes control of the server can use the service account's *Enroll*
right to request, straight at the CA, a server certificate for any name the
template accepts. The issuance policy does not stand in the way: it binds ACME
clients, not the server itself.

It is a web server certificate and nothing more: it carries Server
Authentication only, it does not identify the service account, and it is not a
logon credential for any account. It lets its holder pass for the named server,
which takes two more things: a position on the network between a victim and the
real server, and a protocol that hands over a secret inside TLS, such as a web
form or an LDAP simple bind. Kerberos authentication is not affected: it rests
on the keys of the domain controller, not on its certificate.

### Tier 1 (recommended)

The server is administered as a Tier 1 server, by Tier 1 administrators, from
Tier 1 administration stations. No Tier 0 account signs in to it.

This holds when Tier 0 is administered from its own stations, on its own
network: an attacker who holds a Tier 1 server has no position between a Tier 0
administrator and a domain controller. The victims within reach are Tier 1 and
Tier 2 clients, and what they hand over are their own credentials. The
compromise stays in the tiers the attacker already held.

One directive goes with it:

- **No certificate for Tier 0 names.** The issuance policy leaves out the names
  of the Tier 0 machines: domain controllers, certification authorities, Tier 0
  administration stations. No `dns.allow` rule matches them, and `dns.deny`
  lists the ones an allowed zone would otherwise include (see
  [Issuance policies](../configuration/issuance-policies.md)). The Tier 0
  machines get their certificates the way they do today. This keeps an ACME
  client away from those names; [Detection](#detection) covers the server
  itself.

### Where Tier 1 does not hold

Administer the server as a Tier 0 machine, by Tier 0 administrators from Tier 0
administration stations, when one of these is true:

- **The issuance policy must cover Tier 0 names.**
- **A Tier 0 account signs in over HTTPS, or by LDAP simple bind, from a
  network that is not Tier 0**: to an identity federation service, to the
  console of the hypervisor that hosts the domain controllers, to a password
  vault, to a backup console. A valid certificate for that name, with a
  position on that network, yields a Tier 0 credential.
- **The service account holds *Issue and Manage Certificates*, unrestricted, on
  a CA that also issues authentication certificates.** It then revokes any
  certificate of that CA. Restricting the account to Hortval's template on
  *CA properties → Certificate Managers* removes the case, and so does a CA
  dedicated to server certificates: see
  [the AD CS hardening guide](./hardening.md#least-privilege-for-every-enrollee).

The network flows are the same in both architectures: ACME clients of lower
tiers still reach port 443, as they reach any Tier 0 service that serves them.

## Who signs in

- **Administrators of the server and the operators group, nobody else.** The
  right to sign in, locally or remotely, goes to the groups that administer
  Hortval. Hortval does not grant it: see
  [Windows services](../configuration/service.md#the-group-also-needs-a-way-onto-the-machine).
- **No broad group among the local administrators.** An account allowed to
  administer the server controls a service that enrolls at the CA.
- **Three groups, three duties.** Operators run Hortval's commands,
  administrators also replace the binary, auditors read the evidence and
  nothing else. Keep the three memberships distinct, and none of them broad.

## The service account

- **A group managed service account**, whose password only this server may
  retrieve.
- **A member of the group that holds *Enroll* on the template**, and of no
  other privileged group. It is not an administrator of the server.
- **No interactive use.** Nobody signs in with it.
- **The right to revoke, only if you want it.** Enrollment needs *Read* and
  *Enroll* on the template and *Request Certificates* on the CA, nothing more.
  For a revocation asked by an ACME client to reach the CA, the account also
  needs *Issue and Manage Certificates* on the CA, a higher privilege. Decide
  it with your ACME policy:
  - if your clients must be able to revoke at the CA, grant the role, and
    restrict it to Hortval's template on *CA properties → Certificate Managers*;
  - if revocation stays with your PKI team, do not grant it, and set
    `disable-ca-revocation: true` on the authority.

  Both cases are on [ADCS → Permissions](../configuration/adcs.md#permissions-enrollment-vs-revocation)
  and [Authorities → Revocation](../configuration/authorities.md#revocation).

## Accounts and rights: where each is described

This page says who should hold what. The accounts, the groups and the rights
themselves are set out on the pages below.

| What | Page |
|---|---|
| The accounts and groups of a complete installation, with how the service account is created | [Reference environment](../reference/reference-environment.md#the-accounts) |
| The service account of the Windows services, and what `install` grants it | [Windows services](../configuration/service.md) |
| The operators, administrators and auditors groups, and the principals that are refused | [Windows services → operators](../configuration/service.md#operators--who-may-start-the-services) |
| The rights of the service account on the CA, for enrollment and for revocation | [ADCS → Permissions](../configuration/adcs.md#permissions-enrollment-vs-revocation) |
| The rights on the certificate template | [Templates that work](../configuration/adcs-templates.md#creating-a-template) |
| How to check that the service account may enroll | [ADCS → Enrollment rights](../configuration/adcs.md#enrollment-rights) |
| The permissions of the directories Hortval uses | [Installation](../getting-started/installation.md#where-its-files-go) |

## What is on the disk

The installer sets the permissions of every directory Hortval uses: the service
writes its data and cannot write its configuration. Three things on the server
deserve their own decision:

- **The private key of the ACME endpoint's certificate.**
- **The database credentials**, with PostgreSQL or SQL Server.
- **The audit trail.** Copy it off the server, to a place the administrators of
  the server cannot write to: the copy is verifiable without the database, see
  [Audit log](../administration/audit.md).

What to back up is on [Backup](../administration/backup.md). If an antivirus or
an EDR runs on the server, see [Antivirus & EDR](../administration/antivirus-edr.md).

## Detection

- **Schedule `hortval audit verify`.** It returns a distinct exit code when the
  chain of the audit trail does not hold.
- **Compare the CA with the audit trail.** Every certificate the CA issues at
  the request of the service account matches an issuance recorded by Hortval.
  One that does not was requested outside Hortval, with its account.
- **Watch the template on the CA.** A certificate issued on Hortval's template
  to any other requester means the *Enroll* right has spread.
- **Watch the sign-ins on the server**, and every service installed on it.
