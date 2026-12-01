---
sidebar_position: 1
title: "Overview of the Configuration File and Its Defaults"
sidebar_label: "Overview"
description: "Hortval reads one strict YAML file. See its top-level sections, how a request flows from policy to authority, the implicit defaults, and the workdir."
---

# Configuration overview

Hortval is configured with a single YAML file. The parser is strict: unknown fields, malformed YAML, and missing required relationships all cause startup to fail with an explicit error.

## Top-Level Sections

| Section | Required | Description |
|---|---|---|
| [`server`](./server) | Yes | ACME HTTP server settings |
| [`tls-certificate-manager`](./tls) | Yes | TLS certificate for the ACME endpoint |
| [`dns-validation-profiles`](./dns-profiles) | Yes | DNS challenge validation settings |
| [`authorities`](./authorities) | Yes | ADCS or fake PKI backends |
| [`issuance-policies`](./issuance-policies) | Yes | Which names are allowed, key requirements |
| [`policy-bindings`](./policy-bindings) | Conditional | Links policies to authorities |
| [`database`](./database) | No | Database driver and connection settings |
| [`license`](./license) | No | Optional online license checks and auto-renew |
| [`logs`](../administration/logging) | No | Log level, format, output, per-service levels |
| [`workers`](./workers) | No | Async job engine tuning |
| [`rate-limiting`](./rate-limiting) | No | Per-IP, per-account, and duplicate-certificate rate limits |
| [`renewal-info`](./renewal-info) | No | ACME Renewal Information (RFC 9773) — suggested renewal window |
| [`audit`](../administration/audit) | No | Tamper-evident audit trail (JSONL, one signature per line) |
| [`acme`](./acme) | No | Timeouts and limits of challenge validation |
| [`service`](./service) | No | Windows services: the account they run under and the groups allowed to manage them. Read by `hortval install` |
| `installer` | No | Read by `hortval install` only; the server never reads it. It gives data and install directories, a cold-start plan or a licence key to apply ([full example](../reference/full-example.md)) |
| `state-dir` | No | What the installation records about itself; default `%CONFIGDIR%/state` |
| `workdir` | **Yes** | Base directory for runtime files — absolute or anchored, no default |

## Runtime Model

The configuration expresses a **policy pipeline**:

```
Incoming CSR
    │
    ▼
issuance-policy           ← selects allowed DNS scope and key requirements
    │
    ├── dns-validation-profile  ← controls how challenge DNS is resolved
    │
    └── policy-binding          ← selects which authority handles issuance
            │
            ▼
        authority               ← ADCS or fake PKI
```

At runtime:
1. When an order is created, an issuance policy is selected for its names (see [Which policy an order uses](./issuance-policies.md#which-policy-an-order-uses))
2. The policy's DNS validation profile is used to validate challenges
3. On finalize, the policy binding selects an authority (with failover or round-robin)
4. The authority submits the CSR to ADCS

## Implicit Defaults

Hortval avoids requiring explicit configuration for common cases:

- If `database` is omitted → SQLite in the directory `%WORKDIR%/db.sqlite`,
  holding `db.sqlite`
- If `license` is omitted → online license mode with defaults (`api.hortval.com`, `30s`)
- If `license.offline: true` → offline license mode
- If `workers` is omitted → 16 workers with sensible backoff settings
- If only one DNS profile exists → policies don't need to reference it explicitly
- If exactly one policy and one authority exist → `policy-bindings` can be omitted entirely
- If `rate-limiting` is omitted → the defaults of [Rate limiting](rate-limiting.md): 1200 requests/min per IP, 10 accounts/h per IP, 100 orders/h per account, 5 issuances of the same name set per 7 days, 5 failed validations per (account, hostname) per hour, 300 in-flight pending authorizations per account
- If `renewal-info` is omitted → ARI is still active with default window (last third of cert lifetime, 48h wide, 6h `Retry-After`)
- If `audit` is omitted → the audit trail is enabled, in `%CONFIGDIR%/audit`, as dated segments cut every 50 MB and at each start
- If `logs` is omitted → the log goes to stderr in a console; for the Windows service, to files in `%CONFIGDIR%/logs`, cut at 100 MB and each UTC day, none deleted, with warnings and errors copied to the Windows event log

## `workdir`

```yaml
workdir: 'C:\ProgramData\hortval'
```

Base directory for the runtime files: the SQLite database by default, the TLS
certificate cache, the node identity marker (`server_id`) and the key of the
built-in test CA. The audit trail, the logs and the state directory default to
directories beside the configuration file.

:::warning Required. There is no default.
A configuration that does not set `workdir` is refused at startup, and by
`hortval validate`:

```
workdir is required, and must be an absolute path — there is no default.
Set it in the configuration file, for example:
  workdir: '/var/lib/hortval'
or next to this configuration file, %CONFIGDIR% being its directory:
  workdir: "%CONFIGDIR%/data"
```

The conventional locations:

| OS | Conventional location |
|---|---|
| Windows | `%ProgramData%\hortval` |
| Linux | `/var/lib/hortval` |
| macOS | `~/Library/Application Support/hortval` |

When an installation is present at the conventional location — or at the
`certeasy` one — the refusal names it and prints the exact `workdir:` line to
paste. If both hold one, it names both and lets you choose. An installation is
recognised by its `server_id` marker. Nothing is ever moved for you.
:::

## Every path must be absolute or anchored

A relative path is refused at startup and by `hortval validate`: it would be
resolved against the working directory of whatever process runs Hortval, and a
Windows service created with `sc.exe` runs in `C:\Windows\System32`.

```
workdir: "relative/wd" is a relative path — it would be resolved against the working directory of whatever process runs it, and a Windows service created with sc.exe runs in C:\Windows\System32. Give an absolute path, or anchor it with %CONFIGDIR%
```

A path setting is accepted when it is **absolute**, or when it starts with an
anchor token:

| Token | Expands to | Valid in |
|---|---|---|
| `%WORKDIR%` | the resolved `workdir` | `database.dir`, `audit.dir`, `logs.dir`, `state-dir`, `local-pki-cache-dir`, `letsencrypt.cache-dir`, `local-cert-file`, `local-key-file` |
| `%CONFIGDIR%` | the directory holding the configuration file | `workdir`, and every key of the line above |

```yaml
workdir: "%CONFIGDIR%/workdir"      # beside the config file — what `hortval init` writes
database:
  dir: "%WORKDIR%/db.sqlite"        # holds db.sqlite
audit:
  dir: "%CONFIGDIR%/audit"          # holds the audit segments
state-dir: "%CONFIGDIR%/state"
```

`workdir` cannot use `%WORKDIR%`, since it *is* the working directory. Inside an
authority's `configuration:` block, no token is substituted: write the value
out in full.

Omitting a key entirely is always safe: every default is anchored by
construction.
