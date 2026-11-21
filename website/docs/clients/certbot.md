---
sidebar_position: 1
title: "Issuing Microsoft ADCS Certificates with certbot"
sidebar_label: "certbot"
description: "Use certbot to get and renew certificates from Microsoft ADCS through Hortval: trust your internal CA, pass HTTP-01 or DNS-01 challenges, renew and revoke."
---

# certbot

[certbot](https://certbot.eff.org/) is the EFF's reference ACME client, Python-based, with the broadest community documentation and the most mature distro packaging. This page is the comprehensive reference; for a 5-minute onboarding tour see [Getting Started → First Certificate](../getting-started/first-certificate.md).

:::info Tested with certbot 4.0 (Debian 13 package) and certbot 3.3 (`certbot/certbot:v3.3.0` Docker image)
The commands on this page are the same for both.
:::

## What changes vs lego / acme.sh

- **Key type**: certbot 2.x and later generate an **ECDSA P-256** key. Against an RSA template, the policy refuses it — `badCSR :: signature algorithm "ECDSA-SHA256" not allowed by policy` — so pass `--key-type rsa --rsa-key-size 3072` (or `4096`). See [FAQ → RSA-only templates](../reference/faq.md#rsa-only-templates).
- **CSR EKU**: certbot's CSR asks for no Extended Key Usage. The issued certificate carries the EKU your ADCS template sets. There is nothing to loosen in `csr.allowed-extra-eku`.
- **Trust store**: depends on how certbot is installed. The Debian package reads the OS trust store. A pip install or the Docker image reads Python's own bundle (`certifi`) and needs `REQUESTS_CA_BUNDLE`. See [Trusting your internal CA](#trusting-your-internal-ca).
- **`renew --dry-run` needs `--server`**: without it, certbot tests the renewal against the Let's Encrypt staging server, not Hortval. See [Renewal](#renewal).

## Trusting your internal CA

Hortval's HTTPS certificate is signed by your internal ADCS root CA. ACME clients need to trust that CA, otherwise the TLS handshake fails before any certificate request can be made.

The recommended approach is to **deploy your root CA to the OS trust store on all Linux servers** — ideally via your configuration management tool (Ansible, Puppet, Chef…). This is good practice regardless of Hortval: any internal service using TLS with an internal CA benefits from it.

```bash
# Debian / Ubuntu
sudo cp internal-root-ca.pem /usr/local/share/ca-certificates/internal-root-ca.crt
sudo update-ca-certificates
# → consolidated bundle at /etc/ssl/certs/ca-certificates.crt

# RHEL / CentOS / Rocky
sudo cp internal-root-ca.pem /etc/pki/ca-trust/source/anchors/internal-root-ca.pem
sudo update-ca-trust
# → consolidated bundle at /etc/pki/tls/certs/ca-bundle.crt
```

With Ansible, this becomes a one-liner across your fleet:

```yaml
- name: Deploy internal root CA
  copy:
    src: internal-root-ca.pem
    dest: /usr/local/share/ca-certificates/internal-root-ca.crt  # adjust for RHEL
  notify: update-ca-certificates
```

What certbot does next depends on how it is installed:

| certbot installed with | trust store it reads | what to do |
|---|---|---|
| the Debian package (`apt install certbot`) | the OS trust store | nothing more |
| pip, in a virtualenv | Python's own bundle (`certifi`) | set `REQUESTS_CA_BUNDLE` to the OS bundle |
| the `certbot/certbot` Docker image | Python's own bundle (`certifi`) | mount your root CA and set `REQUESTS_CA_BUNDLE` to it |

Without it, certbot fails before any request with `SSLError(SSLCertVerificationError(1, '[SSL: CERTIFICATE_VERIFY_FAILED] ...'))`.

For a pip install, point certbot at the OS bundle, so that the OS trust store stays the only place to update:

```bash
# Debian / Ubuntu
export REQUESTS_CA_BUNDLE=/etc/ssl/certs/ca-certificates.crt

# RHEL / CentOS / Rocky
export REQUESTS_CA_BUNDLE=/etc/pki/tls/certs/ca-bundle.crt
```

For the Docker image, mount the directory that holds your root CA (PEM) and name the file:

```bash
docker run --rm -p 80:80 \
  -v /path/to/ca:/ca:ro \
  -v /etc/letsencrypt:/etc/letsencrypt \
  -e REQUESTS_CA_BUNDLE=/ca/internal-root-ca.pem \
  certbot/certbot certonly \
  --standalone \
  --preferred-challenges http \
  --server https://acme.corp.internal/acme/directory \
  -d app.corp.internal
```

### `--no-verify-ssl` (testing only)

:::danger Do not use in production
`--no-verify-ssl` disables TLS certificate verification entirely. The client has no guarantee it is talking to your Hortval instance — the connection could be intercepted. Acceptable for a quick local test, never for production or automated renewal.
:::

## HTTP-01 (standalone)

The simplest approach: certbot spins up a temporary HTTP server on port 80 to answer the challenge.

```bash
certbot certonly \
  --standalone \
  --preferred-challenges http \
  --server https://acme.corp.internal/acme/directory \
  -d app.corp.internal
```

Certbot opens port 80, Hortval fetches `http://app.corp.internal/.well-known/acme-challenge/<token>`, and on success submits the CSR to ADCS. The signed certificate is written to `/etc/letsencrypt/live/app.corp.internal/`.

## HTTP-01 (webroot)

If a web server is already running on port 80, use `--webroot` instead of `--standalone`:

```bash
certbot certonly \
  --webroot -w /var/www/html \
  --preferred-challenges http \
  --server https://acme.corp.internal/acme/directory \
  -d app.corp.internal
```

Certbot writes the challenge file under `/var/www/html/.well-known/acme-challenge/`. Your web server must serve that path over HTTP.

## DNS-01 (for wildcards)

HTTP-01 and TLS-ALPN-01 cannot validate wildcard names (`*.corp.internal`) — RFC 8555 §8.4 limits them to DNS-01.

```bash
certbot certonly \
  --manual \
  --preferred-challenges dns \
  --server https://acme.corp.internal/acme/directory \
  -d "*.corp.internal"
```

certbot prompts you interactively to add the `_acme-challenge.corp.internal` TXT record. For automation, install a DNS plugin matching your provider (`certbot-dns-route53`, `certbot-dns-rfc2136`, …) and use `--dns-<plugin>` flags instead of `--manual`.

With a DNS you drive from a script, `--manual-auth-hook` runs your script instead of prompting. certbot passes the name in `CERTBOT_DOMAIN` (without the `*.`) and the record value in `CERTBOT_VALIDATION`; the script writes `_acme-challenge.$CERTBOT_DOMAIN`:

```bash
certbot certonly \
  --manual \
  --preferred-challenges dns \
  --manual-auth-hook /usr/local/bin/acme-dns-add.sh \
  --server https://acme.corp.internal/acme/directory \
  -d "*.corp.internal" \
  --non-interactive
```

Hortval queries the DNS servers that its [DNS validation profile](../configuration/dns-profiles.md) names for the zone; the record must be visible there.

## Renewal

Once the certificate is issued, certbot can renew it automatically via the `certbot.timer` systemd unit. The Debian package enables it at installation; elsewhere, enable it:

```bash
systemctl enable --now certbot.timer
```

Test the renewal against Hortval:

```bash
certbot renew --dry-run --server https://acme.corp.internal/acme/directory
```

```
Processing /etc/letsencrypt/renewal/app.corp.internal.conf
Simulating renewal of an existing certificate for app.corp.internal
Congratulations, all simulated renewals succeeded:
  /etc/letsencrypt/live/app.corp.internal/fullchain.pem (success)
```

:::warning `--dry-run` without `--server` does not test Hortval
`certbot renew --dry-run` alone sends the test to the Let's Encrypt staging server on the Internet. On an internal network it fails, and when it succeeds it has tested nothing of your installation.
:::

The renewal settings are stored in `/etc/letsencrypt/renewal/<name>.conf`, with the flags of the first `certonly`, the `--server` URL included. The Debian package installs a `certbot.timer` systemd unit that runs the renewal.

A `--standalone` renewal binds port 80 like the first issuance. If a web server holds port 80, the renewal fails with `Could not bind TCP port 80`: issue that certificate with `--webroot` instead.

## When Hortval no longer knows the account

On a Hortval database that is new — a reinstallation — the account certbot
stored is unknown, and every request fails:

```
Failed to renew certificate acct-test with error: urn:ietf:params:acme:error:accountDoesNotExist :: The request specified an account that does not exist :: this account does not exist on this server: remove the local account and register again
```

`certbot register` refuses while the local account exists (`There is an
existing account; registration of a duplicate account with this command is
currently unsupported.`). Remove the local account for that server, and the
`account =` line of each certificate's renewal file, then renew: certbot
registers a new account.

```bash
rm -rf "/etc/letsencrypt/accounts/t0-core.lab.local:9443"
sed -i '/^account = /d' /etc/letsencrypt/renewal/acct-test.conf
certbot renew --cert-name acct-test --force-renewal
```

## Revocation

```bash
certbot revoke --cert-name app.corp.internal \
  --server https://acme.corp.internal/acme/directory
```

```
Deleted all files relating to certificate app.corp.internal.
Congratulations! You have successfully revoked the certificate that was located at /etc/letsencrypt/live/app.corp.internal/cert.pem.
```

`--cert-name` is the directory name under `/etc/letsencrypt/live/`. certbot deletes the certificate's files after revoking it; add `--no-delete-after-revoke` to keep them. Hortval also revokes it at your ADCS CA, unless the authority sets `disable-ca-revocation: true` (see [Revocation](../configuration/authorities.md#revocation)).
