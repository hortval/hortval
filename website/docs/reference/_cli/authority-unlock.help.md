```text
Usage:
  hortval authority unlock [-f <config>] <authority>
      Lets a blocked authority take requests again, without issuing
      anything. Do it once the template is fixed. If the check itself is
      what is wrong, its skip key on the authority lifts the block without
      this command. The next certificate it returns is checked like any
      other.

      CHANGES: the authority's state. Its refused certificates stay listed
      until they are revoked.

      AFTERWARDS: hortval authority list shows it active. Run it on an
      authority that is not blocked and nothing changes.

Options:
  -f <config>      path to the config file
```
