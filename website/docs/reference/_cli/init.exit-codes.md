| Code | Meaning |
|---|---|
| `0` | the configuration is written, and the validator accepts it |
| `1` | nothing was written (the path is not writable, or --script was missing answers), or what was written is refused by hortval's own validator — which is a defect in the wizard. The file is left on disk and is harmless: no database, no identity, nothing created |
| `2` | malformed command: an unknown flag |
| `3` | refused, and --force overrides it: the output path already holds a file. Distinct from 1 on purpose — 1 is a path that cannot be written at all, which no flag fixes |
