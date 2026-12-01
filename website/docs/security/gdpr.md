---
sidebar_position: 6
title: "Personal Data Processed and Where It Is Stored (GDPR)"
sidebar_label: "Personal data & GDPR"
description: "Which personal data Hortval processes, where it is stored and what leaves your network: source material for a GDPR Article 30 record. Not legal advice."
---

# Personal data & GDPR

Which personal data Hortval processes, where it is stored, and what leaves your
infrastructure — source material for a record of processing activities (GDPR
Article 30). It describes software behaviour, and is not legal advice.

Summary:

- Hortval Core runs on your infrastructure, against your database. The personal
  data it handles — ACME account contact addresses, request logs — stays there.
- Hortval has no remote access to your instance, no copy of your database, and
  sends no content telemetry.
- The portal at `hortval.com` holds your account, licence and billing data. That
  data is held by us.

## Where the data lives

| Data | Stored on | Operated by |
|---|---|---|
| ACME account contacts, certificates, request logs, audit trail | your server, your database | you |
| Portal account, licence, billing, installation check-ins | the portal | us |

How this maps onto the roles of controller and processor is an assessment for
your organisation to make. The sections below give the technical facts it rests
on.

## Personal data stored on your machine

Three locations, all under your control.

### ACME account contact addresses

RFC 8555 allows an ACME client to register a contact address with its account,
typically a `mailto:` address used for expiry warnings. Hortval stores it in the
`contact` column of the `acme_accounts` table.

The value comes from the ACME client configuration — certbot's `--email`,
lego's `--email`, and equivalents.

:::tip Role addresses reduce the scope
Hortval stores whatever the client sends. A shared address such as
`pki-team@example.com` identifies no individual; a named one does.
:::

### Request logs

Every ACME request is logged with the client's IP address, HTTP method and path.
The address is taken from the connection, or from the header named in
`server.remote-ip-header` when Hortval runs behind a reverse proxy.

Log files rotate according to `logs.rotate.max-size-mb` and `logs.rotate.daily`.
By default no segment is deleted: set `logs.rotate.max-backups` to bound how long
this data is kept, or remove closed segments yourself.

### The audit trail

Events recorded: account creation and deactivation, key change, order creation
and finalisation, certificate revocation.

Every entry carries the client's IP address and user agent. Entry contents are
operational identifiers — order IDs, DNS names, certificate fingerprints, key
thumbprints. Contact addresses are not recorded as of **v0.9.6**; logs from
earlier versions hold one in each `account.create` entry.

Each entry is signed and carries the signature of the entry before it, the
first being anchored on your installation ID. `hortval audit verify` walks the
trail and reports every entry that does not match — it does not stop at the
first.

`audit.rotate.max-size-mb` splits the log into dated segments. Hortval never
deletes a segment, and the `audit` section has no `max-backups` setting.

To bound retention, copy closed segments to your long-term store, then delete
the oldest ones from the audit directory. Verify what you keep by naming the
oldest segment left with `-from`:

```
hortval audit verify -from <segment file name>
```

What precedes that segment is out of scope and is not read; a gap after it is
still reported. Without `-from`, the deleted segments are reported as missing
and `audit verify` returns `6`. See
[Verifying the trail](../administration/audit.md#verifying-the-trail).

## What leaves your machine

The full list is on
[Outbound connections & licensing](./outbound-connections.md): a licensing call
to `api.hortval.com`, and nothing else. Certificates, private keys, domain
names, ACME accounts, the audit log and database contents are never sent.

Two details are relevant to a record of processing:

- The Hortval server's **hostname** is sent, as the operating system reports it.
- Your server's **public IP address** is logged by the portal at each check-in.
  It is not sent as a field; it is a property of the connection.

`license.offline: true` disables the licensing client entirely — no outbound
traffic at all. Trade-offs are on the outbound-connections page.

## Responding to a data subject request

If an address used as an ACME contact is the subject of an access or erasure
request:

1. **Locate it** — `acme_accounts.contact` is plain text. No decryption or
   export tooling needed.
2. **Change it** — through the ACME account-update operation, which mainstream
   clients expose. This keeps client and server consistent.
3. **The audit trail** — nothing to do from v0.9.6 onwards. On a log from an
   earlier version, the address is in that account's `account.create` entry and
   nowhere else; that entry cannot be edited without breaking chain
   verification.

Article 17(3) sets out cases where the right to erasure does not apply,
including legal obligations and the defence of legal claims. Whether one covers
such an entry is your organisation's assessment.

## Data held by Hortval about portal users

The portal stores the e-mail address used to sign in, your organisation's billing
details and VAT number, your licences, and a record of each check-in from your
installations.

- Sign-in uses a one-time link. No password is stored — only a hash of the
  token. TOTP is available as a second factor.
- The portal does not collect personal names.
- Hosting is in France, on OVHcloud.
- Processors: OVHcloud (hosting), Microsoft 365 (transactional e-mail), Stripe
  (payments) and Cloudflare (DNS, WAF, bot protection). The last three are
  US-headquartered and certified under the EU–U.S. Data Privacy Framework.

For requests concerning this data, or to report a personal data breach, contact
`security@hortval.com`.

## Related

- [Outbound connections & licensing](./outbound-connections.md) — the full list
  of what leaves your machine
- [EU Cyber Resilience Act](./cra-compliance.md) — a separate regulation, with
  its own reporting obligations
- [Hardening the Hortval server](./host-hardening.md) — securing the deployment
