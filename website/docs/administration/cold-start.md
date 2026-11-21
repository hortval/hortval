---
sidebar_position: 9
title: "Cold-Start: Running Before a License Is Installed"
sidebar_label: "Cold-start"
description: "A cold-start window lets Hortval run for one week before a license is installed. Open it, inspect it, change its plan, extend it, and leave it."
---

# Cold-start

When you want to bring Hortval up before a license is installed — typical
during a fresh install, while a free or paid license is being procured, or
during evaluation — you open a **cold-start window**.

Cold-start is an explicit action: you choose the plan you want to evaluate
under, the binary writes the window into the database, and `hortval serve`
then boots normally against the plan's limits. The window lasts **1 week**
and is extendable while you finish the onboarding.

Cold-start is the only way to run the server without an installed license.
Past the cold-start window — and once any cumulative cap is reached — only
installing a real license restores normal boot.

## Opening the window

```bash
hortval cold-start init --plan=<free|starter|pro|enterprise> -f config.yml
```

The chosen plan determines the constraints that apply during the window —
allowed database drivers, maximum number of authorities, managed-server
cap. See [Plans](../intro/plans.md) for the per-plan limits.

Picking a plan that does not match your configuration is refused
immediately: an operator who configures Postgres and asks for `free`
(which only allows SQLite) gets a clear error pointing at the mismatch,
rather than the server booting and refusing every certificate request
later.

`cold-start init` refuses when:

- A license is already installed — uninstall it first if you really want
  to start over, or use one of the regular license commands.
- Cold-start has already been initialised on this installation —
  see "Extending the window" to renew the deadline, or
  "Correcting the plan" if you picked the wrong plan.
- The running configuration cannot be honored by the chosen plan.

Example:

```
$ hortval cold-start init --plan=pro -f config.yml
Cold-start initialised.
  Plan       : pro
  Window ends: 2026-06-14 13:23 UTC (168h0m0s remaining)
You may now start the server normally: hortval serve -f <config>
```

## Inspecting the window

```bash
hortval cold-start status -f config.yml
```

`cold-start status` is read-only. It prints the current plan, the deadline,
the remaining time, whether a cumulative cap applies (and how much of it
is left), and — when a real license is already installed — a note that
cold-start no longer applies.

Use it whenever you want to confirm what mode the server is in and how
much time is left before the next deadline.

## Correcting the plan

If you picked the wrong plan at `cold-start init` (typically a typo
between `pro` and `enterprise`, or a misjudged sizing during evaluation),
you can change it without waiting out the window:

```bash
hortval cold-start switch --plan=<free|starter|pro|enterprise> -f config.yml
```

`cold-start switch` updates the active plan and leaves the window
deadline untouched. There is no `--confirm` flag — the action is
atomic and has no preview side-effect.

The new plan's constraints take effect at the next `hortval serve`
boot (and at the next online check for already-running instances).

`cold-start switch` refuses when:

- A license is already installed — use `license install` / `register`
  / `refresh` instead, which can replace the plan entirely.
- Cold-start was never initialised on this installation — run
  `cold-start init` first.
- The requested plan equals the current plan — nothing to do.
- The configuration cannot be honored by the requested plan
  (e.g. switching from `pro` to `starter` while the configured
  database driver is `postgres`, or while you have declared more
  authorities than the target plan allows). Adjust your config or
  pick a different plan.

The window deadline is **never reset** by a switch — that protects
against using `switch` as a way to renew the window indefinitely.
Use `cold-start extend` for that, which has its own 3-week cap.

## Extending the window

If the cold-start window is about to elapse and you still need more time —
e.g. the license is on its way but has not arrived yet — open a new
7-day window:

```bash
# Preview only — shows what would change, writes nothing.
hortval cold-start extend -f config.yml

# Actually opens a new 7-day window.
hortval cold-start extend --confirm -f config.yml
```

The preview exits `3`; with `--confirm`, the command exits `0` once the window
is open.

`cold-start extend` is intentionally a separate, deliberate action so that
running the server without a license is always a conscious decision.

### Cumulative cap

