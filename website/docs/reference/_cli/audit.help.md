```text
Usage:
  hortval audit <sub-command> [options]

Sub-commands:
  verify         walk the trail and check every line's signature
  keys           list this installation's audit signing keys and their
                 fingerprints
  rotate-key     record the successor to the signing key
  revoke-key     disown a signing key that may be compromised
  list-servers   list the nodes registered in this installation

  hortval audit <sub-command> -h   what one of them does, with its options
                                   and the exit codes it returns
  hortval audit -hh                all of them, expanded
```
