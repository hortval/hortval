| Code | Meaning |
|---|---|
| `0` | the report was produced — read it; a line may still say "failed", and for a least-privileged account that is often the correct answer |
| `1` | nothing to report: the configuration could not be read, or `remote` was asked and there is no other identity to ask |
| `2` | bad invocation |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
