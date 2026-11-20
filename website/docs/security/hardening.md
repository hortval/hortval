---
sidebar_position: 99
title: "ADCS Hardening for ACME: Shared Responsibility"
sidebar_label: "ADCS hardening & shared responsibility"
description: "Hortval does not replace AD CS hardening. See which risks it covers and which stay with your CA and templates: validity, EKUs (ESC3), enrollment rights (ESC4/5)."
---

# ADCS hardening & shared responsibility

Hortval bridges ACME to your existing PKI; it does not replace your AD CS
hardening. Several well-known AD CS misconfiguration classes (the "ESCx" escalation
paths) live **in the CA and template configuration you operate**, not in Hortval.
This page maps those boundaries so you can review them with your PKI/AD team during
deployment — what Hortval handles, and what stays on your side.

None of the items below are Hortval defects; they are properties of the
surrounding environment worth confirming together.

---

## Certificate validity periods

**Where it's handled**: for ADCS authorities, certificate validity comes entirely
from the ADCS template. Hortval honors it as-is (the 90-day limit only applies to
the built-in `fake` test PKI).

**What Hortval checks**: the validity period, on the issued certificate. This
check never refuses: a certificate valid for longer than the authority's
`max-validity-days` is still delivered, with a warning — see [Authorities → What the authority returns](../configuration/authorities.md#what-the-authority-returns).

**To confirm together**: that your templates issue appropriately short-lived
certificates for the use case.

---

## Extended Key Usage on the issued certificate (incl. ESC3)

**Where it's handled**: the EKUs on the issued certificate are defined by the ADCS
template, not by Hortval. Hortval constrains what an ACME **client** may request
in its CSR (Server Authentication only; extra EKUs are rejected unless you allow
them via `csr.allowed-extra-eku`) — but the template decides what the issued
certificate carries. A template that hands out the Certificate Request Agent EKU
(`1.3.6.1.4.1.311.20.2.1`, also called Enrollment Agent) or Any Purpose is the
classic ESC3 case.

**What Hortval checks**, before and after issuance:

- **before**: [`hortval adcs check`](../configuration/adcs.md#preflight-your-setup-hortval-adcs-check)
  and the ADCS preflight at each start read the template, and report it when it
  grants EKUs the authority does not issue;
- **after**: every certificate the CA returns goes through the checks on the
  issued certificate, the EKU check among them, and one that fails is not delivered.

What each check refuses is on [Certificate security model](./certificate-model.md).

**To confirm together**: that the template grants only the EKUs the certificate
actually needs. This is owned by whoever creates the template.

---

## Service-account enrollment permissions (ESC4/ESC5)

**Where it's handled**: architectural on the Hortval side — Hortval enrolls under
its own service account (in-process with the native connector, or via `certreq.exe`
with `adcs-cli`), so ACME clients never authenticate to ADCS directly. The
permissions that account holds on the template are set in AD, which Hortval cannot
change or fully verify.

**What Hortval checks**: [`hortval adcs check`](../configuration/adcs.md#preflight-your-setup-hortval-adcs-check),
and the ADCS preflight at each start, check that the service account may enroll
on the template. Rights beyond Enroll are not checked.

**To confirm together**: that the service account has only what it needs (Enroll,
plus the Certificate Manager role only if you want CA-side revocation) — not
Write / Manage on the template.

---

## Audit logging

**Where it's handled**: Hortval ships a dedicated, tamper-evident audit trail (JSONL,
each line signed and chained to the one before it, verifiable via
`hortval audit verify`) covering account, order,
challenge, issuance and revocation events — independent of the application log. See
[Audit log](../administration/audit.md).

**To confirm together**: retention, off-host shipping and access control for that
log file, which remain on your operational side.

---

## The Hortval host

**Where it's handled**: the installer applies strict permissions to every
directory Hortval uses, and every file Hortval writes is created with them.
Permissions are not inherited from the parent folder, so the read access that
local users normally get there does not apply. Each directory is open only to
the accounts that need it: the service account and the
[operators group](../configuration/service.md#operators--who-may-start-the-services)
you declare.

This lowers the risk on a shared server, but does not remove it: every other
user or application that can sign in still starts from a local account. And an
account allowed to operate a service that runs as LocalSystem is, in effect, an
administrator of the machine — no permission set by Hortval can hold it back.

**Recommendation**: run Hortval on a **dedicated Windows server**, where only the
operators who administer it can sign in. Our security assessments assume this
deployment.

**To confirm together**: who can sign in to the server, and which other services
run on it.

---

## Enforced entirely by Hortval (for reference)

Handled in Hortval code, no operator action needed. These rules apply to the
**request** Hortval forwards to the CA; what the issued certificate carries is
decided by the certificate template (see
[Extended Key Usage on the issued certificate](#extended-key-usage-on-the-issued-certificate-incl-esc3)):

- Subject validation: only empty or `CN=<dns>` accepted
- SAN validation: DNS names only — no otherName/UPN/email/IP/URI
- Client CSR EKU: constrained to Server Authentication; extra EKUs rejected unless explicitly allowed via `csr.allowed-extra-eku`
- Template selection: never exposed to ACME clients
- CSR structural validation: no ASN.1 smuggling or duplicate extensions
