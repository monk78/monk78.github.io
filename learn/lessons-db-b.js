// Module 4, databases: SDE3 depth.

lesson({
  id: "db-mvcc", title: "MVCC in PostgreSQL",
  intro: "A report reads job 731 while an update changes it, and neither waits for the other. PostgreSQL keeps several versions of the row and shows each transaction the right one.",
  w: 1240, h: 460,
  nodes: {
    rep: {x: 140, y: 120, w: 220, t: "Report (txid 100)", s: "long SELECT"},
    upd: {x: 140, y: 340, w: 220, t: "Update (txid 101)", s: "status → CLOSED"},
    v1: {x: 560, y: 120, w: 260, t: "Version 1", s: "xmin 90, xmax 101"},
    v2: {x: 560, y: 340, w: 260, t: "Version 2", s: "xmin 101, xmax –"},
    vac: {x: 1000, y: 230, w: 220, t: "VACUUM", s: "reclaims dead rows"}
  },
  edges: [["rep","v1"],["upd","v2"],["v1","v2"],["v1","vac"]],
  code: {
    idea: {f: "The idea", l: "text", c: `An UPDATE doesn't overwrite a row in place.
It marks the old version as ended and writes a NEW version.
Readers see whichever version was committed as of their snapshot.
Readers never block writers; writers never block readers.`},
    tuple: {f: "Hidden columns", l: "sql", c: `SELECT xmin, xmax, ctid, status FROM jobs WHERE id = 731;
 xmin | xmax | ctid   | status
   90 |  101 | (12,4) | OPEN        <- old version (only visible to old snapshots)
  101 |    0 | (12,9) | CLOSED      <- new version
-- xmin: txid that created it; xmax: txid that deleted/replaced it`},
    snap: {f: "Visibility", l: "text", c: `Snapshot of txid 100: "transactions < 100 committed, 101 not yet"
version 1: created by 90 (visible), ended by 101 (not committed for me) -> VISIBLE
version 2: created by 101 (not visible to me)                          -> hidden
A new transaction after 101 commits sees version 2 only.`},
    ww: {f: "Two writers", l: "text", c: `Writers to the SAME row still conflict:
a second UPDATE of job 731 waits for txid 101's row lock,
then (READ COMMITTED) re-checks the latest version and applies to it.`},
    vacuum: {f: "VACUUM", l: "text", c: `Once no snapshot can see version 1, it is dead.
(Auto)VACUUM marks its space reusable and updates the visibility map.
Without vacuum: table bloat, slower scans, and eventually
transaction ID wraparound protection kicks in.`},
    long: {f: "Long transactions hurt", l: "text", c: `An idle-in-transaction session holding an old snapshot stops
VACUUM from removing ANY dead row newer than it, across the database.
Watch: pg_stat_activity (state = 'idle in transaction'),
        idle_in_transaction_session_timeout`}
  },
  steps: [
    {path: ["rep", "v1"], chip: "SELECT job 731", code: "idea", hl: [0, 1, 2, 3], k: "Snapshot",
     t: "The report starts and takes a snapshot", b: "Transaction 100 begins reading. It sees data as committed at that moment, whatever happens afterwards.",
     set: {v2: {cls: "dim"}, vac: {cls: "dim"}, v1: {s: "xmin 90, xmax –"}}},
    {path: ["upd", "v2"], chip: "UPDATE → new row", code: "tuple", hl: [1, 2, 3, 4, 5], k: "New version",
     t: "The update writes a new version", b: "Transaction 101 doesn't overwrite the row. It stamps the old version with xmax 101 and writes a new version with xmin 101. Both exist on disk.",
     key: "An UPDATE in PostgreSQL is really an insert plus a delete mark.", set: {v2: {cls: "good"}, v1: {s: "xmin 90, xmax 101"}}},
    {path: ["rep", "v1"], chip: "still OPEN", code: "snap", hl: [0, 1, 2], k: "Visibility",
     t: "Each snapshot sees the right version", b: "For the report's snapshot, transaction 101 hadn't committed, so version 1 is still visible and version 2 is not. The report continues without waiting and without seeing a half-finished change."},
    {path: ["upd", "v2"], chip: "second writer waits", code: "ww", hl: [0, 1, 2], k: "Writers",
     t: "Writers to the same row still take turns", b: "MVCC frees readers, not concurrent writers of one row. Another update of job 731 waits for 101's row lock, then applies to the newest version."},
    {path: ["v1", "vac"], chip: "dead tuple", code: "vacuum", hl: [0, 1, 2, 3], k: "VACUUM",
     t: "Old versions become garbage for VACUUM", b: "When the report finishes and no snapshot can see version 1, it's dead. Autovacuum reclaims the space. Tables with heavy updates need vacuum to keep up, or they bloat.",
     set: {vac: {cls: "good"}, v1: {cls: "dim", s: "dead"}}},
    {path: ["rep", "v1", "vac"], chip: "idle in transaction", code: "long", hl: [0, 1, 2, 3], k: "Long transactions",
     t: "One forgotten transaction stalls cleanup everywhere", b: "A session left open in a transaction keeps an old snapshot alive, so VACUUM can't remove anything newer. Dead rows pile up across the whole database. Set timeouts and keep transactions short.",
     key: "Short transactions keep MVCC cheap.", set: {vac: {cls: "bad", s: "blocked"}, rep: {cls: "bad", s: "open for hours"}}}
  ]
});

