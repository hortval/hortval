```text
Usage:
  hortval service cancel [-f <config>] [--name <n>] [--force]
      Stops a command that was handed to the control service and is still
      running.

      CHANGES: stops that service, which ends the command. Whatever the
      command had already done stays done.

      It names the command being interrupted when it can read the working
      directory; when it cannot, it still interrupts and says less. Nothing
      to interrupt is not an error.

      A MIGRATE NEEDS --force. Interrupting one leaves the schema
      half-applied, and no later version can repair it; the other commands
      simply did not happen, and running them again is enough.

Options:
  -f <string>          configuration to read the service name and the
                       workdir from
  --force              cancel even a command whose interruption leaves
                       something behind
  --name <string>      control service to act on; without it,
                       service.ctrl-name from the configuration
```
