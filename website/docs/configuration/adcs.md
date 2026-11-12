---
sidebar_position: 2
title: ADCS Configuration
---

# ADCS Configuration

:::tip Connector choice
Hortval reaches ADCS through a **native in-process connector by default**
(`type: adcs`), with a `certreq.exe` fallback (`type: adcs-cli`). See
[Authorities → Connector](./authorities.md#connector-native-default-or-certreqexe).
:::

This page covers what Hortval needs from the CA side: the privileges its service
account requires, how to serve ACME clients that ask for EC and for RSA keys, and
how to check a setup before going live. Creating the certificate template itself
in `certtmpl.msc` is not covered here yet.

## Permissions: enrollment vs revocation

Hortval needs **different CA privileges depending on what it does**:

| Operation | Required ADCS rights |
|---|---|
| **Enrollment** (issuing certificates) | *Read* + *Enroll* on the template, and *Request Certificates* on the CA. |
| **Revocation** (propagating revocations to the CA) | The **Certificate Manager** role — the *Issue and Manage Certificates* permission on the CA. This is a CA-administration privilege, higher than enrollment. |

*Manage CA* (CA administrator) is not needed, and does not allow revoking.

With the Certificate Manager role, the revocation reaches the CA within
seconds, and the event log shows:

```
Certificate revocation published to CA ... backend=ca1 serial=4600001e879266b3db76674ba0000000001e87
```

`certutil -config "<CA>" -view -restrict "SerialNumber=<serial>" -out Disposition`
then shows `Request Disposition: 0x15 (21) -- Revoked`.

Without the Certificate Manager role, issuance works and the ACME client's
revocation **succeeds**: Hortval answers `200` and marks the certificate revoked
in its database. The revocation at the CA then fails, and the event log says so:

```
revoke: CA revocation failed, will retry ... backend=ca1 serial=4600001e86a7a7d5b617560649000000001e86 error=ICertAdmin2::RevokeCertificate access denied (needs Certificate Manager role on the CA): hr=0x80070005
```

Until the CA revokes it, the certificate stays valid for anyone who checks the
CA's CRL. Hortval tries again after 1 minute, 1 hour, 2 hours, 24 hours,
48 hours, then every 96 hours, ten attempts in all; it then gives up and writes
`certificate.revoke.publish_failed` to the audit trail.

If you cannot (or do not want to) grant that role, disable CA propagation per
authority with `disable-ca-revocation: true` — see
[Authorities → Revocation](./authorities.md#revocation) for the full
revocation behavior (asynchronous publication, authorization modes, accepted
reason codes).

:::tip Use a dedicated template
We recommend a certificate template dedicated to Hortval. It lets the key
requirement, the SAN policy and the Certificate Manager permission all be scoped
to Hortval, with no side effects on your other templates.
:::

:::note RSA-only templates
If your template mandates RSA (e.g. a minimum key size of 4096), both Hortval's
own certificate and the ACME clients' certificates must use RSA. See the FAQ:
[My PKI / ADCS template only allows RSA](../reference/faq.md#rsa-only-templates).
:::

## Serving both EC and RSA clients

An ADCS template can pin the **key algorithm**, not only the key size — the CNG
settings a template carries (`msPKI-RA-Application-Policies`) can require, say,
`ECDH_P256`. Such a template refuses an RSA request, and vice versa. Meanwhile
certbot, lego and acme.sh 3.x all generate ECDSA P-256 by default, and RSA only
when asked. A template pinned to one algorithm therefore refuses every client
left on the other — see the key-type note of each [client page](../clients/certbot.md).

**The refusal is hard to read**, which is the reason to know about it in advance.
The CA accepts the request, applies the template, builds the certificate content
— and *then* denies it:

```
ADCS denied the request (CR_DISP_DENIED): 0x80094003
CA message: Denied by Policy Module
```

Nothing there names the key. In particular it is **not**
`CERTSRV_E_KEY_LENGTH`: an RSA 3072 key satisfies a template whose *minimum key
size* is 256, so the size check passes and only the algorithm mismatches.
Enrollment rights are not involved either — other clients keep succeeding
against the same template with the same account.

You have two options.

### Option 1 — one template that accepts both

Leave the template without a CNG algorithm requirement and it signs whatever the
client brings. Simplest, and it is what a `WebServer` clone does by default. The
cost: a single *minimum key size* now has to cover both families, so a value low
enough for P-256 also accepts a weak RSA key.

### Option 2 — one authority per template

Keep the pinned templates, declare **one authority per template**, and give each
authority the key it signs. One issuance policy serves both families: it decides
which names may be requested, and each authority decides which keys it accepts.

```yaml
authorities:
  - name: ca-ec
    type: adcs
    configuration:
      ca-name: "PKI\\CORP-CA"
      certificate-template: "ACME-Server-EC"
    signature:
      allowed-algorithms:
        - "ECDSA-SHA256"
      allowed-ec-curves:
        - "P-256"

  - name: ca-rsa
    type: adcs
    configuration:
      ca-name: "PKI\\CORP-CA"
      certificate-template: "ACME-Server-RSA"
    signature:
      allowed-algorithms:
        - "RSA-SHA256"
      min-rsa-bits: 3072

issuance-policies:
  - name: corp-server
    dns:
      allow:
        - ".corp.example/3"

policy-bindings:
  - policy: corp-server
    authorities:
      - ca-ec
      - ca-rsa
```

An ECDSA P-256 request is issued from `ACME-Server-EC`, an RSA 3072 request from
`ACME-Server-RSA`. Each family gets its own floor — P-256 on one side, RSA 3072
on the other — which a single template cannot express.

At startup the server states what each authority accepts, so you can check the
file did what you meant:

```
issuance policy "corp-server": key decided by its authorities (ca-ec, ca-rsa)
authority "ca-ec"  accepts: algorithms=[ECDSA-SHA256] (configured), ec-curves=[P-256] (configured)
authority "ca-rsa" accepts: algorithms=[RSA-SHA256] (configured), min-rsa-bits=3072
```

#### Two rules the server enforces at startup

**Declare on every authority of a policy, or on none.** If one authority of a
policy declares `signature:` and another does not, the configuration is refused.
A silent authority accepts everything the policy allows, so if its template is
narrower every request routed to it would be denied by the CA — late, with the
opaque message shown above.

**Declare in one place, not two.** A `signature:` block on the issuance policy
and one on its authorities is refused. The two say opposite things: on the policy
it means *these authorities are interchangeable and share this constraint*, on
the authorities it means *they are not*.

:::caution Moving an existing configuration
If your `issuance-policies:` already carries a `signature:` block, **remove it**
when you add the blocks to the authorities — do not keep both. The server refuses
the combination rather than guessing which one wins.

Configurations that constrain the key on the policy keep working unchanged. You
only need to move anything if you want one policy to serve several templates.
:::

:::caution An issuance policy is not a proxy for the template
The policy and the authority block say what ACME clients are **allowed to ask
for**; the template says what the CA will **sign**. Hortval does not read the
template at startup, so nothing keeps the two aligned — you align them by hand,
and `hortval adcs check` below compares them against the live CA.

A declaration looser than the template turns a clean refusal by Hortval into a CA
denial mid-issuance; one stricter than the template refuses requests the CA would
have signed.
:::

With a single template and a single authority, none of this applies: keep one
policy, declare the key on the authority if the template pins it, and omit
`policy-bindings` entirely.

## Preflight your setup: `hortval adcs check`

Before starting the server, verify the ADCS setup against the live CA:

```bash
hortval adcs check -f config.yml
```

It is **read-only** — no certificate is requested — and reports, for each ADCS
authority:

- whether the CA is reachable,
- whether the certificate template is **published**,
- the template's **key requirement**,
- whether the answering account may **enroll** on that template,
- and whether the keys your configuration offers are keys that template accepts
  — the server certificate's own key, and every key the issuance policies allow
  an ACME client to ask for.

Run it on the Hortval host (it uses `certutil`, so it is Windows-only; on other
platforms it reports "skipped").

### It asks the service account, not you

When your configuration declares a service account, the probe is run **by that
account**, through the control service. The report names the identity it answered
as, on its second line.

That is not a convenience — it is the only answer worth having. A certificate
template grants **Enroll** to the identity the server runs as, which is not the
account you are typing from. A probe run as yourself can report a clean setup
that the service will be denied, or a broken one the service would have been
fine with.

```bash
hortval adcs check -f config.yml            # the service account answers
hortval adcs check -f config.yml --operator  # you answer
```

Use `--operator` when you want to see what *you* can reach — comparing the two is
often what identifies a missing right. With no service account declared there is
no other identity to ask, and the command answers as you without being told to.

Each line is marked, and the marks are what the exit code is built from:

| mark | meaning | exit code |
|---|---|---|
| `[OK]` | checked, and as configured | `0` |
| `[??]` | the template's requirement, or its permissions, could not be established — so nothing is claimed either way | `0` |
| `[!!]` | a key your configuration offers is one this template refuses | `1` |
| `[FAIL]` | the CA is unreachable, the template is not published, it can issue nothing at all, or it does not let this account enroll | `1` |

`[??]` deliberately does not fail: on a host that cannot read the template there
is nothing to conclude, and a check that failed there would fail on every
machine without `certutil`. A `[!!]` does fail — the key will be denied when the
certificate is requested, so there is nothing to wait for.

The interactive [`hortval init`](../getting-started/wizard.md) wizard runs the
same checks: it lists the CA's published templates so you pick the exact one, and
reads the template's key requirement to set the server certificate key for you.

### Enrollment rights

A template grants **Enroll** through an entry in its own permissions, and
`hortval adcs check` reads them — then judges them against the access token of
the account that answered. That token carries the account's groups **expanded**,
so a grant made to a group, or to a group containing that group, counts exactly
as the CA counts it.

A **Deny** entry beats every grant, at any depth. A template that denies Enroll
to a group your service account belongs to will refuse it, even when another
entry grants it:

```
[FAIL] this account is DENIED enrollment on template "web-ec256": the template
       DENIES Enroll to S-1-5-21-…-1114, which this account holds — and a deny
       takes precedence over any grant
         On the CA, remove that Deny entry (certtmpl.msc → the template →
         Security). A deny beats every grant, so adding one elsewhere changes
         nothing.
```

And when no entry covers the account at all — the common case being Enroll
granted to the administrator who created the template, rather than to the
identity the server runs as:

```
[FAIL] this account may NOT enroll on template "web-ec256": no entry on this
       template grants Enroll to this account or any of its groups
         On the CA, grant Enroll to the identity the service runs as
         (certtmpl.msc → the template → Security → Add → Allow Enroll) — not to
         the account that typed this.
```

:::note What a pass does and does not promise
`[OK]` here means the **template permits** enrollment. It is one gate of
several: the CA's policy module, a required enrollment agent, or a template
demanding signatures on the request can each still refuse. Nor is it a promise
about `--operator`: that answers for *you*, and the template's permissions are
about the service account.
:::

If the permissions could not be read — an entry naming a trustee this version
cannot resolve, or a host with no access token to compare against — the check
reports `[??]` and the exit code is unaffected. A right that was not read
supports no conclusion in either direction.

:::tip You changed the permissions and the check still refuses
Grant *Enroll*, re-run the check, and you may still get the same refusal: the CA
can go on answering on the template's previous permissions. Un-publishing and
re-publishing the template makes it pick up the change:

```powershell
certutil -config "CA-HOST\CA-NAME" -SetCATemplates "-TemplateName"
certutil -config "CA-HOST\CA-NAME" -SetCATemplates "+TemplateName"
```

This is read-only for your certificates — it changes which templates the CA
offers, not the template itself, and only for the moment between the two
commands. Allow for Active Directory replication as well if your CA and your
domain controller are not the same machine.
:::

### A template that cannot issue

Two template properties can contradict each other, and when they do the
template issues nothing at all:

- the template names **one elliptic curve**, and that is exact — a CA does not
  treat a named curve as a minimum and accept a larger one;
- the template also sets a **minimum key size** larger than that curve.

P-256 is a 256-bit curve, P-384 is 384 bits and P-521 is 521 bits. So a
template that requires P-256 *and* a 3072-bit minimum has no legal key: every
request is denied, whichever key the client sends.

`hortval adcs check` reports it and exits non-zero:

```
[FAIL] template "web-ec256" cannot issue any certificate: it requires ECDSA P-256
       exactly AND a minimum key size of 3072 bits. P-256 is a 256-bit curve, so no
       key satisfies both.
       No Hortval setting works around this — the template itself has to change. On
       the CA, either lower the template's minimum key size to 256, or remove the
       curve requirement. Then run this check again.
```

`hortval init` says the same thing and writes no server-certificate key, because
there is none to write.

**No Hortval setting works around this.** Neither the bundle key nor the
issuance policy can help: both say which keys are *allowed*, and here the CA
accepts none. Fix the template on the CA:

- lower its **Minimum key size** to the curve's own size (256 for P-256), or
- remove the curve requirement, leaving the minimum size to decide.

The denial you would otherwise see at issuance names a request status and not
the key, so this check is the only place the contradiction is stated plainly.