lesson({
  id: "db-locking", title: "Optimistic vs pessimistic locking, deadlocks",
  intro: "Two supervisors edit job 731 at the same time. Prevent the lost update with a version check or a row lock, then see how two lock orders create a deadlock.",
  w: 1240, h: 460,
  nodes: {
    a: {x: 140, y: 120, w: 210, t: "Supervisor A", s: "edits job 731"},
    b: {x: 140, y: 340, w: 210, t: "Supervisor B", s: "edits job 731"},
    row: {x: 560, y: 230, w: 240, t: "jobs row 731", s: "version = 7"},
    j2: {x: 960, y: 120, w: 220, t: "jobs row 732", s: "locked by B"},
    dl: {x: 960, y: 340, w: 220, t: "Deadlock detector", s: "picks a victim"}
  },
  edges: [["a","row"],["b","row"],["a","j2"],["b","j2"],["row","dl"]],
  code: {
    opt: {f: "Optimistic: @Version", l: "java", c: `@Entity class Job {
    @Id Long id;
    @Version long version;
    ...
}
// Hibernate's UPDATE:
// update jobs set ..., version = 8 where id = 731 and version = 7`},
    conflict: {f: "The second save", l: "text", c: `A saves first: version 7 -> 8                       ok
B saves with version 7: "where version = 7" matches 0 rows
-> ObjectOptimisticLockingFailureException
B reloads, shows the user the new data, or retries automatically`},
    pess: {f: "Pessimistic: lock the row", l: "java", c: `@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("select j from Job j where j.id = :id")
Optional<Job> findForUpdate(long id);
// SQL: select ... from jobs where id = 731 FOR UPDATE
// B's select waits until A commits`},
    choose: {f: "Which one", l: "text", c: `Optimistic   conflicts are rare, edits take human time (forms), no locks held
Pessimistic  conflicts are frequent and short (stock counters, seat booking)
             keep the transaction tiny; set a lock timeout
             (SELECT ... FOR UPDATE NOWAIT / SKIP LOCKED for queues)`},
    dead: {f: "Deadlock", l: "text", c: `A: lock job 731 ...           B: lock job 732
A: now lock 732 -> waits for B
                               B: now lock 731 -> waits for A
Neither can proceed. PostgreSQL notices after deadlock_timeout (1 s):
ERROR: deadlock detected  -> one transaction is aborted`},
    fix: {f: "Avoiding deadlocks", l: "java", c: `// Always lock in a consistent order
List<Long> ids = List.of(732L, 731L).stream().sorted().toList();
for (Long id : ids) jobs.findForUpdate(id);
// Keep transactions short, and retry the victim transaction`}
  },
  steps: [
    {path: ["a", "row", "b", "row"], chip: "both read v7", code: "opt", hl: [0, 1, 2, 3, 4], k: "The race",
     t: "Both supervisors load version 7", b: "A and B open the same job in their browsers. Without protection, whoever saves last silently overwrites the other's edit.",
     set: {j2: {cls: "dim"}, dl: {cls: "dim"}}},
    {path: ["a", "row"], chip: "where version = 7", code: "opt", hl: [5, 6], k: "Optimistic",
     t: "Optimistic locking: check the version on write", b: "A @Version column is added to every UPDATE's WHERE clause and incremented. A's save matches version 7 and bumps it to 8.",
     set: {row: {cls: "good", s: "version = 8"}}},
    {path: ["b", "row", "b"], chip: "0 rows updated", code: "conflict", hl: [0, 1, 2, 3], k: "Conflict",
     t: "The stale save fails instead of overwriting", b: "B's update still says version 7, matches nothing, and Hibernate throws an optimistic locking exception. The app shows B the latest data. No locks were held while people typed.",
     key: "Optimistic: detect conflicts at write time.", set: {b: {cls: "bad", s: "conflict: reload"}}},
    {path: ["a", "row", "b"], chip: "FOR UPDATE", code: "pess", hl: [0, 1, 2, 3, 4], k: "Pessimistic",
     t: "Pessimistic locking: lock first, then change", b: "SELECT ... FOR UPDATE locks the row for the rest of the transaction. B's read waits until A commits, then sees A's changes. Good for short, contended updates like stock counters.",
     set: {b: {cls: "", s: "waits for A"}, row: {cls: "bad", s: "locked by A"}}},
    {path: ["row"], chip: "which?", code: "choose", hl: [0, 1, 2, 3, 4], k: "Choose",
     t: "Pick by how often conflicts happen", b: "Rare conflicts and long think-time: optimistic. Frequent, short conflicts: pessimistic, with tiny transactions and lock timeouts. SKIP LOCKED turns a table into a work queue.",
     set: {row: {cls: "", s: "version = 8"}}},
    {path: ["a", "row", "a", "j2", "b", "j2", "b", "row"], chip: "731 ↔ 732", code: "dead", hl: [0, 1, 2, 3, 4], k: "Deadlock",
     t: "Opposite lock orders deadlock", b: "A locks 731 then wants 732; B locks 732 then wants 731. Each waits for the other forever, until PostgreSQL's deadlock detector aborts one of them.",
     set: {j2: {cls: "bad"}, row: {cls: "bad", s: "locked by A"}, dl: {cls: "bad", s: "B aborted"}}},
    {path: ["a", "row", "j2"], chip: "sorted ids", code: "fix", hl: [0, 1, 2, 3], k: "Prevent",
     t: "Lock in a consistent order, and retry", b: "If every transaction locks rows in the same order, say ascending id, the cycle can't form. Keep transactions short and retry the rare victim.",
     key: "Deadlocks come from inconsistent lock ordering.", set: {j2: {cls: "good", s: "locked in order"}, row: {cls: "good", s: "locked in order"}, dl: {cls: "good", s: "nothing to do"}}}
  ]
});

