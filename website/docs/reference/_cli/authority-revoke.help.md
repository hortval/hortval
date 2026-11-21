```text
Usage:
  hortval authority revoke [-f <config>] <id>
      Revokes a refused certificate on its CA, as superseded, then forgets
      it. Needs the right to revoke on the CA; an authority with
      disable-ca-revocation is refused — revoke on the CA, then use
      mark-revoked.

      CHANGES: the certificate is revoked on the CA, and removed from the
      list.

Options:
  -f <config>      path to the config file
```
