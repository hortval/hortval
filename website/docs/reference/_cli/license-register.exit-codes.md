| Code | Meaning |
|---|---|
| `0` | registered, and the licence the portal issued is stored |
| `1` | refused: the key was rejected, the portal could not be reached, the configuration could not be read, or the database is unreachable |
| `2` | bad invocation: no --env, an --env the product does not know, no key given, or an unknown flag |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
