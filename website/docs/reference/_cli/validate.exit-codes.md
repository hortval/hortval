| Code | Meaning |
|---|---|
| `0` | the configuration is valid |
| `1` | the verdict is no: it could not be found, could not be read, or a rule refuses it. This is what this command exists to answer, so it is not 2 — a script must be able to tell "fix your configuration" from "fix your command line" |
| `2` | bad invocation: an unknown flag, or an argument this command does not take |
