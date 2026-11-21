```text
Usage:
  hortval backup create [-f <config>] --output <path>
                        [--check none|quick|full] [--allow-incomplete]
      Checks the live database (--check), then writes a consistent copy of
      it to a new file. The copy itself is not checked here: hortval backup
      verify does that.

      CHANGES: creates the file named by --output, owned by the account that
      typed the command — also when the command is handed to the control
      service, since this console then writes the file. The live database is
      only read, and the server can keep running.

      --output MUST NAME A PATH THAT DOES NOT EXIST. An existing file is
      never overwritten, so re-running needs a new name — or delete the
      previous file first.

      AFTERWARDS: hortval backup verify --input <path> checks it again, on
      this machine or another.

Options:
  --allow-incomplete      Produce backup despite a failed integrity check
  --check <string>        Integrity check level: none, quick, full
  -f <config>             path to the config file (YAML); omitted, the
                          standard locations are searched
  --output <string>       Output path for the backup file
```
