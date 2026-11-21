| Code | Meaning |
|---|---|
| `0` | the window and its cap were reported — including that none was ever opened, which is an answer |
| `1` | nothing could be reported: the configuration could not be read, the database is unreachable, or it is older than this binary, which this verb refuses to migrate so you keep the chance to back up first |
| `2` | bad invocation: an unknown flag, or an argument this command does not take |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
