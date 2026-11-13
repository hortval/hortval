---
sidebar_position: 1
slug: /
title: What is Hortval? (formerly Certeasy)
sidebar_label: What is Hortval?
description: Hortval — formerly Certeasy — is an on-premise ACME server that automates TLS certificate issuance from your internal Microsoft ADCS PKI, without exposing it and without leaving your network.
---

# What is Hortval (Certeasy)?

:::info Certeasy is now Hortval
Same product, same team, new name. If you are running **0.9.4**, its binary and
commands are still named `certeasy`: pick that version in the version menu, and
see [Upgrading](../upgrading.md) for what changes.
:::

Hortval is an **on-premise ACME server** that bridges standard ACME clients (certbot, acme.sh, Caddy, Traefik…) with your internal **Active Directory Certificate Services (ADCS)** PKI.

It lets you automate TLS certificate issuance inside your organization — without relying on any external cloud service, without exposing your PKI, and without changing your existing infrastructure.

## The Problem

Active Directory takes care of Windows machines: certificates are deployed automatically through Group Policy, no one has to think about it.

Linux servers, reverse proxies, load balancers, and containers are a different story. ADCS was never designed for them, so teams fill the gap however they can:

- Certificates managed manually, renewed by hand → forgotten renewals, outages
- Custom scripts around `certreq.exe` → fragile, hard to audit, breaks on updates
- External CAs for internal services → certificates issued outside your network, outside your policies

## The Solution

Hortval sits between your ACME clients and your ADCS. It:

1. Exposes a standard ACME endpoint that any ACME client can talk to
2. Validates the ACME challenge — `dns-01`, `http-01` or `tls-alpn-01` — to confirm ownership of the requested domain
3. Submits the CSR to your ADCS authority in-process (no child process), with a `certreq.exe` connector available as a fallback
4. Returns the signed certificate to the ACME client

Your ADCS never changes. Your ACME clients don't know they're talking to an internal CA. Everything stays inside your network.

## Security first

A gateway to your CA is only worth it if it never asks for a certificate it
should not. Hortval refuses by default and lets you widen, never the reverse:

- **No request reaches your CA unchecked.** Every name must be allowed by your
  issuance policy and proved by an ACME challenge; the CSR may carry those names
  and nothing else — no UPN, no e-mail, no extra extension — read twice, by two
  parsers.
- **Your template is checked too.** `hortval install` reads the certificate
  template and does not arm the start when it would issue more than your policy
  allows.
- **Little to attack.** One binary, one TLS port, no web server role and no
  runtime to install, nine third-party modules.
- **Everything leaves evidence.** Every account, order, issuance and revocation
  is in an audit trail signed line by line, which `hortval audit verify` checks
  on a copy, without the database.
- **The server is locked down.** A service account of its own, rights set per
  directory, separate operator, administrator and auditor roles, and no
  connection outside your network in offline mode.

Every control, with the setting that tunes it: [Security controls](../security/controls.md).

## Key Properties

| Property | Detail |
|---|---|
| **100% on-premise** | Certificates, keys, names and ACME accounts never leave your network. The only outbound connection is the licence check, and offline mode removes it ([Outbound connections](../security/outbound-connections.md)) |
| **Standard protocol** | RFC 8555 ACME + RFC 9773 ARI (read-only) — works with any ACME client. See [Standards & RFC support](../reference/standards-compliance.md) for the detailed conformance matrix. |
| **ADCS-native** | Connects to ADCS in-process — no `certreq.exe` child process, no ADCS changes required (a `certreq.exe` connector remains available as a fallback) |
| **Secure by default** | Conservative defaults: RSA 3072-bit minimum, strict algorithm allow-list |
| **Hardened against ADCS attacks** | The request sent to your CA carries validated DNS names only — no UPN, `otherName`, email or arbitrary Subject. What the CA adds is set by your template: see [Hardening](../security/hardening.md). Every control is listed on [Security controls](../security/controls.md) |
| **Isolated networks** | Runs with no outbound connection at all: set `license.offline: true` and install the licence file by hand, with `hortval license install` — see [Outbound connections](../security/outbound-connections.md#turning-it-off--offline-mode) |
| **Auditable** | Full audit log of all certificate operations |

## What Hortval Is Not

- Not a CA — it delegates issuance to your existing ADCS
- Not a cloud service — it runs entirely inside your infrastructure
- Not a replacement for your PKI — it automates access to it
