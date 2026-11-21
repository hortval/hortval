```text
Usage:
  hortval node <sub-command> [options]

Sub-commands:
  join     declare that this node joins the installation
  rename   record this machine's current name

  A node declares ITSELF; a start never registers one. A working directory
  that says nothing about its installation is indistinguishable from one
  pointed at the wrong database, so the binary refuses rather than guess,
  and one of these two commands says which it was.

  hortval node <sub-command> -h   what one of them does, with its options
                                  and the exit codes it returns
  hortval node -hh                all of them, expanded
```
