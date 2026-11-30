---
sidebar_position: 4
title: "SQL Server TLS Encryption for Hortval"
sidebar_label: "SQL Server TLS"
description: "Encrypt the connection from Hortval to SQL Server: give the instance a certificate from your CA, choose encrypt, and let Hortval verify the server."
---

# SQL Server TLS

Hortval's database holds every ACME account, order and certificate, and the private
key that signs the audit trail.
This page encrypts the connection to it when the database is SQL Server. For
PostgreSQL, see [PostgreSQL TLS](./database-tls-postgresql.md); for the other database
settings, see [Database](./database.md).

## `encrypt` in the connection string

The connection string must set `encrypt`: a configuration without it does not load. It
and the parameters below belong to the Go driver for SQL Server — the reference is the
driver's documentation,
[go-mssqldb connection parameters](https://github.com/microsoft/go-mssqldb#connection-parameters-and-dsn).

| parameter | what it does |
|---|---|
| `encrypt` | `disable`, `true` or `strict` — see the table below |
| `TrustServerCertificate` | `true`: encrypt without checking the server certificate |
| `certificate` | a CA certificate file to check the server certificate against, when that CA is not trusted by the machine |
| `hostNameInCertificate` | the name expected in the server certificate, when it is not the host of the connection string |

```yaml
database:
  driver: sqlserver
  dsn: "sqlserver://hortval@db01.corp.local:1433?database=hortval&encrypt=true"
```

The password is not written in `dsn`, which refuses it: `hortval install` stores it in
`database-password.yml`. See [Database](./database.md).

With integrated authentication (`authenticator=winsspi`), the URL carries no user and
there is no password file.

### What `validate` refuses

`hortval validate` lists each problem on its own line:

```
  - database.dsn: encrypt is required, for example sqlserver://sql01.example.com:1433?database=hortval&encrypt=true (see encrypt in the go-mssqldb documentation)
  - database.dsn holds a password: remove it from the dsn. `hortval install -f <config>` asks for the password and writes it to database-password.yml, beside the installed configuration; for an unattended install, give it on standard input with --secrets-stdin, as database-password: '<the password>'
  - database.dsn names no database, for example sqlserver://sql01.example.com:1433?database=hortval&encrypt=true; without one, the account's default database is used, often master
  - database.dsn: database=master is a system database; create a database for Hortval
```

## Which value to choose {#which-value-to-choose}

**Recommended: `encrypt=true`, with a certificate the Hortval machine trusts** — one
from your [enterprise CA](#enterprise-ca):

```yaml
database:
  driver: sqlserver
  dsn: "sqlserver://hortval@db01.corp.local:1433?database=hortval&encrypt=true"
```

On an instance that forces **strict** encryption, write `encrypt=strict` instead: it is
the only value that connects there. Either one protects both against someone reading the
traffic and against someone answering in the server's place.

SQL Server always has a certificate — it generates a self-signed one when none is
configured — so on the server side the question is only whether it **forces**
encryption.

| `dsn` sets | encryption not forced | encryption forced |
|---|---|---|
| **`encrypt=true`** (recommended) | encrypted, certificate checked | encrypted, certificate checked |
| `encrypt=true&TrustServerCertificate=true` | encrypted, certificate not checked | encrypted, certificate not checked |
| `encrypt=disable` | connects in clear | refused |

On an instance that forces **strict** encryption (SQL Server 2022 and later), only
`encrypt=strict` connects; `encrypt=true` is refused.

`TrustServerCertificate=true` encrypts but gives up checking which server answers.

There is no "encrypt if possible" for SQL Server: a client that does not ask for
encryption is answered in clear, even by a server able to encrypt.

:::caution `encrypt=false` is not `disable`
`false` encrypts the login exchange only, and the rest of the session in clear. It
also checks the server certificate for that exchange, so against the self-signed
certificate of an instance that has none configured it fails with
`certificate signed by unknown authority`. Use `disable` or `true`.
:::

### What `hortval init` proposes

`hortval init` probes the instance before asking for any credentials, and writes the
level it measured — the only one that connects — without asking. Against an instance
that forces strict encryption, reached by the name in its certificate:

```
  The server answered: strict encryption required, certificate verified.
  Encryption: encrypt=strict — encrypted from the first byte, the certificate and name always verified (SQL Server 2022 and later).
```

When the level it measured does not protect the connection, it writes it all the same,
and says so on a `WARNING:` line, followed by the reason. The same instance reached by
its short name:

```
  The server answered: strict encryption required, certificate not verified.
  Encryption: encrypt=strict — encrypted from the first byte, the certificate and name always verified (SQL Server 2022 and later).
  WARNING: strict encryption always verifies the certificate: the connection will fail until it is verified.
  Its certificate is issued for DB.lab.local, not for "DB": connect by that name to have it verified.
  Once it is fixed, `hortval database check` checks the server again.
```

An instance whose certificate comes from a CA this machine does not trust:

```
  The server answered: encrypted, certificate not verified.
  Encryption: encrypt=true with TrustServerCertificate — encrypted, the certificate not verified.
  WARNING: the server's certificate is not verified: another server could stand in for it.
  This machine does not trust "Hortval probe test CA", the authority that issued its certificate. A certificate from an authority this machine trusts — an enterprise CA, for one — would be verified.
  Once it is fixed, `hortval database check` checks the server again.
```

`init` names the binary by its full path in the last line.

[Giving SQL Server a certificate from your enterprise CA](#enterprise-ca) removes the
warning. The one case where `init` asks is a certificate it refuses — see
[SQL Server 2017](#sql-server-2017).

### Check the connection: `hortval database check`

[`hortval database check`](./database.md#database-check) compares what the instance
offers with what `dsn` asks for, then connects for real. Run it after renewing the
instance's certificate, and after any change to `dsn`.

At every start, Hortval logs the `encrypt` value it was configured with. It does not
log what the server negotiated: SQL Server shows that only to an account allowed to
read the server state.

## SQL Server 2017 needs a configured certificate {#sql-server-2017}

Hortval supports SQL Server 2017 to 2025. SQL Server 2017 is supported until
12 October 2027, the end of Microsoft's extended support, and only with a certificate
issued by an authority configured on the instance.

Without one, SQL Server 2017 generates a certificate for itself at every start, and that
certificate sometimes carries a negative serial number, which X.509 forbids. Hortval
refuses the certificate SQL Server 2017 generates for itself, whatever its serial number:
a connection that works today would fail after a restart of SQL Server.

`hortval database check` reports it on the `Encryption` line, as `certificate refused`,
with the reason and a warning:

```
Encryption: the server at 127.0.0.1:51975 offers: encrypted, certificate refused
            the dsn asks for: encrypted, certificate not verified
  Its certificate is the one SQL Server 2017 generates for itself at every start; about one start in two, it has a negative serial number, which X.509 forbids, and Hortval refuses it. It may work now and fail after a restart of SQL Server: give the instance a certificate issued by an authority.
  WARNING: the server's certificate is refused: the connection may work now, and will fail after a restart of SQL Server
Connection: OK — connected as sa — auth_scheme=SQL (not integrated: a password reached the server)
```

When the serial number is negative, the reason reads:

```
  Its certificate has a negative serial number, which X.509 forbids (RFC 5280). Hortval delivers certificates and does not accept one that breaks the standard: doing so would weaken its own checks. SQL Server 2017 generates such a certificate for itself when none is configured; give the instance a certificate issued by an authority.
```

and every encrypted connection fails, `TrustServerCertificate=true` included:

```
  WARNING: the dsn asks for encryption, and the server's certificate is refused: the connection will fail
Connection: FAILED — TLS Handshake failed: tls: failed to parse certificate from server: x509: negative serial number
```

`hortval init` gives the same reason and then asks for the `encrypt` value, with no
default. Do not answer `encrypt=disable` to get past it: the connection then works, in
clear. [Give the instance a certificate from your enterprise CA](#enterprise-ca) instead.

## Give SQL Server a certificate from your enterprise CA {#enterprise-ca}

On the SQL Server host (Windows), in an administrator session.

**1. Enroll a computer certificate.** In `certlm.msc`, **Personal** → **All Tasks** →
**Request New Certificate** → **Active Directory Enrollment Policy** → the **Computer**
template → **Enroll**. Or in PowerShell:

```powershell
Get-Certificate -Template Machine -CertStoreLocation Cert:\LocalMachine\My
```

The subject is the host's fully qualified name, taken from the directory, with the
Server Authentication usage and an RSA 2048 key. If the Computer template is not
offered, it is not published on your CA.

![Certificate Enrollment: the Computer template selected](/img/sqlserver-tls/enroll-computer-template.png)

**2. Let the SQL Server service read the private key.** Find the account the service
runs as:

```powershell
Get-CimInstance Win32_Service -Filter "Name LIKE 'MSSQL%'" | Select-Object Name, StartName
```

On the certificate, **All Tasks** → **Manage Private Keys** → **Add** that account
(`NT Service\MSSQLSERVER` for a default instance) with **Read**. The picker finds
`NT Service\…` accounts only when **Locations** is the local computer, not the domain:

![Select Users or Groups, with the local computer as the location](/img/sqlserver-tls/private-key-select-account.png)

**3. Select the certificate.** In **SQL Server Configuration Manager** → **SQL Server
Network Configuration** → **Protocols for MSSQLSERVER** → **Properties**:

- **Certificate** tab: choose the certificate enrolled in step 1.

  ![The Certificate tab, with the certificate issued to DB.lab.local](/img/sqlserver-tls/configuration-manager-certificate.png)

- **Flags** tab: **Force Encryption** as you choose; **Force Strict Encryption**: No for
  now (see step 5).
- **Advanced** tab: **Extended Protection**: Off, and **Accepted NTLM SPNs** empty.

  ![The Advanced tab: Extended Protection Off](/img/sqlserver-tls/configuration-manager-advanced.png)

**4. Restart the SQL Server service.**

**5. Optional, SQL Server 2022 and later: strict encryption.** Set **Force Strict
Encryption** to Yes and restart the service. Every client that connects with
`encrypt=true` is then refused, Hortval included: its `dsn` must say `encrypt=strict`.
Check that your other clients of this instance support strict encryption (TDS 8) first.

![The Flags tab, with Force Strict Encryption set to Yes](/img/sqlserver-tls/configuration-manager-flags.png)

**6. In Hortval's `dsn`**, the host is the name in the certificate — the fully qualified
name, `db01.corp.local`, not `db01` and not an address (see
[connect by the certificate's name](#name-mismatch)):

```yaml
database:
  driver: sqlserver
  dsn: "sqlserver://hortval@db01.corp.local:1433?database=hortval&encrypt=strict"
```

On a host that is a member of the domain, no `certificate` parameter is needed: the root
of an enterprise CA is distributed by Active Directory to the machine's trusted roots,
and Hortval verifies against them.

### When the certificate is renewed

SQL Server designates its certificate by thumbprint. A renewed certificate is a new
certificate: SQL Server keeps using the old one until it expires, and then no
verified connection succeeds. Unless the renewal keeps the same key, the new key does
not carry the Read right of step 2 either.

At each renewal, therefore: give the SQL Server account Read on the new key, select the
new certificate in Configuration Manager, and restart the service — by hand or with a
scheduled task. Automatic enrollment alone does not do it. Then run `hortval database check`.

## When the server certificate is refused {#certificate-refused}

With `encrypt=true` or `encrypt=strict`, and without `TrustServerCertificate=true`,
Hortval checks two things in the certificate SQL Server presents:

- it was issued by a CA that Hortval trusts;
- it carries the name Hortval connected to.

When either check fails, Hortval does not connect. Run `hortval database check`: the
`Connection: FAILED` line ends with the reason, and the sections below say what to do
for each one.

### `certificate is valid for DB.lab.local, not DB`: connect by the certificate's name {#name-mismatch}

Hortval compares the host written in `dsn`, after `sqlserver://`, with the names in the
certificate (its Subject Alternative Names). An instance whose certificate is issued for
its fully qualified name, reached by its short name, is refused. `hortval database check`
says which name to use:

```
Encryption: the server at DB:1433 offers: strict encryption required, certificate not verified
            the dsn asks for: strict encryption required, certificate verified
  Its certificate is issued for DB.lab.local, not for "DB": connect by that name to have it verified.
  WARNING: the dsn verifies the server's certificate, which cannot be verified from here: the connection will fail
Connection: FAILED — TLS Handshake failed: tls: failed to verify certificate: x509: certificate is valid for DB.lab.local, not DB
```

**Fix:** write in `dsn` the name the certificate carries, usually the fully qualified
name:

```yaml
database:
  driver: sqlserver
  dsn: "sqlserver://hortval@db01.corp.local:1433?database=hortval&encrypt=true"
```

Reached by its IP address, with a certificate that carries only names, the message is:

```
TLS Handshake failed: tls: failed to verify certificate: x509: cannot validate certificate for 127.0.0.1 because it doesn't contain any IP SANs
```

If Hortval must connect by an address or an alias that the certificate does not carry,
keep that host and tell Hortval which name to expect with `hostNameInCertificate`:

```yaml
database:
  driver: sqlserver
  dsn: "sqlserver://hortval@10.0.0.12:1433?database=hortval&encrypt=true&hostNameInCertificate=db01.corp.local"
```

The name given there must be in the certificate too. Otherwise the connection is refused
with that name in the message:

```
TLS Handshake failed: tls: failed to verify certificate: x509: certificate is valid for db01.lab.example, not wrong.example
```

### `certificate signed by unknown authority`: give Hortval the CA {#unknown-authority}

The CA that issued the SQL Server certificate is not among the trusted roots of the
machine Hortval runs on. A certificate from your [enterprise CA](#enterprise-ca) does not
hit this on a domain member: Active Directory puts its root among the machine's trusted
roots.

**Fix:** either add the CA's root to the trusted roots of the Hortval machine, or give
Hortval the CA certificate in a file, with `certificate`:

```yaml
database:
  driver: sqlserver
  dsn: "sqlserver://hortval@db01.corp.local:1433?database=hortval&encrypt=true&certificate=C:/ProgramData/hortval/db-ca.pem"
```

That file holds **the CA's** certificate, not the SQL Server certificate. It must be PEM:
text starting with `-----BEGIN CERTIFICATE-----`. From Windows, export the CA certificate
with the Certificate Export Wizard and choose **Base-64 encoded X.509 (.CER)**, not
**DER encoded binary X.509**, which is the wizard's default.
