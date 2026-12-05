---
sidebar_position: 6
title: "Configuring ADCS Certificate Authorities"
sidebar_label: "Authorities"
description: "Declare the ADCS authorities Hortval sends requests to, pick the native or certreq.exe connector, control CA-side revocation and check what the CA returns."
---

# Authorities

Authorities are the PKI backends that Hortval submits certificate requests to. Each authority represents one ADCS instance (or a fake PKI for testing).

## Configuration

```yaml
authorities:
  - name: ca1
    type: adcs                 # native connector (default) — see "Connector" below
    configuration:
      ca-name: "PKI\\LAB-RootCA"
      certificate-template: "ACME-Template-Server"
      default-timeout: 4m
```

## Fields

| Field | Required | Description |
|---|---|---|
| `name` | Yes | Unique authority name. Referenced in policy bindings. |
| `type` | Yes | Authority type: `adcs` / `adcs-native` (native connector, default) · `adcs-cli` (certreq.exe connector) · `fake` (testing) |
| `policies` | No | Remote authority policy constraints (advanced). If omitted, all local policies are candidates. |
| `signature` | No | Key constraint this authority imposes, same fields as [`issuance-policies[].signature`](./issuance-policies.md). Use it when one policy serves several templates — see [Serving both EC and RSA clients](./adcs.md#serving-both-ec-and-rsa-clients). Cannot be combined with a `signature` on the bound policy. |
| `disable-ca-revocation` | No (default `false`) | When `true`, keep ACME revocations local to Hortval instead of propagating them to the backing CA (CRL/OCSP). Leave unset (or `false`) to propagate. See [Revocation](#revocation). |
| `issued-certificate` | No | What a certificate from this authority may carry. The block is set on the authority, never on a policy. See [What the authority returns](#what-the-authority-returns). |
| `configuration` | Yes | Type-specific configuration block (see below) |

## ADCS Authority

### Connector: native (default) or certreq.exe

Hortval talks to ADCS through one of two interchangeable connectors. Both issue
the same certificates from the same `ca-name` and `certificate-template` — only
the integration method differs.

| `type` | Connector | Notes |
|---|---|---|
| `adcs` (default), `adcs-native` | **Native** — Hortval enrolls in-process through the built-in Windows certificate API. No external program is launched. | Recommended. Nothing extra to install, and the cleanest fit for hardened, EDR-monitored hosts (see [Antivirus &amp; EDR](../administration/antivirus-edr.md)). |
| `adcs-cli` | **certreq.exe** — Hortval drives the standard Windows `certreq.exe` tool. | Choose this if you prefer the classic `certreq.exe` integration, or want it as a fallback. |

`type: adcs` is the native connector. Both connectors are Windows-only: ADCS
enrollment runs on a Windows host joined to, or able to reach, the CA.

:::tip Prefer the native connector at scale
On large or high-throughput deployments, **use the native connector** (`adcs` /
`adcs-native`). It runs in-process and bounds concurrency to the worker pool,
whereas `adcs-cli` **spawns a child process per operation** (`certreq.exe` to
issue, `certutil.exe` to revoke) — process-creation overhead, temp-file churn and
OS process limits add up under load. Keep `adcs-cli` for compatibility or as a
fallback, not for heavy issuance/revocation volume.
:::

### Configuration Fields

| Field | Default | Applies to | Description |
|---|---|---|---|
| `ca-name` | — | both | Full CA name, `<host>\<CA name>` (e.g. `PKI\LAB-RootCA`) — see [Finding your CA Name](#finding-your-ca-name) |
| `certificate-template` | — | both | ADCS certificate template name for ACME issuance |
| `default-timeout` | `4m` | both | Maximum wait time for a single ADCS request. Keep it **below** `workers.max-job-duration` (default `5m`) so the ADCS timeout — not the surrounding job deadline — bounds the call; Hortval warns at startup if it is greater than or equal to `max-job-duration`. |
| `certreq-path` | system directory | `adcs-cli` only | Path to `certreq.exe` (enrollment). Ignored by the native connector. |
| `certutil-path` | system directory | `adcs-cli` only | Path to `certutil.exe`, used for **revocation** (`certutil -revoke`). `certutil` is a different binary from `certreq`. Ignored by the native connector. Only relevant when revocation propagation is enabled (i.e. `disable-ca-revocation` is not set). |

Both binaries are taken from the Windows system directory (typically
`C:\Windows\System32`), never looked up through `%PATH%`. Leaving the key unset — or giving just a file name, with or without the `.exe`
extension — resolves there.

Set a full path only to run a copy kept elsewhere, for instance on a dedicated
path carved out of an Endpoint Detection and Response (EDR) policy:

```yaml
      certutil-path: "C:\\Tools\\certutil.exe"
```

A path relative to the working directory (`tools\certutil.exe`) is refused at
startup and by `hortval validate`:

```
certutil-path: "tools\\certutil.exe" is a relative path — it would be resolved against the working directory of whatever process runs it, which is exactly the ambiguity this setting exists to remove. Give a rooted path (e.g. C:\Tools\certutil.exe), or just the file name to take the one shipped
```

### Finding your CA Name

On the Hortval server, or on any machine of the domain:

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

The `Config:` line is the value of `ca-name`. The short name of the host is
accepted too: `PKI\LAB-RootCA`, the form the examples on this site use.

Check the name, and that the CA answers from this machine:

```powershell
certutil -config "PKI\LAB-RootCA" -ping
```

```
Connecting to PKI\LAB-RootCA ...
Server "LAB-RootCA" ICertRequest2 interface is alive (0ms)
CertUtil: -ping command completed successfully.
```

A name that matches no CA is refused with `The parameter is incorrect.
0x80070057 (WIN32: 87 ERROR_INVALID_PARAMETER)`.

### Certificate Template Requirements

The ADCS template must:
- Allow enrollment by the Hortval service account
- Be configured for **Web Server** or equivalent (Server Authentication EKU)
- Not have conflicting subject policies that would override the CSR

:::tip
Create a dedicated template for Hortval (e.g. `ACME-Template-Server`) rather than reusing an existing one. This isolates the configuration and simplifies auditing.
:::

### Revocation

When an ACME client revokes a certificate (RFC 8555 §7.6), Hortval marks it
revoked in its own database and, by default, **propagates the revocation to the
backing CA** so the certificate also appears revoked in the CA's CRL/OCSP.

```yaml
authorities:
  - name: ca1
    type: adcs
    disable-ca-revocation: false   # default — propagate to the CA's CRL/OCSP
    configuration:
      ca-name: "PKI\\LAB-RootCA"
      certificate-template: "ACME-Template-Server"
```

**Revocation requires higher privileges than enrollment.** Issuing certificates
needs only *Read* + *Enroll* on the template and *Request Certificates* on the
CA. Revoking requires the **Certificate Manager** role — the *Issue and Manage
Certificates* permission on the CA. If the Hortval service account lacks it,
enrollment keeps working and the revocation at the CA fails with *access denied*:
see [ADCS → Permissions](./adcs.md#permissions-enrollment-vs-revocation) for the
log line and what follows.

Revocation is **asynchronous**: the ACME client receives its `200` immediately,
and Hortval publishes to the CA in the background. A failed publication is tried
again after 1 minute, 1 hour, 2 hours, 24 hours, 48 hours, then every 96 hours,
ten attempts in all; the audit trail records `certificate.revoke.published` on
success and `certificate.revoke.publish_failed` when the attempts are exhausted.
RFC 8555 §7.6 does not require publication to be confirmed before responding.

Set `disable-ca-revocation: true` to keep revocation **local to Hortval** (no CA
propagation). An ACME revocation then answers `200`, Hortval marks the
certificate revoked (the log says `propagate=false`), and the CA is not told:
the certificate stays `Issued` at the CA and valid for anyone who checks its
CRL. Revoke it on the CA yourself
(`certutil -config "<CA>" -revoke <serial>`, with an account that holds the Certificate Manager
role) when it matters. This setting is appropriate when:

- the service account cannot be granted the Certificate Manager role, or
- you intentionally rely on short-lived certificates and local revocation only.

Note that this is a **privilege** decision, not a connectivity one: revocation
targets the same CA host and channel as enrollment, so a CA reachable enough to
issue is reachable enough to revoke.

With propagation disabled, the audit log records `certificate.revoke.skipped`
instead of `certificate.revoke.published`.

Two authorization modes are accepted, per RFC 8555 §7.6:

- **Account key** — the account that owns the certificate signs the request.
- **Certificate key** — the request is signed with the certificate's own private
  key (the canonical "the key has leaked, revoke it" path). This works even
  without the issuing account, since possession of the private key is the proof.

The following CRL reason codes are accepted: `0` unspecified, `1` keyCompromise,
`2` cACompromise, `3` affiliationChanged, `4` superseded, `5`
cessationOfOperation, `9` privilegeWithdrawn, `10` aACompromise. The stateful
codes `6` (certificateHold) and `8` (removeFromCRL) are rejected, because
Hortval revocation is terminal (no hold/un-revoke lifecycle).

### What the authority returns

What goes into a certificate is decided by the CA's template, not by the
request. Hortval therefore reads every certificate the CA returns before
delivering it to the client. A certificate that fails one of the checks below is
never delivered:

- the order becomes `invalid`, and the client receives *"the certificate authority
  returned a certificate that does not match this order — contact your Hortval
  administrator"* (`serverInternal`);
- the certificate is revoked at the CA with reason *superseded*, unless the
  authority has `disable-ca-revocation: true`, in which case it is listed for
  you to revoke;
- the authority is **blocked**: it accepts no new orders until you unlock it.
  Until then, a client that places an order receives `500 serverInternal`, *"no
  certificate authority of this server can take this request; contact your
  Hortval administrator"*.

What to do next, and the commands that do it, are on
[Refused certificates and blocked authorities](../administration/authority.md).

| Check | The certificate is refused when | Key that switches it off |
|---|---|---|
| Key | it certifies a key other than the one in the client's request | `unsafe-skip-public-key` |
| Names | it lacks a name the order asked for, carries a name the order did not prove, has no DNS name, or has a Common Name that is not one of its DNS names | `unsafe-skip-names` |
| Usages | its Extended Key Usage is not exactly what `eku` lists (Server Authentication alone by default); it has no Extended Key Usage at all, or carries Any Purpose or Certificate Request Agent; or its Application Policies do not match its Extended Key Usage | `unsafe-skip-usages` |
| Certification authority | it is a CA certificate, or its key usage lets it sign certificates or revocation lists | `unsafe-skip-certification-authority` |
| Signature | it is not signed by the issuer the CA returned with it, or with a hash other than SHA-256, SHA-384 or SHA-512 | `unsafe-skip-signature` |
| Account binding | it carries the security identifier of a directory account, so it would authenticate as that account | `unsafe-skip-account-binding` |
| Issuance policies | it carries an issuance policy that `allowed-issuance-policies` does not list | `unsafe-skip-issuance-policies` |
| Extensions | it carries a critical extension Hortval does not understand and `allowed-critical-extensions` does not list, or an extension only a CA certificate may carry | `unsafe-skip-extensions` |

When the template is right and the check is wrong for your CA, tell Hortval
what the template issues instead of switching the check off:

```yaml
authorities:
  - name: ca1
    type: adcs
    configuration:
      ca-name: "PKI\\LAB-RootCA"
      certificate-template: "ACME-Template-Server"
    issued-certificate:
      allowed-issuance-policies:
        - "1.2.3.4.1455.67.89.5"
      max-validity-days: 90
```

| Field | Default | Description |
|---|---|---|
| `eku` | Server Authentication only | The exact Extended Key Usage the certificates carry: `serverAuth`, `clientAuth`, `codeSigning`, `emailProtection`, `timeStamping`, `ocspSigning`, or a dotted OID. |
| `allowed-issuance-policies` | none | Issuance policy OIDs a certificate may carry in Certificate Policies. List one only when no directory group is linked to it: a linked policy gives whoever authenticates with the certificate the rights of that group (ESC13). |
| `allowed-critical-extensions` | none | OIDs of critical extensions your CA adds on purpose and Hortval does not understand. |
| `max-validity-days` | `100` | A certificate valid for longer is still **delivered**, with a warning in the log and `exceeds_max_validity: true` in its `certificate.issue` audit line. A value of `0` or less is refused. |
| `emit-test-name` | `hortval-emit-test.<host of server.url>` | The name certified by the test certificate of `hortval authority issue` and `hortval adcs check --issue`. |

#### Switching a check off

:::danger Each key below delivers certificates the check would refuse
The `unsafe-skip-*` keys are a workaround for a defect in a check, not a setting. With
one of them in place, a certificate that fails that check reaches the client,
and so does what the check protects against. Remove the key as soon as the
defect is fixed.
:::

| Key | What a client can then receive |
|---|---|
| `unsafe-skip-public-key` | A certificate for a key it does not hold — or for a key someone else holds. |
| `unsafe-skip-names` | A certificate for names it never proved, or without the names it proved. |
| `unsafe-skip-usages` | A certificate valid for client authentication, code signing, or every usage — one that can log on to the domain as the name it carries (ESC1, ESC2, ESC3, ESC15). |
| `unsafe-skip-certification-authority` | A CA certificate: one that signs certificates every machine trusting your root accepts. |
| `unsafe-skip-signature` | A certificate your clients cannot chain to the CA, or signed with a weak hash. |
| `unsafe-skip-account-binding` | A certificate that authenticates as a directory account. |
| `unsafe-skip-issuance-policies` | A certificate that gives the directory group linked to its issuance policy (ESC13). |
| `unsafe-skip-extensions` | A certificate with extensions its relying parties will refuse, or that only a CA certificate may carry. |
| `unsafe-skip-all` | All of the above. |

Hortval reports an active key in three places:

- for each key, `hortval validate`, `install` and the server at start-up print:
  *"SECURITY: authority "ca1": issued-certificate unsafe-skip-usages turns
  checks of the issued certificate off. Certificates the authority returns are
  delivered without them; each one they would have refused is logged and
  audited. Remove the key once the defect it works around is fixed"*;
- `hortval adcs check` marks what the key lets through as `[SKIPPED]`;
- every certificate the check would have refused is written to the audit trail
  as `certificate.check_skipped`, with the check and the reason.

A key also lifts any block that the same check put on the authority;
`hortval authority unlock` is not needed.

## Fake PKI Authority (Testing)

`type: fake` is a built-in self-signed CA for local testing. It does not connect to any external system.

```yaml
authorities:
  - name: test-ca
    type: fake
    configuration:
      common-name: "Hortval Test CA"
      password: "testpassword"
      key-size: 4096
      validity: 3650            # CA certificate lifetime, in days
      certificate-validity: 2160h   # issued-certificate lifetime (default 90 days)
```

### Fake PKI Configuration Fields

| Field | Description |
|---|---|
| `common-name` | CN of the fake CA certificate. **Required.** |
| `password` | Password encrypting the CA key on disk. **Required** — whoever reads that file otherwise becomes the authority. |
| `key-size` | RSA key size for the CA, **applied only when the CA is generated**. Defaults to `4096` when omitted. |
| `validity` | Lifetime of the **CA** certificate, in days. Defaults to `3650` when omitted. |
| `certificate-validity` | Lifetime of **issued** certificates (Go duration, e.g. `2160h`). Also bounds the CRL: a revoked serial is purged at `RevocationTime + certificate-validity` (it would be expired anyway), so the CRL cannot grow without bound. Default 90 days. |

:::info The CA key cannot be weaker than what it signs
`key-size` must be at least the highest `min-rsa-bits` of the issuance policies
bound to this authority — `3072` by default — with a hard floor of `2048`. A CA
signing 3072-bit certificates with a 2048-bit key is refused at startup, and by
`hortval validate`:

```
fake authority: key-size 2048 is below the 3072-bit floor for a CA key — a CA must not be weaker than the certificates it signs
```
:::

:::caution `key-size` only applies when the CA is generated
An existing `ca.key` is loaded as it stands and is **never** regenerated —
replacing it would invalidate every certificate the authority has issued. So on
an authority that already has a CA, changing `key-size` changes nothing: the key
keeps the size it was created with, and the value in the configuration describes
an intention rather than what runs.

Hortval logs a warning at startup when the two disagree, giving the size in use
and the configured one. Moving to a stronger CA is a deliberate rollover: create
a new authority and re-issue, rather than editing this field.

Note the two checks fire at different moments. `key-size` against the policy
floor is a **static** check, so `hortval validate` and the startup gate both
refuse it before anything else happens. The `common-name` check compares the
configuration with the certificate on disk, so it can only run once the
authority is opened, later in startup.
:::

:::warning
The `fake` authority is for development and testing only. Do not use it in production.
:::

## Multiple Authorities

You can define multiple ADCS authorities for redundancy or to serve different policies:

```yaml
authorities:
  - name: adcs-primary
    type: adcs
    configuration:
      ca-name: "PKI\\LAB-RootCA"
      certificate-template: "ACME-Template-Server"

  - name: adcs-backup
    type: adcs
    configuration:
      ca-name: "PKI2\\LAB-SubCA"
      certificate-template: "ACME-Template-Server"
```

`PKI2\LAB-SubCA` stands for a second CA; the [reference environment](../reference/reference-environment.md) has only one.

Then reference both in a [policy binding](./policy-bindings.md) with `strategy: first_available`.
