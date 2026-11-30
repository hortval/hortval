```text
serve, start       serve ACME; start is an alias
stop               stop the registered service, watching it drain
status             report what this installation IS
init               write a configuration, interactively
validate           check a configuration without starting, like nginx -t
license            licence lifecycle: install, register, refresh, …
cold-start         run time-boxed, without a licence
migrate            apply pending schema migrations
backup             create and verify a SQLite backup
audit              walk the audit log and validate its chain
node               declare this node to the installation
authority          the certificate authorities: blocked, refused, unlock
diag               report what an account can do, by doing it
install            put Hortval in place               (Windows)
uninstall          undo what install put in place     (Windows)
adcs               preflight ADCS authorities         (Windows)
database           check the database: encryption, connection
service            Windows service control surface    (Windows)
version            build metadata
```
