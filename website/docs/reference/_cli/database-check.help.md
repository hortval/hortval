```text
Usage:
  hortval database check [-f <config>]
      Asks the database server which encryption it offers — without signing
      in — and compares it with what database.dsn asks for: a dsn that will
      fail, or that is weaker than the server allows, is named. Then
      connects for real, with the password, and says who it connected as.
      Then creates a table, writes a row and reads it back, the way a schema
      upgrade would — unless database.noddl is set, where your DBA creates
      the tables and nothing is tried.

      LEAVES NOTHING: that table is created inside a transaction that is
      always rolled back. Repeatable — run it again after changing the
      server's certificate or the dsn.

      IT ANSWERS FOR THE SERVICE ACCOUNT, not for you, when the
      configuration declares one: that account is the one that will connect,
      and the only one besides its administrators that can read
      database-password.yml.

Options:
  -f <string>      path to config.yml (optional; standard locations searched
                   when omitted — not the working directory)
```
