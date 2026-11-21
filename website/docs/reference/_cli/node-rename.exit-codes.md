| Code | Meaning |
|---|---|
| `0` | the recorded name now matches this machine — or it already did |
| `1` | refused: an unreadable configuration, an unreachable database, a database older than this binary, or no server recorded for this node to rename |
| `2` | bad invocation: an unknown flag, or an argument this command does not take |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
