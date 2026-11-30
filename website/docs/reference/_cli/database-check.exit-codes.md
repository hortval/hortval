| Code | Meaning |
|---|---|
| `0` | the connection was established — or, for sqlite, there is no file yet to open. A warning about the encryption does not change this code |
| `1` | the connection failed, or this account cannot create a table where it connects, or the configuration could not be found or read, or a service account is declared and no control service was ever registered |
| `2` | bad invocation |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