lesson({
  id: "db-replication", title: "Replication, replica lag and read-your-writes",
  intro: "Reads go to a replica to spare the primary. A technician updates a job, refreshes, and sees the old value. Here's why, and the ways to fix it.",
  w: 1240, h: 460,
  nodes: {
    app: {x: 140, y: 230, w: 200, t: "Jobs service", s: "routes queries"},
    primary: {x: 560, y: 110, w: 230, t: "Primary", s: "all writes"},
    replica: {x: 560, y: 360, w: 230, t: "Read replica", s: "async copy"},
    wal: {x: 960, y: 230, w: 240, t: "WAL stream", s: "lag: 300 ms"}
  },
  edges: [["app","primary"],["app","replica"],["primary","wal"],["wal","replica"]],
  code: {
    setup: {f: "Streaming replication", l: "text", c: `Primary writes every change to its write-ahead log (WAL).
Replicas stream the WAL and replay it continuously.
Asynchronous by default: the primary doesn't wait for replicas,
so replicas are a little behind (usually milliseconds, sometimes seconds).`},
    route: {f: "Routing reads", l: "java", c: `@Transactional(readOnly = true)      // -> replica DataSource
public JobDto get(long id) { ... }

@Transactional                        // -> primary
public void close(long id) { ... }
// e.g. AbstractRoutingDataSource keyed on the transaction's read-only flag`},
    stale: {f: "The stale read", l: "text", c: `10:15:00.000  POST /jobs/731/close  -> primary: status CLOSED
10:15:00.120  GET  /jobs/731         -> replica: status OPEN  (not replayed yet)
10:15:00.300  replica catches up`},
    fix: {f: "Read-your-writes options", l: "text", c: `1. Read from the primary for a short time after a user writes
   (e.g. remember "wrote at T" in the session; route to primary for 5 s)
2. Track the primary's WAL position (LSN) after the write and only use a
   replica that has replayed past it
3. Return the updated object in the write response; no read needed
4. Synchronous replication for critical data (slower writes)`},
    lag: {f: "Watching lag", l: "sql", c: `-- on the primary
SELECT client_addr, replay_lag FROM pg_stat_replication;
-- on a replica
SELECT now() - pg_last_xact_replay_timestamp() AS lag;
-- Alert when lag grows; take lagging replicas out of rotation`},
    fail: {f: "Failover", l: "text", c: `Primary dies -> promote a replica (Patroni, cloud managed DB)
Async replication: the last few writes may be LOST in failover.
That's the RPO you accept; synchronous replicas trade latency for zero loss.`}
  },
  steps: [
    {path: ["primary", "wal", "replica"], chip: "WAL", code: "setup", hl: [0, 1, 2, 3], k: "Replication",
     t: "Replicas replay the primary's log", b: "The primary streams its write-ahead log to the replica, which applies the same changes. With asynchronous replication, the replica trails slightly behind.",
     set: {wal: {cls: "good"}}},
    {path: ["app", "replica"], chip: "readOnly → replica", code: "route", hl: [0, 1, 3, 4, 5], k: "Read scaling",
     t: "Reads go to replicas, writes to the primary", b: "Routing read-only transactions to replicas spreads the read load. This works well for dashboards and reports that can be a few seconds old."},
    {path: ["app", "primary"], chip: "close job 731", code: "stale", hl: [0], k: "Write",
     t: "A technician closes a job", b: "The update commits on the primary.",
     set: {primary: {s: "731: CLOSED"}}},
    {path: ["app", "replica", "app"], chip: "still OPEN?!", code: "stale", hl: [1, 2], k: "Stale read",
     t: "The next read comes from a replica that's behind", b: "120 ms later the page reloads from the replica, which hasn't replayed the change. The technician sees the job still open and thinks the click failed.",
     key: "Async replicas break read-your-writes unless you plan for it.", set: {replica: {cls: "bad", s: "731: OPEN"}, wal: {s: "lag: 300 ms"}}},
    {path: ["app", "primary", "app"], chip: "read primary 5 s", code: "fix", hl: [0, 1, 2, 3, 4, 5, 6], k: "Fix",
     t: "Route a user's reads to the primary right after they write", b: "Remember when each user last wrote, and send their reads to the primary for a few seconds. Alternatives: wait for a replica that has passed the write's log position, or return the new state in the write response.",
     set: {replica: {cls: "", s: "async copy"}, primary: {cls: "good", s: "731: CLOSED"}}},
    {path: ["primary", "wal"], chip: "replay_lag", code: "lag", hl: [0, 1, 2, 3, 4], k: "Monitor",
     t: "Measure lag and act on it", b: "Lag spikes during heavy writes or long queries on the replica. Alert on it, and remove replicas from rotation when they fall too far behind.",
     set: {wal: {cls: "bad", s: "lag: 9 s"}}},
    {path: ["primary", "replica"], chip: "promote", code: "fail", hl: [0, 1, 2], k: "Failover",
     t: "Replicas are also your failover plan", b: "If the primary dies, a replica is promoted. With async replication, the newest few writes may be lost: that's the trade-off for faster commits.",
     set: {primary: {cls: "dim"}, replica: {cls: "good", s: "new primary"}, wal: {cls: "", s: "lag: 300 ms"}}}
  ]
});

