```text
Usage:
  hortval service selftest [--service] [--name <n>]
                           [--console --trace <file>] [delays…]
      Checks that this machine lets a Windows service start, stop and drain
      correctly — and nothing else: it opens no database, reads no licence,
      writes no audit log. Use it when a service start fails and you need to
      know whether the fault is Hortval or the machine.

      CHANGES: nothing by itself. Run without --service it only PRINTS the
      sc.exe line that would create a throwaway service; you run that line,
      and you remove that service afterwards.

      The DELAYS are what make a run discriminating, and that is the whole
      point of this verb. A boot of a second and a half succeeds whether or
      not the checkpoint code works; only a boot longer than the wait hint
      tells the two apart. Same for the drain:

        --boot-delay 45s survives only if the checkpoint advances

        --drain-delay 45s survives only if StopPending keeps reporting

        --drain-delay 90s exceeds twice the budget: the manager SHOULD
      conclude

        --never-ready never reports ready: THE negative, where the
      documentation lets a manager assume an error

      Two results worth knowing before you rely on either: a frozen
      checkpoint is tolerated for 45 s and the service still reaches
      RUNNING, while WITHOUT --preshutdown a 45 s drain is killed in under 5
      s at reboot — and Windows logs nothing about it.

      --console drives the state machine with no service manager, so the
      mechanics — two phases, milestones, checkpoint, drain re-reporting,
      exit code, trace — can be exercised on ANY platform. It does NOT stand
      in for a real run: what the service manager itself does is only
      exercised under Windows.

      What the trace records — when it was told to start, each milestone,
      when it reported RUNNING, what it received at stop, when the drain
      ended — is the inside view an external driver is correlated against.
      Written at the call site and synced per line, so it survives a
      termination.

Options:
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
