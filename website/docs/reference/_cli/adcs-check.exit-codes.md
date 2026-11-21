| Code | Meaning |
|---|---|
| `0` | every executed check passed — including a run where every authority was skipped, which verifies nothing and says so in its output |
| `1` | at least one check failed: the CA unreachable, the template not published, a template that can issue nothing, a key the template refuses, or a template that does not let this account enroll (denied, or granted to nobody it holds). An undetermined check ([??]) is NOT a failure — nothing was established, so no verdict is owed. Also returned when the configuration could not be found or read, and when a service account is declared but no control service was ever registered — both are failures before anything was checked |
| `2` | bad invocation: an unknown flag, an argument this command does not take, or --issue with --operator |
| `3` | refused before anything was checked: service.adcs-preflight is "never", so certutil.exe is not spawned. --force overrides it for this one run. Distinct from 1 on purpose: 1 is a refusal nothing overrides, and a script reading 3 knows there is a flag |
| `6` | with --issue: every check passed, and an authority does not issue a certificate this server delivers — the check refused it, the CA refused the request, or the CA holds it pending |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
