---
sidebar_position: 8
title: "Configuring the ACME Endpoint's Own TLS Certificate"
sidebar_label: "TLS certificate manager"
description: "Hortval's own HTTPS certificate can be read from static files, issued and renewed by one of your authorities, or obtained from Let's Encrypt (beta)."
---

# TLS certificate manager

The `tls-certificate-manager` section configures the TLS certificate that Hortval uses for its **own HTTPS endpoint** — not the certificates it issues to clients.
Every hostname listed in `server.url` must be covered by exactly one bundle, or the server will not start.

## Configuration

```yaml
tls-certificate-manager:
  bundles:
    - name: public
      hosts:
        - "acme.corp.internal"
      mode: files
      local-cert-file: "C:\\ProgramData\\hortval\\tls\\fullchain.pem"
      local-key-file: "C:\\ProgramData\\hortval\\tls\\privkey.pem"
  file-watch-interval: 5s
```

## Bundles

A bundle associates a set of hostnames with a TLS certificate source. At least one bundle is required.
For an external name you can use a Let's Encrypt certificate; for an internal name you can use your ADCS certificate.

### Common fields

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string | Yes | Bundle identifier |
| `hosts` | list of strings | Conditional | Hostnames this bundle serves. Can be omitted if there is only one bundle. |
| `mode` | string | Yes | Certificate source: `files`, `pki`, or `letsencrypt` (beta) |

### `files` mode fields

| Field | Type | Required | Description |
|---|---|---|---|
| `local-cert-file` | string | Yes | Path to the PEM certificate chain |
| `local-key-file` | string | Yes | Path to the PEM private key |

### `pki` mode fields