lesson({
  id: "db-sharding", title: "Sharding and partitioning",
  intro: "The issues table reaches billions of rows. First split it inside one database with partitioning; when one machine isn't enough, split it across databases by a shard key.",
  w: 1240, h: 470,
  frames: [{x: 30, y: 36, w: 560, h: 410, label: "Partitioning: one database"}, {x: 620, y: 36, w: 590, h: 410, label: "Sharding: many databases"}],
  nodes: {
    parent: {x: 310, y: 110, w: 220, t: "issues", s: "partitioned table"},
    p1: {x: 150, y: 330, w: 170, t: "2026_11", s: "partition"},
    p2: {x: 470, y: 330, w: 170, t: "2026_12", s: "partition"},
    router: {x: 915, y: 110, w: 240, t: "Shard router", s: "hash(workshop_id)"},
    s1: {x: 760, y: 330, w: 190, t: "Shard 0", s: "workshops A–M"},
    s2: {x: 1070, y: 330, w: 190, t: "Shard 1", s: "workshops N–Z"}
  },
  edges: [["parent","p1"],["parent","p2"],["router","s1"],["router","s2"]],
  code: {
    part: {f: "Declarative partitioning (PostgreSQL)", l: "sql", c: `CREATE TABLE issues (
  id bigint, workshop_id int, issued_at timestamptz NOT NULL, ...
) PARTITION BY RANGE (issued_at);

CREATE TABLE issues_2026_12 PARTITION OF issues
  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');`},
    prune: {f: "Partition pruning", l: "text", c: `SELECT ... FROM issues WHERE issued_at >= '2026-12-01'
-> the planner scans ONLY issues_2026_12
Dropping old data: DROP TABLE issues_2025_01 (instant, no DELETE, no bloat)`},
    shard: {f: "When one machine isn't enough", l: "text", c: `Partitioning still lives on one server: same CPU, RAM, disk, write limit.
Sharding spreads rows across SEPARATE databases.
Each shard holds a subset of the data and the load.`},
    key: {f: "Choosing a shard key", l: "text", c: `Good key: high cardinality, even load, used by most queries
  workshop_id: a workshop's jobs, issues and stock stay together
Bad keys:
  created_at     -> all new writes hit the newest shard (hot spot)
  status         -> few values, uneven
Use hash(key) % N, or consistent hashing / a lookup table to allow moves`},
    cross: {f: "The costs", l: "text", c: `Queries without the shard key fan out to every shard
Joins and transactions across shards: hard (sagas, 2PC)
Unique ids must be globally unique (Snowflake, UUIDv7)
Resharding moves data while serving traffic
Tools: Citus, Vitess, or a managed distributed SQL (Spanner, CockroachDB)`},
    order: {f: "Order of operations", l: "text", c: `1. Indexes, query fixes      2. Bigger machine
3. Read replicas + caching    4. Partitioning
5. Archive old data           6. Sharding (last: it's expensive forever)`}
  },
  steps: [
    {path: ["parent", "p2"], chip: "PARTITION BY RANGE", code: "part", hl: [0, 1, 2, 4, 5], k: "Partition",
     t: "Partitioning splits one table into pieces", b: "The issues table is divided by month. Each month is a separate physical table, but queries still use the single name issues.",
     set: {router: {cls: "dim"}, s1: {cls: "dim"}, s2: {cls: "dim"}}},
    {path: ["parent", "p2"], chip: "December only", code: "prune", hl: [0, 1, 2], k: "Pruning",
     t: "Queries skip irrelevant partitions", b: "A query for December touches only the December partition. Deleting a year-old month becomes dropping a table: instant, with no vacuum load.",
     key: "Partitioning helps when queries and retention follow the partition key.", set: {p1: {cls: "dim"}, p2: {cls: "good"}}},
    {path: ["parent"], chip: "one server's limit", code: "shard", hl: [0, 1, 2], k: "Limits",
     t: "But it's still one machine", b: "Partitions share the same server's CPU, memory, disk and write throughput. When writes or data outgrow the largest machine, you need several databases.",
     set: {parent: {cls: "bad", s: "server maxed out"}, p1: {cls: ""}, p2: {cls: ""}}},
    {path: ["router", "s1"], chip: "workshop 7 → shard 0", code: "key", hl: [0, 1, 4], k: "Shard",
     t: "Sharding routes rows by a shard key", b: "Each workshop's data lives on one shard, chosen by hashing workshop_id. Most queries include a workshop, so they hit exactly one shard.",
     set: {router: {cls: "good"}, s1: {cls: "good"}, s2: {cls: ""}, parent: {cls: "dim"}}},
    {path: ["router", "s2"], chip: "shard by date?", code: "key", hl: [2, 3, 4, 5], k: "Key choice",
     t: "A bad key creates hot spots", b: "Sharding by creation date sends every new write to the newest shard while the others idle. A good key spreads load evenly and matches the main access path.",
     key: "The shard key is the hardest decision to change later.", set: {s2: {cls: "bad", s: "all new writes"}}},
    {path: ["router", "s1", "router", "s2"], chip: "fan-out query", code: "cross", hl: [0, 1, 2, 3, 4], k: "Costs",
     t: "Cross-shard work gets expensive", b: "Queries without the key hit every shard. Transactions and joins across shards need sagas or two-phase commit. Ids must be unique across shards, and rebalancing means moving data live.",
     set: {s2: {cls: ""}}},
    {path: ["router"], chip: "last resort", code: "order", hl: [0, 1, 2], k: "When",
     t: "Shard last", b: "Try indexes, bigger machines, replicas, caching, partitioning and archiving first. Sharding solves real scale limits but adds complexity to every feature afterwards.",
     set: {parent: {cls: ""}}}
  ]
});

