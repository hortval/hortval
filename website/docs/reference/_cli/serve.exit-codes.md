| Code | Meaning |
|---|---|
| `0` | when not running as a service, it served and stopped cleanly. A start of the installed service answers 0 once the service is running |
| `1` | it refused, or it failed. Nothing registered under that name is here too: there was no service to start, and hortval install is what finishes that installation |
| `2` | bad invocation |
| `4` | when not running as a service, it stopped before it ever served: a stop arrived while it was starting. Starting it again finishes. A start of the installed service answers 1 instead |
| `69` | the command did not run: the service never started, never reported, or the manager refused the start |
| `70` | nothing was attempted: it was already running. A start on a running service is refused, the same answer sc.exe start gives |
| `71` | stopped watching before it said how it went |
| `72` | this binary is not the one the service runs, so nothing was handed over. Retrying will not help: run the binary the service runs, or put this one in its place: hortval uninstall -f &lt;config&gt; --binary, then hortval install -f &lt;config&gt; (Windows) |
