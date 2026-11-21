| Code | Meaning |
|---|---|
| `0` | the window is open |
| `1` | refused: no eligible problem is present (the licence is valid, revoked or tampered with), the three-week cap is reached, or the database is unreachable |
| `2` | bad invocation: an unknown flag, or an argument this command does not take |
| `3` | without --confirm: the preview was printed and nothing was written; --confirm consumes the window |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
