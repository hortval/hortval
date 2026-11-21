| Code | Meaning |
|---|---|
| `0` | this node is declared — or it already was, which changes nothing |
| `1` | refused: an unreadable configuration, an unreachable database, a database older than this binary, or an account that is not the one the service will run as |
| `2` | bad invocation: an unknown flag, or an argument this command does not take |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
