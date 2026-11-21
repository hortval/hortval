```text
Usage:
  hortval license install [-f <config>] [--force] <path-to-lic>
      Loads a licence file you were given into the database.

      CHANGES: stores the licence. The previous one is replaced, and any
      cold-start or force-grace window still open is cleared.

      It checks first that the licence covers this configuration. If it does
      not, nothing is written and the message says what does not fit;
      --force stores it anyway, and the next start then needs hortval
      license acknowledge-degraded.

      AFTERWARDS: hortval status shows the plan and the expiry date.
      Repeatable — loading the same file twice is harmless.

Options:
  -f <config>      path to the config file (YAML); omitted, the standard
                   locations are searched
  --force          Install even if the license's entitlements don't match
                   the running config (boot will require
                   acknowledge-degraded)
```
