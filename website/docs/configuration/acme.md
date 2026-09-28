---
sidebar_position: 9
title: ACME validation
---

# ACME validation

The `acme` section sets what a challenge validation may spend, and how far it may
walk.

The three durations measure three different things: reaching a DNS server is a
round trip on your network, while reaching the target of a challenge depends on that
target — a loaded web server or a TLS handshake legitimately takes longer than a DNS
answer.

## Configuration

```yaml
acme:
  resolve-timeout: 2s
  http-timeout: 6s
  alpn-timeout: 6s
  cname-max-hops: 5
```

Every field has a default, so the whole section can be left out. It is not written
by `hortval init`: these are values to change when you have a reason to, and the
defaults suit a normal deployment.

## Fields

| Field | Default | Type | Description |
|---|---|---|---|
| `resolve-timeout` | `2s` | duration | One DNS query to one server. See [How the DNS budget follows](#how-the-dns-budget-follows). |
| `http-timeout` | `6s` | duration | The HTTP-01 probes of one challenge, every resolved address included. |
| `alpn-timeout` | `6s` | duration | The TLS-ALPN-01 probes of one challenge, every resolved address included. |
| `cname-max-hops` | `5` | integer | How many CNAME links a name lookup follows. See [Aliases and CNAME chains](#aliases-and-cname-chains). |

## How the DNS budget follows

You set the budget of **one** query to **one** server. The total time spent
resolving is a consequence of it:

```
worst case for ONE question = resolve-timeout x number of servers of the zone
```

So declaring a second DNS server in a zone doubles the time available, and leaves
every query as patient as it was. A configured DNS server answers in milliseconds,
so the default is already several times what even a slow one needs.

**A lookup is not always one question**, and that is what decides the total:

| What is being resolved | Questions | Worst case, 2 servers at `2s` |
|---|---|---|
| a `dns-01` TXT record | 1 | 4s |
| an address, when `resolved-ip-policy` allows only IPv4 ranges — what `hortval init` generates | 1 (`A`) | 4s |
| an address, when the policy allows both families | 2 (`A`, then `AAAA`) | 8s |
| each CNAME link followed on the way | +3 | +12s per link |

The families are asked one after the other, not at once, and a family the policy
could never accept is not asked at all — so an IPv4-only policy halves this by
construction. Add the probe timeout for `http-01` and `tls-alpn-01`: an address
resolved on an IPv4-only policy plus a 6s probe is a 10s validation.

Which servers are actually queried depends on the record:

| Record | Servers queried |
|---|---|
| TXT (`dns-01`) | **all** the servers of the zone, and the answers are merged — a secondary that has not synchronised yet must not decide the outcome |
| A, AAAA, CNAME | the first one that gives a definitive answer; the next one only if a server fails to answer |

## Aliases and CNAME chains

A challenge identifier is often an alias: `www.example.com` is a CNAME to
`edge.example.com`, which may itself be a CNAME to your CDN. Resolution follows
those links until it finds an address, and `cname-max-hops` says how many links it
may follow.

The number counts **links followed**, so `cname-max-hops: 1` accepts an alias one
level deep and refuses a chain of two. The default of 5 covers every chain we have
seen in the field; raise it if your estate is genuinely deeper.

Three things it does not have to cover:

- **a loop** — `www` to `edge` to `www` — is detected when a name comes back, not by
  running out of hops. The error says `CNAME loop` and shows the chain, and raising
  this value cannot help;
- **a chain that runs out** gets a different error, which names this key: that one
  you can act on;
- **an alias pointing outside every configured zone** — a CNAME to a CDN you have
  not declared in `dns-validation-profiles` — fails saying so, and names the target
  it could not follow.

Accepted values are 1 to 10. `0` is refused rather than silently treated as the
default: it would mean no alias could ever be validated. Above 10, each link being a
full address lookup against every server of the zone, the chain outlives the
validation's own DNS budget and never resolves.

## What each timeout covers

| Challenge | DNS | Probes |
|---|---|---|
| `dns-01` | the whole validation | none |
| `http-01` | resolving the name | `http-timeout` |
| `tls-alpn-01` | resolving the name | `alpn-timeout` |

Every resolved address is probed until one answers correctly, two at a time. A
name that resolves to several addresses — a cluster without a load balancer — is
therefore validated wherever the token actually is, not wherever the DNS server
happened to list first.

:::info Keep them under the job deadline
A validation runs as a background job, so it is also bounded by
[`workers.max-job-duration`](workers.md). Keep `resolve-timeout x servers` plus
the largest probe timeout below it, or the job deadline cuts the validation before
its own timeouts apply.
:::
