---
sidebar_position: 2
title: "ADCS CA Permissions, Key Types and Preflight Check"
sidebar_label: "ADCS configuration"
description: "The rights Hortval's service account needs on the ADCS CA to enroll and to revoke, how to serve EC and RSA clients, and how hortval adcs check tests a setup."
---

# ADCS configuration

:::tip Connector choice
Hortval reaches ADCS through a **native in-process connector by default**
(`type: adcs`), with a `certreq.exe` fallback (`type: adcs-cli`). See
[Authorities → Connector](./authorities.md#connector-native-default-or-certreqexe).
:::

This page covers what Hortval needs from the CA side: the privileges its service
account requires, how to serve ACME clients that ask for EC and for RSA keys, and
how to check a setup before going live. Creating a template that works, with the
Hortval configuration that goes with it: [Templates that work](./adcs-templates.md).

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
`certificate.revoke.publish_failed` to the audit trail. Granting the role before
then lets the next attempt go through.

If you cannot (or do not want to) grant that role, disable CA propagation per
authority with `disable-ca-revocation: true` — see
[Authorities → Revocation](./authorities.md#revocation) for the full
revocation behavior (asynchronous publication, authorization modes, accepted
reason codes).

:::tip Use a dedicated template
We recommend a certificate template dedicated to Hortval. It lets the key
requirement, the SAN policy and the Certificate Manager permission all be scoped
to Hortval, with no side effects on your other templates. What that template
leaves open, and the review of the rest of the CA, are in the
[ADCS hardening guide](../security/hardening.md#where-an-acme-registration-authority-fits).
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
      ca-name: "PKI\\LAB-RootCA"
      certificate-template: "ACME-Template-Server"
    signature:
      allowed-algorithms:
        - "ECDSA-SHA256"
      allowed-ec-curves:
        - "P-256"

  - name: ca-rsa
    type: adcs
    configuration:
      ca-name: "PKI\\LAB-RootCA"
      certificate-template: "ACME-Template-Server-RSA-KSP"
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

An ECDSA P-256 request is issued from `ACME-Template-Server`, an RSA 3072 request from
`ACME-Template-Server-RSA-KSP`. Each family gets its own floor — P-256 on one side, RSA 3072
on the other — which a single template cannot express.

At startup the server states what each authority accepts, so you can check the
file did what you meant:

```
issuance policy "corp-server": key decided by its authorities (ca-ec, ca-rsa)
authority "ca-ec" accepts: algorithms=[ECDSA-SHA256] (configured), ec-curves=[P-256] (configured)
authority "ca-rsa" accepts: algorithms=[RSA-SHA256] (configured), min-rsa-bits=3072
```

#### Two rules the server enforces at startup

**Declare on every authority of a policy, or on none.** If one authority of a
policy declares `signature:` and another does not, the configuration is refused.
A silent authority accepts everything the policy allows, so if its template is
narrower every request routed to it would be denied by the CA — late, with the
opaque message shown above:

```
issuance policy "corp-server": authorities ca-ec declare signature:, ca-rsa do not. Declare it on all of them, or on none
```

**Declare in one place, not two.** A `signature:` block on the issuance policy
and one on its authorities is refused. The two say opposite things: on the policy
it means *these authorities are interchangeable and share this constraint*, on
the authorities it means *they are not*:

```
issuance policy "corp-server": declares signature: and so do its authorities (ca-ec, ca-rsa). It belongs in one place: on the policy when the authorities are interchangeable, on them when they are not
```

:::caution Moving the block from the policy to the authorities
A `signature:` block on the policy is valid when its authorities are
interchangeable. To serve several templates from one policy, **remove** the
policy's block when you add one to each authority: keeping both is refused.
:::

:::caution An issuance policy is not a proxy for the template
The policy and the authority block say what ACME clients are **allowed to ask
for**; the template says what the CA will **sign**. You align them by hand.
`hortval adcs check` below compares them with what the template declares, and
`hortval install` runs the same comparison: a key the configuration offers and
the template refuses stops it from arming the start (exit `5`). At each start,
the server checks that the CA answers, that the template is published and that
the service account may enroll on it. It also compares the template's usages with
what the authority issues. A difference is logged as an error, and copied to the
Windows event log, and the server still starts:

```
time=2026-12-01T13:03:43.557Z level=ERROR msg="Diagnostic: adcs-template" server_id=522397a3-19fd-471b-91b5-f29f155c100f service=main detail="ca1: template \"ACME-Template-Server-SrvCli\" puts clientAuth (1.3.6.1.5.5.7.3.2) in every certificate, which authority \"ca1\" does not issue (ESC1) (run `hortval adcs check` for the detail and the fix)" took=395.5926ms
```

The start does not compare the keys again.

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

Without `--issue`, it is **read-only**: no certificate is requested. It
reports, for each ADCS authority:

- whether the CA is reachable,
- whether the certificate template is **published**,
- the template's **key requirement**,
- whether the answering account may **enroll** on that template,
- whether the keys your configuration offers are keys that template accepts
  — the server certificate's own key, and every key the issuance policies allow
  an ACME client to ask for,
- and whether the usages the template puts in every certificate are exactly
  what the authority issues: Server Authentication alone, unless the authority's
  `issued-certificate.eku` says otherwise.

Run it on the Hortval host: it uses `certutil`, so it is Windows-only. On
another platform it checks nothing, says so, and returns `0`:

```
Config: /tmp/config.yml
Answered as: hortval (uid:994)

Authority "ca-ec" (type adcs): ca="PKI\LAB-RootCA" template="ACME-Template-Server"
  skipped: ADCS preflight uses certutil (Windows only); run it on the Hortval host to verify

Authority "ca-rsa" (type adcs): ca="PKI\LAB-RootCA" template="ACME-Template-Server-RSA-KSP"
  skipped: ADCS preflight uses certutil (Windows only); run it on the Hortval host to verify
```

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

On the Hortval host, a run against a working setup looks like this. The legend at
the top explains the mark on each line:

```
Config: C:\ProgramData\hortval\config.yml
Answered as: LAB\gmsa-t0core$ (S-1-5-21-1392218957-823177774-536599661-1106)

Verdicts:  OK  as configured · WARN  works, worth a look · ??  could not be checked
           !!  the template declares something that will refuse it; if issued
               certificates show otherwise, install with --trust-issued-certificate
          FAIL established: fix it before issuing
       SKIPPED a refusal switched off by the authority's unsafe-skip-* key

Authority "ca1" (type adcs): ca="PKI\LAB-RootCA" template="ACME-Template-Server"
  [OK] CA "PKI\LAB-RootCA" reachable
  [OK] template "ACME-Template-Server" is published
  [OK] template requires ECDSA P-256 exactly
  [OK] LAB\gmsa-t0core$ (S-1-5-21-1392218957-823177774-536599661-1106) may enroll on template "ACME-Template-Server": the template grants Enroll to S-1-5-21-1392218957-823177774-536599661-1118
  [OK] template "ACME-Template-Server": grants exactly what authority "ca1" issues
  [OK] bundle "server": presents ECDSA P-256, which authority "ca1" accepts
```

The marks are what the exit code is built from:

| mark | meaning | exit code |
|---|---|---|
| `[OK]` | checked, and as configured | `0` |
| `[WARN]` | works, but worth a look | `0` |
| `[??]` | the template's requirement, or its permissions, could not be established — so nothing is claimed either way | `0` |
| `[!!]` | the template declares something that will get a certificate refused: a key your configuration offers and the template refuses, or usages the authority does not issue | `1` |
| `[FAIL]` | the CA is unreachable, the template is not published, it can issue nothing at all, or it does not let this account enroll | `1` |
| `[SKIPPED]` | a `[!!]` switched off by an `unsafe-skip-*` key on the authority; see [Switching a check off](./authorities.md#switching-a-check-off) | `0` |

`[??]` deliberately does not fail: on a host that cannot read the template there
is nothing to conclude, and a check that failed there would fail on every
machine without `certutil`.

A `[WARN]` does not fail either. A template that needs a CA manager's approval,
for instance, is reported this way:

```
[WARN] template "ACME-Template-Server-Approval": requires a CA manager's approval; a certificate is issued only once someone approves the request, and Hortval waits about a minute per order
```

A `[!!]` does fail: the template declares something that
rules the certificate out. When the usages are the cause, the line says what to
change on the template and how to republish it:

```
[!!] template "ACME-Template-Server-SrvCli": puts clientAuth (1.3.6.1.5.5.7.3.2) in every certificate, which authority "ca1" does not issue (ESC1)
     In certtmpl.msc, on this template's Extensions tab, set Application Policies to exactly what authority "ca1" issues. Then republish it on the CA, or the change is not picked up:
       certutil -config "PKI\LAB-RootCA" -SetCATemplates -ACME-Template-Server-SrvCli
       certutil -config "PKI\LAB-RootCA" -SetCATemplates +ACME-Template-Server-SrvCli
     Or, if the template is right, set issued-certificate.eku of authority "ca1" to what it grants.
```

Each cause and its fix are described on
[Refused certificates and blocked authorities](../administration/authority.md#fix-the-cause-then-unlock).

`adcs check` reads what the template **declares** — the algorithm it pins, its
minimum key size and its usages. An `[OK]` is not proof of issuance: only a
certificate actually issued is. `--issue` asks for one.

### Ask for a test certificate: `--issue`

```powershell
hortval adcs check --issue
```

After the checks, each authority whose checks all pass is asked for a test
certificate, as the service account. That certificate goes through the same
check as a client's certificate. The run above then ends with:

```
Authority "ca1", test certificate:
Asking authority ca1 for a certificate for hortval-emit-test.hortval.lab.local.
The CA issued a certificate (request 9137, serial 46000023b1d6bd577cdd1d04da0000000023b1), and it passes the check.
The test certificate is revoked at the CA (cessation of operation).
```

This is the same test as `hortval authority issue`: a certificate that passes
unlocks a blocked authority, and one that fails is revoked and blocks it; see
[Refused certificates and blocked authorities](../administration/authority.md#check-the-fix).
An authority with a check that did not pass is not asked; `hortval authority
issue <authority>` asks it anyway.

`--issue` asks as the service account, so it cannot be combined with
`--operator` (exit code `2`).

| Exit | Meaning |
|---|---|
| `0` | every check that ran passed — including a run where every authority was skipped |
| `1` | at least one `[!!]` or `[FAIL]`; also when the configuration could not be read, or a service account is declared but no control service is registered |
| `2` | bad invocation, or `--issue` with `--operator` |
| `3` | nothing was checked: `service.adcs-preflight` is `never`. `--force` checks once anyway, without changing the configuration |
| `6` | with `--issue`: every check passed, but an authority did not issue a certificate that Hortval would deliver — the check refused it, the CA refused the request, or the CA holds it pending |
| `69` | the command was not handed to the control service (Windows) |
| `72` | this binary is not the one the control service runs (Windows) |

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