lesson({
  id: "db-nosql", title: "NoSQL trade-offs: document, wide-column, key-value",
  intro: "Three access patterns from the same platform, each matched to a different kind of store: a flexible job card, a high-volume sensor feed, and session lookups.",
  w: 1240, h: 470,
  nodes: {
    app: {x: 140, y: 230, w: 200, t: "Platform", s: "3 access patterns"},
    doc: {x: 560, y: 100, w: 260, t: "Document store", s: "MongoDB"},
    wide: {x: 560, y: 230, w: 260, t: "Wide-column store", s: "Cassandra"},
    kv: {x: 560, y: 360, w: 260, t: "Key-value store", s: "Redis / DynamoDB"},
    sql: {x: 1030, y: 230, w: 220, t: "Relational DB", s: "still the default"}
  },
  edges: [["app","doc"],["app","wide"],["app","kv"],["app","sql"]],
  code: {
    doc: {f: "Document: a job card", l: "json", c: `{
  "_id": 731, "title": "Bogie overhaul",
  "checklist": [ {"step": "Inspect wheels", "done": true}, ... ],
  "parts": [ {"sku": "BRK-PAD-01", "qty": 4} ],
  "attributes": { "coachType": "LHB", "axleCount": 4 }   // varies per job type
}
// Read and write the whole aggregate at once; schema can vary per document`},
    wide: {f: "Wide-column: sensor readings", l: "sql", c: `CREATE TABLE readings (
  sensor_id text, day date, ts timestamp, value double,
  PRIMARY KEY ((sensor_id, day), ts)          -- partition key, clustering key
) WITH CLUSTERING ORDER BY (ts DESC);
-- Huge write throughput, spread across nodes by partition key.
-- Queries MUST give the partition key: design tables per query.`},
    kv: {f: "Key-value: sessions", l: "text", c: `GET    session:9f2c...          -> {"userId": 18, "roles": [...]}
SET    session:9f2c... ... EX 1800
Lookup by exact key only, in about a millisecond. No queries by value.`},
    sql: {f: "What relational keeps", l: "text", c: `Joins across entities, ad-hoc queries, secondary indexes
Multi-row ACID transactions and constraints
PostgreSQL also has JSONB columns for flexible attributes`},
    tradeoffs: {f: "The trade-offs", l: "text", c: `             Model              Strength                 Cost
Document     nested aggregates  flexible, one-read loads  cross-doc joins weak
Wide-column  partition + sort   massive writes, scale out queries fixed upfront
Key-value    key -> blob        fastest, simplest         nothing but key lookups
Many NoSQL stores relax consistency (tunable, eventual) for availability.`},
    rule: {f: "Choosing", l: "text", c: `Start with PostgreSQL. Add a specialised store when an access
pattern clearly needs it: scale beyond one node, extreme write
rate, or a shape the relational model fights.
Each extra store = another system to run, back up and keep in sync.`}
  },
  steps: [
    {path: ["app", "doc"], chip: "load job card", code: "doc", hl: [0, 1, 2, 3, 4, 5, 6], k: "Document",
     t: "Documents fit self-contained aggregates", b: "A job card with its checklist, parts and type-specific attributes is read and written as one unit. A document store keeps it as one nested document, and different job types can carry different fields.",
     set: {wide: {cls: "dim"}, kv: {cls: "dim"}, sql: {cls: "dim"}, doc: {cls: "good"}}},
    {path: ["app", "wide"], chip: "50k writes/s", code: "wide", hl: [0, 1, 2, 3, 4, 5], k: "Wide-column",
     t: "Wide-column stores fit huge append-heavy data", b: "Sensor readings arrive constantly. Cassandra spreads partitions across many nodes and appends quickly. The catch: you design each table around one query, and must always supply the partition key.",
     set: {wide: {cls: "good"}, doc: {cls: ""}}},
    {path: ["app", "kv"], chip: "GET session:…", code: "kv", hl: [0, 1, 2], k: "Key-value",
     t: "Key-value stores fit exact lookups", b: "Sessions, feature flags and caches are fetched by one key. A key-value store answers in about a millisecond, and offers little else.",
     set: {kv: {cls: "good"}, wide: {cls: ""}}},
    {path: ["app", "sql"], chip: "joins + ACID", code: "sql", hl: [0, 1, 2], k: "Relational",
     t: "Relational databases cover most needs", b: "Inventory, payments and reporting need joins, constraints and multi-row transactions. PostgreSQL also stores flexible JSONB, covering many document-style needs.",
     set: {sql: {cls: "good"}, kv: {cls: ""}}},
    {path: ["doc", "wide", "kv"], chip: "trade-offs", code: "tradeoffs", hl: [0, 1, 2, 3, 4], k: "Trade-offs",
     t: "Every model trades query flexibility for something", b: "Document stores give flexible aggregates, wide-column stores give write scale, key-value stores give speed. Each gives up ad-hoc querying and often strong consistency.",
     key: "NoSQL means choosing your queries up front."},
    {path: ["app", "sql"], chip: "Postgres first", code: "rule", hl: [0, 1, 2, 3, 4], k: "Choose",
     t: "Default to relational, specialise with evidence", b: "Add another store only when an access pattern clearly needs it. Every new database is more to operate, secure and keep consistent."}
  ]
});

lesson({
  id: "db-lsm", title: "LSM trees vs B-trees",
  intro: "B-trees update pages in place; LSM trees only ever append and merge later. Follow a write and a read through an LSM tree, the engine behind Cassandra, RocksDB and others.",
  w: 1240, h: 470,
  nodes: {
    w: {x: 130, y: 230, w: 180, t: "Write", s: "key 731 = CLOSED"},
    log: {x: 420, y: 100, w: 220, t: "Commit log", s: "append, durable"},
    mem: {x: 420, y: 300, w: 220, t: "Memtable", s: "sorted, in memory"},
    l0: {x: 760, y: 300, w: 220, t: "SSTable L0", s: "flushed, immutable"},
    l1: {x: 1070, y: 300, w: 220, t: "SSTables L1+", s: "merged, larger"},
    bloom: {x: 920, y: 120, w: 220, t: "Bloom filters", s: "skip files fast"}
  },
  edges: [["w","log"],["w","mem"],["mem","l0"],["l0","l1"],["bloom","l0"],["bloom","l1"]],
  code: {
    btree: {f: "B-tree, for contrast", l: "text", c: `Find the leaf page holding the key, modify it in place, write the page.
Random writes all over the disk, plus the WAL.
Reads: one path from root to leaf, very predictable.`},
    write: {f: "LSM write path", l: "text", c: `1. Append the change to the commit log (sequential, durable)
2. Insert into the memtable (an in-memory sorted structure)
3. Acknowledge the write
No disk page is modified in place. Writes are sequential and fast.`},
    flush: {f: "Flush", l: "text", c: `Memtable reaches its size limit (e.g. 64 MB)
-> written out as an immutable, sorted SSTable file
-> a new empty memtable takes over
Updates and deletes are just newer entries (deletes = tombstones)`},
    read: {f: "Read path", l: "text", c: `GET 731:
1. memtable                         (newest data)
2. SSTables, newest to oldest       first match wins
Bloom filter per SSTable: "definitely not here" skips the file
Reads may touch several files: read amplification`},
    compact: {f: "Compaction", l: "text", c: `Background job merges SSTables, keeps the newest value per key,
drops overwritten values and expired tombstones.
Fewer files -> faster reads, reclaimed space.
Costs disk I/O: data is rewritten several times (write amplification).`},
    cmp: {f: "Trade-offs", l: "text", c: `            B-tree (PostgreSQL, MySQL)    LSM (Cassandra, RocksDB, ScyllaDB)
Writes      random in-place updates      sequential appends: very fast
Reads       predictable, one tree walk   may check several files
Space       fragmentation, page slack    compact after compaction
Background  vacuum / page splits         compaction can spike I/O`}
  },
  steps: [
    {path: ["w"], chip: "B-tree: in place", code: "btree", hl: [0, 1, 2], k: "B-tree",
     t: "B-trees update pages where they live", b: "A B-tree finds the page holding the key and rewrites it. Reads are predictable, but writes land at random places on disk.",
     set: {l0: {cls: "dim"}, l1: {cls: "dim"}, bloom: {cls: "dim"}}},
    {path: ["w", "log", "w", "mem"], chip: "731 = CLOSED", code: "write", hl: [0, 1, 2, 3, 4], k: "LSM write",
     t: "LSM: append to a log, insert into memory", b: "The write is appended to a commit log for durability and placed in a sorted in-memory table. That's it: no page on disk is touched, so writes are fast and sequential.",
     key: "LSM trees turn random writes into sequential ones.", set: {log: {cls: "good"}, mem: {cls: "good"}}},
    {path: ["mem", "l0"], chip: "flush 64 MB", code: "flush", hl: [0, 1, 2, 3], k: "Flush",
     t: "Full memtables flush to immutable files", b: "When the memtable fills, it's written to disk as a sorted, immutable SSTable. An update is just a newer entry; a delete writes a tombstone.",
     set: {l0: {cls: "good"}, mem: {s: "empty again"}}},
    {path: ["bloom", "l0", "l1"], chip: "GET 731", code: "read", hl: [0, 1, 2, 3, 4], k: "Read",
     t: "Reads check newest first", b: "A read checks the memtable, then SSTables from newest to oldest, stopping at the first match. Bloom filters let it skip files that definitely don't contain the key.",
     set: {bloom: {cls: "good"}, l1: {cls: ""}}},
    {path: ["l0", "l1"], chip: "compaction", code: "compact", hl: [0, 1, 2, 3], k: "Compaction",
     t: "Compaction merges files in the background", b: "Background compaction merges SSTables, keeping only the latest value per key and discarding tombstones. Reads get faster, but the same data gets rewritten several times.",
     set: {l1: {cls: "good", s: "merged"}}},
    {path: ["w", "log"], chip: "compare", code: "cmp", hl: [0, 1, 2, 3, 4], k: "Trade-offs",
     t: "Write-optimised vs read-optimised", b: "LSM engines excel at heavy write loads like logs, metrics and events. B-trees give steadier read latency and are the default for transactional databases.",
     key: "Write-heavy: consider LSM. Read-heavy with complex queries: B-tree."}
  ]
});

