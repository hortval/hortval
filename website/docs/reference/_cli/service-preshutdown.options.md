```text
-f <string>               configuration to read the service name and the
                          drain budget from
--name <string>           service to act on; without it, service.name from
                          the configuration
--set                     set the timeout the configuration asks for: the
                          longer of server.shutdown-timeout and
                          workers.drain-timeout, plus a margin
--timeout <duration>      set this exact timeout
```
