---
sidebar_position: 4
title: "Issuance Policies: Allowed DNS Names, Keys and EKUs"
sidebar_label: "Issuance policies"
description: "An issuance policy tells Hortval which DNS names a client may request, which keys and signatures it may use, and which extended key usages its CSR may carry."
---

# Issuance policies

Issuance policies define **which certificate requests Hortval will accept** and what constraints apply. Every order is evaluated against an issuance policy before any certificate is issued.

## Configuration

```yaml
issuance-policies:
  - name: corp-server
    dns-validation-profile: internal-default
    dns:
      allow:
        - ".corp.internal/3"
        - "*.corp.internal"
      deny:
        - "=forbidden.corp.internal"
    signature:
      allowed-algorithms:
        - "RSA-SHA256"
        - "RSA-SHA384"
        - "RSA-SHA512"
        - "ECDSA-SHA256"
        - "ECDSA-SHA384"
        - "ED25519"
      min-rsa-bits: 3072
      allowed-ec-curves:
        - "P-256"
        - "P-384"
```

## Fields

| Field | Required | Description |
|---|---|---|
| `name` | Yes | Unique policy name |
| `dns-validation-profile` | Conditional | Profile to use for challenge validation. Required if more than one profile exists. |
| `dns.allow` | Yes | DNS scope rules (see below). Must not be empty. |
| `dns.deny` | No | DNS names to explicitly reject |
| `max-san` | No | Maximum DNS SAN entries in one order. Default: `100`. `0` takes the default; a negative value is refused. It may not exceed `rate-limiting.pending-authorizations.max` nor `rate-limiting.order-creation.san-budget-per-account-per-hour` — see [Limits and the largest order](./rate-limiting.md#limits-and-the-largest-order). |
| `signature.allowed-algorithms` | No | Allowed signing algorithms. Empty = secure defaults. **A non-empty list replaces the defaults — it does not add to them.** |
| `signature.min-rsa-bits` | No | Minimum RSA size of the key in the CSR. Default: `3072`. Floor: `2048`. It does not apply to the ACME account key, which [`acme.account-key`](./acme.md#acme-account-keys) governs. |
| `signature.allowed-ec-curves` | No | Allowed EC curves. Empty = secure defaults. **A non-empty list replaces the defaults — it does not add to them.** |

## DNS Scope Rules

The `dns.allow` list controls which DNS names Hortval will accept in a CSR. Each rule uses a compact grammar.

### Rule: Non-wildcard zone with depth limit

**Syntax:** `.zone/N`

Allows non-wildcard names under `zone` with at most `N` labels before the zone.

```
.corp.internal/2
```

Allowed: `app.corp.internal`, `api.app.corp.internal`  
Rejected: `a.b.c.corp.internal` (3 labels), `*.corp.internal` (wildcard)

### Rule: Wildcard only at zone

**Syntax:** `*.zone`

Allows only the exact wildcard `*.zone`. Does not allow non-wildcard names.

```
*.corp.internal
```

Allowed: `*.corp.internal`  
Rejected: `app.corp.internal`, `*.sub.corp.internal`

To allow both, combine two rules:
```yaml
allow:
  - ".corp.internal/2"
  - "*.corp.internal"
```

### Rule: Wildcard in subzones only

**Syntax:** `*..zone/N`

Allows wildcards inside subzones of `zone`, but not directly under `zone`.

```
*..corp.internal/2
```

Allowed: `*.app.corp.internal`  
Rejected: `*.corp.internal` (directly under zone), `*.a.b.corp.internal` (too deep for `/2`)

### Rule: Exact match

**Syntax:** `=name`

Allows or denies an exact DNS name.

```yaml
deny:
  - "=legacy.corp.internal"
```

## Adding a zone

A name is issued only when its zone is declared in two places:

1. **In `dns.allow` of the issuance policy.** A name that no rule allows is
   refused when the client creates its order. The client receives:

   ```
   DNS names not allowed: app.other.example
   ```

2. **In the `zones` of the DNS validation profile the policy uses.** The profile
   says which resolver answers for the zone and which resolved addresses are
   accepted: see [DNS validation profiles](./dns-profiles.md). A zone the policy
   allows and the profile does not declare is also refused when the order is
   created, before any challenge.

Check the file with `hortval validate`, then restart the service: see
[Start, stop, status](../administration/start-stop-status.md).

## DNS Name Normalization

Before matching, all DNS names are:
- Lowercased
- Trailing dot removed
- Rejected if they contain empty labels (`..`) or whitespace

## CSR Extension Whitelist (Extended Key Usage)

Hortval validates the contents of the CSR's `extensionRequest` strictly: only DNS-typed SANs and the Extended Key Usage extension (EKU, OID `2.5.29.37`) are accepted. By default the **only EKU value tolerated is `serverAuth`** (OID `1.3.6.1.5.5.7.3.1`) — the appropriate purpose for a public-server TLS certificate.

To accept additional EKU values, opt in per policy:

```yaml
issuance-policies:
  - name: lab-server
    dns:
      allow:
        - ".corp.internal/3"
    csr:
      allowed-extra-eku:
        - clientAuth
        # - codeSigning
        # - emailProtection
        # - timeStamping
        # - ocspSigning
        # - "1.3.6.1.4.1.311.10.3.4"   # raw OID also accepted
```

`serverAuth` is implicit and does not need to be listed. Any Purpose and
Certificate Request Agent cannot be listed; `hortval validate` refuses them:

```
issuance policy "default": csr.allowed-extra-eku: "anyPurpose" is Any Purpose (2.5.29.37.0), which stands for every usage and would cancel this list: name the usages you mean instead
```

:::warning Security
Adding entries to `allowed-extra-eku` lets ACME clients **request** certificates
with other purposes through that policy. What the issued certificate carries is
decided by the ADCS template: its EKU comes from the template's
*Extensions → Application Policies*, whatever the CSR asks and whatever the
*Subject Name* setting. On a template set to *Supply in the request* whose
Application Policies list Server Authentication only, a CSR asking for
`serverAuth` and `clientAuth` — accepted by a policy listing `clientAuth` — came
back with:

```
X509v3 Extended Key Usage:
    TLS Web Server Authentication
```

And a template whose Application Policies list more puts them in **every**
certificate. With Server Authentication and Client Authentication in the
template, certbot — whose CSR asks for no EKU at all — got both:

```
X509v3 Extended Key Usage:
    TLS Web Server Authentication, TLS Web Client Authentication
```

Hortval's policy filters the request; the template returns what it is
configured to return, and Hortval cannot remove a purpose the template grants.
A certificate once issued exists at the CA until it is revoked there. Keep the
template's Application Policies to **Server Authentication** only — see
[Templates that work](./adcs-templates.md#creating-a-template). The risk below
exists when the **template** lists more.

Each extra purpose the template grants reopens part of an ADCS attack path. *Client Authentication*
and *Smartcard Logon* make the certificate one that authenticates; *Any Purpose*
makes it usable for anything, enrollment agent included (ESC1, ESC2 — see
[Certificate model](../security/certificate-model.md#esc1--enrollee-supplied-subject-for-client-authentication)).
Hortval keeps the subject to the validated DNS names and refuses UPN and e-mail
SANs, which closes the direct way of impersonating a user; a client-authentication
certificate on a DNS name can still authenticate wherever certificates are mapped
by DNS name.

Only loosen this for a client that needs it, on a policy restricted to that
client's names, whose authority you trust to enforce purpose constraints — e.g. a
dedicated authority + template + audit trail. For the typical "Web Server" use
case, leave it empty.
:::

### Note on `clientAuth` and the CA/B Forum baseline

For most of TLS history, server certificates routinely declared both `serverAuth` and `clientAuth` in their Extended Key Usage. Some popular ACME clients still do this by default — notably **acme.sh**, whose built-in CSR template emits `extendedKeyUsage = serverAuth, clientAuth`. Without `clientAuth` in `allowed-extra-eku`, those CSRs are refused.

The CA/B Forum's TLS Baseline Requirements **forbid this combination from June 2026 onwards**: a publicly-trusted server certificate must declare `serverAuth` only. Hortval is most often deployed against an internal ADCS — outside the public WebPKI — so the rule is advisory rather than binding for your deployment, but mirroring the public-trust posture is good hygiene.

Two practical positions:

1. **Strict (recommended for new deployments)**: leave `allowed-extra-eku` empty. lego, certbot and Caddy ask for no `clientAuth`; run acme.sh with `--extended-key-usage serverAuth` (see [acme.sh](../clients/acme-sh.md)).
2. **Pragmatic (existing acme.sh fleet)**: add `clientAuth` to `allowed-extra-eku` so existing scripts keep working, and plan a migration once the fleet has moved off acme.sh's default template.

:::tip When the template grants Server Authentication only, the pragmatic path costs nothing
The two positions above are usually presented as a trade-off, and on ADCS with a
template whose *Application Policies* list Server Authentication only, it is not
one: acme.sh **asks** for `clientAuth`, the CA **does not grant it**, and acme.sh
**does not care**. A CSR carrying `serverAuth + clientAuth` comes back with:

```
Application Policies
    [1] Policy Identifier = Server Authentication      ← Origin=Policy
```

`Origin=Policy` means the value came from the template, not from the request.
acme.sh accepted that certificate and completed normally. This holds whatever
the template's *Subject Name* setting — including *Supply in the request*.

So listing `clientAuth` under `allowed-extra-eku` decides only whether **Hortval**
refuses the request; it does not decide what the certificate contains. With such
a template you satisfy the CA/B Forum posture — no `clientAuth` is ever issued —
while existing acme.sh clients keep working unchanged. The trade-off is real
again only on a template whose Application Policies include Client
Authentication.
:::

## Signature Defaults

If `signature` is omitted:

- `min-rsa-bits`: `3072`
- `allowed-algorithms`: when empty, a secure default set applies — `RSA-SHA256`, `RSA-SHA384`, `RSA-SHA512`, `ECDSA-SHA256`, `ECDSA-SHA384`, `ED25519`
- `allowed-ec-curves`: internal secure defaults (P-256, P-384)

The default set is deliberately **narrower** than what you may configure. The
full configurable set adds `ECDSA-SHA512`; anything outside it is rejected when
the configuration is loaded, not at issuance time.

## Two rules that decide what a policy really accepts

Most surprises with `signature` come from these two, and they compound.

### 1. The lists replace the defaults, they do not extend them

Writing one value does not add it to the defaults — it **discards** the rest.
`allowed-ec-curves: ["P-521"]` does not mean "P-256, P-384 and also P-521"; it
means "P-521 only".

This is deliberate: it is what lets you constrain a policy to match a back-end CA
template (see [FAQ — reject a wrong key early](../reference/faq.md)). But it means
you must list **every** value you want.

### 2. Each EC curve is pinned to one algorithm

| Curve | Requires |
|---|---|
| `P-256` | `ECDSA-SHA256` |
| `P-384` | `ECDSA-SHA384` |
| `P-521` | `ECDSA-SHA512` |

Allowing a curve without its algorithm — or an algorithm without its curve —
makes that entry unusable.

### What each configuration actually accepts

| Configuration | RSA | P-256 | P-384 | P-521 | Ed25519 |
|---|:--:|:--:|:--:|:--:|:--:|
| no `signature` block | ✅ | ✅ | ✅ | ❌ | ✅ |
| both, `P-521` / `ECDSA-SHA512` only | ❌ | ❌ | ❌ | ✅ | ❌ |
| every algorithm **and** every curve listed | ✅ | ✅ | ✅ | ✅ | ✅ |

A curve listed without its algorithm, or an algorithm without its curve, is
refused by `hortval validate` and at startup. The common trap is
`allowed-ec-curves: ["P-521"]` alone: it drops P-256 and P-384 (rule 1) and
P-521 lacks `ECDSA-SHA512` (rule 2), so the configuration is refused. To add a
curve, write both lists in full:

```yaml
signature:
  allowed-ec-curves:
    - "P-256"
    - "P-384"
    - "P-521"          # added
  allowed-algorithms:
    - "RSA-SHA256"
    - "RSA-SHA384"
    - "RSA-SHA512"
    - "ECDSA-SHA256"
    - "ECDSA-SHA384"
    - "ECDSA-SHA512"   # added — required by P-521
    - "ED25519"
```

:::tip Hortval tells you before your clients do
Any entry you wrote that cannot take effect is refused at startup **and** by
`hortval validate`, naming the policy and what to add:

```
issuance policy "corp": allowed-ec-curves lists P-521, but allowed-algorithms
does not allow ECDSA-SHA512 — the only algorithm that curve can be used with.
No certificate on that curve can be issued. Add ECDSA-SHA512 to
allowed-algorithms, or drop the curve
```

Startup also logs the rules in force for each policy, so you can check what a
narrowed configuration ended up accepting.
:::

## Multiple Policies

You can define multiple issuance policies for different environments or certificate types:

```yaml
issuance-policies:
  - name: corp-servers
    dns-validation-profile: internal
    dns:
      allow:
        - ".corp.internal/3"

  - name: dmz-servers
    dns-validation-profile: dmz
    dns:
      allow:
        - ".dmz.example.com/2"
```

When multiple policies exist, you must define explicit [policy bindings](./policy-bindings.md).

### Which policy an order uses

When an order is created, Hortval tries the policies in the order they are
written and keeps the first whose DNS rules accept every name of the order and
one of whose authorities accepts it. That policy is recorded on the order.

At finalize, the CSR is checked against that policy alone. A CSR it refuses —
a key type or size it does not allow, for instance — is answered `badCSR`;
no other policy is tried.
