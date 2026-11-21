```text
Usage:
  hortval license refresh [-f <config>] [--force]
      Asks the licensing service for an up-to-date licence now, instead of
      waiting for the automatic check.

      NEEDS OUTBOUND HTTPS. CHANGES: stores the licence returned, if it
      differs from the one held. When nothing has changed, nothing is
      written and the command still succeeds.

      A licence that no longer covers this configuration is NOT stored, and
      the message says what does not fit; --force stores it anyway.
      Repeatable.

Options:
  -f <config>      path to the config file (YAML); omitted, the standard
                   locations are searched
  --force          Persist the renewed license even if its entitlements
                   don't match the running config
```
