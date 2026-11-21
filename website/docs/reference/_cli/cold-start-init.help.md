```text
Usage:
  hortval cold-start init --plan=<free|starter|pro|enterprise> [-f <config>]
      Lets the server run for 7 days with no licence, under the chosen
      plan's limits.

      CHANGES: writes the window and the plan into the database. Nothing
      else, and no certificate is touched.

      AFTERWARDS: hortval cold-start status shows the deadline, and serve
      starts.

      Refused, with nothing written, when a licence is already installed,
      when a window is already open, or when the plan does not cover this
      configuration — a database driver it excludes, or more authorities
      than it allows.

Options:
  -f <config>          path to the config file (YAML); omitted, the standard
                       locations are searched
  --plan <string>      Cold-start plan (free|starter|pro|enterprise)
```
