```text
Usage:
  hortval audit revoke-key <fingerprint> --confirm [-f <config>]
      Disowns a key: it signs nothing more, AND the lines it already signed
      become lines whose author cannot be established.

      CANNOT BE UNDONE, which is why --confirm is required. This is for a
      key you believe left your hands — a stolen machine, an exported
      private half. Use rotate-key for the ordinary scheduled change.

      No date or line number is asked for, and none is recorded. A key in
      someone else's hands means a signature by it no longer says who wrote
      the line, so there is no point up to which it can honestly be called
      trusted. `hortval audit verify` reports which lines it signed, and
      that their author is unknown.

      The trail is never re-signed and nothing is removed. If you know when
      the key left your hands, read the range that verify reports and draw
      your own line.

      When the disowned key was the one in use, a new one takes its place in
      the same step. That new key is deliberately NOT vouched for by the
      disowned one — whoever holds a disowned key must not be able to vouch
      for its successor — so its fingerprint has to be handed over on its
      own.

Options:
  --confirm        acknowledge that the lines this key signed can no longer
                   be attributed
  -f <config>      path to the config file (YAML); omitted, the standard
                   locations are searched
```
