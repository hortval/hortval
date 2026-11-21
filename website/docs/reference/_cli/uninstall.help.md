```text
Usage:
  hortval uninstall [-f <config>] [--install-dir <d>] [--data] [--logs]
                    [--binary] [--rights] [--log-source] [--all]
  hortval uninstall --rights --account <account>
      Undoes what hortval install put in place. Removing the services is
      Windows only; an installation that declares no service account is
      removed on any platform.

      ELEVATION IS NEEDED ONLY FOR THE SERVICES, so it depends on your
      configuration: one that declares a service account needs an elevated
      console, one that declares none has no service to delete and does not.

      CHANGES, WITH NO FLAG: stops the server — waiting as long as its
      registration allows for work in flight — then deletes the two
      services. NOTHING ELSE: no directory, no database, no certificate, no
      rights. Your data stays, and the binary stays.

      The flags below are independent, and each names what it removes. None
      is implied by another — removing the binary by default would take away
      the tool the rest of them need.

      Safe to run again: something already gone counts as done, so an
      interrupted run finishes by repeating it.

      A directory is removed when it is EMPTY once the files have gone,
      deepest first. It is never emptied recursively: a subdirectory nobody
      declared is not entered, it is reported instead. So uninstall never
      removes a directory holding something it did not put there.

      The configuration goes LAST, and only once nothing else is left:
      everything here is derived from it, so while anything remains it stays
      too. That is what makes a run that stopped halfway repeatable.

      --install-dir is for one case: the services are already gone, so
      nothing names the binary any more. The configuration has no key for
      it, which is why install takes the same flag. While a service IS
      registered its image path answers, and a --install-dir that
      contradicts it is refused.

      Without -f the installed configuration is found, and that is what this
      command acts on. The server must be serving that configuration, or
      nothing is touched: a name that matches is not proof the service is
      yours.

      The binary removed is the one the SERVICES run, read from their own
      registration — not the one you typed this with, which is often another
      copy.

      --all is every category at once but --rights, for when you mean to
      leave nothing of Hortval behind. The right to log on as a service goes
      only when --rights names it: nothing records who granted it, and other
      services may run as the same account. --all overrides no refusal — it
      only selects.

      Once --data or --all has removed the configuration, nothing names the
      account any more: the report then prints the command that takes the
      right, --rights --account <account>, which reads no configuration and
      touches nothing else.

      It is never delegated to the control service: it destroys it.

Options:
  --account <string>          with --rights alone: the account to take the
                              right to log on as a service from, without any
                              configuration — once --all has removed it
  --all                       every category at once, except --rights, which
                              is only ever asked by name
  --binary                    the installed binary and the directory it
                              lives in
  --data                      the database, the markers, the audit journal,
                              the installed configuration, and install.log
                              and version_history, which are named before
                              they go
  -f <string>                 configuration of the installation to remove;
                              without it, the installed one is found
  --install-dir <string>      where the binary lives, for when the services
                              are already gone and nothing names it any more
  --log-source                the event log source; the events already
                              written then render as raw data
  --logs                      the log files; they are not data, so nothing
                              else removes them
  --rights                    SeServiceLogonRight on the service account —
                              nothing records who granted it
```
