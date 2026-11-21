---
sidebar_position: 9
title: "ACME Challenge Validation Timeouts and Limits"
sidebar_label: "ACME settings"
description: "The acme section sets how long a challenge validation may spend on each DNS query and probe, and how many CNAME links, redirects and addresses it may follow."
---

# ACME settings

The `acme` section sets what a challenge validation may spend, and how far it may
walk.

The durations measure different things: reaching a DNS server is a round trip on
your network, while reaching the target of a challenge depends on that target — a
loaded web server or a TLS handshake legitimately takes longer than a DNS answer.

Each pair follows the same shape: you set the budget of **one** attempt at **one**
thing, and a separate key caps the whole. Nothing divides a budget, so declaring one
more DNS server or one more address never shortens what the others get.

## Configuration

```yaml
acme:
  dns-query-timeout: 2s
  dns-resolve-timeout: 20s
  http-requests-timeout: 6s
  alpn-handshake-timeout: 6s
  probe-timeout: 12s
  probe-max-addresses: 32
  http-redirect-max-hops: 5
  http-redirect-ports:
    - 443
  cname-max-hops: 5
```

Every field has a default, so the whole section can be left out. It is not written
by `hortval init`: these are values to change when you have a reason to, and the
defaults suit a normal deployment.

## Fields

