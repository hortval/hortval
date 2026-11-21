```text
Usage:
  hortval service <sub-command> [options]

Sub-commands:
  cancel        interrupt the command the control service is running
  credentials   rotate the service account's password on both registrations
  eventlog      read, register or remove the Windows event log source
  selftest      exercise the Service Control Manager handshake, and nothing
                else
  preshutdown   read, and change, a service's PRESHUTDOWN timeout

  The Windows service control surface. Elevation is required to write
  anything here; reading is not.

  What this family does NOT do: register or remove the services — that is
  install and uninstall — and it never changes the service ACCOUNT, only its
  password. An account change makes every zone descriptor, the logon right,
  the identity marker, the CA template entry and the database login wrong at
  once, so it is the installer's work: hortval install -f <config>
  --override-service-account.

  hortval service <sub-command> -h   what one of them does, with its options
                                     and the exit codes it returns
  hortval service -hh                all of them, expanded
```
