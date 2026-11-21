| Code | Meaning |
|---|---|
| `0` | the certificate is no longer listed |
| `1` | refused: no refused certificate with that id, an unreadable configuration, an unreachable database, or a database older than this binary |
| `2` | bad invocation: no id, more than one, or an unknown flag |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
