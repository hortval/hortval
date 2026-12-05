---
sidebar_position: 2
title: "Issuing Microsoft ADCS Certificates with acme.sh"
sidebar_label: "acme.sh"
description: "Use acme.sh with Hortval to issue and renew certificates from Microsoft ADCS over HTTP-01, TLS-ALPN-01 or DNS-01, with the serverAuth option its CSR needs."
---

# acme.sh

[acme.sh](https://github.com/acmesh-official/acme.sh) is a pure shell client — useful when Python (certbot) or Go (lego) aren't available, or simply when minimum runtime footprint matters. This page covers the acme.sh-specific bits; for the general onboarding flow and trust-store setup see [First Certificate](../getting-started/first-certificate.md).

:::info Documented for acme.sh **3.x** (tested with 3.1.7)
Installed on Debian 13 with `socat` (for `--standalone`) and its own installer:

```bash
apt-get install -y socat cron
curl https://get.acme.sh | sh -s email=ops@corp.internal
```

The installer adds its own cron entry; there is nothing else to schedule.
:::

## What changes vs certbot

- **CSR EKU — pass `--extended-key-usage serverAuth`**: by default acme.sh asks for `serverAuth,clientAuth`, and the default issuance policy refuses `clientAuth`:

  ```
  {"detail":"EKU clientAuth (1.3.6.1.5.5.7.3.2) in CSR not allowed by policy \"default\" (add it to csr.allowed-extra-eku to permit)","status":400,"type":"urn:ietf:params:acme:error:badCSR"}
  ```

  With `--extended-key-usage serverAuth` the certificate is issued with the EKU of your ADCS template. acme.sh records the flag in the certificate's configuration (`Le_ExtKeyUse='serverAuth'`), so renewals keep it.

  The other way is to accept `clientAuth` in the policy (`csr.allowed-extra-eku`, see [Issuance policies](../configuration/issuance-policies.md)). With an ADCS template that builds the EKU itself, the certificate carries only the template's EKU either way.

- **Key type**: acme.sh 3.x generates an **ECDSA P-256** key by default and stores the certificate under `~/.acme.sh/<name>_ecc/`. `--keylength 2048` is refused under the default `signature.min-rsa-bits: 3072`:

  ```
  {"detail":"RSA key too small: 2048 bits (min 3072)","status":400,"type":"urn:ietf:params:acme:error:badCSR"}
  ```

  Against an RSA template, pass `--keylength 3072` (or `4096`); the certificate then goes under `~/.acme.sh/<name>/`, and `--renew` / `--revoke` take no `--ecc`. See [FAQ → RSA-only templates](../reference/faq.md#rsa-only-templates).

- **Trust store**: acme.sh calls curl, which reads the OS trust store. With your root CA there, nothing more is needed. Otherwise pass `--ca-bundle <file>` with a PEM file that holds it.

## HTTP-01 (standalone)

```bash
acme.sh --issue \
  --server https://acme.corp.internal/acme/directory \
  --standalone \
  --extended-key-usage serverAuth \
  -d app.corp.internal
```

Cert + key land under `~/.acme.sh/app.corp.internal_ecc/`:
- `fullchain.cer` — the certificate followed by its chain.
- `app.corp.internal.cer` — the certificate only.
- `app.corp.internal.key` — the private key.
- `ca.cer` — the chain only.

The end of the output shows the renewal date acme.sh picked from Hortval's [renewal window](../configuration/renewal-info.md):

```
[Wed Nov 11 08:44:48 UTC 2026] Your cert is in: /root/.acme.sh/app.corp.internal_ecc/app.corp.internal.cer
[Wed Nov 11 08:44:48 UTC 2026] ARI suggestedWindow: 2027-01-10T08:34:45Z to 2027-01-12T08:34:45Z
[Wed Nov 11 08:44:48 UTC 2026] Next renewal time picked from ARI window: 2027-01-10T17:19:33Z
```

acme.sh's `--standalone` binds port 80 with a tiny built-in server for the duration of the challenge.

## HTTP-01 (webroot)

```bash
acme.sh --issue \
  --server https://acme.corp.internal/acme/directory \
  --webroot /var/www/html \
  --extended-key-usage serverAuth \
  -d app.corp.internal
```

acme.sh writes the challenge token under `/var/www/html/.well-known/acme-challenge/`. The web server must serve that path over HTTP without authentication.

## TLS-ALPN-01

```bash
acme.sh --issue \
  --server https://acme.corp.internal/acme/directory \
  --alpn \
  --extended-key-usage serverAuth \
  -d app.corp.internal
```

Same constraint as HTTP-01 standalone but on port 443.

## DNS-01 (for wildcards)

acme.sh has its own catalogue of DNS plugins under `~/.acme.sh/dnsapi/`. Configure with env vars and pass `--dns dns_<provider>`:

:::warning Disable the public DNS pre-check on intranet deployments
By default, acme.sh resolves the just-installed `_acme-challenge.<domain>` TXT
record through public DoH resolvers (Cloudflare, Google) before notifying
Hortval. On an internal-only deployment this check **will always fail** —
the names do not exist publicly — and worse, the internal domain name is
leaked in cleartext to the public resolvers.

Pass `--dnssleep <N>` to skip the pre-check and wait `N` seconds before
notifying the server. A short value such as `--dnssleep 1` is enough when
the DNS plugin updates the authoritative server synchronously
(`dns_nsupdate`, BIND/Knot RFC 2136, MS DNS via `dns_namesilo` etc.);
larger values may be required for providers with slow API propagation.
:::


```bash
# Example: RFC 2136 / nsupdate
export NSUPDATE_SERVER='10.0.0.53'
export NSUPDATE_KEY='/etc/acme.sh/keyfile'

acme.sh --issue \
  --server https://acme.corp.internal/acme/directory \
  --dns dns_nsupdate \
  --dnssleep 1 \
  --extended-key-usage serverAuth \
  -d '*.corp.internal'
```

The full list of plugins is in acme.sh's [DNS API documentation](https://github.com/acmesh-official/acme.sh/wiki/dnsapi).

With a DNS you drive from a script, write your own plugin: a file `~/.acme.sh/dnsapi/dns_<name>.sh` that defines `dns_<name>_add` and `dns_<name>_rm`. Each receives the full record name (`_acme-challenge.corp.internal`) and the value. Then pass `--dns dns_<name>`:

```bash
acme.sh --issue \
  --server https://acme.corp.internal/acme/directory \
  --dns dns_mydns \
  --dnssleep 1 \
  --extended-key-usage serverAuth \
  -d '*.corp.internal'
```

The certificate goes under `~/.acme.sh/*.corp.internal_ecc/`.

## Renewal

The installer's cron entry runs `acme.sh --cron` four times a day. It renews each certificate against the server it was issued from (`Le_API`), at the time picked from the renewal window, and skips it before:

```bash
acme.sh --renew -d app.corp.internal --ecc
```

```
[Wed Nov 11 09:10:50 UTC 2026] Renewing using Le_API=https://acme.corp.internal/acme/directory
[Wed Nov 11 09:10:50 UTC 2026] Skipping. Next renewal time is: 2027-01-10T18:07:47Z
[Wed Nov 11 09:10:51 UTC 2026] Add '--force' to force renewal.
```

`--ecc` names the ECDSA certificate (the default key). Without it, acme.sh looks for an RSA certificate of that name.

## When Hortval no longer knows the account

On a Hortval database that is new — a reinstallation — the account acme.sh
stored is unknown:

```
Error creating new order. Le_OrderFinalize not found. {"detail":"this account does not exist on this server: remove the local account and register again","status":400,"type":"urn:ietf:params:acme:error:accountDoesNotExist"}
```

Register again with the same key, then issue or renew as usual:

```bash
~/.acme.sh/acme.sh --register-account --server https://t0-core.lab.local:9443/acme/directory
```

## Revocation

```bash
acme.sh --revoke -d app.corp.internal --ecc \
  --server https://acme.corp.internal/acme/directory
```

```
[Wed Nov 11 09:09:13 UTC 2026] Trying account key first.
[Wed Nov 11 09:09:13 UTC 2026] Successfully revoked.
```

Without `--ecc`, acme.sh answers `Cert for app.corp.internal ... was not found, skipping.` and revokes nothing. Hortval also revokes the certificate at your ADCS CA, unless the authority sets `disable-ca-revocation: true`.
