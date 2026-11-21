| Code | Meaning |
|---|---|
| `0` | the CA revoked the certificate, and it is no longer listed |
| `1` | refused or failed: no refused certificate with that id, its authority no longer configured or not revoking through its CA, the CA did not revoke it, an unreadable configuration, or an unreachable database |
| `2` | bad invocation: no id, more than one, or an unknown flag |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
