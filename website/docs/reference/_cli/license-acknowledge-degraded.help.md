```text
Usage:
  hortval license acknowledge-degraded [-f <config>]
      Records that you accept running with a configuration the licence does
      not fully cover — too many authorities, a database the plan excludes.
      Without it, the server refuses to start in that state.

      CHANGES: writes the acknowledgement. Nothing else, and it grants no
      entitlement: the limits still apply, the server is simply allowed to
      start.

      IT STOPS APPLYING BY ITSELF as soon as the licence or the
      configuration changes, so a start can refuse again later for a new
      reason. Refused when the configuration conforms — there is then
      nothing to accept — and when no licence is installed.

Options:
  -f <config>      path to the config file (YAML); omitted, the standard
                   locations are searched
```
