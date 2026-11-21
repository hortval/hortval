```text
Usage:
  hortval audit keys [-f <config>]
      Lists the keys the audit trail is signed with: the fingerprint of
      each, when it was created, and whether it still signs.

      CHANGES NOTHING. Safe to run at any time.

      The fingerprint is what you hand to whoever checks the trail, and it
      is the only part of this that has to reach them another way — they
      pass it to `audit verify -trust`. The newest one is enough: a key
      endorses the one that replaces it.

      A key listed as disowned no longer signs, and the lines it signed
      before that stay valid. Lines signed with it AFTER are reported.

Options:
  -f <config>      path to the config file (YAML); omitted, the standard
                   locations are searched
```