| Field | Default | Type | Description |
|---|---|---|---|
| `dns-query-timeout` | `2s` | duration | One DNS query to one server. See [How the DNS budget follows](#how-the-dns-budget-follows). |
| `dns-resolve-timeout` | `20s` | duration | One whole resolution: every question, every server of the zone, every CNAME link. See [The ceiling on a whole resolution](#the-ceiling-on-a-whole-resolution). |
| `http-requests-timeout` | `6s` | duration | Every HTTP-01 request made to **one** address, its redirect chain included. |
| `alpn-handshake-timeout` | `6s` | duration | **One** TLS-ALPN-01 handshake. |
| `probe-timeout` | `12s` | duration | The whole probe phase of one validation attempt, both challenge types. See [How addresses are probed](#how-addresses-are-probed). |
| `probe-max-addresses` | `32` | integer | How many addresses one attempt probes. The next attempt continues with the ones it did not reach. |
| `http-redirect-max-hops` | `5` | integer | How many redirects an HTTP-01 probe follows. See [Redirects](#redirects). |
| `http-redirect-ports` | `443` | list | The ports a redirect may point at. Port 80 is always allowed and is not listed: RFC 8555 §8.3 fixes the first request of a challenge there. Each entry is a port, an inclusive range (`8000-9000`) or one of the names `http` and `https`. Written as `-` items — the parser does not accept inline lists, see the [FAQ](../reference/faq.md). |
| `http-redirect-allow-other-address` | `false` | boolean | Lets a redirect to another host be validated on **that host's** addresses. See [Redirects to another host](#redirects-to-another-host). |
| `cname-max-hops` | `5` | integer | How many CNAME links a name lookup follows. See [Aliases and CNAME chains](#aliases-and-cname-chains). |
| `account-key` | RSA of 2048 bits or more, P-256, P-384, P-521, Ed25519 | section | The keys an ACME account may use. See [ACME account keys](#acme-account-keys). |
| `terms-of-service` | empty | URL | The terms an ACME account holder accepts — your certificate policy. Set, it is announced in the directory (`"meta":{"termsOfService":"…"}`) and an account request that does not agree to it is refused with `403`. Empty, nothing is announced and no agreement is asked. |

With `terms-of-service: "https://pki.lab.local/cp.html"`, the directory carries:

```
"meta":{"termsOfService":"https://pki.lab.local/cp.html"}
```

certbot then stops before creating an account until it is run with
`--agree-tos` (`You can set this with the --agree-tos flag`); with it, the
account is registered. A client that sends no agreement is refused with
`userActionRequired`, and a detail its user can act on:

```
terms of service not accepted: this server requires agreement to https://pki.lab.local/cp.html before creating an account. Run your client again with its option to accept them (certbot --agree-tos, lego --accept-tos), or answer yes when it asks
```

## How the DNS budget follows

You set the budget of **one** query to **one** server. The total time spent
resolving is a consequence of it:

```
worst case for ONE question = dns-query-timeout x number of servers of the zone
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
| each CNAME link followed, server returning the alias | +2 | +8s per link |
| each CNAME link followed, server withholding it | +3 | +12s per link |

The families are asked one after the other, not at once, and a family the policy
could never accept is not asked at all — so an IPv4-only policy halves this by
construction. Add the probe timeout for `http-01` and `tls-alpn-01`: an address
resolved on an IPv4-only policy plus a 6s probe is a 10s validation.

The per-link cost depends on the server because a CNAME question is only sent when the
answer did not already carry the alias. RFC 1034 §3.6.2 requires a server to include it
whatever the query type, so a conformant server saves one question per link.

## The ceiling on a whole resolution

`dns-resolve-timeout` caps one resolution end to end — every question, every server of
the zone, every CNAME link. It is the one value that bounds the product above, and it
does **not** multiply: five declared servers share the 20s rather than each getting
their own.

It exists because that product grows quickly. Both address families five links deep
against two servers at `2s` is 68s of DNS for a single name, and every one of those
seconds is a server that accepted the packet and never answered.

The default covers a delegated `dns-01` challenge, the most expensive shape, because a TXT
lookup queries **every** server of the zone and the delegation brings in a second zone:

| | |
|---|---|
| TXT at the challenge name, zone of 4 servers | 4 x `2s` = 8s |
| the CNAME question, if the server does not return the alias | 4 x `2s` = 8s |
| TXT at the delegation target, zone of 2 servers | 2 x `2s` = 4s |
| | **20s** |

So if your estate is wider than that — more servers in a zone, or a raised
`dns-query-timeout` — the same arithmetic tells you what to set.

A resolution that works never meets this ceiling: a reachable DNS server answers in
milliseconds. It bounds a failure, not normal work.

When it is reached, the failure names it:

```
no answer within 20s (acme.dns-resolve-timeout): ...
```

A value below `dns-query-timeout` is refused at startup and by `hortval validate`: a
ceiling under the budget of a single query would cut every resolution before one server
had answered.

:::note Manual edit only
`hortval init` does not ask about this key. Set it by editing the configuration file
if you need to.
:::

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
level deep and refuses a chain of two. Raise the default of 5 if your aliases are
deeper.

Three things it does not have to cover:

- **a loop** — `www` to `edge` to `www` — is detected when a name comes back, not by
  running out of hops. The error says `CNAME loop` and shows the chain, and raising
  this value cannot help;
- **a chain that runs out** gets a different error, which names this key: that one
  you can act on;
- **an alias pointing outside every configured zone** — a CNAME to a CDN you have
  not declared in `dns-validation-profiles` — fails saying so, and names the target
  it could not follow. See
  [Aliases that cross a zone boundary](dns-profiles.md#aliases-that-cross-a-zone-boundary).

Accepted values are 1 to 10. `0` is refused rather than silently treated as the
default: it would mean no alias could ever be validated. Above 10, each link being a
full address lookup against every server of the zone, the chain outlives the
validation's own DNS budget and never resolves.

## What each timeout covers

| Challenge | DNS | Probes |
|---|---|---|
| `dns-01` | the whole validation | none |
| `http-01` | resolving the name | `http-requests-timeout` per address, `probe-timeout` for the attempt |
| `tls-alpn-01` | resolving the name | `alpn-handshake-timeout` per address, `probe-timeout` for the attempt |

## How addresses are probed

Every resolved address is probed until one answers **correctly** — not until one
answers. On a farm the ACME client places its token on one node, so the others
connect perfectly and return `404`; a name that resolves to several addresses is
therefore validated wherever the token actually is, not wherever the DNS server
happened to list it first.

Three things bound that work, and they bound different things:

| | What it bounds |
|---|---|
| `http-requests-timeout` / `alpn-handshake-timeout` | one address. A silent node spends its own budget and nothing more |
| `probe-timeout` | the whole probe phase of one attempt |
| `probe-max-addresses` | how many addresses that attempt probes |

**The count matters because a budget cannot do its job.** A node that answers `404`
answers in milliseconds, so thousands of addresses fit inside any timeout: whoever
controls the DNS of the name would decide how many requests Hortval emits, and at
which addresses.

**The cap is a rate, not a limit on coverage.** An attempt records how many times it
has probed each address, and the next attempt starts with the ones it has tried
least. A name with 40 addresses is therefore fully covered in two attempts, and the
failure of a truncated attempt says so:

```
32 of 40 addresses probed this attempt (acme.probe-max-addresses);
the next attempt resumes with the ones it has not reached
```

Raise `probe-max-addresses` if one of your names really carries more addresses than
that behind a single cluster. Nothing is dropped if you do not — coverage just takes
one more attempt, ten seconds later.

:::info Keep them under the job deadline
A validation runs as a background job, so it is also bounded by
[`workers.max-job-duration`](workers.md). Keep `dns-resolve-timeout` plus
`probe-timeout` below it, or the job deadline cuts the validation before its own
timeouts apply.
:::

## Redirects

An `http-01` challenge starts on port 80, which RFC 8555 requires. A great many
deployments answer it with a redirect — `return 301 https://$host$request_uri` is
what most guides and control panels produce — so Hortval follows the chain.

**Two rules, because a redirect may or may not preserve the path:**

| What the `Location` carries | What Hortval requests |
|---|---|
| the challenge token still in its path | that location, unchanged — this is a dedicated ACME responder |
| a path without the token, such as `https://example.com/` | that scheme, host and port, with the challenge path asked for again |

The second rule is what makes a redirect written **without** `$request_uri` work.
Without it the challenge would be impossible: the target answers `200` on `/` and
has never heard of the token.

**The address never changes.** Only the address being validated is contacted; the
name in the `Location` sets the `Host` header and the TLS server name, nothing more.
A redirect to a name that this address does not serve therefore answers `404`, and
the failure says so, with the two ways out:

- exclude `/.well-known/acme-challenge/` from the redirect, or
- serve the token on the target as well.

Note that covering `example.com` and `www.example.com` needs **two**
authorizations, one per identifier — a redirect between them is not a substitute.

A redirect whose path still carries the token is followed **as it is**, so a
dedicated ACME responder works whether it is addressed as `/acme/<token>` or as
`/respond?t=<token>`.

## Redirects to another host

`http-redirect-allow-other-address` (default `false`) decides what happens when a
redirect names a host the validated address does not serve.

| | What Hortval does |
|---|---|
| `false` | the redirect is followed on **the address being validated**, which is what makes a virtual-host setup work — two names on one machine. A machine that does not serve that name answers `404`, with the two ways out above |
| `true` | the target's own host is resolved, filtered by `resolved-ip-policy` like every other address, and **its** addresses are probed |

**Off is the safer posture, and it is the default.** Hortval resolves through the
DNS servers you declared in `dns-validation-profiles`, and reaches whatever
`resolved-ip-policy` allows — typically your internal ranges. The web server
emitting a redirect usually sees only its own zone and its own segment. Leaving the
key off means a redirect can never make Hortval contact a machine it would not
already have contacted.

**Turning it on is parity with public CAs, not a requirement.** RFC 8555 §8.3 says
the server *should* follow redirects and constrains neither the port nor the host of
a target; Hortval is conformant either way. What `true` buys is the behaviour a
client used to from Let's Encrypt. When it is on, the boot log says so.

A target discovered this way is bounded like everything else: its depth counts
against `http-redirect-max-hops`, its port against `http-redirect-ports`, and its
probes against `probe-max-addresses`. If its resolution is slow, the attempt does not
wait for it — the target is remembered and the next attempt starts by resolving it.

**The certificate of an `https` hop is not verified.** Requiring a valid one would
make the challenge impossible for the installations that do not have a certificate
yet, which are exactly the ones asking for one. The proof does not rest there: the
token is a secret of your account.

Four refusals, each naming what you can change:

- **a loop** — a chain that comes back to a URL already requested — is reported as a
  loop, immediately, and raising `http-redirect-max-hops` cannot help;
- **a chain that runs out of hops** names `http-redirect-max-hops`;
- **a redirect naming an address** rather than a name has nothing to resolve: with
  `http-redirect-allow-other-address` on, that address is checked against
  `resolved-ip-policy` and the request goes to it. If the policy excludes it, the
  failure says so and the address is never contacted. With the key off, the redirect
  is followed on the address being validated, as any other.
- **a redirect to a port outside `http-redirect-ports`** names that key. Internal
  deployments on `8443` are a real case: add the port, or a range if your targets
  answer across one. Port 80 never needs adding — it is always allowed, because
  that is where RFC 8555 §8.3 puts the first request of every challenge.

```yaml
acme:
  http-redirect-ports:
    - https         # 443
    - 8000-9000     # inclusive
```

An entry is a port, two ports joined by `-` — the range being inclusive — or one of
the names `http` and `https`, so you do not have to look a number up. A name cannot
bound a range: `http-https` reads as "http or https" but would mean the 364 ports
from 80 to 443, so it is refused and you are asked to use numbers if you meant a
span.

Whatever you list is reached **on the address being validated** and nowhere else,
which is what bounds what a redirect can make Hortval contact.

A failure shows the chain that was followed, and says when the challenge path had to
be put back — so you can see what was requested, and where.

## ACME account keys

An ACME client signs every request with the key of its account. `account-key` sets
which keys an account may use. Left out, Hortval accepts RSA keys of 2048 bits or
more, and P-256, P-384, P-521 and Ed25519 keys: every client in the table below
keeps working. `hortval init` does not write this section; you add it by hand,
when you have a reason to narrow it.

```yaml
acme:
  account-key:
    allowed-key-types:
      - RSA
      - P-256
      - P-384
    min-rsa-bits: 3072
```

| Field | Default | Description |
|---|---|---|
| `allowed-key-types` | `RSA`, `P-256`, `P-384`, `P-521`, `Ed25519` | The key types accepted. The list replaces the default, it does not add to it. Case does not matter. To refuse RSA keys, leave `RSA` out. |
| `min-rsa-bits` | `2048` | The smallest RSA key accepted, from 2048 to 8192. Only meaningful when `RSA` is listed. |
| `unsafe-skip-existing-accounts` | `false` | `true` applies the setting to new keys only. See [Accounts that already exist](#accounts-that-already-exist). |
| `unsafe-allow-rollover-until` | — | A date, `YYYY-MM-DD`, in UTC, included. Until then, an account whose key is refused may still change its key. See [Letting accounts change their key](#letting-accounts-change-their-key). |

`hortval validate` refuses:

- `min-rsa-bits` below 2048 or above 8192;
- a key type that is not one of `RSA`, `P-256`, `P-384`, `P-521`, `Ed25519`;
- `min-rsa-bits` raised while `RSA` is not listed (`has no effect`);
- a date not written `YYYY-MM-DD`;
- `unsafe-allow-rollover-until` together with `unsafe-skip-existing-accounts: true`,
  where it would have no effect.

A date already past is accepted.

### What a client sees

A new account, or the new key of a `keyChange`, is refused when its key is outside
the setting:

| Key | Response |
|---|---|
| A type that is not listed | `400 badSignatureAlgorithm`, with the `algorithms` the server accepts: `RSA account keys are not accepted by this server; accepted: P-256, P-384` |
| RSA below `min-rsa-bits` | `400 badPublicKey`: `an RSA account key of 2048 bits is below the 3072 bits this server requires` |

### Accounts that already exist

The setting also applies to accounts created before it. Every request an account
signs is checked, `keyChange` and revocation included, and so is `newAccount` with
`onlyReturnExisting`. A refused account gets the same type, and a detail that says
what to do:

```
this account's key is no longer accepted: RSA account keys are not accepted by this server; accepted: P-256, P-384. Create a new account with an accepted key
```

Nothing is written to the account: put the setting back, and the account works
again. Each refusal is logged with the account, the reason and the client's
User-Agent, so you can tell which client to reconfigure:

```
a request was refused because its account key is no longer accepted  service=acme-server  accountId=b786a98a-89ff-4b3f-8dee-a89b485c5702  reason="RSA account keys are not accepted by this server; accepted: P-256, P-384"  user_agent="CertbotACMEClient/4.0.0 (certbot; …)"
```

**Count the accounts a setting refuses before you start the server with it.** Stop
the service, put the configuration in place, and run `hortval status`: it reads the
installed configuration and writes nothing.

```
hortval stop
hortval install -f <config> --force
hortval status
```

```
account keys  : 9 active ACME accounts use a key acme.account-key refuses (RSA 2048: 7, RSA 3072: 2); their requests are refused
```

Nothing is printed when every account is accepted. If the count is not what you
expected, put the previous configuration back before `hortval start`. Each start
logs the same count:

```
some ACME accounts use a key acme.account-key refuses; their requests are refused until they create a new account  service=main  accounts=9  keys="RSA 2048: 7, RSA 3072: 2"
```

The first start after upgrading to 0.9.6 records the key type of every existing
account, by itself — the count depends on it:

```
ACME Database schema migrated successfully (applied 1).  service=DB-Driver
the type of existing ACME account keys was recorded  service=main  classified=18
```

`unsafe-skip-existing-accounts: true` checks new keys only, and leaves existing
accounts as they are. Every start says so:

```
SECURITY: existing ACME accounts are NOT checked against acme.account-key (acme.account-key.unsafe-skip-existing-accounts=true) - an account registered before the policy was tightened keeps signing with its key, revocation included. Remove that setting to check them
some ACME accounts use a key acme.account-key refuses; they are still accepted, because existing accounts are not checked  service=main  accounts=9  keys="RSA 2048: 7, RSA 3072: 2"
```

### Letting accounts change their key

```yaml
acme:
  account-key:
    allowed-key-types:
      - P-256
      - P-384
    unsafe-allow-rollover-until: 2027-01-31
```

Until that date, an account whose key is refused may do one thing: a `keyChange` to
an accepted key. Every other request is refused, and the refusal says so:

```
this account's key is no longer accepted: RSA account keys are not accepted by this server; accepted: P-256, P-384. Create a new account with an accepted key, or roll this one over with keyChange by 2027-01-31
```

The window closes by itself at the date. Each start says whether it is open:

```
ACME accounts whose key acme.account-key refuses may still roll it over with keyChange  service=main  until=2027-01-31
```

or closed:

```
the rollover window of acme.account-key is closed  service=main  closed_after=2026-01-31
```

Whoever holds a refused key can use the window too: keep it short.

Only some clients can change an account key. The others create a new account.

### Which clients a narrower setting affects

| Client | Account key it creates | `keyChange` |
|---|---|---|
| certbot | RSA 2048 only | no |
| cert-manager | RSA 2048 only; refuses EC keys | no |
| win-acme | P-256; falls back to RSA 2048 on `badSignatureAlgorithm` | no |
| acme.sh | P-256 (RSA 2048 before 3.0.6) | yes |
| getssl | P-256 (RSA 4096 before 2.52) | no |
| lego | P-256 | yes |
| Posh-ACME | P-256 | yes |
| Certify The Web | P-256 | yes |
| Traefik | RSA 4096, fixed | no |

A client keeps the key of its existing account when it is upgraded: an old acme.sh
or getssl installation still signs with RSA. Leaving `RSA` out refuses certbot,
cert-manager, Traefik and win-acme's fallback. No client in this table signs with Ed25519.

