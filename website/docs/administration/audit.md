---
sidebar_position: 6
title: "Tamper-Evident Audit Trail and How to Verify It"
sidebar_label: "Audit log"
description: "Hortval signs every audit line and chains it to the one before. See what is logged, the line format, the signing key, and how hortval audit verify checks it."
---

# Audit log

Hortval writes a tamper-evident audit trail of business decisions and
security-relevant events: account lifecycle, order creation, authorization
outcomes, certificate issuance and revocation, rate-limit denials and license
transitions.

**Every line is signed on its own**, and each line carries the signature of the
line before it. Any insertion, deletion, reordering or modification is therefore
detectable after the fact with the bundled `hortval audit verify` — and because
the signature travels with the line, **the trail can be checked without the
database**, by someone who holds a copy of the files and a fingerprint received
separately.

The audit trail is **enabled by default**: a silent opt-out would be a
compliance hole. Disable it explicitly with `enabled: false` if you have a
specific reason.

## Configuration

```yaml
audit:
  enabled: true
  dir: "%CONFIGDIR%/audit"
  rotate:
    max-size-mb: 50
```

Omitting the `audit` block applies the defaults shown above.

| Field | Default | Meaning |
|---|---|---|
| `enabled` | `true` | Set to `false` to disable the audit writer entirely. No file is created and no event is recorded; the server says so at every start (`SECURITY: the audit trail is DISABLED (audit.enabled=false)`), and `hortval audit verify` answers that there is nothing to check. The trail already written stays where it is; `hortval uninstall --data` removes it. |
| `dir` | `%CONFIGDIR%/audit` | The directory holding the trail. The trail is written as a series of files — *segments* — each named after the instant it was opened, with one small record, `last.audit.json`, published beside them. See below. |
| `path` | — | Not accepted: the trail is a directory, `dir`. A configuration carrying `path` will not load. See [Upgrading](../upgrading.md) |
| `rotate.max-size-mb` | `50` | Where a segment is cut **during a run**: Hortval closes the current one and opens the next once it exceeds this size. Set `0` for no size-driven rotation, which gives one segment per run. Nothing is ever deleted either way. |

:::danger `rotate.max-backups` does not exist
A configuration that contains it is **refused at startup**. Hortval never
deletes a segment: for a bounded retention, see
[GDPR](../security/gdpr.md).
:::

### Rotation is internal, and external rotation is not supported

:::danger Do not point logrotate at the audit directory
Earlier versions of this page recommended a `logrotate` snippet with
`copytruncate`. **That recommendation was wrong and is withdrawn.**

A third party renaming or truncating a segment breaks the chain, and Hortval
cannot distinguish that from tampering. Remove any `logrotate` rule, Scheduled
Task or backup job that rotates, truncates or moves anything in this directory.
Copying the closed segments elsewhere is fine — see below.
:::

Hortval segments the trail itself. Each segment is named after the instant it
was opened and is **never renamed**:

```
audit.dir: C:\ProgramData\hortval\audit

C:\ProgramData\hortval\audit\
    audit.20261109T171558Z.file1.log      <- closed
    audit.20261109T172317Z.file2.log      <- closed
    audit.20261109T182434Z.file6.log      <- being written
    last.audit.json                       <- the published record
```

There is no `audit.log` on disk: the trail is segmented from its first line.

**Every start opens a fresh segment**, whatever the size setting says — a
segment that carries its closing record is finished, and nothing appends after
it. So the cadence you actually control is restarts: if you want a segment per
day, restart the service once a day.

Three consequences worth knowing:

- **A closed segment is immutable.** It is never reopened for writing, so an
  archiver can copy or move closed segments with no risk of catching a file
  mid-rotation. Leave the newest one alone: it is the one being written.
- **`last.audit.json` belongs with the segments.** It names the active segment,
  how far the trail had got, and the key changes a reader needs to follow. Copy
  it along with them — a verification uses it, and a copy made without it is
  incomplete.
- **Hortval never deletes an audit segment.** Disk growth is bounded by your
  archival policy, not by the product. Sizing: at the default `max-size-mb: 50`,
  a busy enterprise CA produces on the order of a handful of segments per year.

