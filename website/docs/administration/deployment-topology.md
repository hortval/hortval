---
sidebar_position: 1
title: "Single-Instance and Cold Active/Passive Deployments"
sidebar_label: "Deployment topology"
description: "Hortval runs as a single instance, or as cold active/passive with a manual switchover. Active/active is not supported. See what each topology requires."
---

# Deployment topology

Hortval is designed and supported as a **single-instance** deployment. This page documents which topologies are supported today, and which ones will silently break your installation if you try.

## Supported

### Single instance (recommended)

One Hortval process on one host, with its own database. This is the recommended production topology.

```
┌──────────────┐    HTTPS     ┌──────────────┐    RPC       ┌──────────┐
│ ACME clients │ ──────────►  │   Hortval   │ ───────────► │   ADCS   │
└──────────────┘              └──────────────┘              └──────────┘
                                     │
                                     ▼
                              ┌──────────────────┐
                              │     Database     │
                              │  SQLite / PG /   │
                              │    SQL Server    │
                              └──────────────────┘
```

This covers the vast majority of enterprise PKI volumes.

Throughput is set by the job engine — how many `workers` run challenge
validation and issuance in parallel — and by how fast your database commits and
your CA signs. To raise it, see [Workers → Tuning](../configuration/workers.md#tuning).

### Cold Active / Passive (manual switchover)

You can install Hortval on two hosts for failover, **as long as only one instance is running at a time**. The standby is fully stopped (process not running, port not bound). The administrator switches manually : stop the active node, then start the standby.

```
┌──────────────────────────────────────────┐
│              VIP / LB                    │
└──────────────────┬───────────────────────┘
                   │ HTTPS
        ┌──────────┴──────────┐
        ▼                     ▼
   ┌────────┐            ┌──────────┐
   │ Node A │            │  Node B  │
   │ ACTIVE │            │ STOPPED  │
   └────┬───┘            └──────────┘
        │
        ▼
   ┌────────────────────────────────────┐
   │ Shared DB (PostgreSQL / SQL Server)│
   └────────────────────────────────────┘
```

Requirements for this topology :

- **Database must be PostgreSQL or SQL Server.** SQLite is **NOT supported** for any multi-host setup: its file-level locking is not reliable across hosts on shared filesystems (NFS, SMB, etc.) and corruption is a matter of when, not if.
- Each node has its **own working directory** and its **own audit directory**. Neither is shared, and neither is copied from the other node (see [Node identity](#node-identity)).
- The administrator owns the switchover discipline: **never start the standby before the active is fully stopped.** Starting two instances against the same database is the unsupported Active / Active topology described below — pathologies will appear silently.

Before the standby's **first** start, declare it once, on the standby, as the
account its service will run under:

```
hortval node join -f <config>
```

It records this machine in the installation the database holds, and returns `0`:

```
This node joined installation INST-QDTGXM-MSHCQD-T558TD-06MCNX-EYSF3G.
Recorded expected account: uid:0
Recorded expected host:    client
```

Without it, the standby refuses to start (exit `1`):

```
Refusing to start.

This server has never been attached to installation INST-QDTGXM-MSHCQD-T558TD-06MCNX-EYSF3G, which owns the database it is configured to use.
```

Joining is done once: on a node that has already joined, `node join` refuses
and returns `1` (`this working directory already belongs to an installation`).
`hortval audit list-servers -f <config>` then lists both nodes.

Switchover procedure:

1. Stop Hortval on the active node (graceful shutdown drains in-flight ACME requests).
2. Start Hortval on the standby node.
3. Update your load balancer to route to the new active node.

### Load balancer in front of a single instance

A reverse proxy or load balancer in front of a single Hortval instance — for TLS termination, IP filtering, geo-routing, etc. — is fully supported. Forward the `Host` header and preserve the client IP: the audit trail records it on each line.

## Node identity

Each Hortval node has a stable identifier, its `server_id`: a UUID kept in the
file `server_id` of its working directory, readable by its account only. The
database records each node of the installation with the name of its machine. A
node is **declared**; starting a server never adds one:

| situation | what happens |
|---|---|
| the installation has no node yet | the first start records this one |
| this machine is a new node of an installation that has some | the start is refused until `hortval node join` has run on it |
| this machine was renamed, migrated or moved to another domain | the start is refused until `hortval node rename` has run on it |
| the working directory was copied from another server | the start is refused: give this server a working directory of its own |

The name compared is the short machine name, without the domain suffix.
`node join` and `node rename` are each run once, as the account the service
runs under; their options and exit codes are in `hortval node <sub-command> -h`.

**Each line of the audit trail carries the `server_id` of the node that wrote
it**, and each node writes its own audit directory. A node that finds, at
start, a trail written by another `server_id` refuses to write to it and names
both identifiers: move that trail aside and keep it to audit the node that
wrote it. In cold Active / Passive, each node therefore has its own working
directory, its own `server_id` and its own trail; the database is shared.

Do **not** copy a working directory from one host to another. To list the nodes
of the installation, with the name each answers with and when it was last seen:

```
hortval audit list-servers -f config.yml
```

## NOT supported — Active / Active

Running two or more Hortval instances **concurrently** against the same database **is not supported** in the current release. Several core mechanisms hold in-process state that does not coordinate across nodes:

| Subsystem | What breaks under Active / Active |
|---|---|
| **ACME nonces** | Each instance generates nonces with its own secret and tracks them in local memory. A client whose first request lands on node A and second request lands on node B is rejected with `badNonce`, forcing a fresh `newNonce` call every two requests. Replay protection is also local per node — the same nonce can be rejected by one node and accepted by another within its 2-minute TTL. |
| **Rate limiting** | Several limits (failed-validation back-off, account-creation throttling, order-creation throttling, global) are in-memory per instance. A client hitting two nodes can effectively double its quota. |
| **License enforcement** | Per-instance counters for `max_managed_servers`. Two instances can both believe they are under the limit while the cluster as a whole has already exceeded it. |
| **PKI health checks** | Each instance pings the configured CAs independently. Operationally noisy in logs, not corruption-inducing. |
| **TLS certificate manager** | Each instance maintains its own server-certificate cache on disk. Two instances behind the same hostname will fetch or issue their TLS cert independently — risk of double-consuming a Let's Encrypt quota or returning different chains depending on which node a client lands on. |

**Failure modes are silent and intermittent.** Clients see sporadic `badNonce` errors, rate limits feel inconsistent, license counters drift, certificate behaviour depends on which node terminates the TLS handshake. Diagnosing these in production after the fact is painful.

### Why sticky sessions do not fix this

A load balancer with session affinity (cookie-based) does **not** solve the nonce problem in practice : the standard ACME clients (lego, certbot, acme.sh, native Go clients) do not enable an HTTP cookie jar for their ACME requests, so a `Set-Cookie` from the load balancer is ignored. Source-IP affinity is more reliable but breaks the moment clients sit behind a NAT, a corporate proxy, or a CGNAT.

If you need true multi-node availability today, use **cold Active / Passive** above and accept the manual switchover. True warm Active / Passive and Active / Active deployments are tracked on the [public roadmap](../intro/roadmap.md) for v2.0 Enterprise.

## Database backend behind a single instance

Independently of the Hortval topology, the database tier can run its own HA setup:

- **SQLite WAL** — concurrent readers + single writer. Adequate for single-instance Hortval. Not usable across hosts.
- **PostgreSQL with replication** — primary + read replicas for backup and reporting. Hortval only writes to the primary. Database-level failover (e.g. `pg_auto_failover`, Patroni) is transparent to Hortval as long as the connection string resolves to the new primary after the cut.
- **SQL Server with Always On / mirroring** — same principle. Hortval connects to one target ; failover at the database tier is handled by the listener / cluster role.

In all cases, scaling the database tier does **not** unlock Active / Active for Hortval itself.
