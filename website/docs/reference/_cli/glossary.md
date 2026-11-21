```text

the resident           the service that serves ACME, running all the time.
                       It is the one that answers certificate requests.
the control service    a second service, which exists to run ONE
                       administrative command under the service account
                       and then stop. Being stopped is its normal state.
                       Every command that changes something goes through
                       it, so an installation where it is not registered
                       cannot be administered.
the service account    the Windows account both services run as, named in
                       your configuration. It is the identity your CA
                       grants a certificate template to — not the account
                       you type from, which is why several commands answer
                       for it rather than for you.
the working directory  what belongs to this machine lives here: the audit
                       log, the marker below, and on SQLite the database.
                       The service account must be able to write it.
a zone                 a directory Hortval creates and whose rights it
                       sets, so the service account can write what it must
                       and cannot write what it must not.
a corridor             a directory BETWEEN two zones, which no
                       configuration key names — it exists only because a
                       zone was configured deep under another. It gets its
                       rights when it is created, and no step repairs it
                       afterwards.
the marker             a small file in the working directory saying which
                       installation this machine belongs to and what it
                       calls itself. It is what makes a copied working
                       directory detectable, instead of silently serving
                       someone else's installation.
a window               a time-boxed permission to run without a valid
                       licence — cold-start before you have one, force-
                       grace after one has run out. Neither grants any
                       entitlement, and both have a deadline and a total
                       cap.
the installation key   the identifier the licensing service asks for.
                       hortval status prints it, read from the marker, so
                       it answers before anything else is set up.
```
