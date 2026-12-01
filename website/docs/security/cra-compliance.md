---
sidebar_position: 5
title: "EU Cyber Resilience Act (CRA) Readiness"
sidebar_label: "EU Cyber Resilience Act"
description: "Where Hortval stands against the EU Cyber Resilience Act (Regulation 2024/2847): what is in place, what is in progress, and what is due by December 2027."
---

# EU Cyber Resilience Act (CRA)

This page states where Hortval stands against Regulation (EU) 2024/2847. It is
written for the security team assessing Hortval as a supplier: what is already in
place, what is being worked on, and what has not started — with the evidence for
each.

:::info Status: in progress, not certified
Hortval has **not** completed a conformity assessment and does **not** carry CE
marking. Those obligations apply to products placed on the EU market from
**11 December 2027**, and we are working towards that date. The reporting
obligations of Art. 14 already apply, since 11 September 2026, and are in place.
:::

Most of what the CRA asks of the product itself is already in place and
documented on this site — machine-readable SBOM, continuous dependency scanning,
signed releases, a tamper-evident audit log, no default credentials, a published
disclosure contact and a written reporting procedure. What remains is largely
formal conformity work, due by December 2027.

## The dates that matter

The CRA does not arrive all at once (Art. 71(2)).

| Date | What applies |
|---|---|
| **11 June 2026** | The provisions on notified bodies (Chapter IV): the bodies that can assess products start being designated |
| **11 September 2026** | Reporting of actively exploited vulnerabilities and severe incidents (Art. 14): early warning within 24 h, notification within 72 h, final report within 14 days of a corrective measure being available (one month after the notification, for a severe incident). It applies to every product in scope, including those placed on the market before December 2027 |
| **11 December 2027** | Everything else — essential requirements, conformity assessment, EU declaration of conformity, CE marking, technical file |

Reports are filed on the Single Reporting Platform that ENISA operates under
Art. 16, in service since 11 September 2026. It relays them to the coordinating
CSIRT of the member state where the manufacturer is established — CERT-FR, for us.

## Where Hortval sits among the product categories

Annex III lists *public key infrastructure and digital certificate issuance
software* among the important products of class I. Implementing Regulation (EU)
2025/2392 describes that category (Annex I, point 9) as products "used as part of
a public key infrastructure (PKI) that manage the validation, creation, issuance,
distribution, status publication, renewal or revocation of digital certificates,
or the generation, storage, escrow, exchange, destruction or rotation of
cryptographic keys associated with such digital certificates".

**Hortval is a registration authority, not a certification authority.** It
speaks ACME to your clients, validates the challenges and the request, applies
your issuance policy, and forwards the CSR to the CA you already run — in
production, Microsoft ADCS. The CA holds the signing key, applies its own template
permissions and signs. Hortval holds no CA key, and signs no certificate, no CRL
and no OCSP response.

