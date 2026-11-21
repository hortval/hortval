```text
Usage:
  hortval node join [-f <config>]
      Attaches this machine to the installation its database already holds.
      Needed once, before the first start on a second machine.

      CHANGES: writes a marker file in the working directory, and adds one
      row naming this machine. No table is created and no existing row is
      modified.

      RUN IT AS THE ACCOUNT THE SERVICE WILL USE: the account is recorded,
      and a later start under a different one is refused.

      AFTERWARDS: hortval status names this machine, and serve starts. Run
      it twice and the second run has nothing to do.

Options:
  -f <config>      path to the config file
```
