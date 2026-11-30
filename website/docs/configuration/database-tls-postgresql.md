---
sidebar_position: 3
title: "PostgreSQL TLS for the Hortval Database"
sidebar_label: "PostgreSQL TLS"
description: "Encrypt the connection from Hortval to PostgreSQL: turn TLS on in the server, choose sslmode, and check the server certificate against your own CA."
---

# PostgreSQL TLS

Hortval's database holds every ACME account, order and certificate, and the private
key that signs the audit trail.
This page encrypts the connection to it when the database is PostgreSQL. For
SQL Server, see [SQL Server TLS](./database-tls-sqlserver.md); for the other database
settings, see [Database](./database.md).

Hortval supports PostgreSQL 14 to 19.

## `sslmode` in the connection string

The connection string must set `sslmode`: a configuration without it does not load.
Its values and their meaning are those of the PostgreSQL client — the reference is the
PostgreSQL documentation,
[SSL Support](https://www.postgresql.org/docs/current/libpq-ssl.html).

```yaml
database:
  driver: postgres
  dsn: "postgres://hortval@db01.corp.local:5432/hortval?sslmode=verify-full&sslrootcert=C:/ProgramData/hortval/db-ca.pem&search_path=hortval"
```

The password is not written in `dsn`, which refuses it: `hortval install` stores it in
`database-password.yml`. See [Database](./database.md).

Write a Windows path in `sslrootcert` with forward slashes, as above.

### What `validate` refuses

`hortval validate` lists each problem on its own line:

```
  - database.dsn: sslmode is required, one of disable, allow, prefer, require, verify-ca, verify-full (see sslmode in the PostgreSQL client documentation)
  - database.dsn: sslmode="<value>" is not one of disable, allow, prefer, require, verify-ca, verify-full
  - database.dsn holds a password: remove it from the dsn. `hortval install -f <config>` asks for the password and writes it to database-password.yml, beside the installed configuration; for an unattended install, give it on standard input with --secrets-stdin, as database-password: '<the password>'
  - database.dsn names no database: add dbname=<database>, or the database after the host in a URL
  - database.dsn: search_path is required, naming the schema Hortval uses, for example search_path=public
  - database.dsn: search_path="a,b" names several schemas; name one: in a list, a missing schema is skipped and the tables are created in the next one
  - database.dsn: sslrootcert=system needs sslmode=verify-full; with a weaker sslmode the PostgreSQL driver refuses to connect
```

## Which value to choose {#which-value-to-choose}

**Recommended: `sslmode=verify-full`**, with `sslrootcert=system` when the server
certificate comes from your enterprise CA:

```yaml
database:
  driver: postgres
  dsn: "postgres://hortval@db01.corp.local:5432/hortval?sslmode=verify-full&sslrootcert=system&search_path=hortval"
```

It is the only value that protects both against someone reading the traffic and against
someone answering in the server's place. The other values, for comparison:

| `sslmode` | server without TLS | server with TLS |
|---|---|---|
| **`verify-full`** (recommended) | refused | encrypted; the CA and the server name are checked |
| `verify-ca` | refused | encrypted; the CA is checked, **the name is not** |
| `require` | refused: `SSL is not enabled on the server` | encrypted, certificate not checked (but see [the caution below](#enterprise-ca)) |
| `prefer` | connects in clear | encrypted, certificate not checked |
| `disable` | connects in clear | connects in clear |

`verify-ca` accepts any certificate your CA has issued, for whatever host.

`prefer` encrypts only when the server offers TLS: a server, or anything in between,
that does not offer it gets a connection in clear, with no error.

### What `hortval init` proposes

`hortval init` probes the server before asking for any credentials, and writes the
level it measured — the only one that connects — without asking. Against a server whose
certificate is verified, it writes `sslmode=verify-full sslrootcert=system`:

```
  The server answered: encrypted, certificate verified.
  Encryption: verify-full — encrypted, the server's certificate and name verified.
```

When the level it measured does not protect the connection, it writes it all the same,
and says so on a `WARNING:` line, followed by the reason. Against a server whose
certificate comes from a CA this machine does not trust:

```
  The server answered: encrypted, certificate not verified.
  Encryption: require — encrypted, the certificate not verified.
  WARNING: the server's certificate is not verified: another server could stand in for it.
  This machine does not trust "Hortval probe test CA", the authority that issued its certificate. A certificate from an authority this machine trusts — an enterprise CA, for one — would be verified.
  Once it is fixed, `hortval database check` checks the server again.
```

Against a server without TLS:

```
  The server answered: not encrypted.
  Encryption: disable — not encrypted.
  WARNING: the server does not encrypt: the password and the data cross the network in clear.
  Once it is fixed, `hortval database check` checks the server again.
```

`init` names the binary by its full path in the last line. It writes `dsn` in the `key=value` form, which works as well as the URL form shown
on this page.

### Check the connection: `hortval database check`

[`hortval database check`](./database.md#database-check) compares what the server offers
with what `dsn` asks for, then connects for real. Run it after any change to the
server's certificate or to `dsn`.

At every start, Hortval logs whether the connection it obtained is encrypted, and logs
a `WARN` line when it is in clear.

## Turn TLS on in PostgreSQL

The server needs a certificate for the name Hortval connects to, from a CA the Hortval
machine trusts. Hortval cannot issue it: it needs the database to start. Request it
from your CA directly.

**1. Create the key and the request on the PostgreSQL host.** The key never leaves it:

```bash
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
  -keyout server.key -out server.csr \
  -subj "/CN=db01.corp.local" -addext "subjectAltName=DNS:db01.corp.local"
```

**2. Have your enterprise CA issue it.** Copy `server.csr` to a Windows machine of the
domain, and submit it with a template that issues Server Authentication certificates and
takes the name from the request:

```powershell
certreq -q -submit -attrib "CertificateTemplate:<template>" -config "<CA host>\<CA name>" server.csr server.crt
```

```
RequestId: 11585
RequestId: "11585"
Certificate retrieved(Issued) Issued
```

The account that submits needs the Enroll right on that template; if yours does not
have it, hand `server.csr` to whoever does. `certutil -dump` lists the CA's `Config` string. Copy `server.crt` back to the
PostgreSQL host.

**3. Put them in the data directory**, owned by the account PostgreSQL runs as, the key
readable by it alone:

```bash
install -o postgres -g postgres -m 0644 server.crt /var/lib/postgresql/data/server.crt
install -o postgres -g postgres -m 0600 server.key /var/lib/postgresql/data/server.key
```

**4. Turn TLS on** in `postgresql.conf`:

```ini
ssl = on
ssl_cert_file = 'server.crt'
ssl_key_file = 'server.key'
```

**5. Reload.** No restart is needed:

```bash
psql -U postgres -c "SELECT pg_reload_conf()"
```

**6. Check from the Hortval machine** with [`hortval database check`](./database.md#database-check):

```
Encryption: the server at t0-core.lab.local:55441 offers: encrypted, certificate verified
            the dsn asks for: encrypted, certificate verified
Connection: OK — connected as postgres on database postgres, schema public
```

### Refuse connections in clear: `pg_hba.conf`

`ssl = on` lets clients encrypt; it does not make them. To refuse a connection in clear,
turn the `host` line Hortval matches into `hostssl` in `pg_hba.conf`:

```
hostssl all all all scram-sha-256
```

then reload as in step 5. A `dsn` with `sslmode=disable` is then refused, and
`hortval database check` says why:

```
Encryption: the server at t0-core.lab.local:55441 offers: encrypted, certificate verified
            the dsn asks for: not encrypted
  WARNING: the dsn does not encrypt, though the server can: if the server accepts it, the password and the data cross the network in clear; if it requires encryption, the connection will fail
Connection: FAILED — pq: no pg_hba.conf entry for host "172.17.0.1", user "postgres", database "postgres", no encryption (28000)
```

The line above applies to every database, user and address; narrow it to the database,
user and address of Hortval as your `pg_hba.conf` does for the other entries.

### When the certificate is renewed

Repeat steps 1 to 3 and 5: PostgreSQL serves the new certificate as soon as it is
reloaded, with no restart. Until the reload, it keeps serving the old one.

## When the server certificate is refused {#certificate-refused}

With `sslmode=verify-full`, Hortval checks two things in the certificate PostgreSQL
presents:

- it was issued by a CA that Hortval trusts;
- it carries the name Hortval connected to.

When either check fails, Hortval does not connect. Run
[`hortval database check`](./database.md#database-check): the `Connection: FAILED` line
ends with the reason, and the sections below say what to do for each one.

### `cannot validate certificate for 192.168.161.30`: connect by the certificate's name {#name-mismatch}

Hortval compares the host written in `dsn` with the names in the certificate (its Subject
Alternative Names). A server whose certificate is issued for its name, reached by its
address, is refused. `hortval database check` says which name to use:

```
Encryption: the server at 192.168.161.30:55434 offers: encrypted, certificate not verified
            the dsn asks for: encrypted, certificate verified
  Its certificate is issued for t0-core.lab.local, not for "192.168.161.30": connect by that name to have it verified.
  WARNING: the dsn verifies the server's certificate, which cannot be verified from here: the connection will fail
Connection: FAILED — tls: failed to verify certificate: x509: cannot validate certificate for 192.168.161.30 because it doesn't contain any IP SANs
```

**Fix:** write in `dsn` the name the certificate carries, usually the fully qualified
name:

```yaml
database:
  driver: postgres
  dsn: "postgres://hortval@db01.corp.local:5432/hortval?sslmode=verify-full&sslrootcert=system&search_path=hortval"
```

If Hortval must connect by an address or an alias, have the certificate carry it too:
add it to the request's Subject Alternative Names when you
[issue the certificate](#turn-tls-on-in-postgresql).

### `certificate signed by unknown authority`: tell Hortval which CA to trust {#unknown-authority}

The CA that issued the PostgreSQL certificate is not one Hortval checks against.
`sslrootcert` says which CAs those are:

| `sslrootcert` | the server certificate is checked against |
|---|---|
| `system` | the trusted roots of the machine Hortval runs on — on a domain member, they include your enterprise CA |
| a file path | the CA certificate in that file |

#### Your enterprise CA: `sslrootcert=system` {#enterprise-ca}

On a host that is a member of the domain, the root of an enterprise CA is distributed by
Active Directory to the machine's trusted roots. **Fix:** write `sslrootcert=system`:

```yaml
database:
  driver: postgres
  dsn: "postgres://hortval@db01.corp.local:5432/hortval?sslmode=verify-full&sslrootcert=system&search_path=hortval"
```

:::caution Leave `sslrootcert` empty and a file in the profile can take over
Without `sslrootcert`, a file `%APPDATA%\postgresql\root.crt` in the profile of the
account Hortval runs as — the service account — is used instead of the machine's
trusted roots. If it holds another CA, every encrypted connection fails with
`x509: certificate signed by unknown authority`, `sslmode=require` included: when that
file exists, `require` checks the CA too.

`sslrootcert=system` ignores the file, and needs `sslmode=verify-full`: the driver
refuses it with any weaker mode, and `hortval validate` says so. `sslmode=require`
therefore stays exposed to such a file.
:::

#### Another CA: give Hortval its certificate in a file {#ca-file}

**Fix:** either add the CA's root to the trusted roots of the Hortval machine and write
`sslrootcert=system`, or name a file holding the CA certificate, with forward slashes:

```yaml
database:
  driver: postgres
  dsn: "postgres://hortval@db01.corp.local:5432/hortval?sslmode=verify-full&sslrootcert=C:/ProgramData/hortval/db-ca.pem&search_path=hortval"
```

That file holds **the CA's** certificate, not the PostgreSQL certificate. It must be PEM:
text starting with `-----BEGIN CERTIFICATE-----`. A DER file is refused with
`couldn't parse pem from sslrootcert`. From Windows, export the CA certificate with the
Certificate Export Wizard and choose **Base-64 encoded X.509 (.CER)**, not
**DER encoded binary X.509**, which is the wizard's default.
