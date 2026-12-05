---
sidebar_position: 1
title: "Full Configuration Example with Every Option"
sidebar_label: "Full configuration example"
description: "A complete Hortval configuration file with every section, each optional field at its default or a representative value. The file passes hortval validate."
---

# Full configuration example

A complete configuration file with every section. Optional fields are shown with their default value or a representative example; the file passes `hortval validate`.

Comments indicate which fields are required, optional, or mode-specific.

```yaml
# Base directory for runtime files (SQLite, TLS cache, node identity marker).
# Required — there is no default.
#
# An absolute path of your platform works too. The %CONFIGDIR% form is used here
# because it reads the same on both, and because a Windows path WITHOUT a drive
# letter is relative: a service created with sc.exe would resolve it against
# C:\Windows\System32. Every other path key below anchors on %WORKDIR% the same
# way, and Hortval refuses a relative one rather than guessing.
workdir: "%CONFIGDIR%/hortval"

# ── Database ──────────────────────────────────────────────────────────────────
# Omit this section entirely to use SQLite with all defaults.
database:
  driver: sqlite          # sqlite | postgres | sqlserver
  dir: ""                 # SQLite only — the directory holding the database.
                          # Defaults to %WORKDIR%/db.sqlite; the file inside is
                          # always db.sqlite.
  dsn: ""                 # PostgreSQL and SQL Server only — not accepted for
                          # SQLite
  ping-timeout-sec: 10
  max-idle-conn: 2        # Default: 2 (SQLite) | 5 (postgres/sqlserver)
  max-conn: 10
  conn-max-lifetime: 2m   # Default: 2m (postgres/sqlserver), unset for SQLite.
                          # Sits below typical firewall/NAT idle timeouts so the
                          # pool recycles before the network drops a connection.
  conn-max-idle-time: 1m  # Default: 1m (postgres/sqlserver), unset for SQLite
  noddl: false            # true when the account holds no schema rights:
                          # Hortval issues no DDL, checks the schema at startup,
                          # and `hortval database migrate` writes the SQL for your DBA

# ── Server ────────────────────────────────────────────────────────────────────
server:
  url:
    - "https://acme.corp.internal"   # Public URL(s) for ACME clients — required
  listen: "0.0.0.0:8443"
  read-header-timeout: 5s
  read-timeout: 10s
  write-timeout: 30s
  idle-timeout: 60s
  max-body-bytes: 1048576            # 1 MiB; at least 524288
  shutdown-timeout: 30s
  remote-ip-header: "X-Forwarded-For"  # Only used when trusted-proxies is set
  trusted-proxies:
    - "10.0.0.0/8"

# ── Logs ──────────────────────────────────────────────────────────────────────
logs:
  level: info             # debug | info | warn | error
  format: json            # json | text
  output: file            # stderr | stdout | file | eventlog; under the Windows service, stderr and stdout mean file
  # The directory holding the log. Segments are written as
  # hortval.<UTC timestamp>Z.<discriminant>.log and are never renamed, so point
  # log collectors at the directory. Default: %CONFIGDIR%/logs.
  dir: "%WORKDIR%/logs"
  # Not asked by hortval init (no key of this section is): written by hand.
  # eventlog-level: warn  # Windows only, log in a file: copied to the event log from this level; warn | error | off
  rotate:
    max-size-mb: 100                   # default 100; 0 = a single hortval.log, no rotation
    daily: true                        # also cut when the UTC day changes; default true
    max-backups: 30                    # closed segments kept; default -1 = never delete, 0 = none
  services:               # Per-service log level overrides
    DB-Driver: warn
    adcs-native: info
    acme-server: info
    Async-Acme-Pki-Handler: info
    Async-Acme-Challenges: info
    JWKS: warn
    worker: info
    http-server: info
  tags:                   # Free-form labels added to every log entry (Grafana/Loki)
    instance: cert-srv-01
    region: eu-west

# ── TLS Certificate Manager ───────────────────────────────────────────────────
tls-certificate-manager:
  acquire-timeout: 2m                  # pki mode only
  renew-before: 720h                   # pki mode only — 30 days
  pki-poll-interval: 2s                # pki mode only
  file-watch-interval: 5s              # files mode only
  local-pki-cache-dir: "%WORKDIR%\\server-certificate-cache"  # pki mode only
  # letsencrypt mode (beta) — public CA for an internet-facing host:
  letsencrypt:
    enabled: false                     # set true when a bundle uses mode: letsencrypt
    email: "pki@example.com"           # ACME account / expiry notices
    http-addr: ":80"                   # HTTP-01 challenge listener
    cache-dir: "%WORKDIR%\\autocert"   # issued-cert + account-key cache
  bundles:
    - name: public
      hosts:
        - "acme.corp.internal"
      mode: pki                        # files | pki | letsencrypt (beta)
      authority: ca1                   # pki mode — authority name
      # files mode fields (use instead of authority):
      # local-cert-file: "C:\\ProgramData\\hortval\\tls\\fullchain.pem"
      # local-key-file: "C:\\ProgramData\\hortval\\tls\\privkey.pem"

# ── DNS Validation Profiles ───────────────────────────────────────────────────
dns-validation-profiles:
  - name: internal-default
    mode: local                        # local is the only mode
    zones:
      - suffixes:
          - "corp.internal"
        system: true                   # use the system DNS resolver
        # dns-server:                  # explicit resolvers, instead of system:
        #   - "10.0.0.53:53"           # each is tried in turn
        authoritative: false
        dnssec: false
        protocol: udp                  # udp | tcp
    resolved-ip-policy:
      allow-cidrs:
        - "10.0.0.0/8"
      deny-cidrs:
        - "127.0.0.0/8"
        - "169.254.0.0/16"
        - "::1/128"
        - "fe80::/10"

# ── ACME timeouts and limits ──────────────────────────────────────────────────
# Every value below is a default; omit the section to take all of them. Each one
# is a UNIT, never a share of a larger budget: declaring a fourth DNS server or a
# fourth address must not shorten the first three.
# Full discussion: configuration/acme.md
acme:
  dns-query-timeout: 2s         # ONE query to ONE server
  dns-resolve-timeout: 20s      # ONE whole resolution — every server, every CNAME link
  http-requests-timeout: 6s     # every http-01 request to ONE address, redirects included
  alpn-handshake-timeout: 6s    # ONE tls-alpn-01 handshake
  probe-timeout: 12s            # the whole probe phase of ONE attempt
  probe-max-addresses: 32       # how many addresses ONE attempt probes; the next resumes
  cname-max-hops: 5             # CNAME links followed when resolving a challenge name
  http-redirect-max-hops: 5     # redirects an http-01 probe follows
  http-redirect-ports:          # ports a redirect may point at. 80 is always allowed.
    - 443                       # a port, a range (8000-9000), or the names http / https
  # Lets a redirect to ANOTHER host be validated on that host's own addresses.
  # Off by default, and off is the safer posture: with it off, the only address
  # ever contacted is the one being validated.
  http-redirect-allow-other-address: false
  # The URL of your certificate policy. Set, clients must agree to it to
  # create an account. Empty: nothing announced, no agreement asked.
  terms-of-service: ""

# ── Authorities ───────────────────────────────────────────────────────────────
authorities:
  - name: ca1
    type: adcs                         # adcs/adcs-native (in-process, default) | adcs-cli (certreq.exe) | fake
    disable-ca-revocation: false       # default — propagate revocations to the CA (needs the Certificate Manager role)
    configuration:
      ca-name: "PKI\\LAB-RootCA"       # <host>\<CA name>, from the Config: line of certutil
      certificate-template: "ACME-Template-Server"
      default-timeout: 4m              # keep below workers.max-job-duration (default 5m)
      # Taken from the Windows system directory by default.
      # Set these only to run a copy kept elsewhere, e.g. on a path carved out
      # of an EDR policy. adcs-cli connector only.
      # certreq-path: "C:\\Tools\\certreq.exe"
      # certutil-path: "C:\\Tools\\certutil.exe"   # used for revocation
    # The key THIS template signs. Declare it when the template pins an
    # algorithm or a curve: one issuance policy can then serve several
    # templates, each authority taking the requests its own template can sign.
    # Hortval states what each authority accepts at startup.
    #
    # EXCLUSIVE with the `signature:` block under issuance-policies below —
    # declaring both is refused. And if one authority of a policy declares it,
    # every authority of that policy must.
    #
    # Commented out here because `corp-server` below already constrains the key.
    # See configuration/adcs.md for the two-template setup.
    # signature:
    #   allowed-algorithms:
    #     - "ECDSA-SHA256"
    #   allowed-ec-curves:
    #     - "P-256"

  # Fake PKI for local testing — do not use in production
  # - name: test-ca
  #   type: fake
  #   configuration:
  #     common-name: "Hortval Test CA"
  #     password: "testpassword"
  #     key-size: 4096
  #     validity: 3650                 # CA certificate lifetime, in days
  #     certificate-validity: 2160h    # issued-certificate lifetime (default 90 days)

# ── Issuance Policies ─────────────────────────────────────────────────────────
issuance-policies:
  - name: corp-server
    dns-validation-profile: internal-default  # required if multiple profiles exist
    max-san: 50                    # max DNS SANs in one order. Default: 100
    dns:
      allow:
        - ".corp.internal/3"           # non-wildcard names, max 3 labels
        - "*.corp.internal"            # wildcard at zone root only
      deny:
        - "=forbidden.corp.internal"   # exact match deny
    # Both lists REPLACE the secure defaults, they do not extend them: write
    # every value you want. Each EC curve is pinned to one algorithm, so a
    # curve without its algorithm (or the reverse) is unusable — Hortval says
    # so at startup and in `hortval validate`.
    #
    # Declared HERE when the authorities of this policy are interchangeable.
    # When they are not — one pinned template each — declare it on the
    # authorities instead, and remove this block: the two are exclusive.
    signature:
      allowed-algorithms:
        - "RSA-SHA256"
        - "RSA-SHA384"
        - "RSA-SHA512"
        - "ECDSA-SHA256"   # pairs with P-256
        - "ECDSA-SHA384"   # pairs with P-384
        - "ECDSA-SHA512"   # pairs with P-521
        - "ED25519"
      min-rsa-bits: 3072
      allowed-ec-curves:
        - "P-256"
        - "P-384"
        - "P-521"          # required by ECDSA-SHA512 above
    # CSR Extended Key Usage whitelist. Default: serverAuth only.
    # This list filters the REQUEST. The EKU of the issued certificate comes
    # from the ADCS template's Application Policies, whatever the CSR asks.
    # See the security warning in configuration/issuance-policies.md.
    #
    # clientAuth note: acme.sh asks for serverAuth and clientAuth unless it is
    # run with --extended-key-usage serverAuth (see clients/acme-sh.md).
    # certbot, lego and Caddy never ask for clientAuth. See
    # configuration/issuance-policies.md for the full discussion.
    # csr:
    #   allowed-extra-eku:
    #     - clientAuth
    #     # - codeSigning
    #     # - emailProtection
    #     # raw OID also accepted, e.g. Microsoft EFS:
    #     # - "1.3.6.1.4.1.311.10.3.4"

# ── Policy Bindings ───────────────────────────────────────────────────────────
# Can be omitted when there is exactly one policy and one authority.
policy-bindings:
  - policy: corp-server
    authorities:
      - ca1
    strategy: first_available          # first_available | round_robin

# ── Workers ───────────────────────────────────────────────────────────────────
workers:
  worker-id: "worker"
  workers: 16
  lease: 30s
  idle-min: 50ms
  idle-max: 200ms
  base-backoff: 1s
  max-backoff: 2m
  queue-size: 16                       # defaults to value of workers
  drain-timeout: 30s                   # how long running jobs may finish on stop
  max-job-duration: 5m                 # default: lease x 10

# ── Rate Limiting ─────────────────────────────────────────────────────────────
# Omit this section entirely to apply the defaults shown below.
# Whitelist is intentionally empty — secure by default, no IP is auto-trusted.
rate-limiting:
  whitelist:                           # OPTIONAL — entries bypass IP-based limits
                                       # Add only if you have a specific reason
                                       # (e.g. monitoring probes you control).
                                       # Example values (commented out by default):
                                       # - "127.0.0.1"
                                       # - "10.42.0.0/16"

  global:                              # Per-IP token bucket on every endpoint.
    enabled: true                      # Comfort ceiling — sized so a legitimate
    requests-per-minute: 1200          # client is never the one it stops.
    burst: 100

  abuse:                               # Per-IP marking, not a request ceiling.
    enabled: true                      # A marked IP is refused on EVERYTHING,
    abuses-before-block: 10            # not only on further misbehaviour.
    recovery-per-minute: 20            # Gradual recovery, not a fixed ban.

  account-creation:                    # Per-IP cap on new-account
    enabled: true
    per-ip-per-hour: 10          # burst == hourly: account creation happens
    burst: 10                   # in deployment waves, not at a steady rate

  order-creation:                      # Per-account caps on new-order
    enabled: true
    orders-per-account-per-hour: 100
    order-burst: 20
    san-budget-per-account-per-hour: 300

  duplicate-certificate:               # Anti-runaway: same FQDN set per account
    enabled: true                      # Set to false to disable entirely
    max-per-window: 5
    window: 168h                       # 7 days

  failed-validation:                   # Anti-misconfig: bucket per (account, hostname)
    enabled: true                      # Counter lives in memory only
    max-per-window: 5
    window: 1h

  pending-authorizations:              # Anti-DoS: in-flight authzs per account
    enabled: true
    max: 300                           # At least the largest max-san

# ── Renewal Information (ARI, RFC 9773) ───────────────────────────────────────
# Always active — endpoint advertised in the ACME directory as renewalInfo.
# Omit this section to apply the defaults.
renewal-info:
  lifetime-fraction: 2/3               # Window opens at notBefore + lifetime*2/3
                                       # Decimal (0.75) or fraction (2/3) both accepted
  window-width: 48h                    # Spread renewals across this duration
  retry-after: 6h                      # Sent as Retry-After header on responses

# ── Audit trail (signed JSONL) ────────────────────────────────────────────
# Enabled by default. Omit this section to apply the defaults shown below.
# Verify the chain with: hortval audit verify -f config.yml
audit:
  enabled: true
  dir: "%CONFIGDIR%/audit"             # The directory holding the trail: dated
                                       # segments plus last.audit.json.
                                       # Default: %CONFIGDIR%/audit.
  rotate:
    # Where a segment is cut DURING a run; 0 = no size-driven rotation, which
    # gives one segment per run — a start always opens a fresh one.
    # Do not rotate or rename the segments from outside.
    # There is no max-backups here — Hortval never deletes an audit segment.
    max-size-mb: 50

# ── State ─────────────────────────────────────────────────────────────────────
# What the installation records about itself (identity.json, version_history).
state-dir: "%CONFIGDIR%/state"         # Default: %CONFIGDIR%/state

# ── License ───────────────────────────────────────────────────────────────────
# Omit this section to apply the defaults shown below.
license:
  offline: false                       # true: no outbound connection at all;
                                       # each licence renewal is a file you install
  # proxy-url: "http://proxy.corp.internal:3128"   # outbound HTTPS through a proxy
  timeout: 30s                         # per online licence request

# ── Windows services ──────────────────────────────────────────────────────────
# Read by `hortval install`. Without `account`, Hortval registers no service.
# See configuration/service.md.
service:
  account: 'LAB\gmsa-t0core$'        # gMSA, or a domain/local account
  name: "hortval"                      # the service that serves ACME
  ctrl-name: "hortval-ctrl"            # the control service
  operators: 'S-1-5-21-1392218957-823177774-536599661-1111'   # LAB\Hortval-Operators
  admins: 'S-1-5-21-1392218957-823177774-536599661-1117'      # LAB\Hortval-Administrators
  auditors: 'S-1-5-21-1392218957-823177774-536599661-1116'    # LAB\Hortval-Auditors
  adcs-preflight: boot                 # boot | on-demand | never

# ── Installer ─────────────────────────────────────────────────────────────────
# Read by `hortval install` only: the server never reads it, and the installed
# copy keeps it as written.
# installer:
#   data-dir: 'C:\ProgramData\hortval'       # same as --data-dir; absolute
#   install-dir: 'C:\Program Files\Hortval'  # same as --install-dir; absolute
#   cold-start-plan: free                      # free | starter | pro | enterprise
#   license-key: CRT-XXXXXX-XXXXXX-XXXXXX-XXXXXX-XXXXXX  # registered online by install
#   license-env: prod                          # prod | dev | staging | uat
```
