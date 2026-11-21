```text
Usage:
  hortval node rename [-f <config>]
      Records this machine's current name. Needed after a rename, a VM
      migration, or a move to another domain — anything that changes the
      name the machine answers with. Until then, starting is refused.

      CHANGES: the recorded name, in the database FIRST and then in the
      working directory marker. Nothing else. If it stops between the two,
      run it again — the run that follows writes whichever side is still
      behind.

      AFTERWARDS: serve starts. Repeatable; a run that finds the right name
      already recorded has nothing to do.

Options:
  -f <config>      path to the config file
```
