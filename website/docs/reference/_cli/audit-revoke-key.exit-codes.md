| Code | Meaning |
|---|---|
| `0` | the key was disowned |
| `1` | nothing was disowned: an unreadable configuration, an unreachable database, an unknown fingerprint, or a key already disowned |
| `2` | bad invocation: an unknown flag, or no fingerprint |
| `3` | refused without --confirm, because disowning a key cannot be undone |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
