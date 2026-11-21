```text
Usage:
  hortval license register [-f <config>] --env <env> [--env-name <name>]
                           <license-key>
      Exchanges your licence key for a licence, over the network, and stores
      it.

      NEEDS OUTBOUND HTTPS to the licensing service. This is the only
      licence command besides refresh that leaves the machine.

      CHANGES: stores the licence it receives. Nothing is written when the
      request is refused, and the refusal carries the reason — most often a
      key already used, or a configuration the plan does not cover. What
      this installation runs is sent with the request so it can be checked.

      AFTERWARDS: hortval status shows the plan and the expiry date.

Options:
  --env <string>           Deployment environment (one of: prod, dev,
                           staging, uat)
  --env-name <string>      Server name for registration (default: hostname)
  -f <config>              path to the config file (YAML); omitted, the
                           standard locations are searched
```
