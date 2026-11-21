| Code | Meaning |
|---|---|
| `0` | installed, and the environment answered for it |
| `1` | refused before acting — nothing was touched: the configuration is INVALID, or the -o path already exists |
| `2` | bad invocation — nothing is touched |
| `3` | refused, and --ignore-dacl-check overrides it: a configured directory looks unwritable by the service account. What the steps before it posed stays |
| `4` | a step acted and a later one stopped: what is in place STAYS, and re-running finishes it. The console lists what was done before the stop |
| `5` | installed, and the ENVIRONMENT refuses: an enrollment right on the template, an unreachable database, a firewall. The boot is deliberately NOT armed; fix what is reported and run install again |
