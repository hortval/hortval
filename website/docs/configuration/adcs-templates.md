---
title: "ADCS Certificate Templates for ACME Clients"
sidebar_label: "Templates that work"
description: "Build an ADCS template that issues for ACME clients. Three setups, ECDSA P-256, RSA 3072 or both, come with their Hortval configuration and client options."
---

# Templates that work

Hortval asks your ADCS CA for a certificate on a **certificate template**. The
template decides which keys the CA signs; Hortval's configuration must offer the
same keys, and each ACME client must generate one of them. This page gives three
setups that issue, end to end: the templates, the Hortval configuration that goes
with them, and the client options.

| Setup | Templates | Clients |
|---|---|---|
| [ECDSA P-256](#ecdsa-p-256) — **recommended** | one, signs ECDSA P-256 only | certbot, lego, acme.sh and Caddy, with their default key |
| [RSA 3072 or more](#rsa-3072-or-more) | one, signs RSA of at least 3072 bits only | each client told to generate RSA |
| [ECDSA and RSA](#ecdsa-and-rsa) | both of the above | each client with the key it generates; Hortval sends it to the matching template |

ECDSA P-256 is what certbot, lego, acme.sh and Caddy generate when nothing is
said: with an ECDSA template, no client needs a key option.

## Creating a template

Every template below is a duplicate of the built-in **Web Server** template, in
`certtmpl.msc` on a machine that can manage the CA's templates.

1. Right-click **Web Server** → **Duplicate Template**.

   ![Duplicate Template on Web Server](/img/adcs/webserver-duplicate.png)
2. **Compatibility** tab: set *Certification Authority* to **Windows Server
   2016**, then *Certificate recipient* to **Windows 10 / Windows Server 2016**.
   Each change opens a **Resulting changes** window that lists the options the
   new level adds: click **OK** on both. The compatibility level sets the
   template version; a version 1 template does not enforce its minimum key size.

   ![Compatibility tab, Windows Server 2016](/img/adcs/acme-template-server-compatibility.png)

   ![Resulting changes window after setting the Certification Authority](/img/adcs/new-template-compatibility-changes-ca.png)

   ![Resulting changes window after setting the Certificate recipient](/img/adcs/new-template-compatibility-changes-recipient.png)
3. **General** tab: give the *Template display name* and the *Template name* the
   **same** value, without spaces (`ACME-Template-Server`). The template name is what
   `certificate-template:` names in Hortval's configuration. The validity
   period set here is the validity of the certificates issued.

   ![General tab, same display name and template name](/img/adcs/acme-template-server-general.png)
4. **Cryptography** tab, for ECDSA P-256 keys, which certbot, lego, acme.sh and
   Caddy generate when nothing is said: *Provider Category* **Key Storage
   Provider**, *Algorithm name* **ECDH_P256**, *Minimum key size* **256**. For
   RSA keys, or for both, use the settings of
   [RSA 3072 or more](#rsa-3072-or-more) or [ECDSA and RSA](#ecdsa-and-rsa).

   ![Cryptography tab, Key Storage Provider, ECDH_P256, 256](/img/adcs/acme-template-server-cryptography.png)
5. **Subject Name** tab: **Supply in the request**. Hortval sends the validated
   names in the request.

   ![Subject Name tab, Supply in the request](/img/adcs/acme-template-server-subject-name.png)
6. **Extensions** tab → *Application Policies*: **Server Authentication** only.
   The CA puts this list in every certificate, whatever the request asks: with
   Client Authentication added here, every client — certbot included, which asks
   for no EKU — gets a certificate that authenticates.

   ![Extensions tab, Application Policies: Server Authentication](/img/adcs/acme-template-server-extensions.png)
7. **Security** tab:
   - **Read** and **Enroll** to the group of Hortval's service accounts
     (`LAB\Hortval-ServiceAccounts`) — or to the computer account when the
     service runs as `NetworkService`;
   - **Read** to the group of the administrators who run `hortval init` on the
     Hortval server (`LAB\Admin-T0-CORE`): the wizard reads the template to
     offer the keys it accepts;
   - *Authenticated Users* keeps **Read**: the CA reads the template under its
     own identity.

   ![Security tab, Read and Enroll for Hortval-ServiceAccounts](/img/adcs/acme-template-server-security.png)

### Publish the template on the CA

The CA issues nothing from a template until it publishes it. On the CA, in
`certsrv.msc`: right-click **Certificate Templates** → **New** → **Certificate
Template to Issue**, select the template, then **OK**.

![Certificate Templates, New, Certificate Template to Issue](/img/adcs/labrootca-new-certificatetemplatetoissue.png)

![Enable Certificate Templates on the CA](/img/adcs/labrootca-enablecertificatetemplates.png)

Or, with `certutil`:

```
certutil -config "PKI\LAB-RootCA" -SetCATemplates +ACME-Template-Server
```

```
0: ACME-Template-Server: Adding
CertUtil: -SetCATemplates command completed successfully.
```

Check that the CA lists it, from the Hortval server for instance:

```
certutil -config "PKI\LAB-RootCA" -catemplates | findstr /i "ACME-Template-Server"
```

```
ACME-Template-Server: ACME-Template-Server -- Auto-Enroll: Access is denied.
```

The line shows that the template is published. `Access is denied.` is about the
account that runs `certutil`: an administrator who has *Read* on the template
and not *Enroll* gets it. It says nothing of the service account, whose rights
are checked by
[`hortval adcs check`](./adcs.md#preflight-your-setup-hortval-adcs-check).

After changing the **Security** tab of a template that is already published,
unpublish and publish it again — the CA can keep answering on the previous
rights until then:

```
certutil -config "PKI\LAB-RootCA" -SetCATemplates "-ACME-Template-Server"
certutil -config "PKI\LAB-RootCA" -SetCATemplates "+ACME-Template-Server"
```

A template that is not published, or whose name is misspelled, is refused with
the same code, `0x80094800` (`CERTSRV_E_UNSUPPORTED_CERT_TYPE`): check both.

### Grant the rights on the CA

On the CA itself, `certsrv.msc` → *Properties* → *Security*: the group of the
service accounts needs **Request Certificates**, and **Issue and Manage
Certificates** to revoke at the CA.

![CA Security tab, Request and Issue and Manage Certificates for Hortval-ServiceAccounts](/img/adcs/labrootca-security.png)

The issuing CA also needs the rights listed in
[Installation → What the service account needs](../getting-started/installation.md#what-the-service-account-needs).

The subject of this template comes from the request, so only *Enroll* for the
service accounts and *Server Authentication* as the only EKU keep it from
issuing a credential: see
[what an unattended path leaves open](../security/hardening.md#what-an-unattended-path-leaves-open)
in the ADCS hardening guide.

## ECDSA P-256

### The template

**Cryptography** tab:

| Setting | Value |
|---|---|
| Provider Category | **Key Storage Provider** |
| Algorithm name | **ECDH_P256** |
| Minimum key size | **256** |

What a CA with this template issued and refused, request by request:

| Request key | Result |
|---|---|
| ECDSA P-256 (SHA-256 or SHA-384 signature) | issued |
| ECDSA P-384, ECDSA P-521 | refused, `0x80094003` (*Denied by Policy Module*) |
| RSA, any size | refused, `0x80094003` |

The curve is exact: `ECDH_P384` would accept P-384 and refuse P-256. The CA's
refusal does not name the key; Hortval refuses the wrong key before it reaches
the CA when the configuration below declares the same constraint.

### The configuration

```yaml
authorities:
  - name: ca1
    type: adcs
    configuration:
      ca-name: "PKI\\LAB-RootCA"
      certificate-template: "ACME-Template-Server"
    signature:
      allowed-algorithms:
        - ECDSA-SHA256
      allowed-ec-curves:
        - P-256

tls-certificate-manager:
  bundles:
    - name: server
      mode: pki
      authority: ca1
      key:
        type: ecdsa
        curve: P-256
```

The `server` bundle is Hortval's own HTTPS certificate: it is issued on the same
template, so it must use the same key.

### The clients

certbot, lego, acme.sh and Caddy generate an ECDSA P-256 key by default: no key
option is needed. acme.sh still needs `--extended-key-usage serverAuth` — see
[acme.sh](../clients/acme-sh.md).

## RSA 3072 or more

### The template

**Cryptography** tab:

| Setting | Value |
|---|---|
| Provider Category | **Key Storage Provider** |
| Algorithm name | **RSA** |
| Minimum key size | **3072** (or **4096** if your policy requires it) |

![Cryptography tab, Key Storage Provider, RSA, 3072](/img/adcs/acme-template-server-rsa-ksp-cryptography.png)

A template on the *Legacy Cryptographic Service Provider* category, with the RSA
SChannel and DH SChannel providers selected and the same minimum size, behaves
the same. What a CA with either issued and refused, request by request:

| Request key | Result |
|---|---|
| RSA 3072, RSA 4096 | issued |
| RSA 2048 and below | refused, `0x80094811` (`CERTSRV_E_KEY_LENGTH`) |
| ECDSA, any curve | refused, `0x80094811` |

### The configuration

```yaml
authorities:
  - name: ca1
    type: adcs
    configuration:
      ca-name: "PKI\\LAB-RootCA"
      certificate-template: "ACME-Template-Server-RSA-KSP"

issuance-policies:
  - name: default
    dns:
      allow:
        - ".lab.local/2"
    signature:
      allowed-algorithms:
        - RSA-SHA256
        - RSA-SHA384
        - RSA-SHA512
      min-rsa-bits: 3072

tls-certificate-manager:
  bundles:
    - name: server
      mode: pki
      authority: ca1
      key:
        type: rsa
        size: 3072
```

With a template at 4096, write `min-rsa-bits: 4096` and `size: 4096`.

Without the `signature:` block, `hortval install` refuses to arm the start: the
policy would allow ECDSA keys that no authority bound to it accepts.

### The clients

Each client must be told to generate RSA. Its default ECDSA key is refused by the
policy before it reaches the CA:

```
badCSR :: The CSR is unacceptable (e.g., due to a short key) :: signature algorithm "ECDSA-SHA256" not allowed by policy
```

| Client | Option |
|---|---|
| certbot | `--key-type rsa --rsa-key-size 3072` (or `4096`) |
| lego | `--key-type rsa3072` (or `rsa4096`) |
| acme.sh | `--keylength 3072` (or `4096`), with `--extended-key-usage serverAuth` |

## ECDSA and RSA

### The templates

Create both templates above: one ECDSA P-256, one RSA 3072 or more. A template
cannot accept both with its own floor for each.

### The configuration

One authority per template, each declaring the key its template signs. One
issuance policy decides which names may be requested; the authority is chosen by
the key of the request.

```yaml
authorities:
  - name: ca-ec
    type: adcs
    configuration:
      ca-name: "PKI\\LAB-RootCA"
      certificate-template: "ACME-Template-Server"
    signature:
      allowed-algorithms:
        - ECDSA-SHA256
      allowed-ec-curves:
        - P-256

  - name: ca-rsa
    type: adcs
    configuration:
      ca-name: "PKI\\LAB-RootCA"
      certificate-template: "ACME-Template-Server-RSA-KSP"
    signature:
      allowed-algorithms:
        - RSA-SHA256
      min-rsa-bits: 3072

issuance-policies:
  - name: default
    dns:
      allow:
        - ".lab.local/2"

policy-bindings:
  - policy: default
    authorities:
      - ca-ec
      - ca-rsa

tls-certificate-manager:
  bundles:
    - name: server
      mode: pki
      authority: ca-ec
      key:
        type: ecdsa
        curve: P-256
```

The `signature:` blocks sit on the authorities, not on the policy: a policy that
declared one too would be refused at startup. Hortval's own certificate is issued
by `ca-ec`, so its key is ECDSA P-256.

At startup the server states what each authority accepts:

```
issuance policy "default": key decided by its authorities (ca-ec, ca-rsa)
authority "ca-ec" accepts: algorithms=[ECDSA-SHA256] (configured), ec-curves=[P-256] (configured)
authority "ca-rsa" accepts: algorithms=[RSA-SHA256] (configured), min-rsa-bits=3072
```

Two authorities count as two, even on the same CA: this setup needs a plan that
allows two ([Plans](../intro/plans.md) — Starter or above). On the Free plan the
start is refused:

```
configuration declares 2 authorities but cold-start plan "free" allows 1
```

### The clients

A client left on its default key gets a certificate from the ECDSA template; a
client told to generate RSA, with the options of the [RSA setup](#the-clients-1),
gets one from the RSA template. With certbot, lego and acme.sh, each certificate came
from the template of its key family.

## Not this one

A duplicate of **Web Server** whose *Cryptography* tab is left as it is signs
every key it receives, down to RSA 1024 (only RSA 512 was refused). Set the
minimum key size and the provider category as above.

A template whose *Issuance Requirements* tab requires **CA certificate manager
approval** is not supported either. The CA holds each request until
someone approves it, and Hortval does not wait that long. `hortval adcs check`
reports such a template:

```
[WARN] template "ACME-Template-Server-Approval": requires a CA manager's approval; a certificate is issued only once someone approves the request, and Hortval waits about a minute per order
```

Clear *CA certificate manager approval*, then republish the template on the CA:

```powershell
certutil -config "PKI\LAB-RootCA" -SetCATemplates "-ACME-Template-Server-Approval"
certutil -config "PKI\LAB-RootCA" -SetCATemplates "+ACME-Template-Server-Approval"
```

## Check before going live

Run [`hortval adcs check`](./adcs.md#preflight-your-setup-hortval-adcs-check) on the Hortval host: it
reads what the template declares and compares it with the keys your
configuration offers. Then issue one certificate with a client. Only an issued
certificate shows that the CA, the template and the service account's rights
work together.
