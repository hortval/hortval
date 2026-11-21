```text
Usage:
  hortval license force-grace [--confirm] [-f <config>]
      Buys 7 days: the server starts despite a licence problem that would
      otherwise refuse it. For a renewal in flight, or a licensing service
      you cannot reach right now.

      CHANGES: writes the window. It grants no entitlement — the limits of
      the expired licence still apply.

      IT ONLY WORKS ON A LICENCE THAT EXISTS and has run out: one whose date
      has passed.

      On a valid, revoked or damaged licence it is refused. A licence the
      licensing service has withdrawn is refused too, and this is not the
      command: pull its replacement with hortval license refresh. With NO
      licence at all, or once its grace has run out, this is not the command
      either: use hortval cold-start init --plan=<plan> instead.

      REPEATABLE up to 3 weeks in total, counted from the EXPIRY DATE. Past
      that, only a new licence lets the server start; installing one also
      closes the window.

      Run it WITHOUT --confirm first: it then prints the deadline it would
      set, and writes nothing.

Options:
  --confirm        Actually consume the force-grace window (without this,
                   prints a preview and exits)
  -f <config>      path to the config file (YAML); omitted, the standard
                   locations are searched
```