lesson({
  id: "db-zerodowntime", title: "Zero-downtime schema changes",
  intro: "Rename jobs.tech_name to technician_name while the app keeps serving traffic and old and new versions run side by side during the deploy.",
  w: 1240, h: 460,
  nodes: {
    v1: {x: 140, y: 120, w: 200, t: "App v1", s: "uses tech_name"},
    v2: {x: 140, y: 340, w: 200, t: "App v2", s: "uses technician_name"},
    db: {x: 560, y: 230, w: 260, t: "jobs table", s: "tech_name"},
    lock: {x: 1000, y: 120, w: 230, t: "Locks", s: "ACCESS EXCLUSIVE"},
    back: {x: 1000, y: 340, w: 230, t: "Backfill job", s: "batches of 5,000"}
  },
  edges: [["v1","db"],["v2","db"],["db","lock"],["back","db"]],
  code: {
    naive: {f: "The naive way", l: "sql", c: `ALTER TABLE jobs RENAME COLUMN tech_name TO technician_name;
-- During a rolling deploy, v1 pods still run:
-- ERROR: column "tech_name" does not exist   -> 500s until v1 is gone`},
    expand: {f: "1. Expand", l: "sql", c: `ALTER TABLE jobs ADD COLUMN technician_name text;   -- nullable: instant
-- App v1.5: writes BOTH columns, still reads tech_name`},
    backfill: {f: "2. Backfill in batches", l: "sql", c: `UPDATE jobs SET technician_name = tech_name
WHERE id BETWEEN :from AND :to AND technician_name IS NULL;
-- 5,000 rows per transaction, pause between batches:
-- short locks, no huge WAL spike, replicas keep up`},
    switch: {f: "3. Switch reads", l: "text", c: `App v2: reads AND writes technician_name only
Deploy v2 everywhere; v1.5 and v2 can coexist safely`},
    contract: {f: "4. Contract (a later release)", l: "sql", c: `ALTER TABLE jobs DROP COLUMN tech_name;
-- only after no deployed version reads it, and rollback no longer needs it`},
    locks: {f: "Locking pitfalls", l: "text", c: `Most ALTER TABLE takes an ACCESS EXCLUSIVE lock. Even a quick one
queues behind a long-running query, and EVERY query queues behind it.
SET lock_timeout = '3s' before DDL, retry later if it times out.
Indexes: CREATE INDEX CONCURRENTLY. NOT NULL: add a CHECK ... NOT VALID,
VALIDATE it, then SET NOT NULL (PostgreSQL 12+ skips the full scan).`}
  },
  steps: [
    {path: ["v1", "db", "v2", "db"], chip: "RENAME COLUMN", code: "naive", hl: [0, 1, 2], k: "Naive",
     t: "A rename breaks the old version mid-deploy", b: "During a rolling deploy, old and new pods run together. Renaming the column in one step breaks every request still handled by v1.",
     key: "Old and new code always overlap during a deploy.", set: {v1: {cls: "bad", s: "column missing"}, back: {cls: "dim"}, lock: {cls: "dim"}}},
    {path: ["db"], chip: "ADD COLUMN", code: "expand", hl: [0, 1], k: "Expand",
     t: "Step 1: add the new column alongside", b: "Adding a nullable column is instant. App v1.5 writes both columns but still reads the old one, so every running version works.",
     set: {v1: {cls: "good", s: "writes both"}, db: {s: "tech_name + technician_name"}}},
    {path: ["back", "db"], chip: "5,000 at a time", code: "backfill", hl: [0, 1, 2, 3, 4], k: "Backfill",
     t: "Step 2: backfill existing rows in small batches", b: "Copy old values over in batches with short transactions. A single UPDATE of 50 million rows would lock rows for minutes and flood replicas with log.",
     set: {back: {cls: "good"}}},
    {path: ["v2", "db"], chip: "read new column", code: "switch", hl: [0, 1], k: "Switch",
     t: "Step 3: switch reads to the new column", b: "With every row backfilled, v2 reads and writes only technician_name. v1.5 still works during the rollout because it keeps both columns in sync.",
     set: {v2: {cls: "good"}}},
    {path: ["db"], chip: "DROP COLUMN", code: "contract", hl: [0, 1], k: "Contract",
     t: "Step 4: drop the old column later", b: "In a later release, once nothing reads tech_name and rollback to v1.5 isn't needed, drop it.",
     key: "Expand, migrate, contract: never break the running version.", set: {db: {s: "technician_name"}, v1: {cls: "dim"}}},
    {path: ["db", "lock"], chip: "lock_timeout", code: "locks", hl: [0, 1, 2, 3, 4], k: "Locks",
     t: "Even fast DDL can stop the world", b: "ALTER TABLE needs an exclusive lock. If a long query holds the table, the ALTER waits, and every new query queues behind it. Set a lock timeout and retry; build indexes concurrently.",
     set: {lock: {cls: "bad", s: "queue builds up"}}}
  ]
});

