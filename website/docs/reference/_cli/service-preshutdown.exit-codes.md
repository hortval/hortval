| Code | Meaning |
|---|---|
| `0` | the timeout was read, and written when --timeout or --set asked for it |
| `1` | refused: the service could not be opened, or the value could not be read back — Windows accepting a write is not proof it applied it |
| `2` | bad invocation: an unknown flag, --timeout and --set together, or an argument this command does not take |
