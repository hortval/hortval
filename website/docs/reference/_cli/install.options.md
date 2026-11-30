```text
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
