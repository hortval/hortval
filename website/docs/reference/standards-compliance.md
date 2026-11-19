---
sidebar_position: 2
title: "ACME Protocol Standards and RFC Compliance"
sidebar_label: "Standards & RFC support"
description: "Which parts of RFC 8555 (ACME), RFC 9773 (ARI) and RFC 5280 (X.509) Hortval supports, which are partial and which are planned, for audits and client choice."
---

# Standards & RFC support

Hortval implements the IETF ACME family of standards. This page documents which parts of each RFC are supported today, which are partial, and which are planned. Use it when auditing Hortval against a compliance requirement or before integrating an ACME client that depends on a specific feature.

## RFC 8555 — ACME core protocol

**Status**: Supported with known gaps documented below.

| Feature | RFC § | Status |
|---|---|---|
| Account create / contact update / key change / deactivate | §7.3 | ✅ |
| `newOrder` and order state machine | §7.4 | ✅ |
| Authorization + challenge dispatch (HTTP-01, DNS-01, TLS-ALPN-01) | §7.5, §8 | ✅ |
| Authorization deactivation (`{"status":"deactivated"}` on a `pending` or `valid` authorization) | §7.5.2 | ✅ its order, if `pending` or `ready`, goes `invalid`; refused with `400 malformed` while the order is `processing`. A deactivated authorization never serves an issuance |
| `finalize` + CSR validation | §7.4 | ✅ |
| `revoke-cert` signed with the account key (`kid`) or the certificate key (`jwk`) | §7.6 | ✅ (propagates to the ADCS CA — see notes) |
| Wildcard issuance (`*.zone`, mixed `zone + *.zone` in one order) | §7.1.4, §8.4 | ✅ |
| `Location` headers and response URLs canonicalization | §7.4 and following | ✅ |
| External Account Binding (EAB) | §7.3.4 | 🔴 not supported in v0.9 / v1.0 — planned for v2.0 |

### Known limitations

#### ADCS revocation propagation

`POST /acme/revoke-cert` propagates to the backing ADCS CA — the certificate is revoked on the CA itself, not only in Hortval's database. Three things to know:

- Revoking on the CA requires the **Certificate Manager** role on the ADCS service account — a higher privilege than enrollment. If the account only holds enrollment rights, turn propagation off per authority with `disable-ca-revocation: true`; revocation then stays in Hortval's database only, and the certificate stays valid at the CA. See [Authorities → Revocation](../configuration/authorities.md#revocation).
- The client gets its `200` at once; Hortval publishes to the CA in the background and tries again on failure.
- A client validating chain status still sees the certificate as valid until the CA **publishes its next CRL** (or its OCSP responder refreshes). That cadence is governed by your ADCS CRL publication schedule, not by Hortval.

#### External Account Binding (EAB) — planned for v2.0

EAB lets you bind a new ACME account to an out-of-band identity (HMAC key shared via your provisioning system). Useful for multi-tenant DevOps deployments where each team is given its own credentials. Not implemented in v0.9 / v1.0 — single-tenant enterprise deployments do not need it. Tracked on the [roadmap](../intro/roadmap.md) for v2.0.

## RFC 9773 — ACME Renewal Information (ARI)

**Status**: Partial — the renewal window is served; the `replaces` field of `newOrder` is accepted and not acted upon.

| Feature | RFC § | Status |
|---|---|---|
| `renewalInfo` directory entry | §3 | ✅ |
| `GET /acme/renewal-info/<certID>` with suggested window + `Retry-After` | §4 | ✅ a revoked certificate gets a window that is already open; an unknown certID gets `404` |
| `newOrder.replaces` validation + persistence + `renewalInfo` window collapse on the replaced cert | §5 | 🟡 field accepted silently — full semantics planned for v1.1 |

### Known limitations

#### `replaces` semantics (planned for v1.1)

A client that sends `newOrder.replaces` gets no `400 malformed`: Hortval accepts the field. It does not:

- reject a second `replaces` of the same certificate with `409 alreadyReplaced`;
- record which certificate replaced which;
- close the replaced certificate's renewal window for other clients holding it.

## RFC 5280 — X.509 certificates

**Status**: Supported.

Hortval checks the certificate **request** (the CSR) before it reaches the CA. What the issued certificate contains is decided by the ADCS template: see [Certificate model](../security/certificate-model.md).

- **Names**: DNS names only, in the Subject Alternative Name, each one covered by a validated authorization. IP addresses, e-mail addresses, UPNs and URIs are refused.
- **Subject**: a Common Name at most, and it must be one of the validated DNS names. Any other subject attribute (O, OU, C…) is refused.
- **Extensions**: Subject Alternative Name and Extended Key Usage only; any other extension is refused.
- **Extended Key Usage**: `serverAuth` only. A CSR asking for another usage (`clientAuth`, `codeSigning`…) is refused, unless the policy lists it in `csr.allowed-extra-eku`. Any Purpose and Certificate Request Agent are refused whatever the policy says.
- **Keys and signature algorithms**: an allow-list per policy or per authority; by default RSA of at least 3072 bits, ECDSA on P-256 or P-384, and Ed25519. Which of them the CA signs is decided by its template.

## Regulatory compliance

This page covers protocol standards. For where Hortval stands against the **EU Cyber Resilience Act** — what is in place, what is in progress, and what has not started — see [EU Cyber Resilience Act](../security/cra-compliance.md).

## Roadmap

The remaining gaps on this page are tracked in the [public roadmap](../intro/roadmap.md).
