```text
Usage:
  hortval stop [-f <config>]
      Stop the service this installation registered, and watch it drain
      until it is down. Windows only — and only for an installation that
      declares a service account.

      CHANGES: stops that one service. Nothing is removed, nothing is
      written, and the next start needs no repair. Run on an installation
      already down, it is not an error and says so.

      WHICH SERVICE: the one your configuration names. There is no --name
      here, so a mistyped name cannot stop a neighbouring installation.
      Without -f the installed configuration is used, exactly as serve does.

      It needs SERVICE_STOP, which the installer grants to the groups named
      by service.operators and service.admins — the same grant that lets
      their members start it. No elevation is needed for a member; an
      administrator who is not one needs an elevated console.

      Watching is NOT bounded. A drain already has a watchdog — the service
      manager, whose checkpoints are what conclude on a service that stops
      advancing — so a deadline here would be an opinion contradicting it.
      Ctrl+C stops the watching and never the drain: the stop stands, and
      this command says so rather than claim a verdict.

      With NO service account declared there is no service, and this
      refuses: hortval serve runs in your own console and Ctrl+C there stops
      it, through the same drain a service stop uses. Stopping that process
      from another console is deliberately not offered — on Windows it would
      take a named event, and a kill would lose the drain this verb exists
      to preserve.

Options:
  -f <config>      path to the config file (YAML); omitted, the standard
                   locations are searched
```
