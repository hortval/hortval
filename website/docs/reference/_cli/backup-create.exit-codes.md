| Code | Meaning |
|---|---|
| `0` | the backup was produced, and its integrity check passed |
| `1` | nothing was produced: the configuration could not be read, the destination could not be written, or the check failed and --allow-incomplete was not given |
| `2` | bad invocation: no --output, an unknown --check, an unknown flag, or an argument this command does not take |
| `7` | produced, and suspect: the integrity check failed and --allow-incomplete said to continue anyway. The file exists and may still be the best available — it must not be treated as a clean backup, nor as none |
| `69` | the command did not run: this installation delegates to a control service, and handing the command over failed (Windows) |
| `72` | this binary is not the one the control service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