| Field | Type | Required | Description |
|---|---|---|---|
| `authority` | string | Yes | Name of the authority to use for auto-issuance and renewal |
| `key` | object | No | Key algorithm/size for the generated CSR. Defaults to ECDSA P-256. See [Key type](#key-type). |


## Modes

### `files` — Static Files

Hortval reads the certificate and key from disk. Use this when you manage the server certificate externally (e.g. via another ACME client or manual renewal).

```yaml
bundles:
  - name: public
    mode: files
    local-cert-file: "C:\\ProgramData\\hortval\\tls\\fullchain.pem"
    local-key-file: "C:\\ProgramData\\hortval\\tls\\privkey.pem"
```

Hortval watches the files for changes and reloads automatically (controlled by `file-watch-interval`).
Each reload is written to the log, with the subject, the serial number and the
expiry of the new certificate:

```
the server certificate was reloaded from its files … bundle=server subject="CN=hortval.lab.local,O=reload-test-B" serial=3574b9153a155ea6bc6e628fb493796f2ec5b73 not_after=2026-12-18 07:45:56 +0000 UTC
```

Replace both files: until the certificate and the key form a pair again, Hortval
keeps serving the previous certificate, and says why once for each change of the
files:

```
the server certificate files changed but cannot be used; the current certificate is kept … bundle=server err=load local cert/key for bundle "server": tls: private key does not match public key
```

This field sits at the `tls-certificate-manager` level, beside `bundles`:

| Field | Default | Description |
|---|---|---|
| `file-watch-interval` | `5s` | How often to check for certificate file changes |


### `pki` — Auto-renewal via Internal PKI

Hortval issues and renews its own server certificate through one of its configured authorities. The certificate is cached locally.

Before it serves a new certificate, Hortval checks it the way it checks
the certificates it delivers to ACME clients, against the rules of the authority that
issued it; see [What the authority returns](./authorities.md#what-the-authority-returns).
A certificate that fails is not served. It is revoked at the CA, the authority
is blocked, and the previous certificate stays in service. A blocked authority
accepts no new ACME orders either, until you unlock it; see
[Refused certificates and blocked authorities](../administration/authority.md).
The log says what happened:

```
the server certificate could not be renewed; the current one is kept … bundle=server not_after=2027-02-10 14:59:15 +0000 UTC err=the certificate issued for bundle "server" cannot be served: the certificate authority returned certificate 46000023b501051e29324c3b280000000023b5, which this server does not deliver - usages: …
the certificate authority returned a server certificate this server does not serve, and the authority is blocked: hortval authority list shows it … bundle=server authority=ca1 serial=46000023b501051e29324c3b280000000023b5 categories=usages revocation=published
```

Renewal starts once the certificate enters the `renew-before` window: one
attempt at startup, then one on each TLS connection, never two at a time. While
the authority is blocked, an attempt stops before reaching the CA. Until one
succeeds, the current certificate stays in service, and the warning above is
written at most once an hour per bundle.

An expired certificate is still served, and the server keeps running; ACME
clients refuse the connection on their own. From then on, every failed attempt
logs an error:

```
the server certificate could not be renewed, and the one still served has expired
```

The same applies at startup: a cached certificate that has expired is served,
and renewal is attempted in the background. Hortval does not start without a
certificate it can serve. That happens on the first start with the CA out of
reach, or after the bundle's authority or names have changed: the cached
certificate no longer matches, so Hortval obtains a new one before it serves,
and stops (exit `1`) if it cannot.

```yaml
bundles:
  - name: public
    mode: pki
    authority: ca1
```

This is the recommended mode for fully automated certificate management.

These fields sit at the `tls-certificate-manager` level, beside `bundles`:

| Field | Default | Description |
|---|---|---|
| `acquire-timeout` | `2m` | Timeout to acquire a certificate at startup |
| `renew-before` | `720h` (30 days) | How early to start renewal before expiry |
| `pki-poll-interval` | `2s` | Polling interval when waiting for PKI issuance |
| `local-pki-cache-dir` | `%WORKDIR%/server-certificate-cache` | Directory to cache PKI-issued server certificates |

#### Key type

By default Hortval generates an **ECDSA P-256** key for its own server
certificate. If the backing CA rejects that key — most commonly an **ADCS
certificate template that mandates RSA** (e.g. minimum key size 4096, RSA
provider only) — set an explicit `key:` on the bundle so the generated CSR
matches what the template requires:

```yaml
bundles:
  - name: public
    mode: pki
    authority: ca1
    key:
      type: rsa      # "ecdsa" (default) or "rsa"
      size: 4096     # RSA only: modulus bits (default 3072)
      # For ECDSA use `curve:` instead of `size:`, e.g.:
      #   type: ecdsa
      #   curve: P-384   # P-256 (default) | P-384 | P-521
```

`size` and `curve` are mutually exclusive: `size` applies to RSA, `curve` to
ECDSA. The curve names match `allowed-ec-curves` in issuance policies.

| Field | Values | Default | Description |
|---|---|---|---|
| `key.type` | `ecdsa`, `rsa` | `ecdsa` | Key algorithm for the generated CSR |
| `key.size` | `2048`–`8192` | `3072` | RSA modulus bits (RSA only) |
| `key.curve` | `P-256`, `P-384`, `P-521` | `P-256` | ECDSA curve (ECDSA only) |

:::note
If the CA rejects the key type, issuance of the server certificate fails and
Hortval does not start. With an RSA-only ADCS template you will see the CA
deny the request (`CERTSRV_E_KEY_LENGTH`) unless the bundle sets `key.type` to
`rsa`:

```yaml
    key:
      type: rsa
      size: 4096
```

See [ADCS authorities](./adcs.md).
:::

### `letsencrypt` — Public CA (Let's Encrypt) — beta

:::warning Beta
Let's Encrypt mode works but is not part of the supported release surface. It
also exposes a component of your PKI on the public internet — read the
trade-off below before choosing it. In most deployments `pki` or `files` is
the better answer.
:::

#### Why a public certificate — and what HTTP-01 costs you

**The value.** Every ACME client already trusts Let's Encrypt — it is in
`certifi`, in curl's bundle, in every OS store. A publicly-trusted certificate on
Hortval therefore means **nothing to install and nothing to configure on the
client side**: no root to distribute, and no per-client trust-store setting to
push, before a machine can so much as talk to your ACME endpoint. That is the
whole reason this mode exists, and on a large fleet it removes a real bootstrap
problem.

**The cost.** HTTP-01 requires the challenge listener to be reachable from the
internet on port 80. That puts a component of your PKI on the public network.
For many deployments this is not a good architectural trade, and it is worth
saying plainly: this mode is offered, not recommended by default.

**Prefer, in this order:**

1. **`mode: pki` — an internal certificate from your own CA.** The elegant one:
   one chain of trust, nothing exposed publicly, no external dependency, no rate
   limits, and Hortval's own certificate follows the same lifecycle as every
   certificate it issues.

   Its cost is real and worth stating, in two parts. Your root has to reach the
   trust store of every machine that talks to Hortval — and those are the Linux
   servers, proxies, load balancers and containers that Active Directory does not
   reach. Group Policy already covers your Windows estate; it does not cover the
   population Hortval exists for.

   And the OS trust store is not always the end of it: some clients, or some
   ways of installing them, read their own bundle — certbot installed with `pip`
   or run from its Docker image reads Python's `certifi` and needs
   `REQUESTS_CA_BUNDLE`. This is one-time work for your configuration
   management, and good practice for any internal TLS service.

   If a client refuses Hortval's certificate when it asks for one, point it at
   a PEM file that holds your root: `REQUESTS_CA_BUNDLE` for certbot,
   `LEGO_CA_CERTIFICATES` for lego, `--ca-bundle <file>` for acme.sh. Each
   client page gives the specifics:
   [lego](../clients/lego.md), [certbot](../clients/certbot.md), [acme.sh](../clients/acme-sh.md).
2. **DNS-01 with a standalone ACME client, then `mode: files`.** When you want a
   publicly-trusted certificate — so clients need no internal CA at all, which is
   exactly the step option 1 asks of you — without exposing anything. Hortval's
   file watcher reloads the pair when it changes on disk, so renewals are picked
   up without a restart (`file-watch-interval`, 5s by default).
3. **HTTP-01**, when the endpoint is already internet-facing anyway, or when you
   accept the exposure knowingly.

#### Setting it up

For a **publicly resolvable** hostname, Hortval obtains and auto-renews its own
HTTPS certificate directly from Let's Encrypt, with its built-in ACME client.
Set the bundle to `mode: letsencrypt` and enable the manager-level
`letsencrypt:` account block; the bundle's `hosts` become the issuance whitelist.

```yaml
tls-certificate-manager:
  bundles:
    - name: public
      hosts:
        - "acme.example.com"       # must be publicly resolvable
      mode: letsencrypt

  letsencrypt:
    enabled: true                  # required when any bundle uses letsencrypt mode
    email: "pki@example.com"       # ACME account / expiry notices
    http-addr: ":80"               # where the HTTP-01 challenge is answered
    cache-dir: "%WORKDIR%/autocert"
```

The Let's Encrypt Terms of Service are accepted automatically. If a bundle uses
`mode: letsencrypt` while `letsencrypt.enabled` is `false`, the server refuses to
start.

#### If you do use HTTP-01

**It is the only challenge Hortval wires.** DNS-01 and TLS-ALPN-01 are not, and
no setting turns them on — for those, use option 2 above.

The listener is then the only thing you expose: `server.listen` can stay on an
internal interface, because Let's Encrypt only ever talks to the challenge
listener.

- It serves `/.well-known/acme-challenge/` and returns **404 for every other
  path** — no redirect, no reflection of the request.
- Only the hosts of your `letsencrypt` bundles get an answer there.
- `http-addr` accepts a full address, so you can bind it to one interface
  (`203.0.113.10:80`) and keep `server.listen` on another.

:::caution Not available on air-gapped installs
This mode needs **outbound** HTTPS to Let's Encrypt — account, orders, issuance —
on top of the **inbound** port 80 for the challenge. An air-gapped or
egress-filtered deployment cannot use it: choose `mode: pki` (option 1), or issue
the certificate on a connected machine and carry it in with `mode: files`.

Running disconnected also means running the licence offline — see
[Offline Mode (Air-Gapped)](./license.md#offline-mode-air-gapped),
which is the constraint to plan around first.
:::

:::warning Let's Encrypt validates HTTP-01 on port 80, always
Setting `http-addr` to another port (`:8080`) **only works behind a reverse proxy
that forwards public port 80 to it**. Let's Encrypt does not follow a different
port. Facing the internet directly, the listener must be on `:80`.
:::

#### DNS-01 support, by client

Support differs, and the difference matters when you pick one for option 2:

| Client | DNS-01 |
|---|---|
| [lego](https://go-acme.github.io/lego/) | Built-in providers, `--dns <provider>` |
| [acme.sh](https://github.com/acmesh-official/acme.sh) | Built-in DNS APIs, `--dns dns_<provider>` |
| [certbot](https://certbot.eff.org/) | Needs a `certbot-dns-*` plugin for your provider, or `--manual` with auth hooks you write |

```yaml
tls-certificate-manager:
  bundles:
    - name: public
      hosts:
        - "acme.example.com"
      mode: files                 # certificate obtained elsewhere, e.g. DNS-01
      local-cert-file: "C:\\ProgramData\\hortval\\tls\\fullchain.pem"
      local-key-file: "C:\\ProgramData\\hortval\\tls\\privkey.pem"
```

:::info One failed authorization per issuance is expected
The built-in client always attempts `tls-alpn-01` first and cannot be told
otherwise. That attempt fails — nothing answers it — and the client then
obtains the certificate over HTTP-01. You will see one invalid authorization per
issuance in your Let's Encrypt account history. This is well inside Let's
Encrypt's limit of 5 failed validations per hostname per hour: a certificate is
issued roughly every 60 days per host.
:::

| Field | Default | Description |
|---|---|---|
| `letsencrypt.enabled` | `false` | Master switch; must be `true` when any bundle uses `letsencrypt` mode |
| `letsencrypt.email` | — | ACME account email (renewal / expiry notices) |
| `letsencrypt.http-addr` | `:80` | Address where the HTTP-01 challenge server listens. Must be reachable on **public port 80** — use another port only behind a reverse proxy |
| `letsencrypt.cache-dir` | — | Directory caching issued certificates and the account key (set explicitly, e.g. `%WORKDIR%/autocert`) |

## Multiple Bundles

If you serve Hortval on multiple hostnames, define one bundle per hostname group:

```yaml
tls-certificate-manager:
  bundles:
    - name: internal
      hosts:
        - "acme.corp.internal"
      mode: files
      local-cert-file: "C:\\ProgramData\\hortval\\tls\\internal.pem"
      local-key-file: "C:\\ProgramData\\hortval\\tls\\internal.key"

    - name: dmz
      hosts:
        - "acme.dmz.example.com"
      mode: files
      local-cert-file: "C:\\ProgramData\\hortval\\tls\\dmz.pem"
      local-key-file: "C:\\ProgramData\\hortval\\tls\\dmz.key"
```