lesson({
  id: "db-search", title: "Search with Elasticsearch",
  intro: "Technicians search parts by fuzzy words like \"brake pad lhb\". Follow how Elasticsearch indexes text into an inverted index, how a query is scored, and how data stays in sync with PostgreSQL.",
  w: 1240, h: 470,
  nodes: {
    pg: {x: 140, y: 120, w: 200, t: "PostgreSQL", s: "source of truth"},
    cdc: {x: 140, y: 340, w: 200, t: "Sync", s: "outbox / CDC"},
    an: {x: 500, y: 230, w: 220, t: "Analyzer", s: "tokens, lowercase"},
    inv: {x: 860, y: 230, w: 240, t: "Inverted index", s: "term → doc ids"},
    q: {x: 860, y: 400, w: 240, t: "Query", s: "brake pad lhb"}
  },
  edges: [["pg","cdc"],["cdc","an"],["an","inv"],["q","inv"]],
  code: {
    doc: {f: "Indexed document", l: "json", c: `PUT /parts/_doc/BRK-PAD-01
{ "sku": "BRK-PAD-01",
  "name": "Brake Pads for LHB Coaches",
  "category": "braking", "inStock": 42 }`},
    analyze: {f: "Analysis", l: "text", c: `"Brake Pads for LHB Coaches"
tokenize   -> Brake | Pads | for | LHB | Coaches
lowercase  -> brake | pads | for | lhb | coaches
stem       -> brake | pad  | for | lhb | coach   (english analyzer)
(stop words like "for" can be removed)`},
    inverted: {f: "Inverted index", l: "text", c: `term     doc ids
brake    BRK-PAD-01, BRK-DSC-04, BRK-CYL-02
pad      BRK-PAD-01, SEAT-PAD-09
lhb      BRK-PAD-01, BOG-FRM-11
A lookup per term instead of scanning every row: like a book's index.`},
    query: {f: "Query", l: "json", c: `GET /parts/_search
{ "query": { "bool": {
    "must":   { "match": { "name": { "query": "brake pad lhb", "fuzziness": "AUTO" } } },
    "filter": { "range": { "inStock": { "gt": 0 } } } } } }
// match: analysed the same way, scored by BM25
// filter: yes/no, not scored, cached`},
    score: {f: "Scoring", l: "text", c: `BM25 ranks documents by how often the terms appear in them
and how rare each term is overall: "lhb" is rare -> worth more.
BRK-PAD-01 matches all three terms -> top result`},
    sync: {f: "Keeping it in sync", l: "text", c: `Elasticsearch is a secondary index, NOT the source of truth.
Write to PostgreSQL first, then index:
  outbox table + worker, or CDC (Debezium reading the WAL into Kafka)
Searches are near real time: new docs visible after refresh (default 1 s).
Rebuild the index from PostgreSQL whenever the mapping changes.`}
  },
  steps: [
    {path: ["pg", "cdc", "an"], chip: "part changed", code: "sync", hl: [0, 1, 2, 3], k: "Sync",
     t: "PostgreSQL stays the source of truth", b: "Parts are written to PostgreSQL. A change event, from an outbox table or change data capture, tells an indexer to update Elasticsearch.",
     key: "Search indexes are derived data: rebuildable from the source.", set: {q: {cls: "dim"}}},
    {path: ["an"], chip: "Brake Pads for LHB…", code: "doc", hl: [0, 1, 2, 3], k: "Document",
     t: "Each part becomes a JSON document", b: "The indexer sends the part as a document. Text fields like name are analysed; keyword fields like sku and category are stored as exact values."},
    {path: ["an", "inv"], chip: "brake | pad | lhb", code: "analyze", hl: [0, 1, 2, 3, 4], k: "Analyze",
     t: "Analysis turns text into terms", b: "The analyzer splits text into tokens, lowercases them and stems words, so \"Pads\" and \"pad\" match. Choosing analyzers decides what counts as a match.",
     set: {an: {cls: "good"}}},
    {path: ["an", "inv"], chip: "term → ids", code: "inverted", hl: [0, 1, 2, 3, 4], k: "Inverted index",
     t: "An inverted index maps terms to documents", b: "For each term, Elasticsearch stores the documents that contain it. Finding matches is a few lookups, not a scan. A LIKE '%pad%' in SQL can't use a normal index at all.",
     set: {inv: {cls: "good"}}},
    {path: ["q", "inv"], chip: "match + fuzzy", code: "query", hl: [0, 1, 2, 3, 4, 5], k: "Query",
     t: "The query is analysed the same way", b: "\"brake pad lhb\" becomes the same terms, with fuzziness tolerating typos. Filters like in-stock are yes/no checks that don't affect the score and are cached.",
     set: {q: {cls: ""}}},
    {path: ["inv", "q"], chip: "BM25 ranking", back: true, code: "score", hl: [0, 1, 2], k: "Score",
     t: "Results are ranked by relevance", b: "BM25 scores documents higher when they contain more of the query terms and when those terms are rare. The LHB brake pad wins.",
     set: {q: {cls: "good", s: "BRK-PAD-01 first"}}},
    {path: ["pg", "cdc", "an", "inv"], chip: "refresh 1 s", code: "sync", hl: [3, 4], k: "Near real time",
     t: "Search lags writes slightly", b: "New documents become searchable after a refresh, about a second. Design screens so that's acceptable, and keep the ability to rebuild the index from PostgreSQL."}
  ]
});

