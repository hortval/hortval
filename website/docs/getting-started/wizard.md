---
sidebar_position: 2
title: Quick start with the wizard
---

# Quick start with the wizard

`hortval init` is the recommended way to get a working configuration in
a few minutes. It walks you through a handful of questions — what to listen
on, which database, which authority, which DNS zones you'll be issuing
certificates for, how the server's own TLS cert should be obtained — and
writes a valid `config.yml` you can `serve` immediately.

It's not a black box: every prompt shows you a sensible default in brackets and
explains what the field does. With an ADCS authority it runs a quick, read-only
check against your CA (is it reachable, is the template published, what key does
it require).

## Run it

After [installing the binary](installation.md), from the work directory:

```bash
hortval init
```

That's it. By default it writes to `./config.yml`. Use `-o <path>` to put
it elsewhere, or `--force` to overwrite an existing file.

## What it asks

The flow is roughly:

| Section | What you decide |
|---|---|
| **Network** | Listen address, public URL(s) as seen by your ACME clients |
| **Database** | sqlite (default, Free and up) / postgres / sqlserver (Pro and Enterprise only). Connection details are turned into the right DSN. On PostgreSQL it also asks for the **schema** — leave it empty for the server default. On SQL Server it asks **how to authenticate**: as the Windows service account (integrated, no secret in the file) or with SQL credentials. It then offers to **test the connection**, and reports who the server saw you as. |
| **Workdir** | Where the runtime files live |
| **Authority** | `adcs` (Microsoft ADCS — the default) or `fake` (built-in lab PKI — generates its own root). For ADCS it asks for the CA name and template, **lists the CA's published templates so you pick the exact one** (no typos), and reads the template's key requirement to set the server certificate key for you. |
| **DNS zones** | One zone at a time: zone name, maximum subdomain depth (with worked examples), wildcard policy. Add as many zones as you need. |
| **clientAuth EKU** | Opt-in relaxation needed only if you plan to use `acme.sh` (which emits CSRs with an extra `clientAuth` EKU). Off by default. |
| **Server's own TLS** | Issue from the authority above (`pki`), Let's Encrypt automatically, or supply your own files. With an ADCS authority the key type (RSA size / ECDSA curve) is set to match what the template requires. |
| **Plan sizing** | Three quick questions (how many authorities, how many client servers, which DB). **Every answer names the smallest plan that allows it**, so the suggestion is never a surprise — and the wizard offers to open the cold-start window on the spot. |

:::caution The `${...}` password placeholder is not expanded
Leaving the password blank writes `${POSTGRES_PASSWORD}` or
`${SQLSERVER_PASSWORD}` into the DSN. **Hortval does not read environment
variables** — the placeholder is a marker for whoever finishes the file. Open
the configuration and replace it with the password before starting.

`hortval validate` refuses a configuration whose DSN still carries one, and
`hortval init` says so as soon as it has written the file. Without that, the
driver sends the placeholder itself as the password and the failure comes back
as an authentication error about a file that was simply never completed.

If your deployment substitutes values into configuration files, do it before
the service starts: Hortval reads the file as it finds it.
:::

:::tip On Windows, consider having no password at all
With SQL Server, answer **Windows service account (integrated)** when the wizard
asks how Hortval authenticates. The service then authenticates as its own
account — there is no secret in the file, and nothing to substitute. A
[group managed service account](../configuration/service.md) has no password
anywhere, including in the directory's hands rather than yours.

A Windows service does not inherit the environment of the console that installed
it, so an environment variable is not a way to pass it a secret: whatever the
service needs has to be in the file, in the directory, or in the account itself.
:::

## What it generates

A YAML file equivalent to `config-minimal.yml` plus the choices you made:

- `server.listen` + `server.url`
- `database.driver` (+ `path` or `dsn` depending on the driver)
- `workdir`
- `tls-certificate-manager.bundles[0]` (auto-filled hosts list from the public URL)
- `dns-validation-profiles[0]` with each zone you declared
- `authorities[0]` (fully configured, `fake` or `adcs`) — with a `signature:`
  block when the wizard was able to read the key your ADCS template requires.
  It writes nothing it had to guess: with no block, the product's own defaults
  apply
- `issuance-policies[0]` with the depth/wildcard rules you chose, plus an
  explicit `=<public_host>` allow so the server can always issue its own cert
- `policy-bindings` written explicitly so the relationship is obvious
- `service:` with the account you chose, on Windows — a gMSA, a domain account,
  or `NetworkService`

## What's next

After the configuration step the wizard asks how you want to start the
server:

1. **Open a cold-start window** — for evaluation / first run. It calls
   [`cold-start init`](license.md#option-3--cold-start-without-a-license-yet)
   with the suggested plan.
2. **Install a `.lic` file** — if you already have one. Equivalent to
   [`license install`](license.md#option-2--manual-file-import).
3. **Register a CRT-... key online** — equivalent to
   [`license register`](license.md#option-1--online-registration). You'll
   be asked for the deployment environment (prod, dev, staging, uat).
4. **Skip** — prints the commands you can run later.

Whichever branch you pick, the wizard prints the exact commands you need and
exits. They name the binary **as you invoked it**, so they paste as-is even
before you have renamed the download.

### When the configuration declares a service account

The order changes, and the wizard says so. Installing comes first:

```powershell
hortval install -f <the file the wizard wrote>
```

It copies that file into the data directory, from where the service — and your
own commands, without `-f` — will read it. See
[Installation](installation.md#windows-service).

Then the licence, and this part matters: it runs **under the service account**,
never as you, even from an elevated console. Running it as yourself records
*you* as the installation's expected identity, and the service is then refused
when it starts.

## Reproduce a setup

The wizard's output is the artefact: `config.yml` is plain YAML, so keeping a
setup reproducible means keeping that file. Copy it to the next machine, edit
the handful of values that differ — the listen address, the public URLs, the
database path — and `serve`. There is nothing to replay, and nothing that can
drift from what the server actually reads.

## When to use the wizard vs. write YAML by hand

The wizard covers the common cases: one authority, a few DNS zones, a
straightforward TLS bundle, sqlite or a basic postgres/SQL Server.

If your deployment is more exotic — multiple authorities with bindings,
several DNS validation profiles, fine-tuned rate limits, a custom audit log
location — start from the wizard's output and edit by hand from there. The
[Minimal configuration](minimal-configuration.md) and reference pages cover
every field.
