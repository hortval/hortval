---
sidebar_position: 3
title: "DNS Validation Profiles for ACME Challenges"
sidebar_label: "DNS validation profiles"
description: "DNS validation profiles set how Hortval validates ACME challenges: which DNS zones are in scope, which resolver to use, and which resolved IP addresses are accepted."
---

# DNS validation profiles

DNS validation profiles define **how Hortval resolves and validates DNS challenges**. Each profile controls which DNS zones are in scope, which resolver to use, and which resolved IP addresses are acceptable.

## Configuration

```yaml
dns-validation-profiles:
  - name: internal-default
    mode: local
    zones:
      - suffixes:
          - "corp.internal"
        system: true
        authoritative: false
        protocol: udp
    resolved-ip-policy:
      allow-cidrs:
        - "10.0.0.0/8"
      deny-cidrs:
        - "127.0.0.0/8"
        - "169.254.0.0/16"
        - "::1/128"
        - "fe80::/10"
```

## Fields

### Profile

| Field | Default | Type | Description |
|---|---|---|---|
| `name` | — | string | Unique profile name. An issuance policy names it in `dns-validation-profile`. |
| `mode` | `local` | string | Validation mode. The only value is `local`; any other is refused at startup and by `hortval validate`. |

:::note Validation timeouts
How long a validation may take is set in the [`acme`](acme.md) section, not here.
:::

### Zones

Each zone entry defines which DNS zones this profile handles and how to resolve them.

| Field | Default | Type                                | Description                                      |
|---|---|-------------------------------------|--------------------------------------------------|
| `suffixes` | — | List string                         | List of DNS zone suffixes (e.g. `corp.internal`) |
| `system` | — | boolean                             | Use the system resolver for this zone            |
| `dns-server` | — | List string                         | DNS servers to query, `host` or `host:port` (port 53 by default). When set, `system` is not used for this zone |
| `authoritative` | — | boolean                             | Accept only authoritative answers. Needs `dns-server`: the system resolver is not used then |
| `dnssec` | — | boolean                             | Accepted, not applied — see the note below |
| `protocol` | `udp` | string | DNS transport. `tcp` queries TCP directly (no UDP attempt, no fallback) — use it on networks where UDP/53 is blocked. `udp` (default; empty means `udp`) queries UDP first and falls back to TCP only if the reply is truncated. |

### Aliases that cross a zone boundary

A challenge name may be a CNAME whose target lies in another zone. The usual case is
`dns-01` delegation: `_acme-challenge.www.corp.internal` is a CNAME to a token record
held by another zone, often on another server.

Two situations, and only the second one needs configuration.

**The queried server resolves the target for you.** A recursive server — the default on
an Active Directory domain controller — returns the target's records in the same answer.
Nothing else is required.

**The queried server answers only for the zones it holds.** With recursion disabled, it
returns the CNAME and nothing more. Hortval follows the link itself, and resolution
continues in the zone entry that matches the **target** — so that zone must be declared
as well, with a server that can answer for it:

```yaml
dns-validation-profiles:
  - name: internal-default
    mode: local
    zones:
      # The zone the certificate is for.
      - suffixes:
          - "corp.internal"
        dns-server:
          - "10.0.0.10"
      # The zone the _acme-challenge records are delegated to.
      - suffixes:
          - "acme-dns.example.net"
        dns-server:
          - "192.0.2.53"
    resolved-ip-policy:
      allow-cidrs:
        - "10.0.0.0/8"
```

If no zone entry matches the target, resolution stops and the error names both the name
asked for and the target it could not follow:

```
resolving _acme-challenge.www.corp.internal: no resolver zone configured for "token.acme-dns.example.net." (chain: _acme-challenge.www.corp.internal -> token.acme-dns.example.net.)
```

This applies to `system: true` the same way: the alias is read from the system resolver
even when that resolver cannot resolve the target, so declaring the target zone with its
own `dns-server` is what completes the resolution.

It also applies to address lookups, so to `http-01` and `tls-alpn-01`: a CNAME pointing
into an undeclared zone fails with the same error. How many links may be followed is set
by [`acme.cname-max-hops`](acme.md#aliases-and-cname-chains).

:::note DNSSEC: signed zones resolve, signatures are not verified
A DNSSEC-signed zone resolves normally, with nothing to configure. Hortval does not ask
for the signature records at all, so a signed zone answers exactly as an unsigned one
would — same records, same size.

Hortval does not check signatures, so it cannot tell a forged answer from a genuine one.
`dnssec: true` does not change that: it is accepted, not applied, and the startup log
says so. Leave the key out.

If you need DNSSEC enforced end to end, point the zone at a validating recursive resolver.
That is where the guarantee belongs; an authoritative server does not validate its own
answers.
:::

### Resolved IP Policy

After a challenge DNS name resolves, Hortval checks the resulting IP against these rules.

| Field | Type                                                                | Description                   |
|---|---------------------------------------------------------------------|-------------------------------|
| `allow-cidrs` | List string | IP ranges that are acceptable |
| `deny-cidrs` | List string | IP ranges that are explicitly rejected (loopback, link-local, etc.) |

When `allow-cidrs` is set, an address outside it is refused. An address in a `deny-cidrs` range is refused even when an allow range contains it.

:::warning At least one of the two is required
A profile with neither `allow-cidrs` nor `deny-cidrs` is refused at startup, and
by `hortval validate`. An empty policy would accept every address DNS returns —
link-local and cloud metadata (`169.254.169.254`) included — and Hortval will
not treat "unset" as "open".

If you genuinely accept any address, say so:

```yaml
    resolved-ip-policy:
      allow-cidrs:
        - "0.0.0.0/0"
        - "::/0"
```

This applies to every profile, whichever challenge you use. Challenge types
cannot be restricted per profile: every non-wildcard authorization offers
`dns-01`, `http-01` and `tls-alpn-01`, and the client picks — so a profile that
has only ever seen `dns-01` still offers the paths this policy guards.
:::

## Multiple Profiles

You can define multiple profiles for different DNS zones or resolution strategies:

```yaml
dns-validation-profiles:
  - name: corp-internal
    mode: local
    zones:
      - suffixes:
          - "corp.internal"
        system: true
    resolved-ip-policy:
      allow-cidrs:
        - "10.0.0.0/8"

  - name: dmz
    mode: local
    zones:
      - suffixes:
          - "dmz.example.com"
        dns-server:
          - "192.168.100.1"
    resolved-ip-policy:
      allow-cidrs:
        - "172.16.0.0/12"
```

Two settings are refused, at startup and by `hortval validate`, because no
validation could succeed with them:

```
dns-validation profile "default": mode remote is not available in this release — every validation of this profile would fail. Remove mode (local is the default) and list the zone's servers in dns-server, or remove the profile
```

```
dns-validation profile "default": zone corp.internal sets authoritative: true without dns-server — the system resolver cannot tell an authoritative answer, so nothing in this zone would resolve. List the zone's authoritative servers in dns-server, or remove authoritative
```

When multiple profiles exist, each [issuance policy](./issuance-policies.md) names the profile it uses in `dns-validation-profile`. Without it, `hortval validate` and the start refuse the configuration:

```
issuance policy "p" must define dns-validation-profile
```
