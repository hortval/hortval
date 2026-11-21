```text
Usage:
  hortval service preshutdown [-f <config>] [--name <n>]
                              [--set | --timeout <d>]
      Reports how long a machine shutdown gives this service to finish its
      work, and with --set or --timeout changes it.

      hortval install SETS THIS ALREADY, from the server.shutdown-timeout
      and workers.drain-timeout your configuration had at the time. You need
      this command in two cases: to READ the delay — no documentation states
      what a given machine defaults to — and to realign it after CHANGING
      either of them, because the delay lives in the service's registration
      and editing the file alone does not move it.

      Nothing else moves it either: neither the time the service declares it
      needs, nor any machine-wide setting.

      CHANGES: nothing without --set or --timeout. With one of them, the
      stored delay for that service. The value is read back after writing,
      because Windows accepting the write is not proof it applied it.
      Repeatable.

      --set computes what your configuration needs: the longer of
      server.shutdown-timeout and workers.drain-timeout (plus a few seconds
      of grace), then a margin for the final flush. --timeout takes an exact
      value. The two together are refused. Without --name, the service is
      the one your configuration names. Elevation is needed to write, not to
      read.

Options:
  -f <string>               configuration to read the service name and the
                            drain budget from
  --name <string>           service to act on; without it, service.name from
                            the configuration
  --set                     set the timeout the configuration asks for: the
                            longer of server.shutdown-timeout and
                            workers.drain-timeout, plus a margin
  --timeout <duration>      set this exact timeout
```
