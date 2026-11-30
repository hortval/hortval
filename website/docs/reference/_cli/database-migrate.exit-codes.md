| Code | Meaning |
|---|---|
| `0` | applied, or nothing to do |
| `1` | refused before anything was applied — the schema is untouched |
| `2` | bad invocation |
| `3` | refused: a breaking change is pending and --confirm was not given |
| `4` | stopped partway — what was applied stays, fix the cause and run it again |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
