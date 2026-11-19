---
sidebar_position: 2
title: "How an ACME Order Becomes an ADCS Certificate"
sidebar_label: "How it works"
description: "Follow an ACME order through Hortval: the client registers, proves control of each name and submits a CSR, then your ADCS CA issues the certificate."
---

# How it works

## Architecture Overview

```
ACME Client (certbot, acme.sh, Caddy…)
        │
        │  HTTPS  RFC 8555
        ▼
┌─────────────────────────┐
│       Hortval          │
│                         │
│  ┌─────────────────┐    │
│  │  ACME Server    │    │
│  │  (HTTP handlers)│    │
│  └────────┬────────┘    │
│           │             │
│  ┌────────▼────────┐    │
│  │  Challenge      │    │
│  │  Validator      │◄───┼─── DNS / HTTP / TLS-ALPN
│  └────────┬────────┘    │
│           │             │
│  ┌────────▼────────┐    │
│  │  Issuance       │    │
│  │  Policy Engine  │    │
│  └────────┬────────┘    │
└───────────┼─────────────┘
            │  enroll (in-process)
            ▼
    ┌───────────────┐
    │  Your ADCS    │
    │  (unchanged)  │
    └───────────────┘
```

## Step-by-Step Flow

### 1. Account Registration
The ACME client creates an account on Hortval by submitting a JWK public key. Hortval stores the account and issues a unique account URL.

### 2. Order Creation
The client requests a certificate by submitting a list of DNS identifiers (e.g. `app.corp.internal`, `*.corp.internal`). Hortval chooses the **issuance policy** that covers those names, then creates an order with one authorization per identifier. A name no policy covers is refused here.

### 3. Challenge Validation
For each identifier, the client responds to a DNS-01, HTTP-01, or TLS-ALPN-01 challenge. Hortval validates the challenge asynchronously using its configured DNS validation profile.

The validation profile controls:
- which DNS resolver to use
- which DNS zones are in scope
- which resolved IP ranges are allowed

### 4. Finalization
Once all challenges pass, the client submits a CSR to finalize the order. Hortval checks the CSR against the order's issuance policy, chosen at step 2 (see [Which policy an order uses](../configuration/issuance-policies.md#which-policy-an-order-uses)).

The issuance policy defines:
- which DNS names are allowed
- what key types and sizes are accepted
- which ADCS authority handles the request

### 5. Certificate Issuance
Hortval submits the validated CSR to the configured ADCS authority through its native in-process connector (or `certreq.exe` if you selected the `adcs-cli` connector). The authority issues the certificate according to the configured template.

This step is asynchronous — Hortval polls ADCS until the certificate is ready.

### 6. Certificate Delivery
The signed certificate (PEM chain, without private key) is stored and made available at the certificate URL. The client downloads it with a signed POST-as-GET request (RFC 8555).

## Async Job Engine

Challenge validation and certificate issuance both run as **async jobs**. This decouples the ACME HTTP layer from the potentially slow operations of DNS validation and ADCS polling.

Jobs are persisted in the database. If Hortval restarts mid-operation, jobs resume where they left off.

## Security Model

Hortval checks every certificate request against these rules before it reaches
the CA. What the issued certificate contains is decided by the ADCS template —
see [Templates that work](../configuration/adcs-templates.md).

- **Certificate identity limited to DNS**: SAN contains only the validated DNS names — no IP, UPN, or email
- **No identity fields**: the Subject may carry a `CN` and nothing else — `O`, `OU`, `DC`, `L`, `ST`, `C` and any other attribute are refused
- **Restricted EKU**: Server Authentication (`1.3.6.1.5.5.7.3.1`) only, unless the issuance policy lists more in `allowed-extra-eku`
- **No UPN/email SAN**: prevents ADCS ESC attacks

See [Certificate security model](../security/certificate-model.md) for full details, and [Security controls](../security/controls.md) for every control Hortval enforces.
