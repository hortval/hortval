---
sidebar_position: 1
title: "Issuing Microsoft ADCS Certificates with lego"
sidebar_label: "lego"
description: "Use lego 5 with Hortval to issue, renew and revoke certificates from Microsoft ADCS over HTTP-01, TLS-ALPN-01 or DNS-01, with a systemd timer for renewals."
---

# lego

[lego](https://go-acme.github.io/lego/) is a single static Go binary with no runtime dependency — ideal for container images, CI runners, and minimal Linux installs. This page covers the lego-specific bits; for the general onboarding flow and trust-store setup see [First Certificate](../getting-started/first-certificate.md).

:::info Documented for lego **5.x** (tested with 5.6.0)
lego 5.0 introduced a CLI breaking change: every flag (`--server`, `--email`, `--domains`, `--http`, `--dns`, etc.) is now a **subcommand flag**, not a global flag. The subcommand (`run`, `renew`, `revoke`) must come first. The legacy `renew` and top-level `revoke` are gone — use `run --renew-force` and `certificates revoke`. If you are still on lego 4.x, the global-flag-first syntax of the old documentation applies; consider upgrading.
:::

## What changes vs certbot

- **Key type**: lego generates **ECDSA P-256** keys by default for both the ACME account and the certificate. Against an RSA template the policy refuses that key (`badCSR :: signature algorithm "ECDSA-SHA256" not allowed by policy`): pass `--key-type rsa3072` (or `rsa4096`). `rsa2048` is refused under the default `min-rsa-bits: 3072` policy: `badCSR :: RSA key too small: 2048 bits (min 3072)`. See [FAQ → RSA-only templates](../reference/faq.md#rsa-only-templates).
- **CSR EKU**: lego's CSR does not ask for `clientAuth`. The default issuance policy accepts it as is; there is nothing to loosen in `csr.allowed-extra-eku`.
- **Trust store**: lego reads the OS trust store: with your root CA there, nothing more is needed. Otherwise point `LEGO_CA_CERTIFICATES` at a PEM file that holds it — the OS bundle keeps one source of truth:

```bash
# Debian / Ubuntu
export LEGO_CA_CERTIFICATES=/etc/ssl/certs/ca-certificates.crt
# RHEL / CentOS / Rocky
export LEGO_CA_CERTIFICATES=/etc/pki/tls/certs/ca-bundle.crt
```

- **No built-in scheduler**: unlike certbot's `certbot.timer` or acme.sh's `--install-cronjob`, lego expects you to wire renewal yourself via a systemd timer or cron job.

:::note Command-line layout
The `run`, `renew`, and `revoke` subcommands come **first**, then the flags that configure them (`--server`, `--email`, `--domains`, `--http`, `--dns`, ...). Only logging flags (`--log.level`, `--log.format`) and `--config` are global and may appear before the subcommand.
:::

## HTTP-01 (standalone)

```bash
export LEGO_CA_CERTIFICATES=/etc/ssl/certs/ca-certificates.crt

lego run \
     --server https://acme.corp.internal/acme/directory \
     --email ops@corp.internal \
     --accept-tos \
     --http \
     --domains app.corp.internal \
     --path /etc/lego
```

Cert + chain + key land under `/etc/lego/certificates/`:
- `app.corp.internal.crt` — the certificate, followed by its issuer.
- `app.corp.internal.key` — the private key.
- `app.corp.internal.issuer.crt` — the issuer certificate only.
- `app.corp.internal.json` — lego's metadata about the certificate.

`lego` opens port 80 inside the process to answer the HTTP-01 challenge, then exits.

lego keeps the account under `--path`, in `accounts/<host>_<port>/<email>/`. If
Hortval does not know that account — an earlier run that failed before
registering it, or a Hortval database that is new (a reinstallation) — lego
stops instead of registering again:

```
WARN  retry: acme: error: 400 :: urn:ietf:params:acme:error:accountDoesNotExist :: this account does not exist on this server: remove the local account and register again
```

Remove that account directory and run lego again: it registers a new account.

```bash
rm -rf /etc/lego/accounts/t0-core.lab.local_9443/ops@lab.local
```
 Port 80 must therefore be free at the moment of the call. On systems where another service holds port 80 permanently, see [HTTP-01 webroot](#http-01-webroot) below.

## HTTP-01 (webroot)

When a web server is already serving on port 80, use the `webroot` solver instead. lego writes the challenge token to a directory of your choice; the web server only has to serve `/.well-known/acme-challenge/` from there. `--http.webroot` needs `--http` beside it; alone, lego stops with `no challenge selected`.

```bash
lego run \
     --server https://acme.corp.internal/acme/directory \
     --email ops@corp.internal \
     --accept-tos \
     --http \
     --http.webroot /var/www/html \
     --domains app.corp.internal \
     --path /etc/lego
```

## TLS-ALPN-01

```bash
lego run \
     --server https://acme.corp.internal/acme/directory \
     --email ops@corp.internal \
     --accept-tos \
     --tls \
     --domains app.corp.internal \
     --path /etc/lego
```

lego binds port 443 with the ACME-specific ALPN protocol; Hortval probes the IP at port 443 with ALPN `acme-tls/1` to verify ownership. Useful when port 80 is unavailable but port 443 is free.

## DNS-01 (for wildcards)

lego ships built-in plugins for ~80 DNS providers — no extra package needed. Pick the one matching your DNS, configure it via env vars, and pass `--dns <provider>`.

:::warning Point the propagation check at the resolver that holds the zone
Before notifying Hortval, lego waits until the `_acme-challenge.<domain>` TXT
record is visible. It asks the system's nameservers — or Cloudflare's when it
cannot determine them, which sends the internal name outside — and then the
zone's authoritative nameservers.

Use `--dns.resolvers=<host:port>` to name the resolver that holds your internal
zone:

```bash
lego run \
     --dns rfc2136 \
     --dns.resolvers '10.0.0.53:53' \
     ...
```

`--dns.propagation.disable-ans` (authoritative nameservers) and
`--dns.propagation.disable-rns` (recursive resolvers) skip a step of that check;
`--dns.propagation.wait <duration>` replaces it with a fixed wait.
:::


```bash
export LEGO_CA_CERTIFICATES=/etc/ssl/certs/ca-certificates.crt
# Example: RFC 2136 / nsupdate against an internal Bind server
export RFC2136_NAMESERVER='10.0.0.53'
export RFC2136_TSIG_KEY='acme.'
export RFC2136_TSIG_SECRET='<base64-secret>'
export RFC2136_TSIG_ALGORITHM='hmac-sha256.'

lego run \
     --server https://acme.corp.internal/acme/directory \
     --email ops@corp.internal \
     --accept-tos \
     --dns rfc2136 \
     --dns.resolvers '10.0.0.53:53' \
     --domains '*.corp.internal' \
     --path /etc/lego
```

For internal infrastructures without a public DNS provider, `rfc2136` against your own Bind/PowerDNS is usually the simplest path. The full list of providers is in lego's [DNS providers documentation](https://go-acme.github.io/lego/dns/).

With a DNS you drive from a script, the `exec` provider calls it with `present <fqdn> <value>` before validation and `cleanup <fqdn> <value>` after:

```bash
EXEC_PATH=/usr/local/bin/acme-dns.sh lego run \
     --server https://acme.corp.internal/acme/directory \
     --email ops@corp.internal \
     --accept-tos \
     --dns exec \
     --dns.resolvers '10.0.0.53:53' \
     --domains '*.corp.internal' \
     --path /etc/lego
```

If lego stops with `dns01: time limit exceeded: last error: authoritative nameservers: could not find zone`, the resolver you named does not answer for the zone's SOA. Add `--dns.propagation.disable-ans`: lego then checks the record through `--dns.resolvers` only.

## Renewal

lego has no built-in scheduler. `lego run` itself issues or renews depending on whether the cert is already on disk — call it on a schedule (systemd timer, cron) and pass `--renew-days N` to actually do the renew only when the cert is within N days of expiration. Add `--renew-force` if you want to force a renew regardless.

```bash
lego run \
     --server https://acme.corp.internal/acme/directory \
     --email ops@corp.internal \
     --accept-tos \
     --http \
     --domains app.corp.internal \
     --path /etc/lego \
     --renew-days 30
```

On a certificate that is not yet due, lego says so and changes nothing:

```
INFO  Skip renewal: The certificate expires at 2027-02-09T08:54:34Z, the renewal can be performed in 59d23h49m57s. cert-name=app.corp.internal
```

Minimal systemd setup (`/etc/systemd/system/lego-renew.service` + `lego-renew.timer`):

```ini
# lego-renew.service
[Unit]
Description=Renew certificates via lego

[Service]
Type=oneshot
Environment=LEGO_CA_CERTIFICATES=/etc/ssl/certs/ca-certificates.crt
ExecStart=/usr/local/bin/lego run \
  --server https://acme.corp.internal/acme/directory \
  --email ops@corp.internal \
  --accept-tos \
  --http \
  --domains app.corp.internal \
  --path /etc/lego \
  --renew-days 30

# lego-renew.timer
[Unit]
Description=Daily lego renewal check

[Timer]
OnCalendar=daily
Persistent=true
RandomizedDelaySec=4h

[Install]
WantedBy=timers.target
```

Enable with `systemctl enable --now lego-renew.timer`.

## Revocation

```bash
lego certificates revoke \
     --server https://acme.corp.internal/acme/directory \
     --email ops@corp.internal \
     --cert.name app.corp.internal \
     --path /etc/lego
```

```
INFO  Trying to revoke the certificate. cert-name=app.corp.internal
INFO  The certificate has been revoked. cert-name=app.corp.internal
INFO  Archiving certificate cert-name=app.corp.internal archive=/etc/lego/archives/certificates/app.corp.internal_1794388018.zip
INFO  The certificate has been archived. cert-name=app.corp.internal
```

`--cert.name` is the certificate's name on disk: by default, the first domain passed at issuance. Revoke uses the account key, so `--email` must name the account that issued the certificate. lego then moves the certificate's files out of `certificates/` into a zip under `archives/certificates/`. Hortval also revokes it at your ADCS CA, unless the authority sets `disable-ca-revocation: true`.
