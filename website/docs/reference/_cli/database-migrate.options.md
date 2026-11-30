```text
--confirm        Says you have a backup. Required ONLY when a pending
                 change is one a restart may not apply on its own; the
                 command tells you when, and refuses with exit 3 until you
                 pass it. The others apply without it
-f <config>      path to the config file (YAML); omitted, the standard
                 locations are searched
-o <string>      Write the SQL to this file instead of stdout (UTF-8,
                 refuses to overwrite)
--sql            Writes the SQL to stdout and applies nothing — for
                 reading what a run would do, or for handing it to a DBA.
                 Implied when the configuration forbids this binary from
                 emitting DDL. Apply the WHOLE file: it carries the ledger
                 rows as well as the schema
```
