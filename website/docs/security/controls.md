---
title: "Every Security Control Between ACME Clients and the CA"
sidebar_label: "Security controls"
description: "Every control Hortval applies between ACME clients and your ADCS CA, grouped as prevent, detect, correct and harden, and what stays your responsibility."
---

# Security controls

Hortval stands between your ACME clients and your ADCS certificate authority.
No request reaches the CA unless all of the following hold:

- every name is allowed by the issuance policy the order was created under;
- the client proved it controls each name, with an ACME challenge;
- the CSR carries those names and nothing else, with a key and an algorithm the
  policy accepts.

Anyone who can reach the ACME endpoint can create an account. An account alone
obtains nothing: issuance is decided by the three points above.

This page lists every control Hortval enforces, grouped by what it does:
**prevent** a request that should not be issued, **detect** what happened,
**correct** it, and **harden** the server Hortval runs on. Each line names the
setting that tunes it and links to the page that details it. What stays with you
— the certificate template and the CA — is at the end.

## A small attack surface

What is not there cannot be attacked. Hortval is built to need as little as
possible on the server and to expose as little as possible on the network:

- **One binary.** No web server role (IIS), no runtime and no framework to
  install: the binary is the whole product.
- **One listening port**, in TLS: the ACME endpoint. Hortval has no administration
  interface on the network; it is administered with commands on the server
  itself.
- **Few dependencies**: nine third-party modules, nineteen to twenty-one with
  what they pull in, each upgrade reviewed before it enters a release — see
  [Dependencies & SBOM](./dependencies.md). The configuration parser is
  Hortval's own.
- **No child process** to issue: the default connector talks to ADCS in-process.

## Prevent

### Who may ask for what

