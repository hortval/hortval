```text
Usage:
  hortval install [-f <config> | -o <config>]
                  [--data-dir <d> | --beside-config | --in-profile]
                  [--install-dir <d>] [--no-start] [--force]
                  [--ignore-dacl-check] [--skip <steps>] [--secrets-stdin]
                  [--override-service-account]
                  [--reset-zone-acl] [--reset-corridor-acl]
                  [--trust-issued-certificate]
      Puts Hortval in place. Registering the services is Windows only; a
      configuration that declares no service account installs on any
      platform.

      ELEVATION IS NEEDED ONLY TO REGISTER THE SERVICES, so it depends on
      your configuration: one that declares a service account needs an
      elevated console, one that declares none does not — nothing is
      registered then, and the binary stays where you put it. hortval never
      elevates itself.

      Safe to run again: each step checks what is already in place, so a run
      that failed halfway is finished by repeating it.

      It refuses a RUNNING installation, before touching anything: a service
      holds its own binary open. Stop it with hortval stop, then install.

      WITH NO -f it asks the questions itself and installs what they compose
      — the same questions hortval init asks, and the one command this
      product is meant to need. It needs a console to answer them; a
      redirected input is refused rather than walked on defaults.

      Name that configuration with -o and it is YOURS, kept whatever the run
      does. Unnamed, it is this command's working copy — config-<UTC>.yml,
      kept when the installation did not finish, with the command that
      finishes it, and removed once it is in place: the installed copy is
      then the one the services read, and two copies of one configuration
      diverge.

      The binary goes to %ProgramFiles%\Hortval, the configuration and the
      whole data tree to %ProgramData%\hortval. The service account can
      write the second and not the first. Once installed, hortval <command>
      without -f reads the same configuration the service does.

      The database password, when the database needs one, is asked here
      and written to database-password.yml beside the installed
      configuration, readable by the service account and the product
      administrators only. A file already there is kept.

      An unattended install gives its passwords on standard input, as YAML,
      one per line — only those this installation uses:

          service-account-password: '<the password>'
          database-password: '<the password>'

      piped into: hortval install --secrets-stdin -f <config>

      What each flag does is listed under Options: below. --skip accepts
      these step names, and only these:

          declared-account  directories  data-dir-acl  work-dir-acl
          bin-dir  binary  config  database-password  manifest
          configured-paths  event-source  services  recovery  preshutdown
          logon-right  operators-dacl  boot-arming

      Once the steps are done, the service account is asked whether it can
      actually work on this machine — hortval diag and hortval adcs check,
      run BY that account through the control service. Their verdict decides
      whether the boot is armed, and that order is deliberate: arming a
      machine whose service cannot run repeats the failure at every reboot.

Options:
  --beside-config                 put the data root beside the configuration
                                  given with -f
  --data-dir <dir>                dir where the configuration and the data
                                  tree go (default %ProgramData%\hortval)
  -f <config>                     config to install, never searched for;
                                  without it the questions are asked here
  --force                         replace an installed configuration that
                                  DIFFERS from the one passed — read what is
                                  there first. Identical bytes are never
                                  refused, so this is not owed for a re-run
  --ignore-dacl-check             proceed although a configured directory
                                  looks unwritable by the service account:
                                  the reading follows no nested group and no
                                  inherited entry, so the boot diagnostic
                                  answers for real. It changes NO rights —
                                  --reset-zone-acl does that
  --in-profile                    put the data root under your own
                                  application data; only when no service
                                  account is declared
  --install-dir <dir>             dir where the binary goes (default
                                  %ProgramFiles%\Hortval)
  --no-start                      register without starting, AND leave the
                                  resident starting on demand so a reboot
                                  does not bring it up. Re-run without it
                                  when ready; it never disarms an
                                  installation that already starts on its
                                  own
  -o <path>                       with no -f, the path to write the
                                  configuration the questions compose.
                                  Named, it is KEPT; unnamed, a dated
                                  working copy is written and removed once
                                  the installation is in place
  --override-service-account      re-point an installation that records
                                  another service account, and re-pose the
                                  rights of every configured directory and
                                  of the files they hold; point -f at the
                                  INSTALLED configuration and no other flag
                                  is needed
  --reset-corridor-acl            write again the rights of a CORRIDOR — a
                                  level between two zones that no
                                  configuration key names, left by a zone
                                  configured deep under another, and
                                  therefore the one level no step repairs.
                                  It gets its rights when created and keeps
                                  them; a start never writes it. Reported
                                  either way, with what it holds. Changing
                                  the service account over such a level is
                                  REFUSED without this flag: the level names
                                  the old account, so the new one could not
                                  cross it and nothing below would be
                                  reachable
  --reset-zone-acl                write the rights of every configured
                                  directory that already existed again from
                                  scratch, REMOVING any entry the
                                  configuration does not name. Without it,
                                  the rights the configuration names are
                                  still restored at every run, and other
                                  entries are kept and reported.
                                  --override-service-account does this as
                                  well
  --secrets-stdin                 read the passwords from stdin instead of
                                  asking for them, for an unattended
                                  install: YAML, one per line —
                                  service-account-password: '…' and
                                  database-password: '…'. A secret this
                                  installation has no use for is refused
  --skip <steps>                  comma-separated steps to leave to you;
                                  each is still read and reported, never
                                  silently passed over
  --trust-issued-certificate      arm the boot although a certificate
                                  template DECLARES something that will
                                  refuse it — the [!!] verdicts, on the key
                                  and on the usages. For when the
                                  certificates the authority actually issues
                                  show otherwise, behind a third-party
                                  policy module for instance. Every lifted
                                  verdict is still reported, and what is
                                  established — an unreachable CA, a missing
                                  enrollment right — still refuses
```
