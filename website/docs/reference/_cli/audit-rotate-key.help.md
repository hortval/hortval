```text
Usage:
  hortval audit rotate-key [-f <config>]
      Records the key the audit trail will be signed with next. It signs
      nothing until the server takes it into use.

      ROUTINE, and meant to be done on a schedule — monthly. The lines the
      previous key signed stay valid: changing the key says it signs nothing
      more, never that its history is in doubt.

      The new fingerprint is printed, and it is the one thing that has to
      reach whoever checks the trail. The previous key vouches for the new
      one when the change takes effect, so an older fingerprint still
      reaches it.

      A running server takes it within a minute and opens a fresh segment
      under it; a stopped one takes it at its next start. Nothing has to be
      restarted.

      One at a time: this is refused while a successor is still waiting to
      be taken into use.

Options:
  -f <config>      path to the config file (YAML); omitted, the standard
                   locations are searched
```
