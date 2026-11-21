| Code | Meaning |
|---|---|
| `0` | the plan is changed, and the window expiry is untouched |
| `1` | refused: no window was ever opened, the configuration does not fit the new plan, the plan is already the one asked for, or the database is unreachable |
| `2` | bad invocation: no --plan, a plan the product does not know, or an unknown flag |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
