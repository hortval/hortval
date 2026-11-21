```text
Usage:
  hortval migrate [-f <config>] [--confirm] [--sql [-o <file>]]
      Applies the schema changes this version needs and the database does
      not have yet.

      CHANGES: the database schema — and your DATA, when a pending change
      transforms or removes it. Before applying anything it LISTS what is
      pending and marks the breaking ones, so you can read that list and
      stop there if you did not expect it.

      BACK UP FIRST. There is no going back: an applied change cannot be
      undone, and on SQLite the backup is `hortval backup create`.

      EVERY CHANGE IS ALL-OR-NOTHING. One that fails leaves no trace of
      itself — not a half-created table, not a half-transformed row. So a
      run that stops partway has applied some of the changes and none of the
      rest, with nothing in between, and running it again carries on where
      it stopped.

      WHAT STOPPING CAN COST YOU IS THE WAY BACK, and only for one kind of
      change. Most of them leave it open: the release you came from still
      opens the database, so returning to it stays possible. A change that
      release cannot read closes that door for good — and then only the
      backup reopens it. That is what the backup is for, and why it is taken
      BEFORE.

      `serve` applies, on its own at restart, only changes that undo
      themselves by being left alone — a new table, a new column with a
      default. Anything else — a DROP, a new constraint, a type change, a
      rewrite of existing rows — waits for this command, so a restart can
      never apply it as a side effect.

      THAT IS A DIFFERENT QUESTION from the one above. Whether a restart may
      apply a change, and whether the release you came from could still read
      the result, are two properties: a rewrite of existing rows waits for
      this command, yet an older release reads the result perfectly well.

      --confirm   Says you have a backup. Required ONLY when a pending
      change
                  is one a restart may not apply on its own; the command
                  tells you when, and refuses with exit 3 until you pass it.
                  The others apply without it.

      --sql       Writes the SQL to stdout and applies nothing — for reading
                  what a run would do, or for handing it to a DBA. Implied
                  when the configuration forbids this binary from emitting
                  DDL. Apply the WHOLE file: it carries the ledger rows as
                  well as the schema.

Options:
  --confirm        Acknowledge that a backup exists (required only for a
                   breaking change)
  -f <config>      path to the config file (YAML); omitted, the standard
                   locations are searched
  -o <string>      Write the SQL to this file instead of stdout (UTF-8,
                   refuses to overwrite)
  --sql            Write the SQL to stdout instead of applying it (implied
                   by database.noddl)
```
