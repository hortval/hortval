```text
Usage:
  hortval validate [-f <config>] [--no-disk]
      Load a configuration and validate it statically, the way
      `nginx -t` does. No side effect: no database, no network, no
      listener, nothing written.

      WHAT IT CATCHES: everything serve checks before it starts — a missing
      key, a value out of range, an authority no policy names. A
      configuration this accepts will not be refused by serve for any of
      those.

      WHAT IT CANNOT CATCH: anything that depends on the machine — a port
      already taken, a database that will not answer, a CA that refuses.
      Those appear only when serve runs.

      CHANGES NOTHING. Repeatable, and safe on a running installation.

      It looks at the files and directories your configuration names. One it
      is not ALLOWED to look at is a warning, not a refusal: this command
      runs as you and the server runs as the service account, so it can only
      answer "can I see this?". For what the service account can do, run
      `hortval diag`. --no-disk skips the file checks entirely.

Options:
  -f <config>      path to the config file (YAML); omitted, the standard
                   locations are searched
  --no-disk        Validate the configuration alone: skip every filesystem
                   check (for CI, or a review on a machine that will not run
                   the server)
```
