| Code | Meaning |
|---|---|
| `0` | the authority issued a certificate, and it passes the check |
| `1` | the question could not be asked: no authority of that name, no name to certify, an unreadable configuration, an unreachable database or CA |
| `2` | bad invocation: no authority name, more than one, or an unknown flag |
| `6` | the authority does not issue a certificate this server delivers: the check refused it, the CA refused the request, or the CA holds it pending |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
