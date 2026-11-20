---
sidebar_position: 13
title: "ACME Renewal Information (ARI, RFC 9773)"
sidebar_label: "Renewal information (ARI)"
description: "Hortval serves ACME Renewal Information (RFC 9773), so clients that support ARI renew in the window it suggests. See how the window is computed and configured."
---

# ACME renewal information (RFC 9773)

Hortval implements [ACME Renewal Information (ARI)](https://datatracker.ietf.org/doc/html/rfc9773), the standard mechanism that lets the server tell ACME clients **when** to renew. A client that implements ARI renews inside the suggested window instead of using its own threshold. Caddy, acme.sh and lego read it (Caddy's log shows `got renewal info`, acme.sh prints `Next renewal time picked from ARI window`). certbot 4.0 does not query it: it renews on its own threshold, and keeps working.

ARI is **always enabled** and exposes one new endpoint:

```
GET /acme/renewal-info/<certID>
```

It is also advertised in the ACME directory (`https://<host>/acme/directory`) under the `renewalInfo` key. Clients discover the endpoint automatically.

## Why ARI Matters

Without ARI, every client picks its own renewal threshold (typically "30 days before expiry"). When ten thousand certificates were all issued on the same day, ten thousand clients renew on the same day, hammering the CA. ARI lets the CA suggest a **per-certificate window** so renewals are spread out across days and the server can also signal an early renewal — for example, after a key compromise.

## Configuration

```yaml
renewal-info:
  lifetime-fraction: 2/3
  window-width: 48h
  retry-after: 6h
```

Omitting this section applies the defaults.

`lifetime-fraction` accepts either a decimal (`0.75`) or a fraction (`2/3`,
`4/5`). The fraction form is usually clearer: the default really is two thirds,
which no decimal writes exactly.

| Field | Default | Meaning |
|---|---|---|
| `lifetime-fraction` | `2/3` | Fraction of the cert lifetime past which the suggested window opens — `2/3` suggests renewal during the last third of the certificate's validity. Accepts a decimal or a fraction; must be strictly between 0 and 1. |
| `window-width` | `48h` | Width of the suggested window. Spreads renewals over this interval to avoid thundering-herd reissue. |
| `retry-after` | `6h` | Sent as the HTTP `Retry-After` header — tells clients how long to wait before polling `renewal-info` again. |

There is no `enabled` flag. ARI is a recovery tool: a client cannot ignore renewal-info if you also need it to react to revocation. Disabling it would only encourage clients to fall back to their own heuristics, defeating the purpose.

## How the Window Is Computed

For a non-revoked certificate:

```
lifetime = notAfter − notBefore
start    = notBefore + lifetime × lifetime-fraction
end      = min(start + window-width, notAfter)
```

For a **revoked** certificate, the window collapses to `[now, now]`: a client that reads ARI renews at its next check. A client that does not read it, such as certbot 4.0, keeps the revoked certificate until you renew it yourself (`certbot renew --force-renewal --cert-name <name>`).

For a degenerate (zero-lifetime) certificate, the window is also `[now, now]`.

## Endpoint Details

| Property | Value |
|---|---|
| Method | `GET` (no JWS) |
| Path | `/acme/renewal-info/<certID>` |
| Auth | None (public) |
| Rate limit | Global per-IP only — see [Rate limiting](./rate-limiting) |
| Body format | RFC 9773 §4.2: `suggestedWindow.start` and `suggestedWindow.end` as RFC 3339 timestamps |
| Response headers | `Retry-After: <seconds>` |

The `certID` path parameter is the [RFC 9773 §4.1](https://datatracker.ietf.org/doc/html/rfc9773#section-4.1) format:

```
base64url(AKI) "." base64url(serialNumber)
```

Both components use unpadded base64url. AKI is the Authority Key Identifier extension of the leaf certificate; serial number is the cert's serial as unsigned big-endian bytes.

### Example response

For a 90-day certificate issued 2026-11-11 07:48:37 UTC, with the defaults (response header `retry-after: 21600`):

```json
{"suggestedWindow":{"start":"2027-01-10T07:48:37Z","end":"2027-01-12T07:48:37Z"}}
```

## Compatibility Notes

- Certificates issued by an authority that does not include an Authority Key Identifier extension are not addressable via ARI. The `renewal-info` endpoint will return 404 for them. Configure your ADCS template to include AKI (this is the default in modern ADCS).
- Older ACME clients that do not implement ARI continue to work normally — the `directory.renewalInfo` field is simply ignored by them.
