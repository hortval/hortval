| Code | Meaning |
|---|---|
| `0` | the keys were listed — including none at all, which is an answer: nothing has been written yet |
| `1` | nothing could be listed: an unreadable configuration, an unreachable database, or a database older than this binary, which this verb refuses to migrate so you keep the chance to back up first |
| `2` | bad invocation: an unknown flag, or an argument this command does not take |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
