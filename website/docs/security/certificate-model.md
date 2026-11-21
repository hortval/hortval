---
sidebar_position: 1
title: "Certificate Security Model and ADCS ESC Mitigations"
sidebar_label: "Certificate security model"
description: "The Subject, SAN, extension and CSR rules Hortval enforces on every request, why they are not configurable, and how they mitigate ADCS ESC attacks."
---

# Certificate security model

Hortval enforces a strict identity model on every certificate request. The Subject, SAN and structure rules below are **mandatory and not configurable**; the only setting is the list of extra EKUs a policy may accept (`csr.allowed-extra-eku`).

:::warning The template decides what the certificate contains
Every rule on this page is checked against the CSR and the ACME order before the request reaches the CA. What goes into the certificate, however, is decided by the ADCS template, not by the request.

The template decides the Subject. On a test CA, certificates issued through Hortval to lego and to certbot carry an empty Subject, with the name in the SAN only:

```
subject=
X509v3 Subject Alternative Name: critical
    DNS:t0-core.lab.local
X509v3 Extended Key Usage: 
    TLS Web Server Authentication
```

The template decides the EKU in the same way: a template whose *Application Policies* list Server Authentication and Client Authentication puts both in a certificate requested by certbot, whose CSR asks for no EKU at all.

Hortval therefore reads every certificate the CA returns before delivering it. A certificate is **not delivered** if it certifies a key other than the one requested, lacks a name the order asked for, carries a name the order did not prove, or has an EKU that is not exactly the one its authority issues — the `authorities` entry the request went through. The certificate is revoked at the CA, and its authority is blocked until you unlock it. [Authorities → What the authority returns](../configuration/authorities.md#what-the-authority-returns) lists every check; [Refused certificates and blocked authorities](../administration/authority.md) says what to do when a certificate is refused.

Refusing a certificate does not undo it: it exists at the CA from the moment it is signed. Only a revocation **at the CA** cancels it, and that needs the *Issue and Manage Certificates* right on the CA — see [ADCS → Permissions](../configuration/adcs.md#permissions-enrollment-vs-revocation). With `disable-ca-revocation: true`, Hortval does not revoke it; the certificate is listed for you to revoke.

A template that issues the wrong certificate blocks its authority on the first order. Check the template before going live: its Subject, SAN and Application Policies are what your clients receive — see [Templates that work](../configuration/adcs-templates.md#creating-a-template) and [`hortval adcs check`](../configuration/adcs.md#preflight-your-setup-hortval-adcs-check). See also [Shared responsibility](./shared-responsibility.md), and the [ADCS hardening guide](./hardening.md) for the rest of your CA.
:::

## Core Principle

> ACME proves **control over a DNS identifier** — nothing else.

ACME does not prove organizational identity, user identity, Active Directory account ownership, or authorization to authenticate to AD. Any certificate content beyond validated DNS names cannot be justified by the ACME protocol.

## Subject Rules

### What is allowed

- An **empty Subject**, or
- `CN = one of the validated DNS names`

### What is forbidden

All other Subject fields are rejected:

| Field | Reason |
|---|---|
| `O` (Organization) | Identity claim — not proven by ACME |
| `OU` (Organizational Unit) | Identity claim — not proven by ACME |
| `DC` (Domain Component) | AD-specific — can influence authentication |
| `L`, `ST`, `C` | Identity/location claims |
| Any custom RDN | Not justified by DNS validation |

In Windows and ADCS environments, Subject fields influence certificate-to-account mapping and authentication flows. Allowing arbitrary Subject attributes reintroduces identity confusion and privilege escalation risk.

## Subject Alternative Name Rules

- SAN **must** be present
- SAN entries **must** be `dNSName` only
- DNS names **must** match ACME-validated identifiers

### Forbidden SAN types

| Type | Reason |
|---|---|
| `otherName` (UPN / msUPN) | Enables AD account impersonation |
| `rfc822Name` (email) | Identity claim |
| `uniformResourceIdentifier` | Not proven by ACME |
| `iPAddress` | Not validated via DNS challenge |

## Extension Rules

### Allowed extensions

| Extension | OID | Constraint |
|---|---|---|
| Subject Alternative Name | `2.5.29.17` | DNS names only, no duplicates |
| Extended Key Usage | `2.5.29.37` | Server Authentication (`1.3.6.1.5.5.7.3.1`) only, unless the policy lists more in `csr.allowed-extra-eku` |

A CSR asking for another EKU is refused. The EKU that ends up in the certificate comes from your ADCS template — configure it to grant Server Authentication only. See [Issuance policies](../configuration/issuance-policies.md) for `allowed-extra-eku`.

### Extensions and EKU values

Two rules, checked separately.

**Extensions.** A CSR may carry two extensions: Subject Alternative Name and
Extended Key Usage. Any other is refused — Certificate Policies, Name
Constraints, Authority Information Access, CRL Distribution Points, Microsoft
extensions, and the rest:

```
forbidden extension OID in CSR: <OID> (only SAN or EKU allowed)
```

No setting changes this.

**EKU values.** Inside the Extended Key Usage extension, only Server
Authentication is accepted by default. A CSR asking for any other purpose —
Client Authentication, Smartcard Logon, IP Security… — is refused, unless the
policy lists that purpose in `csr.allowed-extra-eku`, by name (`clientAuth`…) or
by OID. See [Issuance policies](../configuration/issuance-policies.md).
Any Purpose and Certificate Request Agent cannot be listed: `hortval validate`
refuses a configuration that lists them.

:::danger Every extra EKU reopens an ADCS attack path
`allowed-extra-eku` exists for a specific client that cannot work without
another purpose. Each one widens what the certificate can be used for:
*Client Authentication* and *Smartcard Logon* make it a certificate that
authenticates to Active Directory — the [ESC1](#esc1--enrollee-supplied-subject-for-client-authentication)
family. Add one only for the
client that needs it, on a policy restricted to that client's names, and with a
template that grants the same purpose and no more.
:::

## CSR Structural Validation

To prevent ASN.1 smuggling and parsing ambiguity:

- Exactly one `extensionRequest` attribute (`1.2.840.113549.1.9.14`)
- No other CSR attributes
- Exactly one SAN extension
- No duplicate extensions
- No trailing or unused ASN.1 bytes
- Full DER consumed
- Valid CSR signature

Any deviation results in rejection.

## Why This Is Not Configurable

Security boundaries must be enforced in code. Allowing configuration to relax the identity or structure rules would:

- Shift responsibility to operators
- Increase misconfiguration risk
- Complicate audits
- Reintroduce known ADCS vulnerabilities

Hortval enforces a single safe issuance model.

---

## ADCS ESC Attack Mitigations

The ESC numbers follow the nomenclature of the original research (SpecterOps
*Certified Pre-Owned* and its follow-ups, as catalogued by Certipy). Each entry
says what Hortval enforces and what remains yours to configure on the CA and the
template.

### ESC1 — Enrollee-Supplied Subject for Client Authentication

**Attack**: Requester controls Subject or SAN (e.g. UPN) and obtains a certificate usable for AD authentication.

**Mitigations**: No user-supplied Subject identity. No `otherName`/UPN in SAN. The request may ask for Server Authentication only, unless a policy allows more. The certificate the CA returns is delivered only if its usages are exactly those the authority issues (Server Authentication alone by default); see [What the authority returns](../configuration/authorities.md#what-the-authority-returns). `hortval adcs check` reports as `[!!]` any template that grants more.

---

### ESC2 — Any Purpose Certificate Template

**Attack**: A template whose EKU is `Any Purpose`, or that has no EKU at all, issues certificates usable for any purpose, authentication included.

**Mitigations**: A request asking for `Any Purpose` is refused, and no policy can allow it. A certificate the CA returns with `Any Purpose`, or with no EKU at all, is not delivered, whatever `eku` lists; `hortval adcs check` reports such a template as `[!!]`. Give the template *Server Authentication* only — see [Templates that work](../configuration/adcs-templates.md).

---

### ESC3 — Enrollment Agent Certificate Template

**Attack**: Enrollment Agent certificates allow requesting certificates on behalf of other users.

**Mitigations**:
- No delegation of enrollment authority — ACME clients never authenticate to ADCS directly *(architectural)*
- A certificate the CA returns with the Certificate Request Agent EKU is not delivered, whatever `eku` lists; `hortval adcs check` reports such a template as `[!!]`.
- ⚠️ **Operator responsibility**: do not configure `certificate-template` to point at an Enrollment Agent template.

---

### ESC4 / ESC5 / ESC7 — Dangerous Permissions on Templates, PKI Objects or the CA

**Attack**: An attacker who can modify a template (ESC4), a PKI object in Active Directory (ESC5) or the CA itself (ESC7) makes it issue what they want.

**Mitigations**:
- Template selection not exposed to ACME clients — enforced in code, clients cannot influence which template is used
- Enrollment runs under the Hortval service account *(architectural)*
- ⚠️ **Operator responsibility**: create a dedicated ADCS template for ACME issuance and grant *Read* and *Enroll* on it to the group of Hortval's service accounts only. On the CA, *Issue and Manage Certificates* is needed only to propagate revocations, and it is a CA officer right: if you do not grant it, set `disable-ca-revocation: true` — see [Authorities → Revocation](../configuration/authorities.md#revocation).

---

### ESC6 — CA Allows SAN Specification via Request Attributes

**Attack**: With the `EDITF_ATTRIBUTESUBJECTALTNAME2` flag set on the CA, a requester adds a SAN — a UPN, for instance — through the request attributes, outside the CSR.

**Mitigations**: Hortval sends the CA its own request, with the validated DNS names in the CSR and no SAN attribute. `otherName` SAN types are refused in the CSR. ⚠️ **Operator responsibility**: leave the flag off on the CA.

---

### ESC8 — NTLM Relay to AD CS Web Enrollment

**Attack**: NTLM authentication to ADCS is relayed to obtain certificates as another identity.

**Mitigations**: ACME service does not expose ADCS enrollment endpoints. ACME clients never authenticate directly to ADCS.

---

### ESC9 / ESC10 / ESC14 / ESC16 — Weak Certificate Mapping

**Attack**: A certificate is mapped to an AD account through a weak identifier — a UPN, an e-mail, a DNS name — instead of the account's SID.

**Mitigations**: No email, UPN, or URI SANs. Minimal Subject. No identity-bearing attributes. A certificate issued through Hortval carries DNS names and Server Authentication only.

---

### ESC11 — NTLM Relay to AD CS RPC Interface

**Attack**: NTLM authentication is relayed to the CA's RPC enrollment interface (ICPR) when the CA does not require encrypted requests.

**Mitigations**: ACME clients never authenticate to the CA; Hortval enrolls under its own service account. ⚠️ **Operator responsibility**: set `IF_ENFORCEENCRYPTICERTREQUEST` on the CA.

---

### ESC12 — CA Private Key on a YubiHSM2

**Attack**: A CA that stores its private key with the YubiHSM2 key storage provider lets anyone with a shell on the CA server extract the key and forge certificates.

**Mitigations**: Hortval never runs on the CA server and never handles the CA's key. ⚠️ **Operator responsibility**: run Hortval on a server of its own, not on the CA.

---

### ESC13 — Issuance Policy Linked to a Group

**Attack**: A template carries an issuance policy whose OID is linked to an AD group (`msDS-OIDToGroupLink`): authenticating with a certificate that bears it grants that group's membership.

**Mitigations**: The certificate has to be one that authenticates a client. The request may ask for Server Authentication only, unless a policy allows more. A certificate the CA returns is not delivered if it carries an issuance policy that the authority's `issued-certificate.allowed-issuance-policies` does not list; see [What the authority returns](../configuration/authorities.md#what-the-authority-returns). ⚠️ **Operator responsibility**: list a policy there only once you have checked that no group is linked to it.

---

### ESC15 — Application Policy Injection in V1 Templates (EKUwu, CVE-2024-49019)

**Attack**: On an unpatched CA, a version 1 template whose subject is supplied in the request honours Application Policies injected in the CSR.

**Mitigations**: The CSR may carry the Subject Alternative Name and Extended Key Usage extensions only: an Application Policies extension is refused before the request reaches the CA. A certificate the CA returns is not delivered if its Application Policies differ from its EKU. Templates built as described in [Templates that work](../configuration/adcs-templates.md) are version 4.

---

### ESC17 — Enrollee-Supplied Subject for Server Authentication

**Attack**: A template with *Supply in the request* and Server Authentication, enrollable by ordinary accounts, lets anyone obtain a server certificate for any name — an internal server's, to impersonate it.

**Mitigations**: This is the shape of the template Hortval needs. Hortval asks for a name only after the ACME client has proved it controls it, and only within the issuance policy. ⚠️ **Operator responsibility**: grant *Enroll* on that template to Hortval's service accounts only, never to *Authenticated Users* or *Domain Users*: otherwise anyone can bypass Hortval and request from the CA directly.

---

### Certificate Lifetime

**Attack**: A misissued certificate stays valid until it expires.

**Mitigations**:
- All certificate operations are recorded in the [audit trail](../administration/audit.md), each line signed and chained to the one before *(enforced)*
- ACME protocol supports automated renewal — clients can request new certificates before expiry *(architectural)*
- ⚠️ **Shared responsibility**: certificate validity comes from your ADCS template — configure it with a short validity period (30–90 days recommended); Hortval honors the template's validity as-is. See [Shared responsibility](./shared-responsibility.md).

## Lifecycle Protections

The rules above apply at issuance time. Two additional protections operate around the certificate's lifetime:

### Anti-DoS: Pending Authorizations Cap

Clients that create orders but never finalize them leave pending authorizations behind. Without a cap, this is a silent storage-growth DoS. Hortval refuses new orders when the account already has too many pending authorizations.

| Property | Default | Configurable |
|---|---|---|
| Max in-flight | 300 | `rate-limiting.pending-authorizations.max` |
| Disable | — | `rate-limiting.pending-authorizations.enabled: false` |

The default holds three orders of 100 names, so one account can serve a whole
fleet. Expired authorizations and those of a failed order are not counted, and
an identical `newOrder` receives the pending order instead of a new one: an
account that abandons or retries orders does not lock itself out.

See [Rate limiting](../configuration/rate-limiting#pending-authorizations).

### Anti-Misconfig: Failed Validation Limit

A misconfigured ACME client (broken DNS, port 80 closed, wrong TLS-ALPN) will keep retrying validations indefinitely, burning CA worker capacity. Hortval keeps an in-memory counter per `(account, hostname)` and refuses new authorizations once that counter is at cap.

| Property | Default | Configurable |
|---|---|---|
| Cap | 5 failed validations | `rate-limiting.failed-validation.max-per-window` |
| Window | 1h | `rate-limiting.failed-validation.window` |
| Disable | — | `rate-limiting.failed-validation.enabled: false` |

The counter decays continuously, so a transient outage that produces a few failures clears within minutes. The check at order-creation time is non-consuming — only actual challenge failures count.

See [Rate limiting](../configuration/rate-limiting#failed-validation).

### Anti-Runaway: Duplicate Certificate Limit

A misconfigured or compromised ACME client can loop on the same domain and burn through CA resources — the "2000 certs for one site" failure mode. Hortval caps repeat issuance of the same FQDN set per account within a rolling time window.

| Property | Default | Configurable |
|---|---|---|
| Cap | 5 issuances | `rate-limiting.duplicate-certificate.max-per-window` |
| Window | 168h (7 days) | `rate-limiting.duplicate-certificate.window` |
| Disable | — | `rate-limiting.duplicate-certificate.enabled: false` |

The set is canonicalised (lowercased, sorted, deduplicated, wildcards preserved). **Revoked certificates are excluded** so legitimate post-revocation reissuance is not blocked. When the limit is hit, the response is HTTP 429 with a precise `Retry-After` (the moment the oldest in-window certificate falls out of the window).

See [Rate limiting](../configuration/rate-limiting#duplicate-certificate).

### Forced Renewal via ARI

Hortval implements ACME Renewal Information (RFC 9773). For a **revoked** certificate, the suggested renewal window collapses to `[now, now]`, telling a client that reads it (Caddy, acme.sh, lego) to renew immediately; certbot 4.0 does not read it. This makes revocation a usable rollover tool for key compromise, template misconfiguration, or rotation.

For other certificates, the window opens at two thirds of the lifetime by default, so the renewals of a fleet spread out instead of arriving together.

See [Renewal Information](../configuration/renewal-info).
