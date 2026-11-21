```text
Usage:
  hortval authority mark-revoked [-f <config>] <id>
      Forgets a refused certificate you revoked on the CA by other means —
      certutil on the CA, for instance. This server cannot see the CA's
      revocations, so it takes your word for it.

      CHANGES: the certificate is removed from the list. Nothing is sent to
      the CA.

Options:
  -f <config>      path to the config file
```
