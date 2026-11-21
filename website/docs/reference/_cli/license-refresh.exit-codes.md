| Code | Meaning |
|---|---|
| `0` | refreshed — including a 204 from the portal, which means nothing had changed |
| `1` | refused, and no flag overrides it: the portal could not be reached, what it returned does not verify, or the database is unreachable |
| `2` | bad invocation: an unknown flag, or an argument this command does not take |
| `3` | refused, and --force overrides it: the licence the portal returned verifies but its entitlements do not fit the running configuration |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
