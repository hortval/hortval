```text
Usage:
  hortval backup <sub-command> [options]

Sub-commands:
  create   check the SQLite database, then take a snapshot of it
  verify   check a backup file, with no installation needed

  SQLite only. PostgreSQL and SQL Server are out of scope here — their own
  tooling owns the snapshot, and administration/backup says what to run.

  And verify reads NO configuration: it takes --input, so a backup can be
  checked on a machine that has no installation.

  hortval backup <sub-command> -h   what one of them does, with its options
                                    and the exit codes it returns
  hortval backup -hh                all of them, expanded
```