Hortval also checks what comes back. Every certificate the CA returns is checked
before it is delivered; one that fails is revoked, unless the authority keeps revocations local, and blocks its authority (see
[Security controls → Detect](controls.md#detect)). Hortval adds controls on both
sides of the CA; it does not take its place.

### How conformity will be shown

For an important product of class I, the manufacturer's own assessment
(module A, Art. 32(2)) is open when a harmonised standard published in the
Official Journal is applied; without one, a notified body assesses the product.

The standards that apply are being published:

| Standard | Covers | State |
|---|---|---|
| EN 40000-1-1 | Vocabulary | Published |
| EN 40000-1-2 | Principles for cyber resilience: product risk management across the lifecycle | Published |
| EN 40000-1-3 | Vulnerability handling (Annex I, Part II) | Final vote |
| EN 40000-1-4 | Generic security requirements (Annex I, Part I(2)) | In drafting |
| ETSI EN 304 624 | Public key infrastructure and digital certificate issuance software, the standard for this category | In public enquiry |

None of them is yet cited in the Official Journal. Conformity rests on the product
risk assessment these standards require: it records which requirements apply to a
registration authority, and why those that concern holding a CA key or signing do
not.

## What is in place today

These are not plans. Each links to the page that documents it.

| Area | Where it is |
|---|---|
| **SBOM**, CycloneDX, machine-readable, one per released artefact | [Dependencies & SBOM](dependencies.md) |
| **Third-party licence attribution** shipped with every release | [Dependencies & SBOM](dependencies.md) |
| **Vulnerability scanning** of dependencies (`govulncheck`), continuous, not per-release | [Dependencies & SBOM](dependencies.md) |
| **Signed releases** — Authenticode on Windows, published checksums, and a documented verification procedure | [Verifying release binaries](verifying-binaries.md) |
| **Documented network flows** — inbound and outbound, and the one destination outside your network, removed in offline mode | [Server hardening → Network flows](host-hardening.md#network-flows), [Outbound connections](outbound-connections.md) |
| **Tamper-evident audit log** — every line signed and chained to the one before it; `hortval audit verify` checks it, and checks a copy without the database | [Audit log](../administration/audit.md) |
| **Every issued certificate checked** before it is delivered, and the authority blocked when one fails | [Security controls → Detect](controls.md#detect) |
| **No default credentials** — no administration interface on the network, no preset password, key or account | [Security controls → A small attack surface](controls.md#a-small-attack-surface) |
| **Deployment hardening guidance** and the Hortval ↔ ADCS responsibility split | [Hardening the Hortval server](host-hardening.md), [Shared responsibility](shared-responsibility.md), [ADCS hardening guide](hardening.md) |
| **Published vulnerability contact**, human-readable and machine-readable ([`security.txt`](https://hortval.com/.well-known/security.txt), RFC 9116) | [below](#reporting-a-vulnerability) |
| **Vulnerability reporting procedure** (Art. 14) — written and in force since 11 September 2026: what triggers a report, the 24 h / 72 h / 14-day clocks, filing on ENISA's platform, informing affected users | [below](#reporting-a-vulnerability) |
| **Third-party component policy** — every dependency upgrade is reviewed against the published source diff and the provenance of the repository, not the changelog | [Dependencies & SBOM](dependencies.md) |

On the component policy, a note on what we mean by *effective and regular*,
since Annex I Part II(3) uses those words and leaves them open: each finding is
tracked to a resolution or to an explicitly recorded accepted risk. The record —
not the review — is the evidence, so it is kept alongside the code and written at
the time of the change.

## What is in progress

| Area | State |
|---|---|
| **Regular security reviews** | One internal security review of the code so far; v0.9.4 resolved its findings (see the [changelog](../changelog/index.md), *Security* section of each release). A second review is planned before 1.0.0. Two dated reviews are what makes them *regular* in the sense of Annex I Part II(3); until then, the cadence is one review before each major release |
| **Declared support period** | Before 1.0.0, security fixes ship on the latest 0.9.x only. From 1.0.0, they ship on the latest minor release, and on the previous one for three months after its successor is released ([Versions and support](../administration/migrations.md#versions-and-support)). From 1.0.0, a configuration change is converted for you rather than rewritten by hand, so moving to the latest release keeps a product covered beyond that. Art. 13(8) asks for at least five years per product; the end date itself is not declared yet, and we will not publish one we might have to bring forward |
| **Secure development lifecycle, written up as such** | The practice exists — mandatory review rules, a written definition of done, schema-change and dependency-upgrade procedures. It is not yet presented as a single documented SDL, the form in which it shows that the product is designed, developed and produced to Annex I Part I (Art. 13(1)) |
| **Product risk assessment and threat model** | Our security work to date has been code-level review. A product-level risk assessment, in the form EN 40000-1-2 sets out, and a published threat model for the audit chain are separate deliverables |
| **Storage encryption** | Database transport security is being tightened; encryption at rest is delegated to your database and filesystem today |

## What has not started — due 11 December 2027

**None of this is overdue.** These obligations apply to products placed on the EU
market from 11 December 2027. The conformity assessment, and with it the
declaration of conformity and the CE marking, wait for the harmonised standards
above: their citation in the Official Journal decides whether the assessment is
ours or a notified body's. Listing them is how you can check that timing later —
not a backlog we are behind on.

- Conformity assessment route and the assessment itself (Art. 32)
- EU declaration of conformity (Art. 28) and CE marking (Art. 30)
- Technical file (Art. 31, Annex VII) and its ten-year retention (Art. 13(13))
- Declared end date of the support period, and a notice to users when it is reached (Art. 13(19))
- Automatic distribution of security updates (Annex I Part I(2)(c)) — Hortval is
  updated by replacing a signed binary; there is no update channel yet
- A defined process for re-running the risk assessment after a significant
  change (Art. 13(3))

## Reporting a vulnerability

Send it to **security@hortval.com**. Please do not open a public issue.

The same contact is published in machine-readable form at
[`https://hortval.com/.well-known/security.txt`](https://hortval.com/.well-known/security.txt),
following RFC 9116. If you run automated tooling against your suppliers, that is
the endpoint to point it at.

If we determine a reported vulnerability is being actively exploited, the Art. 14
clocks start when we become aware of it: an early warning on ENISA's Single
Reporting Platform within 24 hours, a notification within 72 hours, a final
report within 14 days of a corrective measure being available. We keep affected users informed of the vulnerability and
of the corrective measures available; that obligation sits with us, and does not
go through the platform.

## Using this page in a vendor assessment

Two suggestions, from the questions we already get.

**Ask for the SBOM before you ask for a questionnaire.** It is published with
every release, it is machine-readable, and it will tell you more in five minutes
than a completed spreadsheet.

**Read the dates, not just the colours.** Every line above is either evidenced by
a page on this site or carries the date it comes due. If a supplier's CRA page is
entirely green today, the useful follow-up is which conformity assessment route
they took and who assessed them — the answer is informative either way.
