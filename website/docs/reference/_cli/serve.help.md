```text
Usage:
  hortval serve [-f <config>] [--trace <file>] [--retry-on-failure]
  hortval start [...]
      Serves ACME: this is the command that runs the product.

      `start` is an alias of `serve`.

      WHAT IT DOES DEPENDS ON THE MACHINE. On Windows, when your
      configuration declares a service account, this STARTS THE REGISTERED
      SERVICE and shows you its boot until it is running; Ctrl+C asks
      whether to stop the service.
      With no service account declared, it serves in THIS console, under the
      account that typed it, and stops when you do.

      CHANGES: applies the migrations an older binary could still run
      against, and writes its own log and audit entries. It creates no
      directory and no service — `hortval install` does that.

      The boot mode comes from the database alone — a licence, a cold-start
      window, or a refusal — so two runs of the same installation behave the
      same without the operator remembering a flag. There is no --grace and
      no --cold-start-plan; see `hortval cold-start` and `hortval license`.

      --trace writes down every status handed to the service manager and
      every control received. An observer, never a mode: the code path is
      the same with it and without it.

      --retry-on-failure lets Windows bring this installation back when its
      boot refuses. Absent, a piloted start that refused stays stopped, so
      the console's last word is not contradicted a minute later.

Options:
  -f <config>             path to the config file (YAML); omitted, the
                          standard locations are searched
  --retry-on-failure      let Windows restart this installation when its
                          boot refuses, instead of leaving it stopped
  --trace <string>        append every status handed to the service manager,
                          and every control received, to this file
```
