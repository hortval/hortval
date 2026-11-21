```text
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
