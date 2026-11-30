| Code | Meaning |
|---|---|
| `0` | the command the control service was running is interrupted — or there was none, which is an answer |
| `1` | refused: nothing is registered under that name, the configuration could not be read, or stopping it failed |
| `2` | bad invocation: an unknown flag, or an argument this command does not take |
| `3` | refused, and --force overrides it: the command running is a database migrate, and interrupting one leaves a half-applied schema behind |
