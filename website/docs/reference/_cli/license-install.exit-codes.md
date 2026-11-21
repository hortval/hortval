| Code | Meaning |
|---|---|
| `0` | the licence is installed |
| `1` | refused, and no flag overrides it: the file could not be read, its signature does not verify, the configuration could not be read, or the database is unreachable |
| `2` | bad invocation: no path given, more than one, an unknown flag |
| `3` | refused, and --force overrides it: the licence verifies but its entitlements do not fit the running configuration. With --force the licence is persisted and the next start requires `hortval license acknowledge-degraded` |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
