```text
Usage:
  hortval cold-start switch --plan=<free|starter|pro|enterprise>
                            [-f <config>]
      Changes the plan. The deadline does not move — this is how a wrong
      --plan given to init is corrected.

      CHANGES: the plan recorded in the database, and nothing else.

      Refused, with nothing written, when a licence is already installed,
      when no window is open, when the plan asked for is the one already in
      force, or when it does not cover this configuration.

Options:
  -f <config>          path to the config file (YAML); omitted, the standard
                       locations are searched
  --plan <string>      Cold-start plan to switch to
                       (free|starter|pro|enterprise)
```
