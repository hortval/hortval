```text
Usage:
  hortval authority <sub-command> [options]

Sub-commands:
  list           show each authority, what its configuration says, and
                 whether it is blocked
  show           show a refused certificate
  unlock         let a blocked authority take requests again
  issue          ask the authority for a test certificate, and check it
  revoke         revoke a refused certificate on the CA, and forget it
  mark-revoked   forget a refused certificate you revoked on the CA yourself

  Every certificate an authority returns is checked before it is delivered.
  One that fails the check is never delivered: the order fails, the
  certificate is revoked at the CA when it can be, and the authority is
  BLOCKED — it takes no request until it is unlocked.

  hortval authority <sub-command> -h   what one of them does, with its
                                       options
                                       and the exit codes it returns
  hortval authority -hh                all of them, expanded
```
