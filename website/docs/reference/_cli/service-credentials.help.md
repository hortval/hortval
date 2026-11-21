```text
Usage:
  hortval service credentials -f <config> [--password-stdin] [--no-verify]
      Tells the two Windows services the NEW PASSWORD of the account they
      run as, after you have changed it in the directory.

      IT DOES NOT CHANGE THE PASSWORD ITSELF, and it does not change the
      account. Change the password in Active Directory first, then run this
      so the services can log on with it.

      CHANGES: the stored password of both registrations. Asked once,
      written to both.

      NOTHING IS RESTARTED. The running server keeps serving and picks the
      new password up at its next start.

      The password is checked against the account before anything is
      written, so a wrong one never reaches a running service. If it is
      written to one registration and not the other, the console says which,
      and running it again finishes the job.

      Point -f at the INSTALLED configuration — the one the services read.
      --no-verify skips the checks and leaves the password unproven until
      the next start.

Options:
  -f <string>           configuration to read the two service names from
  --no-verify           write without proving the secret: neither the logon
                        check nor the control service start
  --password-stdin      read the new password from stdin instead of asking
                        for it, for an unattended rotation
```