lesson({
  id: "db-timeseries", title: "Time-series and analytics stores",
  intro: "Every coach sends a temperature reading every 10 seconds, and managers want monthly trends by depot. Why a row store struggles, and how time-series and columnar stores handle it.",
  w: 1240, h: 460,
  nodes: {
    sensors: {x: 140, y: 230, w: 200, t: "Sensors", s: "100k readings/min"},
    ts: {x: 520, y: 110, w: 250, t: "Time-series DB", s: "TimescaleDB, InfluxDB"},
    col: {x: 520, y: 360, w: 250, t: "Columnar store", s: "ClickHouse, BigQuery"},
    roll: {x: 950, y: 110, w: 230, t: "Rollups", s: "1 min → 1 h → 1 day"},
    dash: {x: 950, y: 360, w: 230, t: "Dashboards", s: "trends by depot"}
  },
  edges: [["sensors","ts"],["sensors","col"],["ts","roll"],["col","dash"],["roll","dash"]],
  code: {
    shape: {f: "The shape of the data", l: "text", c: `Append-only, arrives in time order, almost never updated
Queries: ranges of time, aggregated (avg, max, percentiles)
Recent data is hot; old data is rarely read in detail
Volume: 100k/min = ~4.3 billion rows a month`},
    hyper: {f: "TimescaleDB hypertable", l: "sql", c: `CREATE TABLE readings (ts timestamptz NOT NULL, coach text, depot text, temp real);
SELECT create_hypertable('readings', by_range('ts', INTERVAL '1 day'));
-- automatically partitioned into daily chunks, still plain PostgreSQL SQL`},
    rollup: {f: "Continuous aggregates and retention", l: "sql", c: `CREATE MATERIALIZED VIEW hourly WITH (timescaledb.continuous) AS
SELECT time_bucket('1 hour', ts) AS hour, depot, avg(temp), max(temp)
FROM readings GROUP BY hour, depot;

SELECT add_retention_policy('readings', INTERVAL '30 days');   -- raw data
-- keep hourly rollups for years at a fraction of the size`},
    columnar: {f: "Why columnar is fast for analytics", l: "text", c: `Row store:    reads every column of every row
Column store: reads only the columns the query names (depot, temp, ts)
Similar values stored together compress 10x or more
Vectorised execution scans billions of values per second`},
    ch: {f: "ClickHouse query", l: "sql", c: `SELECT depot, toStartOfMonth(ts) AS month, avg(temp), quantile(0.95)(temp)
FROM readings
WHERE ts >= now() - INTERVAL 12 MONTH
GROUP BY depot, month ORDER BY depot, month;`},
    oltp: {f: "Keep workloads apart", l: "text", c: `OLTP (PostgreSQL):  many small reads/writes, transactions, current state
OLAP (columnar):    few huge scans and aggregations over history
Running big analytics on the OLTP primary slows the live app.
Stream changes into the analytics store (CDC, Kafka) instead.`}
  },
  steps: [
    {path: ["sensors"], chip: "4 billion rows/month", code: "shape", hl: [0, 1, 2, 3], k: "Shape",
     t: "Time-series data has a distinctive shape", b: "Readings are append-only, arrive in time order, and are queried as aggregated time ranges. Recent data matters most. A general-purpose row table works at first, then slows as billions of rows build up.",
     set: {roll: {cls: "dim"}, dash: {cls: "dim"}, col: {cls: "dim"}}},
    {path: ["sensors", "ts"], chip: "daily chunks", code: "hyper", hl: [0, 1, 2], k: "Time-series DB",
     t: "Time-series databases partition by time automatically", b: "TimescaleDB, an extension to PostgreSQL, turns a table into a hypertable split into time chunks. Recent chunks stay in memory and queries only touch the chunks in range.",
     set: {ts: {cls: "good"}}},
    {path: ["ts", "roll"], chip: "hourly averages", code: "rollup", hl: [0, 1, 2, 4], k: "Rollups",
     t: "Roll up and expire old detail", b: "Continuous aggregates keep hourly summaries up to date. Raw readings are dropped after 30 days while hourly data is kept for years: most questions about last year don't need 10-second detail.",
     key: "Downsample old data; keep detail only where it's needed.", set: {roll: {cls: "good"}}},
    {path: ["sensors", "col"], chip: "columns, not rows", code: "columnar", hl: [0, 1, 2, 3], k: "Columnar",
     t: "Columnar stores read only what they need", b: "Analytics queries touch a few columns over many rows. Column stores keep each column together, compress them heavily and scan only the columns named in the query.",
     set: {col: {cls: "good"}, ts: {cls: ""}}},
    {path: ["col", "dash"], chip: "12-month trend", code: "ch", hl: [0, 1, 2, 3], k: "Analytics",
     t: "Years of history in seconds", b: "A query over a year of readings per depot, with averages and 95th percentiles, runs in seconds on ClickHouse or BigQuery.",
     set: {dash: {cls: "good"}}},
    {path: ["roll", "dash"], chip: "OLTP ≠ OLAP", code: "oltp", hl: [0, 1, 2, 3], k: "Separate",
     t: "Keep analytics off the transactional database", b: "Large scans on the production primary compete with live traffic. Stream data into a separate analytics store and let each system do what it's built for."}
  ]
});
