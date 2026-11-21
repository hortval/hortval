```text
Usage:
  hortval authority issue [-f <config>] <authority>
      Asks the authority for a certificate, as a client would, under the
      service account, and checks what comes back as it checks a client's.
      It answers "does this CA issue a certificate this server delivers,
      now?" — the question no reading of the template answers.

      The name certified is the authority's
      issued-certificate.emit-test-name, or hortval-emit-test.<host of
      server.url>. The key is made in memory and never written, so nobody
      can use the certificate.

      CHANGES: a request in the CA's database. A certificate that passes is
      revoked at the CA (cessation of operation) unless the authority has
      disable-ca-revocation, and reactivates a blocked authority. One that
      fails the check is revoked and blocks the authority, as a client's
      would. A blocked authority is asked all the same.

Options:
  -f <config>      path to the config file
```