Extensions are bounded by a **3-week cumulative cap** measured from the
first time your installation served an ACME client (a tamper-evident
reference — the cap cannot be reset by clearing local state). Until your
installation has served any client, the cap does not apply and extensions
may be re-invoked freely while you finish setup.

Once the cap is reached, the only way forward is to install a real
license. The portal can help with a trial license if a paid plan is in
flight.

`cold-start extend` refuses when:

- A license is already installed — the server is no longer in cold-start.
- Cold-start was never initialised on this installation — run
  `cold-start init` first.
- The cumulative cap has been reached.

## What applies during cold-start

The runtime constraints are the same as for a real license at the same
plan level:

- The allowed database drivers must include the one you configured.
- The number of declared authorities must not exceed the plan's cap.
- New ACME accounts beyond the plan's managed-server cap are refused
  with HTTP 403 and a `license.deny` audit event.

These are checked at boot and on every new order. See the
[License enforcement page](license-enforcement.md) for the full
enforcement surface and the audit events emitted for refused orders.

## Leaving cold-start

Cold-start ends the moment a valid license is installed. Any of the
three license commands clears the cold-start window automatically:

```bash
hortval license register --env <prod|dev|staging|uat> -f config.yml <license-key>
hortval license install -f config.yml /path/to/your.lic
hortval license refresh -f config.yml
```

After installing the license, `hortval serve` boots against the
license's own constraints. The cold-start state is cleared as part of
the install operation — there is no separate clean-up command.

## Audit events

`cold-start init`, `extend` and `switch` write nothing to the audit trail: only
the running server writes it, and it records the **window itself**. While it
runs, it reads the window once an hour and writes a `cold_start.change` line
when the window has changed, whatever changed it — one line per change, with the
previous and the new deadline, within the hour. At each start, it writes the
state in force in `license.boot`; a change made while the server was stopped
shows as a difference between two successive `license.boot` lines.

| Event | When | Decision | Key details |
|---|---|---|---|
| `cold_start.change` | The window was opened, extended, switched to another plan, or cleared by a licence. | `allow`, or `cleared` when the window is gone | `from_plan`, `from_expires_at`, `to_plan`, `to_expires_at` |
| `license.boot` | The server started and serves; in cold start, `mode=cold_start`. | `allow` | `mode`, `plan`, `window_expires_at` |

A refused `cold-start` command prints its refusal and changes nothing.

Runtime refusals (`license.deny`, `license.boot_refused`, …) use the same
event names whether the binary is in cold-start or running against a real
license. See [License enforcement / Audit events](license-enforcement.md#audit-events).

The audit trail is tamper-evident. Use `hortval audit verify` to validate
the chain end-to-end (see [Audit trail](audit.md)).

## Example session

A fresh install, evaluating against the Pro plan, with a license to come
within the week:

```
$ hortval cold-start init --plan=pro -f /etc/hortval/config.yml
Cold-start initialised.
  Plan       : pro
  Window ends: 2026-06-14 13:23 UTC (168h0m0s remaining)
You may now start the server normally: hortval serve -f <config>

$ hortval cold-start status -f /etc/hortval/config.yml
License        : not installed.
Cold-start plan: pro
Window ends    : 2026-06-14 13:23 UTC
Remaining      : 6d23h
Cap            : none (setup phase — no ACME account yet)

# A week later, the license has not arrived yet — open a new window.
$ hortval cold-start extend --confirm -f /etc/hortval/config.yml
Cold-start extend evaluation
  Current plan  : pro
  Current window: ends 2026-06-14 13:23 UTC
  Anchor        : first_acme_account
  Anchor at     : 2026-06-10 09:15 UTC
  Global cap    : 2026-07-01 09:15 UTC
  New window    : until 2026-06-21 13:30 UTC

Cold-start window extended until 2026-06-21 13:30 UTC.

# License arrives — register it.
$ hortval license register --env prod -f /etc/hortval/config.yml CRT-…
License registered — plan=pro …
```

Once the license is registered, the cold-start window is cleared and
`hortval serve` runs under the license's own constraints.
