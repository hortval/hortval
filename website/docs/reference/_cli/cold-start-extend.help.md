```text
Usage:
  hortval cold-start extend [--confirm] [-f <config>]
      Opens a new 7-day window from now, on the plan already chosen.

      CHANGES: moves the window deadline in the database. The plan is
      untouched.

      REPEATABLE until a total of 3 weeks, counted from the day the FIRST
      ACME CLIENT REGISTERED with this server — not from the day the window
      opened. Before any client has registered there is no cap, so it can be
      re-run freely.

      Run it WITHOUT --confirm first: it then prints the deadline it would
      set, and the cap, and writes nothing.

Options:
  --confirm        Actually open a new window (without this, prints a
                   preview and exits)
  -f <config>      path to the config file (YAML); omitted, the standard
                   locations are searched
```
