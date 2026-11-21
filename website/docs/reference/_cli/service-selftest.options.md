```text
--boot-delay <duration>        simulate a boot of this duration before
                               reporting ready
--console                      drive the state machine WITHOUT a service
                               manager
--drain-budget <duration>      what we DECLARE a stop may take; the wait
                               hint is half of it
--drain-delay <duration>       simulate a drain of this duration after the
                               stop
--name <string>                service name, as registered with the SCM
--never-ready                  never report ready: stay START_PENDING
                               until something stops us
--no-milestones                wait out --boot-delay without reporting any
                               milestone
--preshutdown                  also accept SERVICE_CONTROL_PRESHUTDOWN,
                               which carries a longer budget
--service                      run under the Windows Service Control
                               Manager
--stop-after <duration>        with --console, inject a stop after this
                               delay (0 = wait for Ctrl+C)
--trace <string>               append every status handed to the SCM, and
                               every control received, to this file
```
