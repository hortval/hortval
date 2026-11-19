---
sidebar_position: 2
title: "Dependencies, SBOM and Third-Party Licences"
sidebar_label: "Dependencies & SBOM"
description: "The third-party Go modules inside the Hortval binaries, their licences, how a dependency upgrade is reviewed, and the CycloneDX SBOM of each release."
---

# Dependencies & SBOM

Hortval is a Go binary with a small, auditable dependency tree. This page lists the third-party code inside the binaries, the SBOM and licence notices published with each release, and how to check them yourself. It also covers the EU **Cyber Resilience Act (CRA)** and **NIS2 Directive**.

## Direct Dependencies

| Module | Purpose | Licence |
|---|---|---|
| `github.com/miekg/dns` | DNS resolver for challenge validation | BSD-3-Clause |
| `golang.org/x/crypto` | cryptographic primitives beyond the standard library | BSD-3-Clause |
| `golang.org/x/sync` | concurrency primitives | BSD-3-Clause |
| `golang.org/x/sys` | Windows services, event log, access control | BSD-3-Clause |
| `modernc.org/sqlite` | SQLite driver (pure Go, no CGO) | BSD-3-Clause |
| `github.com/lib/pq` | PostgreSQL driver | MIT |
| `github.com/microsoft/go-mssqldb` | SQL Server driver | BSD-3-Clause |
| `go.mozilla.org/pkcs7` | PKCS #7 responses from ADCS | MIT |
| `github.com/google/uuid` | identifiers | BSD-3-Clause |

These pull in a few more modules (`golang.org/x/net`, `golang.org/x/text`, the
`modernc.org` runtime of the SQLite driver, and the helpers of the SQL Server
driver). The binaries contain 19 third-party modules on Linux and 21 on Windows
and macOS. None is under a copyleft licence: they are BSD-3-Clause, MIT or
Apache-2.0. The configuration parser is Hortval's own.

## How a dependency upgrade is reviewed

A supply-chain attack enters a product through a dependency upgrade: a new
version of a module, published by someone who took it over or compromised it.
`go.sum` pins the versions already taken; it says nothing about a version taken
for the first time. **Every dependency upgrade, direct or indirect, is
therefore reviewed before it enters a release**, to make sure nothing malicious
comes in with it:

- **The code diff between the two versions is read**, not the release notes. A
  diff too large to read in full is checked by its shape: which files change
  beyond the expected generated ones, and the module's own `go.mod`.
- **The publisher is checked**: where the module actually lives, and whether its
  repository was transferred, archived or renamed since the previous version.
- **The diff is searched for what malicious code needs**: network calls,
  process execution or file access where there were none, `init()` functions
  gaining side effects, `unsafe` or decoded constants, files hidden behind a
  build constraint, new dependencies.
- **No new supplier enters unreviewed**: the set of modules in the binary is
  compared before and after, and a module that appears is reviewed like the
  others.
- **`govulncheck` runs before and after** the upgrade.

The [changelog](../changelog/index.md) names the dependencies a release
upgrades, under *Security*.

## What each release publishes

| File | Content |
|---|---|
| `<binary>.cdx.json` | the SBOM of that binary, CycloneDX JSON: every module it contains, with version and hash |
| `THIRD-PARTY-NOTICES.txt` | the copyright notices and licence texts of the third-party modules and of the Go standard library, for the three binaries together |

There is one SBOM per binary because the platforms do not contain the same
modules. Each is read from the published binary itself, so it lists what
ships — no more and no less. Both files are covered by `SHA256SUMS`: see
[Verifying release binaries](verifying-binaries.md).

## Checking a binary yourself

The module list is embedded in the binary. With a Go toolchain installed:

```bash
go version -m hortval-vX.Y.Z-linux-amd64
```

The same list as a CycloneDX SBOM, to compare with the published one:

```bash
go install github.com/CycloneDX/cyclonedx-gomod/cmd/cyclonedx-gomod@v1.9.0
cyclonedx-gomod bin -json -output hortval.cdx.json hortval-vX.Y.Z-linux-amd64
```

Known vulnerabilities in the modules of that binary:

```bash
go install golang.org/x/vuln/cmd/govulncheck@latest
govulncheck -mode=binary hortval-vX.Y.Z-linux-amd64
```

`govulncheck` separates the vulnerabilities in code the binary calls from those
in modules it contains but does not call.

## CRA & NIS2 Compliance

### EU Cyber Resilience Act (CRA)

The CRA applies in two stages. The obligation to report actively exploited
vulnerabilities and severe incidents applies from **11 September 2026**; the
remaining obligations apply from **11 December 2027**.

It requires software vendors to:

- Maintain and publish an SBOM for each release
- Track and remediate known vulnerabilities (CVEs) within defined timelines
- Report actively exploited vulnerabilities and severe incidents
- Provide a vulnerability disclosure policy
- Document security properties of the software

**Hortval approach:**
- One SBOM per released binary, read from that binary, and the licence notices, published with every release
- Dependencies scanned with `govulncheck`, in the test suite and in a daily drift report
- Vulnerability reports accepted at **security@hortval.com**

### NIS2 Directive

NIS2 applies to operators of essential and important entities. If your organization falls under NIS2, deploying Hortval for internal certificate automation contributes to:

- **Supply chain security**: all dependencies are open source and auditable, and every upgrade is reviewed before release ([How a dependency upgrade is reviewed](#how-a-dependency-upgrade-is-reviewed))
- **Incident response**: tamper-evident audit trail (signed JSONL, chained) records all certificate operations
- **Patch management**: single binary deployment simplifies updates

### No runtime loading

All dependencies are compiled into the binary: there is no dynamic loading and
no plugin mechanism.

## Minimal Footprint

Hortval is designed for a minimal attack surface:

- **Single binary** — no installer, no runtime dependencies, no package manager
- **Minimal outbound network** at runtime — your own ADCS and DNS servers, plus Hortval's licensing backend over HTTPS in the default online mode (`license: offline: true` removes it entirely). See [Outbound connections & licensing](./outbound-connections.md).
- **No separate telemetry channel** — the licensing call above is the entire outbound surface; there is no analytics or crash-reporting channel beside it, and what that call carries is listed in [What is exchanged](./outbound-connections.md#what-is-exchanged)
- **Standard library first** — cryptographic operations use Go's standard `crypto/x509` and `crypto/tls`; no custom crypto implementations
