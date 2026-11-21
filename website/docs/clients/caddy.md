---
sidebar_position: 4
title: "Issuing Microsoft ADCS Certificates with Caddy"
sidebar_label: "Caddy"
description: "Point a Caddy site at Hortval: Caddy obtains and renews its certificate from your Microsoft ADCS CA, with no separate ACME client and no renewal job."
---

# Caddy

[Caddy](https://caddyserver.com/) obtains and renews its own certificates: no separate ACME client and no renewal job. Tested with Caddy 2.11 (`caddy:2` Docker image).

## Point the site at Hortval

Name Hortval's directory in the site's `tls` block:

```
app.corp.internal {
	tls {
		ca https://acme.corp.internal/acme/directory
		ca_root /etc/caddy/internal-root-ca.pem
	}
	reverse_proxy localhost:8080
}
```

- `ca` is the ACME directory URL of your Hortval server.
- `ca_root` is your internal root CA, in PEM. Caddy uses it to trust Hortval's HTTPS certificate.

:::warning Put `ca` in the site's `tls` block
For a name under `.local` or `.internal`, Caddy uses its own internal issuer unless the site's `tls` block names a CA. With only the global `acme_ca` option, Caddy issued itself a certificate (issuer `local`) and never contacted Hortval, without any error.
:::

Check the file before starting Caddy:

```bash
caddy validate --config /etc/caddy/Caddyfile
```

```
Valid configuration
```

## What Caddy does

At start, Caddy creates an ACME account on Hortval and validates the name with HTTP-01 or TLS-ALPN-01 — it picks one, and tries the other after a failure. Hortval must therefore reach the Caddy host on port **80 and port 443**. Its log shows the issuance:

```
{"level":"info","logger":"http.acme_client","msg":"trying to solve challenge","identifier":"app.corp.internal","challenge_type":"http-01","ca":"https://acme.corp.internal/acme/directory"}
{"level":"info","logger":"http.acme_client","msg":"authorization finalized","identifier":"app.corp.internal","authz_status":"valid"}
{"level":"info","logger":"http.acme_client","msg":"got renewal info","names":["app.corp.internal"],...}
{"level":"info","logger":"tls.obtain","msg":"certificate obtained successfully","identifier":"app.corp.internal","issuer":"acme.corp.internal-acme-directory"}
```

The certificate is issued by your ADCS CA, with the name in the Subject Alternative Name and the EKU of your ADCS template. Caddy's default key is ECDSA P-256.

Caddy reads Hortval's renewal information (`got renewal info` above) and renews within the window Hortval suggests. See [Renewal Information](../configuration/renewal-info.md).

On a Hortval database that is new — a reinstallation — the account Caddy stored is unknown. Caddy registers a new one by itself; nothing is needed. Its log says so, the first attempt may fail, and the retry a minute later issues:

```
{"level":"warn","logger":"http","msg":"ACME account does not exist on server; attempting to recreate",...}
{"level":"info","logger":"http","msg":"new ACME account registered","contact":["mailto:"],"status":"valid"}
{"level":"info","logger":"tls.obtain","msg":"certificate obtained successfully","identifier":"t0-core.lab.local","issuer":"t0-core.lab.local:9443-acme-directory"}
```