If a rotation cannot complete — an antivirus holding the file, a full disk, a
permissions problem — Hortval keeps writing to the current segment, which
overshoots its target size, and reports the reason once in the application log.
It retries later, and reports again when rotation resumes. Nothing is lost and
no history is touched.

## What Is Logged

The audit trail captures decisions and security events. The list is
intentionally narrow: nonce churn, individual JWS verifications, GET requests on
the directory, and `/metrics` scrapes are explicitly excluded — they would drown
the signal in noise without forensic value.

The tables below list every recorded event, what triggers it, and what extra
context is attached in the `details` field. Common fields (`ts`, `account_id`,
`source_ip`, `user_agent`) are described in [Line Format](#line-format) and are
not repeated here.

### Account events

| Event | When | Details |
|---|---|---|
| `account.create` | A new ACME account is created. The dedupe path (existing key reused) is silent. | _(none)_ — the contact addresses stay in the database, where an account update can change or erase them |
| `account.keychange` | An account's JWK is rotated successfully via `keyChange`. | `old_thumbprint`, `new_thumbprint` |
| `account.deactivate` | An account is set to `deactivated` by its owner. | _(none)_ |

### Order and authorization events

| Event | When | Details |
|---|---|---|
| `order.create` | A new order is accepted and persisted. | `order_id`, `dns_names` (canonical: lowercased, sorted, deduped, wildcards preserved) |
| `order.reuse` | An identical `newOrder` received the pending order of the same account instead of a new one (see [Order reuse](../configuration/rate-limiting.md#order-reuse)). | `order_id`, `dns_names` |
| `order.finalize` | A `finalize` request has been accepted and the issuance job is enqueued. Represents the client's accepted finalize, not the actual cert issuance. | `order_id`, `policy_id`, `dns_names` |
| `order.invalid` | An order transitions to `invalid`. It can appear once per failed authorization of the order: the first line dates the transition, the next ones repeat it. Each failure is also recorded once per name in `authorization.validate` (`deny`). The free-form `reason` field on the line carries the failure message. | `order_id`, `source`: `"challenge"` or `"pki"` |
| `authorization.validate` | An authorization transitions to `valid` (`decision: allow`) or `invalid` (`decision: deny`). Deny is emitted when the authorization flips to invalid: the first attempted challenge that fails decides it, whatever its other challenges. | `authz_id`, `identifier`, `chall_type` |
| `authorization.deactivate` | The client gave up a pending or valid authorization (RFC 8555 §7.5.2). Its order goes `invalid` with it when that order was `pending` or `ready`; a `processing` or `valid` order is not touched. | `authz_id`, `identifier`, `order_id` |
| `challenge.validate` | A challenge succeeds. **Failures are not recorded per challenge** — they would be too noisy. The chain "these challenges passed → this cert was issued" remains reconstructible from the order, authorization, and certificate events. | `chall_id`, `chall_type`, `identifier`, `authz_id` |

### Certificate events

| Event | When | Details |
|---|---|---|
| `certificate.issue` | A certificate has been issued and persisted. | `cert_id`, `order_id`, `pki_request_id`, `serial`, `dns_names` |
| `certificate.revoke` | A certificate is revoked via the `revoke-cert` endpoint. | `cert_id`, `fingerprint`, `reason` (RFC 5280 reason code; JSON `null` when the client did not provide one) |

### Rate limiting

| Event | When | Details |
|---|---|---|
| `ratelimit.deny` | A request is refused with HTTP 429. Emitted once per refusal. | `type`: one of `global`, `account-creation`, `order-creation`, `duplicate-certificate`, `failed-validation`, `pending-authorizations`; `retry_after` (seconds) |

### License events

Each of these carries `decision` (`allow` or `deny`) and a short `reason` token,
so a reader can tell a boot that was allowed from one that was refused without
parsing prose.

| Event | When | Decision |
|---|---|---|
| `license.boot` | Each start records the licence mode it runs under: `real_license`, `cold_start` or `force_grace`. Under a cold-start window, also the plan and the end of the window. | `allow` |
| `license.change` | The license state transitions between `valid`, `grace`, `expired`, `revoked` or `no_license`. The boot baseline is not emitted — only subsequent transitions are. | the new state |
| `license.boot_degraded` | The server starts although the running configuration exceeds the license, an acknowledgement being on record. | `allow` |
| `license.boot_refused` | A start is refused. The `reason` says which case: an expired license past its grace, an elapsed cold-start window, a cold-start plan that does not fit the configuration, or no license and no cold-start at all. | `deny` |
| `license.deny` | A request is refused because the license does not cover it. | `deny` |
| `license.force_grace_boot` | The server starts inside a deliberately opened grace window. | `allow` |
| `license.force_grace_expired` | That window has elapsed. | `deny` |
| `license.retired_detected` | The portal reports the license as retired. | `allow` |
| `license.retired_expired` | The window that followed a retirement has elapsed. | `deny` |
| `license.refresh_rejected` | A refresh is rejected because it does not match the running configuration. | `deny` |
| `license.installation_mismatch` | The license on record belongs to another installation. | `deny` |

### The trail's own records

The trail also records what happens to itself. These lines are part of the
chain and are signed like any other, and they are what tells a reader that a gap
is accounted for rather than unexplained.

| Event | When |
|---|---|
| `audit.segment_opened` | The first record of every segment. It announces the signing key in full and states where the segment starts. |
| `audit.segment_closed` | The last record of a closed segment. It states the last line and the count, which is how a reader knows the file is whole. |
| `audit.key_handover` | The signing key has been handed to its successor. It names both fingerprints and the line the outgoing key stopped at. |
| `audit.recovery` | A process died mid-write. The incomplete trailing bytes are discarded and their size recorded: the chain is intact past this point, but the content of that one line is lost. |
| `audit.unsealed_segment` | A previous run left a segment without its closing record, and this start sealed it. |
| `audit.unflushed_closure` | A closing record was written but may not have reached the disk. Distinguishing this from a writer that died before writing one is why both exist. |
| `audit.damaged_tail` | The end of a segment could not be read. |
| `audit.truncation` | Lines were removed from the end of a segment: a record outside the files says the trail had gone further. |
| `audit.unattested_key_change` | The newest segment announces one key and this node signs with another, with nothing linking them. This is not an ordinary rotation — see [The signing key](#the-signing-key). |

## Line Format

The trail is JSONL — one self-contained JSON object per line. Field order is
fixed by the schema version (currently `"2"`).

```json
{"ts":"2026-11-12T06:12:20.117Z","schema":"2","seq":33,"prev":"HG9JyQvVxHwOTY9pBHnNxt98JPOl…","server_id":"d7964f69-6930-4160-b13a-621917f07e60","event":"license.boot","decision":"allow","reason":"cold_start","details":{"mode":"cold_start","plan":"free","window_expires_at":"2026-11-18T18:00:17Z"},"sig":"fmbX/is1o9fAW/mjYhZQdTbBtL63…"}
```

| Field | Always present | Description |
|---|---|---|
| `ts` | yes | RFC 3339 timestamp with millisecond precision, in UTC |
| `schema` | yes | Schema version string. Currently `"2"`. Bumped only on incompatible layout changes. |
| `seq` | business lines | Strictly increasing per installation, and it resumes across restarts and rotations. A segment's own opening and closing records carry none: they are not part of the numbered history, while still being part of the chain. |
| `prev` | yes | The signature of the previous record. The first record of an installation uses the **genesis anchor** instead — see below. |
| `server_id` | yes | The node that wrote the line (see [Node identity](./deployment-topology#node-identity)). It sits inside the signed bytes, so it cannot be altered without breaking that line. |
| `event` | yes | Dot-namespaced event name (`order.create`, `certificate.revoke`, …) |
| `account_id` | optional | ACME account identifier when the event is account-scoped |
| `source_ip` | optional | Client IP (see RGPD note below) |
| `user_agent` | optional | Client User-Agent string |
| `decision` | optional | `allow` or `deny` for events that involve a policy check |
| `reason` | optional | Short token or human-readable reason — omitted when not applicable |
| `details` | optional | Event-specific payload, encoded as a JSON object |
| `sig` | yes | The line's signature. Always the last field on the line. |

Optional fields are omitted from the line when empty.

## How the Trail Holds Up

Four mechanisms, and they answer different questions.

**Each line proves itself.** The line is signed with the installation's current
audit signing key, over all of its own fields. Altering one character of one
line invalidates that line and nothing else — so a trail with a damaged line
still yields a verdict about every other line, which is what makes a report
useful rather than all-or-nothing.

**Each line is chained to the one before it.** A line carries the previous
record's signature in `prev`. Inserting, removing or reordering lines therefore
breaks the junction, even if each individual line is well-formed.

**Each segment states its own boundaries.** The opening record announces the key
the segment is signed with; the closing record states the last line and the
count. A segment holding exactly what it says it holds is a file that proves
itself whole. A segment with no closing record reads as "a writer died here",
which is a fact, not an anomaly to guess at.

**The first line of the installation is anchored.** It has no previous record to
chain to, so its `prev` is a fixed value derived from the stable installation
identifier:

```
genesis = base64( SHA-256( "hortval-audit-v2|" + installation_id ) )
```

No secret is involved, and none is needed: what makes a line authentic is its
signature. The anchor names the installation, so a trail copied elsewhere does
not match the genesis of the installation it was dropped into — which is what
stops a trail being passed off as another system&#39;s evidence.

### What the published record adds

`last.audit.json` is one small record the trail publishes about itself, signed
with the key in use. It names the active segment, how far the trail had got, and
the key hand-overs a reader must follow.

It is refreshed about once a minute, so it legitimately lags the files. That
asymmetry is deliberate: a published position **behind** the files says nothing,
while a position **ahead** of them says lines were removed from the end — the
one hole no file can reveal, since segments chain backwards and removing the end
removes the only thing that would have named it.

It locates and it carries; it does not vouch. It sits in the directory it
describes, so an old copy put back in place verifies perfectly. The authority on
how far the trail really got is the database — see
[With the database](#with-the-database).

## The Signing Key

Each node has its own audit signing key, created at the first start that writes
a line. **It rotates on its own, within a month**: the node records a successor,
hands over to it at the next segment, and the lines the previous key signed stay
valid. Nothing to schedule, and no downtime.

What a rotation does require is one gesture from you: **the fingerprint of the
key in use has to reach whoever checks the trail**. That is the one piece of the
mechanism that must travel out of band — everything else is in the files.

```sh
hortval audit keys -f C:\ProgramData\hortval\config.yml
```

```text
VERSION  STATE    CREATED               FINGERPRINT
1        retired  2026-11-10T12:06:50Z  bdb9bbec2c01ee2a76d90beb9b57684944700c7e133e8f36733eceda47e248e7
2        active   2026-11-10T12:06:50Z  795f891b23b79bea7d1bf5d43580f4822a73643bbb01becb321f418a5dadbd84
3        next     2026-11-10T12:07:46Z  63439399f13589dcd6ffab19a9da39c27effdeab1b555b4078d0b11703de81c4

Hand this fingerprint to whoever checks the trail — it is the key the trail
is signed with:

  795f891b23b79bea7d1bf5d43580f4822a73643bbb01becb321f418a5dadbd84  (version 2)

`hortval audit verify -dir <directory> -trust <fingerprint>` needs no database.

Version 3 is recorded and signs nothing yet: a running server takes it
within a minute, a stopped one at its next start. Hand its fingerprint over then.
```

The command names the fingerprint rather than leaving you to pick a row: it is
the key the trail is signed with, and a successor recorded in advance is not it.

| State | Meaning |
|---|---|
| `active` | The key signing now. **This is the fingerprint to hand over.** |
| `next` | A successor is recorded and signs nothing yet. |
| `retired` | It has handed over. The lines it signed stay valid. |
| `revoked` | It was disowned. The lines it signed are still intact, but who wrote them can no longer be established. |

### Rotating ahead of schedule

```sh
hortval audit rotate-key -f C:\ProgramData\hortval\config.yml
```

```text
The successor to the audit signing key is recorded. It signs nothing yet.
  fingerprint  63439399f13589dcd6ffab19a9da39c27effdeab1b555b4078d0b11703de81c4
  version      3

Hand that fingerprint to whoever checks the trail. A running server takes the new
key within a minute and opens a fresh segment under it; a stopped one takes it at
its next start. The lines the previous key signed stay valid.
```

### Disowning a key that may be compromised

A revocation is a different act from a rotation, and it is not reversible.

```sh
hortval audit revoke-key -f C:\ProgramData\hortval\config.yml <fingerprint>
```

```text
audit revoke-key: 795f891b… would be disowned, and that cannot be undone: every
line it signed becomes a line whose author cannot be established, and the trail
is never re-signed. Re-run with --confirm.
```

Re-run with `--confirm` to go through. A replacement key is recorded in the same
step, and it is deliberately **not** endorsed by the disowned one — so a
fingerprint handed over before the revocation no longer opens the trail, and the
new one has to be handed over in its place.

## Verifying the Trail

The trail is only useful if you actually verify it. There are two ways, and they
answer different questions.

### From the files alone — what an auditor runs

An auditor is given a copy of the directory and a fingerprint, and nothing else:
no database, no configuration, no elevation.

```sh
hortval audit verify -dir D:\archive\2026-11\audit -trust 791169fc5b8240c88e2ab3b089d5f94f0a4d4903e383fcfe28b179e4b11e074a
```

```text
Checked without a database: the installation this chain is anchored on
(INST-GQ65YD-YDF3EQ-NV1KVE-11EQCP-PRG1RK) is the one the trail states, and was
not compared with anything else.
The history here runs from line 1 (2026-11-09T17:15:58.525Z) to line 6
(2026-11-09T18:24:39.532Z).
Key 791169fc5b8240c88e2ab3b089d5f94f0a4d4903e383fcfe28b179e4b11e074a signed lines 4 to 6.
Key ab2d1edd65f24fc9c7cf4ceb298d0861e485c8185b896b3cbb526637ce93c090 signed lines 3 to 3.
Key c76bf1330db2b6fa13a7c8605c2999fbb4bf49cc63af35ff60602139005da788 signed lines 1 to 2.
The trail states it had reached line 6 — its own published record, refreshed
about every minute. It legitimately lags the files; only a position ahead of
them says lines were removed.
audit verify OK — 6 audit line(s) across 6 file(s)

The fingerprint given verifies the record this trail publishes about itself:
this is the trail that fingerprint signs.
```

The fingerprint is checked **before any segment is read**: it must verify the
record the trail publishes about itself. A fingerprint that does not is answered
in one sentence, and nothing is read.

```text
audit verify: this trail publishes a record signed with 791169fc…, and
c76bf133… was given, so nothing here was read. A trail is checked against the
key it signs with today — ask whoever hands it over for that fingerprint
```

:::warning Only the key in use opens the trail
A fingerprint you were given before a rotation no longer works, and that is
deliberate. A hand-over is signed by the key being replaced, so anyone holding a
stolen key could record a successor of their own and write everything after it —
a reader anchored on the old fingerprint would then be checking that forgery
against its own endorsement.

So the fingerprint has to be refreshed when the key rotates, which happens
within a month and whenever you revoke. `hortval audit keys` prints the one in
use; the reader checks backwards from it over everything the retired keys signed.
:::

Without `-trust`, the trail is checked against the newest key it declares
itself, and **the verdict is conditional**. The conclusion says so and prints
the fingerprint it used:

```text
This verdict is CONDITIONAL. No fingerprint was given, so the trail was
checked against the newest key it declares itself:

  791169fc5b8240c88e2ab3b089d5f94f0a4d4903e383fcfe28b179e4b11e074a

Compare that fingerprint with the one you were given — or have it compared.
Without that comparison, what is established is that these files agree with
each other, not that they are this installation's trail.
```

Everything mechanical is checked either way; the comparison is the one step a
reader has to take. A fabricated trail is consistent with itself.

If a configuration is there and your account cannot open it, a bare
`hortval audit verify` takes this route by itself and says where it looked:

```text
The configuration at C:\ProgramData\hortval\config.yml cannot be read by this
account, so the trail is looked for in C:\ProgramData\hortval\audit — where it
goes unless the configuration says otherwise. If it is elsewhere, name it with -dir.
```

### With the database

```sh
hortval audit verify -f C:\ProgramData\hortval\config.yml
```

The walk is the same one. What the database adds is the part no file can hold:

- **the position it attests.** Each node records how far it had written, outside
  the files, so the end of the trail can be judged. The report states it
  plainly — `The database attests the trail reached line 6.` — and a position
  the files do not reach says lines were removed from the end.
- **the installation cross-check.** Without a database, the installation the
  chain is anchored on comes from the trail's own records, so it is not compared
  with anything; the report says so before the verdict.
- **the keys as recorded**, beside the keys the trail announces.

### Exit codes

| Code | Meaning |
|---|---|
| `0` | The trail verifies end to end. |
| `1` | It could not be established: an unreachable database, a database older than this binary (which this command refuses to migrate, so you keep the chance to back up first), a fingerprint that does not open the trail, or no trail where the command looked for one by itself. Nobody could judge it, which is not the same as judging it badly. |
| `2` | Bad invocation — an unknown flag, or an argument the command does not take. |
| `6` | The walk finished and the trail does **not** hold up: a line that does not verify, a link that does not match, or a part that is missing. The report says where. |
| `69` | The command did not run. On an installation that declares a service account, commands are handed to a second service — the *control service* — so that they run under the account that owns the installation; handing this one over failed. |
| `72` | The binary you ran is not the one the control service runs, so nothing was handed over. Retrying will not help — run the binary the service was registered with, or re-install. |

`hortval audit verify -h` is the authority on this list.

### When to verify

- **Periodically** (e.g. nightly via Task Scheduler) — catch silent corruption early.
- **After every restore** — confirm the trail and the database agree.
- **When investigating an incident** — confirm the timeline you are reading was
  not modified after the fact.

## Who May Verify

Three groups are declared in the `service:` section, and the audit trail is the
one artifact where the difference between them matters.

| Declared as | On the audit directory | Which commands |
|---|---|---|
| `service.auditors` | reads the directory and its files | `hortval audit verify -dir … -trust …`, and nothing else |
| `service.operators` | reads and writes | every `audit` sub-command |
| `service.admins` | reads and writes | every `audit` sub-command |

**An auditors group exists so that reading the trail and being able to switch it
off are not the same person**: `audit.enabled` lives in the configuration, which
operators write. An auditor cannot open the configuration at all, and their
command needs no database, no configuration and no elevation. Without `-dir`, it
looks for the trail beside the configuration it cannot read, and says what it
assumed; with `-trust`, the verdict is anchored on the fingerprint you were
given.

Operators and administrators reach every sub-command. On an installation that
declares a service account, those commands are handed to the control service and
run under it, so an ordinary console is enough; an elevated console reaches the
same commands.

Rights are posed by `hortval install` at every run, from the groups the
configuration declares. Administrators and the system keep full
control; nothing is granted to ordinary users. The entries are inherited by the
segments, so a copy made with its permissions keeps them.

:::note Changing a group
After editing `service.operators`, `service.auditors` or `service.admins`, run
`hortval install -f <config>` again: it grants the rights the configuration
now names. An entry it no longer names — the previous group — is kept and
reported, since you may have widened a directory on purpose. Pass
`hortval install --reset-zone-acl` to remove every entry the configuration does
not name.
:::

On an installation that declares the three groups, the audit directory carries
exactly that:

```text
C:\ProgramData\hortval\audit BUILTIN\Administrators:(OI)(CI)(F)
                             NT AUTHORITY\SYSTEM:(OI)(CI)(F)
                             LAB\gmsa-t0core$:(OI)(CI)(M)
                             LAB\Hortval-Administrators:(OI)(CI)(M)
                             LAB\Hortval-Operators:(OI)(CI)(M)
                             LAB\Hortval-Auditors:(OI)(CI)(RX)
```

The service account and the two administration groups may write; the auditors
group reads. `(OI)(CI)` means the entry is inherited by the segments, so the
auditors group opens them and not only the directory.

To confirm what that means in practice, ask the product rather than reading a
descriptor: `hortval diag` reports what each account can actually do, by trying
it — your account first, then the service account through the control service.

```text
diag          : you, the operator — `hortval diag remote` asks the service account
identity      : LAB\t0core-adm (S-1-5-21-…-1108)

  configuration          as configured
  audit-dir-read         as configured
  …

diag          : the SERVICE account, through the control service
identity      : LAB\gmsa-t0core$ (S-1-5-…-1106)

  audit-dir-write        as configured  [3ms]
  …
```

The two lines to look at are `audit-dir-read` on your half and
`audit-dir-write` on the service's: the service writes the trail, and the
reading roles read it. A check that passes for you and fails for the service
account is a permission problem, not a configuration one.

## Listing Nodes That Wrote to the Trail

Each line carries the `server_id` of the node that wrote it. To list every node
that has ever booted against this database — useful when investigating who wrote
which lines, or before decommissioning a host:

```sh
hortval audit list-servers -f C:\ProgramData\hortval\config.yml
```

```text
SERVER_ID                             HOSTNAME  FIRST_SEEN            LAST_SEEN
442628aa-148d-44a5-8064-96f0d695b324  T0-CORE   2026-11-09T17:15:58Z  2026-11-09T18:24:34Z
```

Sorted by `last_seen` descending, so the most recently active node appears first.

## Storage and Backups

**The files are verifiable on their own.** A copy of the directory plus the
fingerprint of the key in use is enough to check every line, every junction and
every segment boundary — no database, no secret, no elevation. That is the whole
point of signing each line.

**Back up the database all the same**, in the same procedure — see the
[Backup](../administration/backup) page. Three things live only there, and the
first one is a secret:

- the position each node attests, which is what lets the **end** of the trail be
  judged;
- **the private half of each node&#39;s signing key.** It is what signs new lines,
  so a copy of the database is a copy of the means to write lines this
  installation would accept. Treat a database backup as the secret it is:
  encrypted at rest, access restricted.
- the installation identifier the trail states, so a verdict can say the trail
  belongs to this installation rather than merely agreeing with itself.

Without them a trail still verifies; what you lose is the ability to prove
nothing was removed from its end, and the cross-check on whose trail it is.

## Personal Data and RGPD

`source_ip` and `user_agent` are potential personal data. Retention and the
user-facing notice are the responsibility of the operator who installs and runs
Hortval:

- **Retention** — Hortval does not delete audit lines on its own. Retention is
  whatever your archival process keeps, applied to closed segments **after** they
  have been copied out, never through a rotator pointed at the live directory.
- **Notice** — Mention the audit trail in your service's privacy notice.
- **Access controls** — The installation already restricts the directory: the
  service account and the operators group may write, administrators and the
  system have full control, an auditors group may read when you declare one, and
  ordinary users get nothing. You do not have to tighten it afterwards; if you
  widen it, you widen who can read client IPs.

There is no PII redaction option: the goal of the audit trail is forensic, and
redacted entries would defeat that goal. Operators who cannot retain IPs should
disable the audit trail entirely (`enabled: false`) and accept the loss of
forensic capability.

## Operational Notes

- **Failures do not block business flow.** If a write fails (full disk,
  permission error), the failure is reported in the application log and the
  operation continues. Gaps are detected by `hortval audit verify`, not by ACME
  clients.
- **Line size cap.** Lines are capped at 1 MiB. Events that would produce a
  larger line are dropped with a log entry. The cap is a defence against a
  misbehaving event source — legitimate events are well below 1 KiB.
- **No auto-purge.** Hortval never deletes a segment, whatever the
  configuration. Copy closed segments to your long-term store and apply
  retention there; deleting evidence remains a deliberate operator action.
