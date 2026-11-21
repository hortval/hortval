[Documentation](https://docs.hortval.com) · [Upgrading](https://docs.hortval.com/upgrading) · [Verify this download](https://docs.hortval.com/security/verifying-binaries)

### What Hortval does

- **ACME for the AD CS you already run.** certbot, acme.sh, lego, win-acme, cert-manager…
  get their certificates from your own CA (RFC 8555), with nothing to install on it.
- **Renewal without a calendar.** Clients that support ARI (RFC 9773) are told when to
  renew — at once after a revocation.
- Validates every request and the control of every name (`http-01`, `dns-01`,
  `tls-alpn-01`), then checks the certificate the CA returns before delivering it.
- Holds no CA key; runs as a Windows service, on SQLite, PostgreSQL or SQL Server.
- Every account, order and issuance in an audit trail signed line by line.

### Built with security in mind

- **Hardened against AD CS attacks.** The request your CA receives carries validated DNS
  names only — no UPN, `otherName`, e-mail or arbitrary subject — and the template is
  never the client's choice.
- **Little to attack.** One binary, one listening port, nine third-party modules, each
  upgrade reviewed from its source diff.
- **Least privilege.** Its own service account (gMSA recommended), separate operator,
  administrator and auditor roles.
- **Stays on your network.** The only outbound connection is the licence check, and
  offline mode removes it.
- **Verifiable.** Signed with Authenticode by SAFE PIC TECHNOLOGIES; `SHA256SUMS`, a
  CycloneDX SBOM per binary and the third-party notices are attached below.

---