| Control | Setting (default) | Details |
|---|---|---|
| Only DNS names may be requested. IP identifiers are refused, and names are normalised before they are checked. | — | [How it works](../intro/how-it-works.md) |
| Each name must match the issuance policy: an exact name (`=host`), a zone with a maximum depth (`.zone/2`), an exact wildcard (`*.zone`) or wildcards down to a depth (`*..zone/3`). `deny` rules are checked first. A policy with no `allow` rule is refused at startup. | `issuance-policies[].dns.allow`, `.deny` | [Issuance policies](../configuration/issuance-policies.md) |
| An order may carry a limited number of names. | `issuance-policies[].max-san` (`100`) | [Issuance policies](../configuration/issuance-policies.md) |
| The policy is chosen when the order is created, and the names are checked against it again at finalization. | — | [Which policy an order uses](../configuration/issuance-policies.md#which-policy-an-order-uses) |
| The client may not choose the validity: `notBefore` and `notAfter` in an order are refused. The validity comes from the certificate template. | — | [Templates that work](../configuration/adcs-templates.md) |
| The client cannot choose the template or the CA: they come from the configuration. | `authorities[]` | [Authorities](../configuration/authorities.md) |
| Requests are accepted only for the host names of `server.url`; any other `Host` is refused. | `server.url` | [Server](../configuration/server.md) |
| The client address is read from a forwarding header only when the connection comes from a proxy you declared. | `server.remote-ip-header`, `server.trusted-proxies` (none) | [Server](../configuration/server.md) |

### Proof of control of each name

| Control | Setting (default) | Details |
|---|---|---|
| HTTP-01, TLS-ALPN-01 and DNS-01. A wildcard name can be proved with DNS-01 only. Each order gets new authorizations: a name proved for one order is proved again for the next. | — | [How it works](../intro/how-it-works.md) |
| Names are resolved by Hortval's own resolvers, chosen per zone: the system resolver or the servers you name. A name outside every configured zone is refused; there is no fallback. | `dns-validation-profiles[].zones` | [DNS validation profiles](../configuration/dns-profiles.md) |
| Hortval connects only to addresses your profile allows: addresses outside `allow-cidrs`, or inside `deny-cidrs`, are dropped. A profile without either list is refused at startup. No range is allowed by default: only what you write applies. | `resolved-ip-policy.allow-cidrs`, `.deny-cidrs` | [DNS validation profiles](../configuration/dns-profiles.md) |
| A CNAME chain is followed for a limited number of links. | `acme.cname-max-hops` (`5`) | [ACME settings](../configuration/acme.md#aliases-and-cname-chains) |
| HTTP-01 redirects: each connection stays on the address being validated. A redirect may point at port 80 or a port you list, is followed for a limited number of hops, and a loop is refused. Following a redirect to another host's addresses is off by default; when on, those addresses pass the same `resolved-ip-policy`. | `acme.http-redirect-ports` (`443`), `acme.http-redirect-max-hops` (`5`), `acme.http-redirect-allow-other-address` (`false`) | [Redirects to another host](../configuration/acme.md#redirects-to-another-host) |
| TLS-ALPN-01: the `acme-tls/1` protocol must be negotiated, and the validation certificate must carry exactly the name, with the critical `acmeIdentifier` extension. | — | — |

### The certificate request (CSR)

| Control | Setting (default) | Details |
|---|---|---|
| The CSR is read twice: by the standard parser, and by a strict one that refuses trailing bytes, duplicate extensions and a SAN list that differs between the two readings. | — | [Certificate model](./certificate-model.md#csr-structural-validation) |
| Subject Alternative Name: DNS names only, each one proved by the order. E-mail, URI, IP address and `otherName` (UPN) are refused. | — | [Certificate model](./certificate-model.md) |
| Subject: a Common Name at most, and it must be one of the proved names. Any other attribute is refused. | — | [Certificate model](./certificate-model.md) |
| Extensions: Subject Alternative Name and Extended Key Usage only. | — | [Certificate model](./certificate-model.md#extensions-and-eku-values) |
| Extended Key Usage: Server Authentication only, unless the policy lists more. | `csr.allowed-extra-eku` (none) | [Issuance policies](../configuration/issuance-policies.md) |
| Keys and signatures: an allow-list, by default RSA of at least 3072 bits, ECDSA on P-256 or P-384, and Ed25519. MD5, SHA-1 and DSA are refused. | `signature.allowed-algorithms`, `.allowed-ec-curves`, `.min-rsa-bits` (`3072`) | [Issuance policies](../configuration/issuance-policies.md) |

### The ACME protocol

| Control | Setting (default) | Details |
|---|---|---|
| Every request is a signed JWS, checked strictly: the URL it was signed for, a nonce, a known algorithm (RSA: RS256 only; ECDSA: ES256/384/512 on the matching curve; Ed25519). | — | [Standards](../reference/standards-compliance.md) |
| Each nonce is single-use. | — | [Standards](../reference/standards-compliance.md) |
| Account keys are bounded: RSA from 2048 to 8192 bits, ECDSA on P-256, P-384 or P-521, Ed25519. | `acme.account-key` | [ACME account keys](../configuration/acme.md#acme-account-keys) |
| An account reads only its own orders, authorizations and certificates. | — | — |
| A revocation is accepted from the account that owns the certificate, or signed by the certificate's own key. | — | [Authorities → Revocation](../configuration/authorities.md#revocation) |
| The ACME endpoint accepts TLS 1.2 and above only, and closes slow connections. | `server.read-header-timeout` (`5s`), `server.read-timeout` (`10s`), `server.write-timeout` (`30s`), `server.idle-timeout` (`60s`) | [Server](../configuration/server.md) |
| Rate limits: per address, per account, on duplicate certificates, on failed validations, on pending authorizations; an address that misbehaves is blocked. | `rate-limiting.*` | [Rate limiting](../configuration/rate-limiting.md) |
| You may require that clients accept your certificate policy before they create an account. | `acme.terms-of-service` (none) | [ACME settings](../configuration/acme.md) |

### Before the first certificate

| Control | Setting (default) | Details |
|---|---|---|
| `hortval adcs check`, `hortval diag` and `hortval install` read the certificate template and compare it with the configuration: the key it signs, the right to enroll, and the usages it grants. A template that would grant more than the policy issues is reported `[!!]`, and `install` does not arm the start. | `install --trust-issued-certificate` | [ADCS → Preflight](../configuration/adcs.md#preflight-your-setup-hortval-adcs-check) |
| `hortval authority issue` and `hortval adcs check --issue` ask the CA for a test certificate under the service account and check it as a client's would be: they tell you whether, right now, the CA issues a certificate that Hortval delivers. | `issued-certificate.emit-test-name` | [Refused certificates and blocked authorities](../administration/authority.md#fix-the-cause-then-unlock) |
| `hortval validate` and the server's start refuse a configuration that could not work, and say why. | — | [Configuration overview](../configuration/overview.md) |

## Detect

| Control | Setting (default) | Details |
|---|---|---|
| Every certificate the CA returns is checked before it is delivered: the key it certifies, its names, its usages, whether it is a CA certificate, its signature, whether it authenticates as a directory account, its issuance policies and its critical extensions. A certificate that fails is never delivered, and the order fails. | `authorities[].issued-certificate` | [What the authority returns](../configuration/authorities.md#what-the-authority-returns) |
| A certificate valid for longer than the authority allows is delivered, but reported: a warning in the log and `exceeds_max_validity` in the audit trail. | `issued-certificate.max-validity-days` (`100`) | [What the authority returns](../configuration/authorities.md#what-the-authority-returns) |
| In `pki` mode, Hortval's own HTTPS certificate goes through the same check. A certificate that fails is not served: it is revoked, its authority is blocked, and the previous certificate stays in service. | — | [TLS certificate manager](../configuration/tls.md) |
| The audit trail records every account, order, issuance and revocation. Each line is signed and chained to the one before it, and the chain starts from the installation identifier. | `audit.enabled` (`true`) | [Audit log](../administration/audit.md) |
| `hortval audit verify` checks the trail, with or without the database, from the fingerprint of the signing key. It returns `0` when the trail holds and `6` when it does not. | — | [Verifying the trail](../administration/audit.md#verifying-the-trail) |
| The audit signing key can be rotated; the old and the new key endorse each other. | — | [Audit log](../administration/audit.md) |
| At startup, a setting that weakens the posture is reported: a rate limit turned off, the audit trail off, CA revocation not propagated. | — | [Logging](../administration/logging.md) |
| `hortval diag` checks the installation as the service account sees it: the configuration, the directories, the database, the CA and the template. | — | [Diagnostics](../administration/diag.md) |

## Correct

| Control | Setting (default) | Details |
|---|---|---|
| A certificate that fails the check is revoked at the CA, with reason *superseded*. | `authorities[].disable-ca-revocation` (`false`) | [What the authority returns](../configuration/authorities.md#what-the-authority-returns) |
| The authority behind a refused certificate is blocked: it accepts no new orders until an operator unlocks it or a test issuance passes. `hortval authority` lists, shows and revokes the refused certificates. | — | [Refused certificates and blocked authorities](../administration/authority.md) |
| A check can be switched off only by a key named after it, set on the authority. Each such key is reported at every start and by `hortval validate` and `hortval install`; `hortval adcs check` marks what it lets through as `[SKIPPED]`; every certificate it lets through is written to the audit trail. | `issued-certificate.unsafe-skip-*` | [Switching a check off](../configuration/authorities.md#switching-a-check-off) |
| An ACME revocation is passed on to the CA, and retried until the CA applies it. | `authorities[].disable-ca-revocation` (`false`) | [Authorities → Revocation](../configuration/authorities.md#revocation) |
| Once a certificate is revoked, its renewal window opens at once: a client that reads ARI renews it at its next check. | `renewal-info.*` | [Renewal Information](../configuration/renewal-info.md) |

## Harden the server

The architecture around the server, its network flows and who signs in to it are on
[Hardening the Hortval server](./host-hardening.md).

| Control | Setting (default) | Details |
|---|---|---|
| Hortval runs as a Windows service under an account of its own — a gMSA is recommended. `install` grants it the right to log on as a service. Running as LocalSystem is reported. | `service.account` | [Windows services](../configuration/service.md) |
| Each directory gets the rights its use requires: the service writes its data and cannot write its configuration. | — | [Installation](../getting-started/installation.md) |
| Three groups, given by SID: operators run Hortval's commands, administrators also replace the binary, auditors read the evidence and nothing else. Groups as broad as *Everyone* or *Domain Users* are refused. | `service.operators`, `.admins`, `.auditors` | [Windows services](../configuration/service.md) |
| A command that hands work to the service is refused from any binary other than the installed one (exit code `72`). | — | [Start, stop, status](../administration/start-stop-status.md) |
| Hortval never holds the CA's private key: the CA signs. | — | [Shared responsibility](./shared-responsibility.md) |
| The only connection outside your network is the licence check, and offline mode removes it. | `license.offline` (`false`) | [Outbound connections](./outbound-connections.md) |
| Each release is signed, with published checksums, an SBOM per binary and the third-party notices. | — | [Verifying release binaries](./verifying-binaries.md) |

## What stays with you

Hortval controls the request and refuses a certificate that carries more than
its configuration allows. What the CA issues, though, is still decided by the
ADCS template, and who else may use that template is decided by the rights set
on it:

- give the template *Server Authentication* only, and *Enroll* to Hortval's
  service accounts only — see [Templates that work](../configuration/adcs-templates.md);
- leave the CA's own settings as described in [Certificate model → ADCS ESC
  attack mitigations](./certificate-model.md#adcs-esc-attack-mitigations) and
  the [ADCS hardening guide](./hardening.md);
- write `resolved-ip-policy` for the networks your clients live in.
