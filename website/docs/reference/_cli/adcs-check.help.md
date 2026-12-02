```text
Usage:
  hortval adcs check [-f <config>] [--operator] [--force] [--issue]
      Checks each ADCS authority in your configuration before you rely on
      it: that the CA answers, that the certificate template is published,
      what key it demands, and whether the account may request a certificate
      from it.

      CHANGES NOTHING. No certificate is requested, so nothing appears in
      the CA's request log. Repeatable.

      IT ANSWERS FOR THE SERVICE ACCOUNT, not for you, when the
      configuration declares one — that account is the one that will request
      certificates, and a template is granted to it, not to the person
      typing. The report names the account it answered as. --operator asks
      for you instead.

      Rights are read from the template itself. A right granted through a
      group containing the account's group counts; a Deny refuses whatever
      else grants it. A pass means the template ALLOWS the request — the CA
      can still refuse it for reasons this does not read, such as an
      approval requirement.

      Windows only: elsewhere every authority is reported as skipped. If
      service.adcs-preflight is set to never, this command checks nothing
      and says so; --force asks once anyway without changing your
      configuration.

Options:
  -f <string>      path to config.yml (optional; standard locations searched
                   when omitted — not the working directory)
  --force          probe even though service.adcs-preflight says not to
  --issue          then ask each authority whose checks pass for a test
                   certificate, and check it (as hortval authority issue)
  --operator       probe as the operator — the account that typed this
                   command — instead of asking the service account
```
