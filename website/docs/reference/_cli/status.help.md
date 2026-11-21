```text
Usage:
  hortval status [-f <config>]
      Report what this installation is: BOTH services, registered or not,
      running or not, under which account, which command, how it starts,
      what the service manager will do after a failure, and the
      installation's own number — the one the licence portal asks for.

      CHANGES NOTHING. Safe to run at any time, as often as you like.

      It still answers on a machine where the server refuses to start: the
      services, the registration and the installation number are read from
      Windows and from disk, with no database involved. The database half is
      separate, and its failure never costs you the rest.

      READING THE CONTROL SERVICE LINE: its being STOPPED is normal — it
      runs one command and stops again. What matters is whether it is
      REGISTERED at all, because every command that changes something goes
      through it.

      IN TWO HALVES, the way diag is. What this machine can answer — the
      services, the registration, the number — it answers itself, so it
      still replies where serve refuses to start. What needs the database —
      the schema, the licence, the cold-start window — is one gesture:
      delegated to the control service when a service account is declared,
      run here when there is none.

      The database half never fails the command: losing the services half
      because a database is unreachable would be the worse trade. And it
      reads the migration ledger before anything else, so it can say that a
      database is older than this binary instead of answering with the
      previous schema's contents.

      Reading it needs no elevation: service.operators and service.admins
      are granted what it asks for.

      It is not hortval diag, which reports what an account can DO by doing
      it, nor hortval cold-start status, which reports a licence window.
      This one reports a state.

      With no service account declared it still answers, and says so:
      nothing is registered, and whether a console-run server is alive is
      not something this command sees — but the installation and its
      database are described all the same.

Options:
  -f <config>      path to the config file (YAML); omitted, the standard
                   locations are searched
```
