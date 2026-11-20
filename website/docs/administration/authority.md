---
title: "Refused Certificates and Blocked ADCS Authorities"
sidebar_label: "Refused certificates and blocked authorities"
description: "When your CA returns a certificate that fails Hortval's checks, it is revoked and its authority blocked. Find the cause, fix it, then unlock the authority."
---

# Refused certificates and blocked authorities

Hortval checks every certificate the CA returns before delivering it; the checks
are listed under
[Authorities → What the authority returns](../configuration/authorities.md#what-the-authority-returns).
A certificate that fails is not delivered: it is revoked at the CA, and its
authority is **blocked**, which means it accepts no new orders until you unlock it.

In `pki` mode, Hortval's own HTTPS certificate goes through the same check, and
a refusal blocks its authority in the same way; see
[TLS certificate manager](../configuration/tls.md).

The `hortval authority` commands show what happened and put it right. Like
Hortval's other commands, they run on the Hortval server, and what they do is
written to the [audit trail](./audit.md).

## See the state of each authority

```powershell
hortval authority list
```

An authority that is working normally looks like this:

```
authority ca1
  type        : adcs
  CA          : PKI\LAB-RootCA
  template    : ACME-Template-Server
  algorithms  : ECDSA-SHA256
  curves      : P-256
  state       : active
```

The same authority after it returned a certificate with Client Authentication,
which its configuration does not allow:

```
  state       : BLOCKED since 2026-11-19 11:24 UTC, by the certificate of serial 46000023b6ffd34765c70befa30000000023b6, refused for usages
  lifted by   : issued-certificate.unsafe-skip-usages, if the check itself is wrong
```

A `refused` line lists each refused certificate that is not revoked yet, either
because the authority has `disable-ca-revocation: true` or because the
revocation at the CA failed:

```
  refused     : fa29bb56-3644-4560-a3ee-bff21480fe24  serial 4600002395e69715291669d638000000002395, 2026-11-17 18:13 UTC, refused for usages
```

## Look at a refused certificate

```powershell
hortval authority show fa29bb56-3644-4560-a3ee-bff21480fe24
```

```
refused certificate fa29bb56-3644-4560-a3ee-bff21480fe24
  authority   : ca1
  CA          : PKI\LAB-RootCA
  template    : ACME-Template-Server-SrvCli
  serial      : 4600002395e69715291669d638000000002395
  request     : 9109
  for         : f8265ca5-fc85-4b3e-a200-34794fdd2f2d
  refused     : 2026-11-17 18:13 UTC, for usages
  revoke it   : certutil -config "PKI\LAB-RootCA" -revoke 4600002395e69715291669d638000000002395 4
                then: "C:\Program Files\Hortval\hortval.exe" authority mark-revoked fa29bb56-3644-4560-a3ee-bff21480fe24 -f C:\ProgramData\hortval\config.yml
```

The certificate itself follows in PEM, for analysis. The `for` line is the order
the certificate was issued for.

## Revoke a refused certificate that is still listed

If the service account is allowed to revoke at the CA, let Hortval do it:

```powershell
hortval authority revoke ae3a9619-ed47-40bc-a776-4095b04bfc1f
```

```
The CA revoked serial 4600002396146a2c164d22708f000000002396; it is no longer listed.
```

An authority with `disable-ca-revocation: true` refuses this command (exit code
`1`). In that case, revoke the certificate at the CA yourself, with an account
that holds the Certificate Manager role; the `revoke it` line of `authority show`
is the command to paste. Then tell Hortval it is done:

```powershell
hortval authority mark-revoked fa29bb56-3644-4560-a3ee-bff21480fe24
```

```
Refused certificate fa29bb56-3644-4560-a3ee-bff21480fe24 is no longer listed.
```

Hortval cannot see the CA's revocations: `mark-revoked` takes your word for it.
Neither command unlocks the authority.

## Fix the cause, then unlock

The end of the `BLOCKED` or `refused` line names the check that failed:
`refused for usages`, `refused for names`, and so on. `hortval authority issue`
prints the full reason, and `hortval adcs check` names the template setting to
change, with the commands that republish the template.

After a change to the template, republish it on the CA, or the CA keeps issuing
from the old one. The first command removes the template from the CA, the second
adds it back; replace the CA and the template with the authority's `ca-name` and
`certificate-template`:

```powershell
certutil -config "PKI\LAB-RootCA" -SetCATemplates "-ACME-Template-Server"
certutil -config "PKI\LAB-RootCA" -SetCATemplates "+ACME-Template-Server"
```

```
0: ACME-Template-Server: Removing
CertUtil: -SetCATemplates command completed successfully.
0: ACME-Template-Server: Adding
CertUtil: -SetCATemplates command completed successfully.
```

Between the two commands, the CA issues nothing from this template.

The configuration extracts below go under the authority, in
`authorities[]`; the fields are described under
[What the authority returns](../configuration/authorities.md#what-the-authority-returns).
After a change to the configuration, stop the service, install the file with
`hortval install -f <file> --force`, which replaces the installed
configuration, and start the service again.

### Refused for usages

The certificate's Extended Key Usage is not exactly what the authority issues:
Server Authentication alone, unless `eku` says otherwise. The reason names what
is extra and what is missing:

```
usages: it grants clientAuth (1.3.6.1.5.5.7.3.2), where authority "ca1" declares serverAuth (1.3.6.1.5.5.7.3.1) (ESC1)
```

- **The template grants more than it should.** In `certtmpl.msc`, on the
  template's *Extensions* tab, set *Application Policies* to Server
  Authentication alone, then republish it on the CA:

  ```powershell
  certutil -config "PKI\LAB-RootCA" -SetCATemplates "-ACME-Template-Server"
  certutil -config "PKI\LAB-RootCA" -SetCATemplates "+ACME-Template-Server"
  ```
- **The template is right**, because your clients need the extra usage. Declare
  it:

  ```yaml
  authorities:
    - name: ca1
      type: adcs
      configuration:
        ca-name: "PKI\\LAB-RootCA"
        certificate-template: "ACME-Template-Server"
      issued-certificate:
        eku:
          - serverAuth
          - clientAuth
  ```

Three causes have no setting in the configuration, and only the template can
fix them:

- the certificate has no Extended Key Usage at all, so it is valid for every
  usage (ESC2);
- it grants Any Purpose (ESC2) or Certificate Request Agent (ESC3);
- its Application Policies differ from its Extended Key Usage. Windows reads the
  Application Policies (ESC15).

In each case, set *Application Policies* on the *Extensions* tab to Server
Authentication, then republish it on the CA:

```powershell
certutil -config "PKI\LAB-RootCA" -SetCATemplates "-ACME-Template-Server"
certutil -config "PKI\LAB-RootCA" -SetCATemplates "+ACME-Template-Server"
```

### Refused for names

The certificate's names are not the ones the client proved: a name is missing
or added, it has no DNS name, or its Common Name is not one of its DNS names.
The usual cause is a template that builds the subject from the directory object
of the account that asks, which is Hortval's service account, and not from the
request.

In `certtmpl.msc`, on the template's *Subject Name* tab, select *Supply in the
request*, then republish it on the CA:

```powershell
certutil -config "PKI\LAB-RootCA" -SetCATemplates "-ACME-Template-Server"
certutil -config "PKI\LAB-RootCA" -SetCATemplates "+ACME-Template-Server"
```

No setting in the configuration accepts these names.

### Refused for account binding

The certificate carries the security identifier of a directory account, so it
authenticates as that account: Hortval's service account. The CA adds it when
it builds the subject from the directory. The fix is the same as for names:
*Supply in the request* on the *Subject Name* tab, then republish it on the CA:

```powershell
certutil -config "PKI\LAB-RootCA" -SetCATemplates "-ACME-Template-Server"
certutil -config "PKI\LAB-RootCA" -SetCATemplates "+ACME-Template-Server"
```

### Refused for issuance policies

The certificate carries an issuance policy that `allowed-issuance-policies` does
not list.

- **The template should not add it.** Remove it on the template's *Extensions*
  tab, under *Issuance Policies*, then republish it on the CA:

  ```powershell
  certutil -config "PKI\LAB-RootCA" -SetCATemplates "-ACME-Template-Server"
  certutil -config "PKI\LAB-RootCA" -SetCATemplates "+ACME-Template-Server"
  ```
- **You want it.** First check that no directory group is linked to it: its
  object under `CN=OID` must have no `msDS-OIDToGroupLink`. A linked policy
  gives whoever holds the certificate the rights of that group (ESC13). Then
  list it:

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
  ```

### Refused for extensions

- **A critical extension Hortval does not understand.** A client that does not
  understand it must refuse the certificate. If your CA adds it on purpose and
  your clients understand it, list its OID, which the reason gives:

  ```yaml
  authorities:
    - name: ca1
      type: adcs
      configuration:
        ca-name: "PKI\\LAB-RootCA"
        certificate-template: "ACME-Template-Server"
      issued-certificate:
        allowed-critical-extensions:
          - "1.2.3.4.1455.67.89.6"
  ```

  Otherwise, remove it from the template.
- **An extension only a CA certificate may carry.** Remove it from the template.
  No setting accepts it.

### Refused for certification authority

The certificate is a CA certificate, or its key usage lets it sign certificates
or revocation lists. The template is not a server-authentication template: point
`certificate-template` of the authority at one that is. No setting accepts it.

### Refused for public key

The certificate certifies a key other than the one in the client's request. The
CA did not issue from the request. Point the authority at a template that
issues for the key in the request. No setting accepts it.

### Refused for signature

The certificate is not signed by the issuer the CA returned with it, or the CA
signed it with a hash other than SHA-256, SHA-384 or SHA-512. Both are fixed on
the CA, not on the template: the chain the CA returns, or its signing hash. No
setting accepts it.

### Longer than `max-validity-days`

This one is not a refusal: the certificate is delivered, with a warning in the
log. Shorten the validity period on the template's *General* tab, or raise
`max-validity-days`.

### Check the fix

Then check that the CA now issues a certificate Hortval delivers:

```powershell
hortval authority issue ca1
```

```
Asking authority ca1 for a certificate for hortval-emit-test.hortval.lab.local.
The CA issued a certificate (request 9105, serial 46000023912e1914bbf4a3d73c000000002391), and it passes the check.
The test certificate is revoked at the CA (cessation of operation).
```

The request is made under the service account, as a client's would be. The key
is generated in memory and never written, so nobody can use the test
certificate. A certificate that passes the check is revoked and **unlocks** the
authority. One that fails is revoked as well, and blocks the authority again:

```
The certificate the CA returned (request 9142, serial 46000023b6ffd34765c70befa30000000023b6) fails the check, so a client would not receive it:
  the certificate authority returned certificate 46000023b6ffd34765c70befa30000000023b6, which this server does not deliver — usages: it grants clientAuth (1.3.6.1.5.5.7.3.2), where authority "ca1" declares serverAuth (1.3.6.1.5.5.7.3.1) (ESC1)
It is revoked at the CA (superseded).
The authority is blocked: hortval authority list shows it.
```

To unlock an authority without issuing anything:

```powershell
hortval authority unlock ca1
```

```
Authority ca1 takes requests again. The next certificate it returns is checked like any other.
```

On an authority that is not blocked, `unlock` says so and changes nothing.

`hortval adcs check --issue` runs the same test issuance, after the template
checks, for every authority that passes them.

## Exit codes

| Command | `0` | `1` | `6` |
|---|---|---|---|
| `list` | listed | configuration unreadable, database unreachable or older than the binary | — |
| `show <id>` | shown | no refused certificate with that id, or as `list` | — |
| `revoke <id>` | revoked at the CA, no longer listed | no such id, authority not configured or with `disable-ca-revocation`, the CA did not revoke, or as `list` | — |
| `mark-revoked <id>` | no longer listed | no such id, or as `list` | — |
| `unlock <authority>` | the authority takes requests, or already did | no authority of that name, or as `list` | — |
| `issue <authority>` | issued, and the certificate passes the check | the CA could not be asked: no authority of that name, no name to certify, CA unreachable, or as `list` | the check refused the certificate, the CA refused the request, or the CA holds it pending |

Every command also returns `2` for a bad invocation. On Windows, `69` means the
control service could not run it, and `72` that this binary is not the installed
one; see [Start, stop, status](./start-stop-status.md).

## In the audit trail

At its next pass, the server writes what these commands did to the audit trail,
as `authority.unlocked`, `authority.refused_revoked`,
`authority.refused_forgotten` and `authority.test_issued`, with
`"source":"recorded"` and the time of the command in `recorded_at`. While the
server is stopped, these entries wait.

A refused certificate appears as `certificate.refused`, with the failed check in
`reason`. A certificate delivered because an `unsafe-skip-*` key switched its check off
appears as `certificate.check_skipped`.
