| Code | Meaning |
|---|---|
| `0` | the window is open |
| `1` | refused: a licence is already installed, the configuration does not fit the plan, the configuration could not be read, or the database is unreachable |
| `2` | bad invocation: no --plan, a plan the product does not know, or an unknown flag |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
