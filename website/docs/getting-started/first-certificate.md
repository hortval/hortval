---
sidebar_position: 5
title: "Issue Your First Certificate from ADCS with certbot"
sidebar_label: "First certificate"
description: "Prove a Hortval installation works end to end: issue one certificate from your ADCS CA with certbot and HTTP-01, read the result and fix the common failures."
---

# First certificate

Goal: prove your Hortval instance works end-to-end by issuing one certificate. We use **certbot** with **HTTP-01** because it's the safest "out of the box" combination — certbot (2.x and later) defaults to an **ECDSA P-256** key and asks for no EKU, which line up with Hortval's default policy without any tuning. (On an older certbot that still defaults to RSA 2048, add `--key-type ecdsa` — RSA 2048 is below the default `min-rsa-bits: 3072` and would be refused.)

If you already know which client you want to use, skip straight to its fiche:

| Client | Best fit | Fiche |
|---|---|---|
| **certbot** | Linux servers, distro packages, widest docs | [ACME Clients → certbot](../clients/certbot.md) |
| **lego** | Containers / CI, static binary, ECDSA default | [ACME Clients → lego](../clients/lego.md) |
| **acme.sh** | Minimal systems, pure shell+curl, no Python/Go | [ACME Clients → acme.sh](../clients/acme-sh.md) |
| **Caddy** | A web server that obtains its own certificates | [ACME Clients → Caddy](../clients/caddy.md) |

Each fiche covers HTTP-01 (standalone + webroot), DNS-01, renewal and revocation for that specific client, plus the gotchas (key types, trust store, EKU…).

## Prerequisites

- Hortval running and accessible at `https://acme.corp.internal`
- Your internal CA deployed to the OS trust store (see [Trusting your internal CA](../clients/certbot.md#trusting-your-internal-ca) on the certbot fiche)
- certbot installed on the target machine
- Port **80** of the target machine reachable from the Hortval host, under the name Hortval's DNS resolver returns for it
- The target machine's DNS name is allowed by your issuance policy

Check the first two at once, from the target machine. An answer shows that the
server is reachable and that this machine trusts the CA that issued its
certificate:

```bash
curl -sS https://acme.corp.internal/acme/directory
```

```
{"newNonce":"https://acme.corp.internal/acme/new-nonce","newAccount":"https://acme.corp.internal/acme/new-account","newOrder":"https://acme.corp.internal/acme/new-order","revokeCert":"https://acme.corp.internal/acme/revoke-cert","keyChange":"https://acme.corp.internal/acme/key-change","renewalInfo":"https://acme.corp.internal/acme/renewal-info"}
```

Then certbot:

```bash
certbot --version
```

```
certbot 4.0.0
```

certbot listens on port 80 only while it requests the certificate. A port that
is closed to the Hortval server shows when the request fails: see
[Troubleshooting](#troubleshooting).

## Issue your first certificate

With the Debian package, nothing more is needed once the CA is in the OS trust store. A pip install or the Docker image also needs `REQUESTS_CA_BUNDLE`: see [the certbot fiche](../clients/certbot.md#trusting-your-internal-ca).

```bash
certbot certonly \
  --standalone \
  --preferred-challenges http \
  --server https://acme.corp.internal/acme/directory \
  -d app.corp.internal
```

What happens:
1. certbot opens port 80 inside its process.
2. certbot POSTs an order to Hortval.
3. Hortval fetches `http://app.corp.internal/.well-known/acme-challenge/<token>` and verifies the response.
4. Hortval forwards the CSR to your back-end CA (ADCS or fakepki).
5. certbot writes the issued certificate under `/etc/letsencrypt/live/app.corp.internal/`.

## Check the result

`certonly` writes the files and configures no web server. Read the certificate it wrote:

```bash
openssl x509 -in /etc/letsencrypt/live/app.corp.internal/cert.pem -noout \
  -issuer -subject -ext subjectAltName,extendedKeyUsage
```

```
issuer=DC=corp, DC=internal, CN=Corp-RootCA
subject=
X509v3 Subject Alternative Name: critical
    DNS:app.corp.internal
X509v3 Extended Key Usage:
    TLS Web Server Authentication
```

The issuer is your internal CA. The subject is empty and the name is in the Subject Alternative Name. The Extended Key Usage comes from your ADCS template.

## Next steps

- **Renewal**: the Debian package installs a `certbot.timer` unit. To test a renewal against Hortval, see the [certbot fiche → Renewal](../clients/certbot.md#renewal).
- **Wildcards**: HTTP-01 cannot validate `*.corp.internal`. Switch to DNS-01 — see [DNS-01 on the certbot fiche](../clients/certbot.md#dns-01-for-wildcards).
- **Switch clients**: [lego](../clients/lego.md) for containers/CI, [acme.sh](../clients/acme-sh.md) for minimal systems.

## Troubleshooting

If this minimal scenario fails, the [certbot fiche](../clients/certbot.md) has the comprehensive coverage. Three most common causes on a fresh setup:

- **TLS handshake fails before any cert request** (`CERTIFICATE_VERIFY_FAILED`): the internal CA isn't in the OS trust store, or certbot was installed with pip or Docker and `REQUESTS_CA_BUNDLE` isn't set. Re-read [Trusting your internal CA](../clients/certbot.md#trusting-your-internal-ca).
- **Challenge validation fails**: port 80 isn't reachable from Hortval's host, or certbot can't bind it (run as root or grant `cap_net_bind_service`). certbot only says:

  ```
  Certbot failed to authenticate some domains (authenticator: standalone). The Certificate Authority reported these problems:
  Some challenges have failed.
  ```

  The reason is in Hortval's log, on the server (see [Logging](../administration/logging.md)). When the Hortval server gets no answer from port 80 of the target machine:

  ```
  "msg":"Challenge not validated" ... "reason":"target-not-serving" ... "error":"no address of app.corp.internal served the challenge: 1 probed this attempt — 1x http-01: http://app.corp.internal/.well-known/acme-challenge/<token>: context deadline exceeded"
  ```

  Open port 80 of the target machine to the Hortval server, then run certbot again.
- **DNS name rejected**: the target FQDN is outside the allow list of your [issuance policy](../configuration/issuance-policies.md).
