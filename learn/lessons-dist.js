// Module 7, distributed systems fundamentals.

lesson({
  id: "dist-scale", title: "Scaling up vs scaling out",
  intro: "The jobs API is at 90% CPU at peak. You can buy a bigger machine or run more machines. Compare both, and see what scaling out demands from your design.",
  w: 1240, h: 460,
  frames: [{x: 30, y: 36, w: 520, h: 410, label: "Scale up (vertical)"}, {x: 580, y: 36, w: 630, h: 410, label: "Scale out (horizontal)"}],
  nodes: {
    small: {x: 160, y: 140, w: 200, t: "4 vCPU, 16 GB", s: "CPU 90%"},
    big: {x: 380, y: 330, w: 220, t: "32 vCPU, 128 GB", s: "CPU 15%"},
    lb: {x: 700, y: 240, w: 180, t: "Load balancer", s: "spreads requests"},
    n1: {x: 1020, y: 110, w: 200, t: "Instance 1", s: "4 vCPU"},
    n2: {x: 1020, y: 240, w: 200, t: "Instance 2", s: "4 vCPU"},
    n3: {x: 1020, y: 370, w: 200, t: "Instance 3", s: "4 vCPU"}
  },
  edges: [["small","big"],["lb","n1"],["lb","n2"],["lb","n3"]],
  code: {
    up: {f: "Scale up", l: "text", c: `Move to a bigger machine.
+ no code changes, no distributed problems
+ great for databases (one primary is simplest)
- a hard ceiling: the biggest machine available
- one machine = one failure domain; resizing often means downtime
- price grows faster than size at the top end`},
    out: {f: "Scale out", l: "text", c: `Run N copies behind a load balancer.
+ add capacity in small steps, even automatically
+ survives losing an instance
+ commodity sizes are cheap
- every instance must be interchangeable: no local state
- shared resources (DB, cache) become the next bottleneck`},
    req: {f: "Requirements for scaling out", l: "text", c: `Stateless instances (sessions in Redis or tokens, files in object storage)
Idempotent request handling (retries can hit another instance)
Health checks so the LB drops bad instances
Config from the environment, not from the machine`},
    auto: {f: "Autoscaling (Kubernetes HPA)", l: "yaml", c: `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
spec:
  minReplicas: 3
  maxReplicas: 20
  metrics:
    - type: Resource
      resource: { name: cpu, target: { type: Utilization, averageUtilization: 60 } }`},
    next: {f: "The next bottleneck", l: "text", c: `20 app instances x 10 DB connections = 200 connections
The database is now the limit: replicas, caching, query fixes.
Scaling out moves the bottleneck; find it again after each step.`}
  },
  steps: [
    {path: ["small"], chip: "CPU 90%", code: "up", hl: [0], k: "The problem",
     t: "One instance is running out of capacity", b: "At peak the jobs API runs at 90% CPU and latency climbs.",
     set: {small: {cls: "bad"}, big: {cls: "dim"}, lb: {cls: "dim"}, n1: {cls: "dim"}, n2: {cls: "dim"}, n3: {cls: "dim"}}},
    {path: ["small", "big"], chip: "resize", code: "up", hl: [0, 1, 2, 3, 4, 5, 6], k: "Scale up",
     t: "Scale up: a bigger machine", b: "Moving to 32 vCPUs fixes it with no code changes. It's often the right first step, especially for databases. But there's a ceiling, it's still one point of failure, and big machines cost disproportionately more.",
     set: {small: {cls: "dim"}, big: {cls: "good"}}},
    {path: ["lb", "n1", "lb", "n2", "lb", "n3"], chip: "round robin", code: "out", hl: [0, 1, 2, 3, 4, 5], k: "Scale out",
     t: "Scale out: more copies behind a load balancer", b: "Three normal-sized instances share the traffic. Capacity grows in small steps, and losing one instance loses a third of capacity, not all of it.",
     key: "Scale up is simpler; scale out has no ceiling and survives failures.", set: {big: {cls: "dim"}, lb: {cls: "good"}, n1: {cls: "good"}, n2: {cls: "good"}, n3: {cls: "good"}}},
    {path: ["lb", "n2"], chip: "any instance", code: "req", hl: [0, 1, 2, 3], k: "Requirements",
     t: "Instances must be interchangeable", b: "Any request may land on any instance. That means no sessions or files kept locally, safe retries, and health checks.",
     set: {n2: {cls: "good", s: "no local state"}}},
    {path: ["lb", "n3"], chip: "HPA 3 → 20", code: "auto", hl: [3, 4, 5, 6, 7], k: "Autoscale",
     t: "Scale automatically with load", b: "A Kubernetes HorizontalPodAutoscaler adds pods when average CPU passes 60% and removes them when it drops.",
     set: {n3: {cls: "good", s: "+ autoscaled"}}},
    {path: ["n1", "n2", "n3"], chip: "DB is next", code: "next", hl: [0, 1, 2], k: "Next bottleneck",
     t: "Scaling out moves the bottleneck", b: "Twenty app instances now hammer one database. Each scaling step reveals the next limit; measure again after every change.",
     set: {n1: {cls: ""}, n2: {cls: ""}, n3: {cls: "bad", s: "DB saturated"}}}
  ]
});

lesson({
  id: "dist-lb", title: "Load balancing: L4 vs L7 and algorithms",
  intro: "Requests arrive at a load balancer in front of four instances. See what a layer-4 balancer can and can't see compared with layer 7, and how each algorithm chooses an instance.",
  w: 1240, h: 470,
  nodes: {
    client: {x: 130, y: 230, w: 180, t: "Clients", s: "HTTPS"},
    l4: {x: 420, y: 120, w: 210, t: "L4 balancer", s: "TCP: IP + port"},
    l7: {x: 420, y: 340, w: 210, t: "L7 balancer", s: "HTTP: path, headers"},
    a: {x: 820, y: 70, w: 190, t: "Instance A", s: "12 active"},
    b: {x: 820, y: 180, w: 190, t: "Instance B", s: "3 active"},
    c: {x: 820, y: 290, w: 190, t: "Instance C", s: "8 active"},
    d: {x: 820, y: 400, w: 190, t: "Instance D", s: "unhealthy"},
    algo: {x: 1130, y: 230, w: 190, t: "Algorithm", s: "who's next?"}
  },
  edges: [["client","l4"],["client","l7"],["l4","a"],["l4","b"],["l7","c"],["l7","d"],["l7","algo"]],
  code: {
    l4: {f: "Layer 4", l: "text", c: `Sees: source/destination IP and port (TCP/UDP)
Forwards whole connections; never decrypts or parses HTTP
+ extremely fast, protocol-agnostic (databases, gRPC, anything)
- can't route by URL; one long-lived connection sticks to one backend
Examples: AWS NLB, GCP passthrough LB, IPVS`},
    l7: {f: "Layer 7", l: "text", c: `Terminates TLS, parses HTTP
Routes by host, path, header, cookie: /api -> API, /static -> CDN origin
Retries, timeouts, header injection, per-request balancing
- more CPU per request
Examples: nginx, Envoy, AWS ALB, GCP HTTPS LB`},
    rr: {f: "Algorithms", l: "text", c: `Round robin          A, B, C, A, B, C ...  (simple; ignores load)
Weighted round robin bigger instances get more
Least connections    send to the one with fewest active: B (3)
Least response time  fastest recent responses
Power of two choices pick 2 at random, take the less loaded one
Consistent hashing   same key -> same instance (caches, sticky data)`},
    health: {f: "Health checks", l: "text", c: `Active: GET /actuator/health/readiness every 5 s
Passive: eject an instance after N consecutive 5xx (outlier detection)
D fails its checks -> removed from rotation until healthy again`},
    sticky: {f: "Sticky sessions", l: "text", c: `Cookie or IP affinity pins a user to one instance.
Needed only if instances hold session state; hurts balance and
failover. Prefer stateless instances.`},
    grpc: {f: "Long-lived connections", l: "text", c: `gRPC/HTTP2 multiplexes many requests over ONE connection.
An L4 balancer pins it to one backend: no balancing at all.
Use an L7 (HTTP/2-aware) proxy or client-side balancing.`}
  },
  steps: [
    {path: ["client", "l4", "a"], chip: "TCP connection", code: "l4", hl: [0, 1, 2, 3, 4], k: "Layer 4",
     t: "L4 balances connections, blindly", b: "A layer-4 balancer forwards TCP connections by address and port. It's very fast and works for any protocol, but it can't see URLs or headers.",
     set: {l7: {cls: "dim"}, c: {cls: "dim"}, d: {cls: "dim"}, algo: {cls: "dim"}}},
    {path: ["client", "l7", "c"], chip: "GET /api/jobs", code: "l7", hl: [0, 1, 2, 3, 4], k: "Layer 7",
     t: "L7 understands HTTP", b: "A layer-7 balancer terminates TLS, reads each request, and can route by path or header, retry, and balance individual requests rather than whole connections.",
     key: "L4: fast and blind. L7: smart, per request.", set: {l7: {cls: "good"}, c: {cls: ""}, l4: {cls: "dim"}}},
    {path: ["l7", "algo", "l7", "c"], chip: "least connections", code: "rr", hl: [0, 1, 2, 3, 4, 5], k: "Algorithms",
     t: "The algorithm picks an instance", b: "Round robin ignores load. Least connections would choose B, with 3 active requests. Power-of-two-choices gets most of the benefit cheaply. Consistent hashing keeps a key on the same instance.",
     set: {algo: {cls: "good"}, b: {cls: "good"}}},
    {path: ["l7", "d"], chip: "health check fails", code: "health", hl: [0, 1, 2], k: "Health",
     t: "Unhealthy instances are removed", b: "Active health checks and passive outlier detection take D out of rotation, so users don't hit it.",
     set: {d: {cls: "bad", s: "out of rotation"}}},
    {path: ["client", "l7", "a"], chip: "sticky cookie", code: "sticky", hl: [0, 1, 2], k: "Sticky",
     t: "Avoid sticky sessions if you can", b: "Pinning users to instances keeps local sessions working but unbalances load and breaks on failover. Stateless instances make stickiness unnecessary.",
     set: {b: {cls: ""}}},
    {path: ["client", "l4", "b"], chip: "1 HTTP/2 conn", code: "grpc", hl: [0, 1, 2], k: "gRPC",
     t: "Long-lived connections defeat L4 balancing", b: "gRPC sends many requests over one connection. Through an L4 balancer, all of them go to one instance. Use an HTTP/2-aware L7 proxy or client-side balancing.",
     key: "Balance requests, not connections, for HTTP/2 and gRPC.", set: {l4: {cls: "bad", s: "all traffic to B"}, b: {cls: "bad"}}}
  ]
});

lesson({
  id: "dist-stateless", title: "Stateless services and where session state goes",
  intro: "A user logs in on instance A; their next request lands on instance B, which has never heard of them. Move the state out of the instances and both can serve them.",
  w: 1240, h: 460,
  nodes: {
    user: {x: 130, y: 230, w: 180, t: "User", s: "logged in"},
    lb: {x: 400, y: 230, w: 180, t: "Load balancer", s: "round robin"},
    a: {x: 700, y: 120, w: 200, t: "Instance A", s: "session in memory"},
    b: {x: 700, y: 340, w: 200, t: "Instance B", s: "who are you?"},
    redis: {x: 1070, y: 120, w: 210, t: "Redis", s: "shared sessions"},
    s3: {x: 1070, y: 340, w: 210, t: "Object storage", s: "uploaded files"}
  },
  edges: [["user","lb"],["lb","a"],["lb","b"],["a","redis"],["b","redis"],["b","s3"]],
  code: {
    problem: {f: "Local state", l: "text", c: `HttpSession on instance A holds userId and cart.
Next request -> instance B -> no session -> redirected to login.
Uploads saved to A's local disk are missing on B.
A restarts or is scaled down -> everything it held is gone.`},
    redis: {f: "Spring Session with Redis", l: "yaml", c: `# dependency: spring-session-data-redis
spring:
  session:
    redis:
      namespace: jobs:session
    timeout: 30m
# HttpSession now lives in Redis; any instance can read it`},
    jwt: {f: "Or no server session: tokens", l: "text", c: `Login returns a signed JWT; the client sends it on every request.
Any instance verifies the signature: no lookup at all.
Trade-off: hard to revoke before expiry -> keep access tokens short-lived.`},
    files: {f: "Files and other state", l: "text", c: `Uploads       -> object storage (GCS, S3), store the URL
Caches        -> fine locally if losing them is OK; shared ones in Redis
Scheduled jobs -> one runner via a lock (ShedLock) or a separate worker
WebSockets    -> connection is local; publish messages via Redis/Kafka`},
    test: {f: "The stateless test", l: "text", c: `Can you kill any instance at any moment, and start a new one,
without a user noticing (beyond an in-flight request retrying)?
If yes, the service is stateless.`}
  },
  steps: [
    {path: ["user", "lb", "a"], chip: "login", code: "problem", hl: [0], k: "Login",
     t: "The session is stored on one instance", b: "The user logs in and instance A keeps their session in memory.",
     set: {redis: {cls: "dim"}, s3: {cls: "dim"}, a: {cls: "good"}}},
    {path: ["user", "lb", "b"], chip: "GET /jobs", code: "problem", hl: [1, 2, 3], k: "Lost",
     t: "The next request goes elsewhere", b: "The load balancer sends the next request to B, which has no session. The user is asked to log in again. If A restarts, every session on it disappears.",
     key: "State on an instance ties users to that instance.", set: {b: {cls: "bad"}}},
    {path: ["a", "redis", "b", "redis"], chip: "session:9f2c", code: "redis", hl: [0, 1, 2, 3, 4, 5, 6], k: "Shared store",
     t: "Move sessions to a shared store", b: "With Spring Session, the HttpSession lives in Redis. Any instance reads it by session id, so it doesn't matter where requests land.",
     set: {redis: {cls: "good"}, b: {cls: "good", s: "finds the session"}}},
    {path: ["user", "lb", "b"], chip: "Bearer JWT", code: "jwt", hl: [0, 1, 2], k: "Tokens",
     t: "Or carry identity in a signed token", b: "With JWTs, each request proves who the user is. Instances verify the signature without looking anything up. Short expiry limits the revocation problem.",
     set: {redis: {cls: "dim"}}},
    {path: ["b", "s3"], chip: "upload.pdf", code: "files", hl: [0, 1, 2, 3, 4], k: "Other state",
     t: "Move files and jobs out too", b: "Uploads go to object storage, scheduled jobs run once via a lock, and live connections publish through a shared channel. Each piece of state gets a home outside the instance.",
     set: {s3: {cls: "good"}}},
    {path: ["lb", "a", "lb", "b"], chip: "kill any pod", code: "test", hl: [0, 1, 2], k: "Test",
     t: "The test: kill any instance at any time", b: "If any instance can disappear and be replaced without users noticing, the service is stateless, and it can scale out and deploy freely.",
     key: "Stateless instances are disposable, and that's the point.", set: {a: {cls: "dim"}, redis: {cls: "good"}}}
  ]
});

lesson({
  id: "dist-cap", title: "CAP and PACELC in plain terms",
  intro: "Two data centres hold copies of stock levels. The link between them breaks. Each side must choose: keep answering (and maybe be wrong) or refuse (and be right).",
  w: 1240, h: 460,
  nodes: {
    u1: {x: 130, y: 120, w: 180, t: "Delhi users", s: "issue stock"},
    dc1: {x: 450, y: 120, w: 220, t: "Delhi DC", s: "copy of stock"},
    dc2: {x: 850, y: 120, w: 220, t: "Mumbai DC", s: "copy of stock"},
    u2: {x: 1130, y: 120, w: 170, t: "Mumbai users", s: "issue stock"},
    choice: {x: 650, y: 360, w: 300, t: "During a partition", s: "consistency or availability?"}
  },
  edges: [["u1","dc1"],["dc1","dc2"],["dc2","u2"],["dc1","choice"],["dc2","choice"]],
  code: {
    cap: {f: "CAP", l: "text", c: `Consistency       every read sees the latest write (linearizable)
Availability      every request to a working node gets an answer
Partition         the network between nodes can fail
Networks DO fail, so P isn't optional. During a partition you
must choose between C and A.`},
    cp: {f: "Choose consistency (CP)", l: "text", c: `Mumbai can't reach Delhi to agree on stock.
It refuses: "503, try again later" for issues.
No overselling, but Mumbai users are blocked.
Examples: etcd, ZooKeeper, a single-primary DB with sync replication.`},
    ap: {f: "Choose availability (AP)", l: "text", c: `Both sides keep accepting issues.
Both sell the last 4 brake pads -> stock goes to -4 after healing.
Needs conflict resolution: last-write-wins, merge, or compensation.
Examples: Cassandra, DynamoDB (default reads), DNS.`},
    pacelc: {f: "PACELC", l: "text", c: `If Partition: choose Availability or Consistency
Else (normal operation): choose Latency or Consistency
Even without failures, waiting for a remote replica to confirm costs
latency. Async replication = fast but briefly stale.`},
    real: {f: "In practice", l: "text", c: `It's per operation, not per system:
  stock issue / payments -> consistency (CP)
  product catalogue, likes, analytics -> availability (AP)
Many databases let you tune it per query (quorum reads, consistency levels).`}
  },
  steps: [
    {path: ["u1", "dc1", "dc2", "u2"], chip: "replicate", code: "cap", hl: [0, 1, 2], k: "Normal",
     t: "Normally, both copies stay in sync", b: "Writes in either data centre replicate to the other. Everyone sees the same stock.",
     set: {choice: {cls: "dim"}}},
    {path: ["dc1", "dc2"], chip: "link down", code: "cap", hl: [2, 3, 4, 5], k: "Partition",
     t: "Then the network partitions", b: "The link between the data centres fails. Both sides are up, but they can't talk. Partitions aren't optional; real networks have them.",
     key: "When the network splits, you can't have both consistency and availability.", set: {dc1: {cls: "bad", s: "can't reach Mumbai"}, dc2: {cls: "bad", s: "can't reach Delhi"}, choice: {cls: ""}}},
    {path: ["u2", "dc2", "choice"], chip: "503: try later", code: "cp", hl: [0, 1, 2, 3], k: "CP",
     t: "Choose consistency: refuse until healed", b: "Mumbai refuses stock issues it can't coordinate. Data stays correct, but those users can't work until the link returns.",
     set: {u2: {cls: "bad", s: "blocked"}, choice: {cls: "good", s: "CP: correct, unavailable"}}},
    {path: ["u1", "dc1", "u2", "dc2"], chip: "both sell last 4", code: "ap", hl: [0, 1, 2, 3], k: "AP",
     t: "Choose availability: answer, reconcile later", b: "Both sides keep accepting issues. Users can work, but both might issue the last four pads. After healing, the conflict must be resolved.",
     set: {u2: {cls: "good", s: "keeps working"}, u1: {cls: "good"}, choice: {cls: "bad", s: "AP: available, conflicts"}}},
    {path: ["dc1", "dc2"], chip: "wait or not?", code: "pacelc", hl: [0, 1, 2, 3], k: "PACELC",
     t: "PACELC: there's a trade-off even without failures", b: "When the network is fine, waiting for the other data centre to confirm each write is slower. You choose between low latency and strong consistency all the time, not just during outages.",
     set: {dc1: {cls: "", s: "copy of stock"}, dc2: {cls: "", s: "copy of stock"}, choice: {cls: "", s: "latency or consistency?"}}},
    {path: ["choice"], chip: "per operation", code: "real", hl: [0, 1, 2, 3], k: "In practice",
     t: "Decide per operation", b: "Stock issues and payments favour consistency. Catalogue views and analytics favour availability. Many databases let you choose per query.",
     key: "CAP is a per-operation decision about what happens during failures.", set: {u1: {cls: ""}, u2: {cls: ""}}}
  ]
});

lesson({
  id: "dist-consistency", title: "Consistency models",
  intro: "A technician updates a job's status and a supervisor reads it from another replica. What each sees depends on the consistency model. From strongest to weakest, with what each costs.",
  w: 1240, h: 470,
  nodes: {
    w: {x: 140, y: 120, w: 200, t: "Technician", s: "writes CLOSED"},
    r: {x: 140, y: 350, w: 200, t: "Supervisor", s: "reads status"},
    rep1: {x: 560, y: 120, w: 220, t: "Replica 1", s: "CLOSED"},
    rep2: {x: 560, y: 350, w: 220, t: "Replica 2", s: "OPEN (behind)"},
    ladder: {x: 1000, y: 235, w: 280, t: "Strong → eventual", s: "cost ↓, anomalies ↑"}
  },
  edges: [["w","rep1"],["r","rep2"],["rep1","rep2"],["rep2","ladder"]],
  code: {
    lin: {f: "Linearizable (strong)", l: "text", c: `Once a write completes, every later read anywhere sees it.
Behaves like a single copy. Needs coordination (consensus, a single leader)
on every operation: slower, and unavailable during partitions.`},
    seq: {f: "Sequential / causal", l: "text", c: `Sequential: everyone sees operations in the same order (maybe delayed).
Causal: if B happened because of A, everyone sees A before B.
  "job assigned" is always seen before "job closed" by the same tech.
Unrelated writes may be seen in different orders.`},
    session: {f: "Session guarantees", l: "text", c: `Read-your-writes     you always see your own updates
Monotonic reads      you never see time go backwards
Monotonic writes     your writes apply in order
Implemented with sticky replicas or version tokens per client.`},
    eventual: {f: "Eventual", l: "text", c: `If writes stop, all replicas eventually agree.
No promise about WHEN, or what you see meanwhile.
Fast and highly available.`},
    back: {f: "Monotonic reads violated", l: "text", c: `Supervisor refreshes: replica 1 -> CLOSED
Refreshes again:       replica 2 -> OPEN
The job appears to reopen. Users find this deeply confusing.
Fix: stick a user to one replica, or track the version they've seen.`},
    pick: {f: "Choosing", l: "text", c: `Money, stock, unique usernames -> linearizable
Collaboration, comment threads  -> causal
User-facing dashboards          -> eventual + read-your-writes + monotonic reads
Counters, analytics             -> eventual`}
  },
  steps: [
    {path: ["w", "rep1", "rep2"], chip: "CLOSED", code: "lin", hl: [0, 1, 2], k: "Linearizable",
     t: "Strongest: behave like one copy", b: "With linearizability, once the technician's write succeeds, every read anywhere returns CLOSED. It requires coordination on every operation, so it's slower and suffers during partitions.",
     set: {rep2: {cls: "good", s: "CLOSED"}, ladder: {cls: "dim"}}},
    {path: ["w", "rep1"], chip: "assigned → closed", code: "seq", hl: [0, 1, 2, 3], k: "Causal",
     t: "Causal: cause before effect, everywhere", b: "Causal consistency guarantees that related events appear in order: nobody sees a job closed before it was assigned. Unrelated updates may appear in different orders on different replicas.",
     set: {rep2: {cls: "", s: "OPEN (behind)"}}},
    {path: ["r", "rep2"], chip: "still OPEN", code: "eventual", hl: [0, 1, 2], k: "Eventual",
     t: "Eventual: they'll agree, sometime", b: "With eventual consistency, replica 2 will catch up, but right now the supervisor sees OPEN. Fast and available, with no promise about timing.",
     set: {rep2: {cls: "bad"}}},
    {path: ["r", "rep1", "r", "rep2"], chip: "CLOSED, then OPEN", code: "back", hl: [0, 1, 2, 3], k: "Going backwards",
     t: "Without care, time goes backwards", b: "Two refreshes hit different replicas: CLOSED, then OPEN. The job seems to reopen. Monotonic reads prevent this by keeping a user on replicas at least as new as what they've seen.",
     key: "Users notice going backwards far more than slight delay.", set: {r: {cls: "bad", s: "confused"}}},
    {path: ["w", "rep1", "w"], chip: "read your writes", code: "session", hl: [0, 1, 2, 3], k: "Session",
     t: "Session guarantees fix what users notice", b: "Read-your-writes and monotonic reads, per user session, make an eventually consistent system feel consistent to each person.",
     set: {r: {cls: ""}, rep2: {cls: ""}, w: {cls: "good", s: "sees own write"}}},
    {path: ["rep2", "ladder"], chip: "choose", code: "pick", hl: [0, 1, 2, 3], k: "Choose",
     t: "Pick the weakest model that's still correct", b: "Stronger models cost latency and availability. Use strong consistency for money and stock, and eventual plus session guarantees for most screens.",
     set: {ladder: {cls: "good"}}}
  ]
});

lesson({
  id: "dist-retries", title: "Timeouts, retries, backoff and jitter",
  intro: "The pricing service hiccups. Every caller retries immediately, three times, and turns a 2-second blip into a 10-minute outage. Here's how to retry without making things worse.",
  w: 1240, h: 460,
  nodes: {
    callers: {x: 140, y: 230, w: 210, t: "500 callers", s: "order pods"},
    retry: {x: 500, y: 230, w: 230, t: "Retry policy", s: "how and when"},
    svc: {x: 900, y: 230, w: 230, t: "Pricing service", s: "capacity 1,000 /s"},
    budget: {x: 500, y: 400, w: 230, t: "Retry budget", s: "≤ 10% extra"}
  },
  edges: [["callers","retry"],["retry","svc"],["retry","budget"]],
  code: {
    storm: {f: "The retry storm", l: "text", c: `Normal load: 800 req/s. Pricing slows for 2 seconds.
Every failed call retries immediately, 3 times:
800 -> 1,600 -> 2,400 -> 3,200 req/s
The service can't recover: the retries ARE the outage.`},
    what: {f: "What to retry", l: "text", c: `Retry: timeouts, 503, 429 (honour Retry-After), connection resets
Don't:  400, 401, 403, 404, 409 -- retrying won't change the answer
Only retry idempotent operations (or ones with an idempotency key)`},
    backoff: {f: "Exponential backoff with jitter", l: "java", c: `RetryConfig cfg = RetryConfig.custom()
    .maxAttempts(3)
    .intervalFunction(IntervalFunction.ofExponentialRandomBackoff(
        Duration.ofMillis(100), 2.0, 0.5))      // ~100 ms, ~200 ms ... randomised
    .retryOnException(e -> e instanceof TimeoutException)
    .build();
// Resilience4j. "Full jitter": sleep = random(0, base * 2^attempt)`},
    jitter: {f: "Why jitter", l: "text", c: `Without jitter: all 500 callers retry at exactly +100 ms, +200 ms...
synchronised waves hit the recovering service.
With jitter: retries spread across the interval -> smooth load.`},
    budget: {f: "Retry budgets and deadlines", l: "text", c: `Budget: retries may add at most 10% to normal traffic; beyond that, fail.
Deadline: the user gave 2 s in total. Don't start a retry that can't finish
in the time left; pass the remaining deadline downstream (gRPC does this).
Retry at ONE layer: 3 layers x 3 retries = 27 calls per request.`},
    timeout: {f: "Timeouts come first", l: "text", c: `Without a timeout there is nothing to retry: the call just hangs.
Set timeouts per call from the dependency's real latency (p99 + margin).`}
  },
  steps: [
    {path: ["callers", "retry", "svc"], chip: "2 s hiccup", code: "timeout", hl: [0, 1], k: "Timeouts",
     t: "Start with a timeout", b: "Each call has a timeout based on pricing's normal latency, so a slow call fails quickly instead of hanging. Now there's something to retry.",
     set: {budget: {cls: "dim"}, svc: {cls: "bad", s: "slow for 2 s"}}},
    {path: ["callers", "retry", "svc", "retry", "svc"], chip: "×3 immediately", code: "storm", hl: [0, 1, 2, 3, 4], k: "Storm",
     t: "Naive retries multiply the load", b: "Every caller retries at once, three times. Load quadruples on a service that was already struggling, and it can't recover. The retries become the outage.",
     key: "Retries add load exactly when the system can least handle it.", set: {svc: {cls: "bad", s: "3,200 req/s: down"}}},
    {path: ["callers", "retry"], chip: "404? don't", code: "what", hl: [0, 1, 2], k: "What",
     t: "Retry only what can succeed", b: "Timeouts and 503s may succeed later. Client errors won't. And only retry operations that are safe to repeat.",
     set: {retry: {cls: "good"}}},
    {path: ["retry", "svc"], chip: "100 ms, 200 ms…", code: "backoff", hl: [0, 1, 2, 3, 4, 5, 6], k: "Backoff",
     t: "Back off exponentially", b: "Wait longer after each failure, roughly doubling. The struggling service gets breathing room.",
     set: {svc: {cls: "", s: "recovering"}}},
    {path: ["retry", "svc"], chip: "random spread", code: "jitter", hl: [0, 1, 2], k: "Jitter",
     t: "Add jitter so callers don't synchronise", b: "If every caller waits exactly 100 ms, they all return at the same instant. Randomising the delay spreads retries into a smooth trickle.",
     key: "Exponential backoff + jitter + a cap on attempts.", set: {svc: {cls: "good", s: "recovered"}}},
    {path: ["retry", "budget"], chip: "≤ 10% extra", code: "budget", hl: [0, 1, 2, 3, 4], k: "Budgets",
     t: "Cap retries with budgets and deadlines", b: "Limit retries to a small fraction of traffic, never retry past the caller's deadline, and retry at only one layer of the call chain.",
     set: {budget: {cls: "good"}}}
  ]
});

lesson({
  id: "dist-raft", title: "Leader election with Raft",
  intro: "Five nodes must agree on one leader and one ordered log, even when nodes crash. Watch a Raft election, log replication, and what happens when the leader dies.",
  w: 1240, h: 470,
  nodes: {
    n1: {x: 620, y: 90, w: 190, t: "Node 1", s: "follower, term 3"},
    n2: {x: 320, y: 200, w: 190, t: "Node 2", s: "follower, term 3"},
    n3: {x: 920, y: 200, w: 190, t: "Node 3", s: "follower, term 3"},
    n4: {x: 420, y: 380, w: 190, t: "Node 4", s: "follower, term 3"},
    n5: {x: 820, y: 380, w: 190, t: "Node 5", s: "follower, term 3"},
    client: {x: 130, y: 400, w: 170, t: "Client", s: "SET x = 7"}
  },
  edges: [["n1","n2"],["n1","n3"],["n1","n4"],["n1","n5"],["client","n4"]],
  code: {
    roles: {f: "Roles", l: "text", c: `Follower   passive; expects heartbeats from a leader
Candidate  asks for votes after hearing nothing for a random timeout
Leader     handles all writes, replicates its log, sends heartbeats
Time is divided into numbered TERMS; at most one leader per term.`},
    elect: {f: "Election", l: "text", c: `Node 1's election timeout (randomly 150-300 ms) fires first.
It becomes a candidate for term 4, votes for itself,
and sends RequestVote to the others.
Each node grants at most one vote per term, and only to a candidate
whose log is at least as up to date as its own.`},
    win: {f: "Majority", l: "text", c: `Node 1 gets votes from 2, 3, 4 (+ itself) = 4 of 5 -> leader for term 4
Majority of 5 = 3. Any two majorities overlap,
so two leaders can never win the same term.`},
    repl: {f: "Log replication", l: "text", c: `Client: SET x = 7 -> leader appends entry #42 (term 4)
AppendEntries to followers; once a MAJORITY have stored it,
the entry is committed and applied; the leader replies OK.
Followers learn the commit index with the next heartbeat.`},
    fail: {f: "Leader crash", l: "text", c: `Node 1 dies. Followers stop getting heartbeats.
Node 3 times out first -> candidate for term 5 -> wins 3 of 4 votes.
Committed entries are on a majority, so the new leader has them.
5 nodes tolerate 2 failures; 3 nodes tolerate 1.`},
    use: {f: "Where you meet Raft", l: "text", c: `etcd (Kubernetes' brain), Consul, CockroachDB, TiKV,
Kafka KRaft mode (replacing ZooKeeper), RabbitMQ quorum queues.
You rarely implement it; you rely on it for locks, config, leadership.`}
  },
  steps: [
    {path: ["n1"], chip: "roles", code: "roles", hl: [0, 1, 2, 3], k: "Roles",
     t: "Every node starts as a follower", b: "Followers wait for heartbeats from a leader. Time is divided into terms, each with at most one leader. Right now, nobody has heard from a leader.",
     set: {client: {cls: "dim"}}},
    {path: ["n1", "n2", "n1", "n3"], chip: "RequestVote t4", code: "elect", hl: [0, 1, 2, 3, 4], k: "Candidate",
     t: "A random timeout makes one node a candidate", b: "Node 1's randomised election timeout fires first. It starts term 4, votes for itself and asks the others for their votes. Randomness makes split votes rare.",
     set: {n1: {cls: "good", s: "candidate, term 4"}}},
    {path: ["n2", "n1", "n3", "n1", "n4", "n1"], chip: "vote granted", code: "win", hl: [0, 1, 2], k: "Leader",
     t: "A majority of votes makes a leader", b: "With 4 of 5 votes, node 1 leads term 4. Because any two majorities overlap, two leaders can't be elected in the same term.",
     key: "Majorities overlap: that single fact makes consensus safe.", set: {n1: {cls: "good", s: "LEADER, term 4"}, n2: {s: "follower, term 4"}, n3: {s: "follower, term 4"}, n4: {s: "follower, term 4"}, n5: {s: "follower, term 4"}}},
    {path: ["client", "n4", "n1", "n2", "n1", "n3"], chip: "entry #42", code: "repl", hl: [0, 1, 2, 3], k: "Replicate",
     t: "The leader replicates each write", b: "Writes go to the leader, which appends them to its log and sends them to followers. Once a majority has stored entry #42, it's committed and the client gets OK.",
     set: {client: {cls: "good"}, n2: {cls: "good"}, n3: {cls: "good"}}},
    {path: ["n1"], chip: "crash", code: "fail", hl: [0], k: "Failure",
     t: "The leader crashes", b: "Node 1 dies. Followers stop receiving heartbeats.",
     set: {n1: {cls: "bad", s: "down"}, client: {cls: ""}, n2: {cls: ""}}},
    {path: ["n3", "n2", "n3", "n4", "n3", "n5"], chip: "term 5", code: "fail", hl: [1, 2, 3, 4], k: "Re-election",
     t: "A new leader is elected within moments", b: "Node 3 times out first, starts term 5 and wins a majority of the remaining four. Every committed entry was on a majority, so the new leader already has it. Five nodes survive two failures.",
     set: {n3: {cls: "good", s: "LEADER, term 5"}}},
    {path: ["n3"], chip: "etcd, KRaft", code: "use", hl: [0, 1, 2], k: "In practice",
     t: "You use Raft more than you implement it", b: "etcd, Consul, CockroachDB and Kafka's KRaft mode are built on Raft. Knowing how it works explains their latency, quorum sizes and failure behaviour."}
  ]
});

lesson({
  id: "dist-quorum", title: "Quorums: N, R and W",
  intro: "Data is copied to N = 3 replicas. A write waits for W of them, a read asks R of them. Choose R and W, and see when a read is guaranteed to see the latest write.",
  w: 1240, h: 460,
  nodes: {
    client: {x: 140, y: 230, w: 200, t: "Client", s: "write v2, read"},
    coord: {x: 460, y: 230, w: 210, t: "Coordinator", s: "N = 3"},
    r1: {x: 860, y: 100, w: 210, t: "Replica A", s: "v1"},
    r2: {x: 860, y: 230, w: 210, t: "Replica B", s: "v1"},
    r3: {x: 860, y: 360, w: 210, t: "Replica C", s: "v1"}
  },
  edges: [["client","coord"],["coord","r1"],["coord","r2"],["coord","r3"]],
  code: {
    write: {f: "Write with W = 2", l: "text", c: `Coordinator sends v2 to all 3 replicas,
waits for 2 acknowledgements, then reports success.
Replica C is slow: still has v1 for now.`},
    overlap: {f: "Read with R = 2", l: "text", c: `Ask any 2 replicas: e.g. B (v2) and C (v1)
Return the newer version (by timestamp/version) -> v2
R + W > N  (2 + 2 > 3): every read set overlaps every write set,
so at least one replica in any read has the latest write.`},
    weak: {f: "R = 1, W = 1", l: "text", c: `R + W = 2, not > 3: read may hit only C -> v1 (stale)
Fastest, most available, eventually consistent.`},
    repair: {f: "Repairing stale replicas", l: "text", c: `Read repair: the coordinator saw C had v1 -> sends it v2
Hinted handoff: writes for a down replica are kept and replayed later
Anti-entropy: background Merkle-tree comparison between replicas`},
    tune: {f: "Tuning", l: "text", c: `N=3, W=2, R=2  balanced, tolerates 1 slow/down replica for both
N=3, W=3, R=1  fast reads, but any single failure blocks writes
N=3, W=1, R=3  fast writes, slow reads
Cassandra: consistency level QUORUM / ONE / ALL per query.`},
    caveat: {f: "Caveats", l: "text", c: `R + W > N gives overlap, not full linearizability:
concurrent writes, clock-based "newest", and sloppy quorums
during failures can still surprise you.`}
  },
  steps: [
    {path: ["client", "coord", "r1", "coord", "r2"], chip: "v2, W = 2", code: "write", hl: [0, 1, 2], k: "Write",
     t: "A write waits for W acknowledgements", b: "The coordinator sends v2 to all three replicas and returns success once two confirm. Replica C is slow and still holds v1.",
     set: {r1: {cls: "good", s: "v2"}, r2: {cls: "good", s: "v2"}, r3: {cls: "bad", s: "v1 (lagging)"}}},
    {path: ["client", "coord", "r2", "coord", "r3"], chip: "R = 2", code: "overlap", hl: [0, 1, 2, 3], k: "Read",
     t: "A read asks R replicas and takes the newest", b: "Reading from B and C returns v2 and v1. The coordinator returns the newer, v2. With R + W > N, any two replicas read must include one that took the write.",
     key: "R + W > N means read and write sets always overlap."},
    {path: ["client", "coord", "r3"], chip: "R = 1", code: "weak", hl: [0, 1], k: "Weak",
     t: "Smaller quorums trade freshness for speed", b: "With R = 1 and W = 1 the sets may not overlap: a read that hits only C returns stale v1. Fast and available, eventually consistent.",
     set: {client: {cls: "bad", s: "read v1 (stale)"}}},
    {path: ["coord", "r3"], chip: "read repair", code: "repair", hl: [0, 1, 2], k: "Repair",
     t: "Stale replicas get repaired", b: "When a read notices C is behind, the coordinator sends it v2. Hinted handoff and background anti-entropy repair what reads don't touch.",
     set: {r3: {cls: "good", s: "v2 (repaired)"}, client: {cls: "", s: "write v2, read"}}},
    {path: ["coord", "r1", "coord", "r2", "coord", "r3"], chip: "tune per query", code: "tune", hl: [0, 1, 2, 3], k: "Tune",
     t: "Tune R and W per workload", b: "W=2/R=2 tolerates one bad replica either way. Requiring all replicas makes one failure block operations. Systems like Cassandra let you choose per query."},
    {path: ["coord"], chip: "not quite strong", code: "caveat", hl: [0, 1, 2], k: "Caveats",
     t: "Overlap isn't the whole story", b: "Concurrent writes and timestamp-based conflict resolution can still give surprising results. Quorums give probabilistic freshness, not the full guarantees of consensus."}
  ]
});

lesson({
  id: "dist-clocks", title: "Clocks: Lamport and vector clocks",
  intro: "Two services log events with wall-clock times that disagree by 80 ms. To order events correctly you need logical clocks. Follow Lamport timestamps, then vector clocks.",
  w: 1240, h: 460,
  nodes: {
    a: {x: 200, y: 120, w: 220, t: "Service A", s: "clock 10:00:00.120"},
    b: {x: 200, y: 350, w: 220, t: "Service B", s: "clock 10:00:00.040"},
    la: {x: 640, y: 120, w: 240, t: "Lamport counter", s: "A: 0"},
    lb: {x: 640, y: 350, w: 240, t: "Lamport counter", s: "B: 0"},
    vc: {x: 1060, y: 235, w: 240, t: "Vector clock", s: "[A, B]"}
  },
  edges: [["a","la"],["b","lb"],["la","lb"],["la","vc"],["lb","vc"]],
  code: {
    wall: {f: "Wall clocks lie", l: "text", c: `A sends "job assigned" at A's 10:00:00.120
B receives it and logs "job started" at B's 10:00:00.090
B's clock is 80 ms behind: the log says started BEFORE assigned.
NTP keeps clocks close, never identical; clocks can also jump.`},
    lamport: {f: "Lamport clock rules", l: "text", c: `Each process keeps a counter L.
Before each local event or send: L = L + 1
Send the message with L attached.
On receive: L = max(L, received) + 1`},
    run: {f: "Example", l: "text", c: `A: assign job      L=1, send(1)
B: receives        L = max(0, 1) + 1 = 2   "job started" = 2
If X caused Y, then L(X) < L(Y).  1 < 2: correct order.
(But L(X) < L(Y) does NOT prove X caused Y.)`},
    vector: {f: "Vector clocks", l: "text", c: `Each process keeps a counter per process: [A, B]
A assigns:          [1, 0] -> sent to B
B receives, starts: [1, 1]
A edits notes:      [2, 0]  (hasn't heard from B)
Compare [2,0] and [1,1]: neither is <= the other -> CONCURRENT`},
    conflict: {f: "Detecting conflicts", l: "text", c: `X happened before Y  iff  every entry of V(X) <= V(Y), and they differ.
Otherwise the events are concurrent: a real conflict to merge.
Used by Dynamo-style stores (Riak) to keep sibling versions.`},
    practice: {f: "In practice", l: "text", c: `Order events per entity with versions or sequence numbers
Kafka offsets order events within a partition
Hybrid logical clocks (CockroachDB) mix wall time + counters
Google Spanner's TrueTime bounds clock uncertainty with GPS/atomic clocks`}
  },
  steps: [
    {path: ["a", "b"], chip: "job assigned", code: "wall", hl: [0, 1, 2, 3], k: "Wall clocks",
     t: "Wall clocks disagree", b: "A sends a message at its time 10:00:00.120. B, whose clock runs 80 ms behind, logs the reaction at 10:00:00.090. Sorting by timestamp puts the effect before the cause.",
     key: "Never order events across machines by wall-clock time alone.", set: {vc: {cls: "dim"}, b: {cls: "bad"}}},
    {path: ["a", "la"], chip: "L = 1", code: "lamport", hl: [0, 1, 2, 3], k: "Lamport",
     t: "Lamport clocks count events instead", b: "Each service keeps a counter, increments it for every event and attaches it to messages. A assigns the job at L = 1.",
     set: {b: {cls: ""}, la: {cls: "good", s: "A: 1"}}},
    {path: ["la", "lb"], chip: "max(0,1)+1 = 2", code: "run", hl: [0, 1, 2, 3], k: "Receive",
     t: "Receivers jump ahead of what they hear", b: "B sets its counter to the larger of its own and the received value, plus one. \"Job started\" gets 2, after \"assigned\" at 1, matching causality. Equal or ordered numbers alone can't tell you whether two events were related.",
     set: {lb: {cls: "good", s: "B: 2"}}},
    {path: ["la", "vc", "lb", "vc"], chip: "[1,0] → [1,1]", code: "vector", hl: [0, 1, 2, 3, 4], k: "Vector",
     t: "Vector clocks track each process separately", b: "Each event carries a counter per service. A's later edit at [2, 0] and B's start at [1, 1] can't be ordered either way: they're concurrent.",
     set: {vc: {cls: "good", s: "[2,0] ∥ [1,1]"}}},
    {path: ["vc"], chip: "concurrent!", code: "conflict", hl: [0, 1, 2], k: "Conflicts",
     t: "Vector clocks detect true conflicts", b: "If neither vector is entirely less than the other, the updates happened independently and must be merged. Dynamo-style databases use this to keep conflicting versions.",
     key: "Lamport gives an order; vector clocks reveal concurrency."},
    {path: ["la", "lb"], chip: "HLC, TrueTime", code: "practice", hl: [0, 1, 2, 3], k: "Practice",
     t: "What real systems do", b: "Most applications order by per-entity versions or log offsets. Databases use hybrid logical clocks, and Spanner bounds clock uncertainty with special hardware."}
  ]
});

lesson({
  id: "dist-2pc", title: "Two-phase commit vs sagas",
  intro: "Placing an order must reserve stock in the inventory service and charge payment in the payment service. Two databases, one business action. Compare coordinating them with 2PC and with a saga.",
  w: 1240, h: 470,
  nodes: {
    order: {x: 150, y: 230, w: 210, t: "Order service", s: "coordinator"},
    inv: {x: 600, y: 110, w: 230, t: "Inventory DB", s: "reserve 4 pads"},
    pay: {x: 600, y: 350, w: 230, t: "Payment DB", s: "charge ₹1,499"},
    comp: {x: 1030, y: 230, w: 230, t: "Compensation", s: "release stock"}
  },
  edges: [["order","inv"],["order","pay"],["pay","comp"],["comp","inv"]],
  code: {
    prepare: {f: "2PC phase 1: prepare", l: "text", c: `Coordinator -> each participant: "PREPARE txn 88"
Each does the work, writes it durably, LOCKS the rows,
and votes YES (I can commit) or NO.`},
    commit: {f: "2PC phase 2: commit", l: "text", c: `All YES -> coordinator logs COMMIT, tells everyone to commit
Any NO  -> tells everyone to roll back
Atomic across databases.`},
    block: {f: "2PC's weakness", l: "text", c: `Coordinator crashes after PREPARE, before deciding:
participants voted YES and must wait, holding locks, until it returns.
Blocking + locks across services + every participant must support XA.
Rare in microservices; used inside databases (e.g. Spanner, distributed SQL).`},
    saga: {f: "Saga: local transactions + compensations", l: "text", c: `1. Inventory: reserve 4 pads           (commit locally)
2. Payment:   charge ₹1,499            (commit locally) -> DECLINED
3. Inventory: release the 4 pads       (compensating transaction)
Each step commits on its own; failures are undone by new actions.`},
    props: {f: "Saga properties", l: "text", c: `No distributed locks; services stay independent
Not isolated: others may see "reserved" stock before the saga finishes
Compensations must be idempotent and always eventually succeed
Some actions can't be undone (an email): put them LAST`},
    choose: {f: "Choosing", l: "text", c: `Same database?               -> one local transaction (no problem at all)
Distributed SQL / one vendor -> its built-in distributed transactions
Separate services            -> saga (orchestrated or choreographed)`}
  },
  steps: [
    {path: ["order", "inv", "order", "pay"], chip: "PREPARE 88", code: "prepare", hl: [0, 1, 2], k: "2PC prepare",
     t: "2PC: ask everyone to prepare", b: "The coordinator asks each database to do its part and promise it can commit. Each locks its rows and votes.",
     set: {comp: {cls: "dim"}, inv: {cls: "good", s: "prepared, locked"}, pay: {cls: "good", s: "prepared, locked"}}},
    {path: ["order", "inv", "order", "pay"], chip: "COMMIT 88", code: "commit", hl: [0, 1, 2], k: "2PC commit",
     t: "If all vote yes, everyone commits", b: "With unanimous yes votes, the coordinator records the decision and tells everyone to commit. Either all databases commit or none do.",
     key: "2PC gives atomicity across databases, at the cost of locks and blocking."},
    {path: ["order"], chip: "coordinator down", code: "block", hl: [0, 1, 2, 3], k: "Blocking",
     t: "But a coordinator failure leaves everyone stuck", b: "If the coordinator dies after the prepare phase, participants can't decide alone. They hold locks until it recovers. Most microservice databases and brokers don't even support XA.",
     set: {order: {cls: "bad", s: "crashed"}, inv: {cls: "bad", s: "locked, waiting"}, pay: {cls: "bad", s: "locked, waiting"}}},
    {path: ["order", "inv"], chip: "reserve (commit)", code: "saga", hl: [0, 1], k: "Saga step 1",
     t: "Saga: each step is a local transaction", b: "In a saga, inventory reserves the pads and commits immediately in its own database. No locks are held across services.",
     set: {order: {cls: "good", s: "saga orchestrator"}, inv: {cls: "good", s: "reserved"}, pay: {cls: "", s: "charge ₹1,499"}}},
    {path: ["order", "pay"], chip: "charge → DECLINED", code: "saga", hl: [2], k: "Saga step 2",
     t: "A later step fails", b: "The payment is declined. Stock is already reserved and committed; there's nothing to roll back.",
     set: {pay: {cls: "bad", s: "declined"}}},
    {path: ["pay", "comp", "inv"], chip: "release 4 pads", code: "saga", hl: [3, 4], k: "Compensate",
     t: "Compensating transactions undo earlier steps", b: "The saga runs a compensating action: release the reservation. The system returns to a consistent state through new transactions, not a rollback.",
     set: {comp: {cls: "good"}, inv: {cls: "good", s: "released"}}},
    {path: ["order"], chip: "trade-offs", code: "props", hl: [0, 1, 2, 3], k: "Trade-offs",
     t: "Sagas give up isolation", b: "Others can see intermediate states, compensations must always succeed eventually, and irreversible steps should come last.",
     key: "Sagas replace one big transaction with steps and undo steps."},
    {path: ["order", "inv", "order", "pay"], chip: "choose", code: "choose", hl: [0, 1, 2], k: "Choose",
     t: "Avoid distributed transactions where you can", b: "If the data can live in one database, use a local transaction. Between independent services, use a saga, covered in depth in the microservices module."}
  ]
});

lesson({
  id: "dist-splitbrain", title: "Split brain, fencing and failure detection",
  intro: "The primary database stops answering heartbeats, so a replica is promoted. But the old primary was only paused, and wakes up still accepting writes. Two primaries: split brain.",
  w: 1240, h: 460,
  nodes: {
    app: {x: 140, y: 230, w: 200, t: "App servers", s: "write to primary"},
    p1: {x: 540, y: 110, w: 230, t: "Primary A", s: "epoch 7"},
    p2: {x: 540, y: 350, w: 230, t: "Replica B", s: "standby"},
    mon: {x: 960, y: 110, w: 230, t: "Failure detector", s: "heartbeats"},
    fence: {x: 960, y: 350, w: 230, t: "Fencing", s: "epoch / STONITH"}
  },
  edges: [["app","p1"],["app","p2"],["p1","mon"],["mon","p2"],["fence","p1"]],
  code: {
    detect: {f: "Failure detection", l: "text", c: `Monitor expects a heartbeat every 1 s; declares failure after 10 s.
But "no heartbeat" means: crashed? GC pause? network cut? overloaded?
A remote observer can't tell slow from dead.
Short timeout: false alarms. Long timeout: slow failover.`},
    promote: {f: "Failover", l: "text", c: `Detector: A silent for 10 s -> promote B to primary
B: epoch 8, starts accepting writes
Apps reconnect to B`},
    brain: {f: "Split brain", l: "text", c: `A wasn't dead: a 15 s pause (or a network partition).
A resumes, still thinks it's primary for epoch 7.
Some apps still connected to A keep writing there.
Two primaries diverge: conflicting orders, stock, payments.`},
    fencing: {f: "Fencing", l: "text", c: `Epoch / fencing token: every write carries the leader's epoch;
storage and peers reject epoch 7 once epoch 8 exists.
STONITH ("shoot the other node in the head"): power off or
isolate A before promoting B.
Lease: A may only act while its lease is valid; B waits for it to expire.`},
    quorum: {f: "Use a quorum to decide", l: "text", c: `Let a majority (etcd, ZooKeeper, Patroni with a DCS) decide who's primary.
A minority side can't elect a leader, and a primary that loses its lease
demotes itself. Odd numbers of voters across failure domains.`}
  },
  steps: [
    {path: ["p1", "mon"], chip: "heartbeat", code: "detect", hl: [0, 1, 2, 3], k: "Detection",
     t: "Failure detection is guesswork", b: "The detector expects a heartbeat every second. Missing ones could mean a crash, a pause, a slow network or overload, and it can't tell which.",
     key: "In a distributed system you can't distinguish slow from dead.", set: {fence: {cls: "dim"}, p1: {cls: "good"}}},
    {path: ["mon", "p2"], chip: "A silent 10 s", code: "promote", hl: [0, 1, 2], k: "Failover",
     t: "A silent primary triggers failover", b: "After ten silent seconds, B is promoted with a new epoch, and applications reconnect to it.",
     set: {p1: {cls: "dim", s: "silent"}, p2: {cls: "good", s: "PRIMARY, epoch 8"}}},
    {path: ["app", "p1", "app", "p2"], chip: "two primaries", code: "brain", hl: [0, 1, 2, 3], k: "Split brain",
     t: "The old primary wakes up", b: "A was only paused. It resumes still believing it's primary, and some application servers keep writing to it. Now two primaries accept conflicting writes.",
     set: {p1: {cls: "bad", s: "PRIMARY?! epoch 7"}, p2: {cls: "bad", s: "PRIMARY, epoch 8"}}},
    {path: ["fence", "p1"], chip: "epoch 7 rejected", code: "fencing", hl: [0, 1, 2, 3, 4, 5], k: "Fencing",
     t: "Fencing stops the stale leader", b: "Writes carry the leader's epoch and anything from an older epoch is rejected. Alternatively, power off or isolate the old node before promoting, or use leases that must expire first.",
     key: "Never rely on the old leader noticing it's been replaced.", set: {fence: {cls: "good"}, p1: {cls: "dim", s: "fenced off"}, p2: {cls: "good"}}},
    {path: ["mon", "p2"], chip: "majority decides", code: "quorum", hl: [0, 1, 2], k: "Quorum",
     t: "Let a quorum decide leadership", b: "Tools like Patroni store leadership in etcd or ZooKeeper. Only a majority can grant it, and a primary that loses its lease demotes itself.",
     set: {mon: {cls: "good", s: "quorum-backed"}}}
  ]
});

lesson({
  id: "dist-ids", title: "Unique ID generation: UUIDv7 and Snowflake",
  intro: "Twenty instances create job records concurrently, across shards. They need IDs that never collide, without asking a central database every time, and ideally that sort by time.",
  w: 1240, h: 460,
  nodes: {
    pods: {x: 140, y: 230, w: 200, t: "20 instances", s: "create jobs"},
    seq: {x: 520, y: 80, w: 250, t: "DB sequence", s: "1, 2, 3 …"},
    v4: {x: 520, y: 200, w: 250, t: "UUIDv4", s: "122 random bits"},
    v7: {x: 520, y: 320, w: 250, t: "UUIDv7", s: "time + random"},
    snow: {x: 520, y: 430, w: 250, t: "Snowflake", s: "time + node + seq"},
    idx: {x: 1030, y: 260, w: 230, t: "B-tree index", s: "inserts"}
  },
  edges: [["pods","seq"],["pods","v4"],["pods","v7"],["pods","snow"],["v4","idx"],["v7","idx"]],
  code: {
    seq: {f: "Database sequence", l: "text", c: `Simple, compact (bigint), ordered.
But one database hands them out: a round trip per id (or cached blocks),
and separate shards would collide unless ranges are split.
Sequential ids also reveal volumes ("job 10432" -> ~10k jobs).`},
    v4: {f: "UUIDv4", l: "text", c: `f47ac10b-58cc-4372-a567-0e02b2c3d479
Generated anywhere, collisions practically impossible.
But completely random: each insert lands on a random B-tree page
-> page splits, poor cache locality, larger, slower indexes.`},
    v7: {f: "UUIDv7 (RFC 9562)", l: "text", c: `0193e3a5-7c2e-7b4a-9f1d-3c6e8a2b5d10
|-- 48-bit Unix ms --|ver|-- random bits --|
Generated anywhere, unique, AND roughly time-ordered:
new ids go to the end of the index like a sequence.
Java: a library (e.g. uuid-creator) until the JDK adds one; PostgreSQL 18: uuidv7().`},
    snow: {f: "Snowflake (64-bit)", l: "text", c: `| 1 sign | 41 bits ms since epoch | 10 bits node id | 12 bits sequence |
4,096 ids per millisecond per node, 1,024 nodes, ~69 years.
Fits in a bigint; sortable by time.
Needs unique node ids (assigned at startup) and care with clock rollback.`},
    index: {f: "Why ordering matters for indexes", l: "text", c: `Random keys: inserts all over the index, more pages dirty, more I/O.
Time-ordered keys: inserts append at the right edge, hot pages stay cached.
Measured differences are large on big tables.`},
    choose: {f: "Choosing", l: "text", c: `Single database, internal ids    -> bigint identity/sequence
Distributed, want standard format -> UUIDv7
Need compact 64-bit + time order  -> Snowflake-style
Public URLs: don't expose guessable sequential ids`}
  },
  steps: [
    {path: ["pods", "seq"], chip: "nextval()", code: "seq", hl: [0, 1, 2, 3], k: "Sequence",
     t: "A central sequence is simple but central", b: "A database sequence gives small ordered numbers, but every id comes from one place, and shards need coordination to avoid collisions.",
     set: {v4: {cls: "dim"}, v7: {cls: "dim"}, snow: {cls: "dim"}, idx: {cls: "dim"}, seq: {cls: "good"}}},
    {path: ["pods", "v4", "idx"], chip: "random insert", code: "v4", hl: [0, 1, 2, 3], k: "UUIDv4",
     t: "Random UUIDs need no coordination, but hurt indexes", b: "Any instance can generate a UUIDv4 without collisions. But because they're random, each insert hits a different index page, causing page splits and cache misses on large tables.",
     set: {seq: {cls: ""}, v4: {cls: "bad"}, idx: {cls: "bad", s: "random page splits"}}},
    {path: ["pods", "v7", "idx"], chip: "time-ordered", code: "v7", hl: [0, 1, 2, 3, 4, 5], k: "UUIDv7",
     t: "UUIDv7 puts a timestamp first", b: "UUIDv7 starts with milliseconds since 1970, followed by random bits. It's generated anywhere, still unique, and new ids sort after old ones, so inserts append to the index.",
     key: "UUIDv7: the convenience of UUIDs with the index behaviour of sequences.", set: {v4: {cls: "dim"}, v7: {cls: "good"}, idx: {cls: "good", s: "appends at the end"}}},
    {path: ["pods", "snow"], chip: "41 | 10 | 12", code: "snow", hl: [0, 1, 2, 3], k: "Snowflake",
     t: "Snowflake packs time, node and sequence into 64 bits", b: "Twitter's Snowflake layout fits in a bigint: a millisecond timestamp, a node id and a per-millisecond counter. Each node makes 4,096 ids per millisecond without coordination.",
     set: {snow: {cls: "good"}}},
    {path: ["v7", "idx"], chip: "locality", code: "index", hl: [0, 1, 2], k: "Indexes",
     t: "Time order keeps indexes healthy", b: "Inserting increasing keys keeps the active part of the index small and cached. On big tables this difference is very noticeable."},
    {path: ["pods", "seq", "pods", "v7", "pods", "snow"], chip: "choose", code: "choose", hl: [0, 1, 2, 3], k: "Choose",
     t: "Pick by scale and format", b: "One database: a sequence is fine. Distributed systems: UUIDv7 or Snowflake. In public URLs, avoid ids that reveal volumes or can be guessed.",
     set: {seq: {cls: ""}, idx: {cls: ""}}}
  ]
});

lesson({
  id: "dist-sketches", title: "Bloom filters, HyperLogLog and count-min sketch",
  intro: "Three questions too big to answer exactly with little memory: has this part number been seen? How many unique users today? Which parts are searched most? Probabilistic structures answer approximately, in kilobytes.",
  w: 1240, h: 470,
  nodes: {
    q: {x: 140, y: 235, w: 210, t: "Billions of items", s: "stream of events"},
    bloom: {x: 600, y: 90, w: 280, t: "Bloom filter", s: "\"maybe\" or \"definitely not\""},
    hll: {x: 600, y: 235, w: 280, t: "HyperLogLog", s: "count distinct, ±0.81%"},
    cms: {x: 600, y: 380, w: 280, t: "Count-min sketch", s: "approximate frequencies"},
    use: {x: 1070, y: 235, w: 220, t: "Trade", s: "exactness for memory"}
  },
  edges: [["q","bloom"],["q","hll"],["q","cms"],["bloom","use"],["hll","use"],["cms","use"]],
  code: {
    bloom: {f: "Bloom filter", l: "text", c: `A bit array of m bits and k hash functions.
add(x):      set bits h1(x)..hk(x) to 1
contains(x): all k bits set? -> "maybe present"; any bit 0 -> "definitely not"
False positives possible, false negatives impossible.
~10 bits per item with k = 7 -> about 1% false positives.`},
    bloomUse: {f: "Where Bloom filters are used", l: "text", c: `LSM databases: skip SSTables that can't contain a key
Caches: avoid querying the DB for ids known not to exist
Web crawlers: "have I visited this URL?"
Guava: BloomFilter.create(Funnels.stringFunnel(UTF_8), 10_000_000, 0.01)`},
    hll: {f: "HyperLogLog", l: "text", c: `Estimates the number of DISTINCT items.
Hash each item; remember, per bucket, the longest run of leading zeros.
Long runs are rare, so they hint at how many items were seen.
Redis: PFADD visitors:2026-12-20 user:18 ; PFCOUNT visitors:2026-12-20
~12 KB per counter, standard error 0.81%, for billions of items.
PFMERGE combines days into a week.`},
    cms: {f: "Count-min sketch", l: "text", c: `d rows x w counters, one hash function per row.
add(x):   increment one counter per row
count(x): take the MINIMUM across the rows
Never underestimates; overestimates a little from collisions.
Use: top searched parts, heavy hitters, rate limiting by key.`},
    exact: {f: "Exact alternatives, for scale", l: "text", c: `Exact distinct users: a set of 50M ids ~ gigabytes
HyperLogLog: 12 KB, within ~1%
Exact per-item counts for millions of keys: a huge map
Count-min sketch: a few MB, small bounded error`},
    rule: {f: "When to use them", l: "text", c: `When an approximate answer is acceptable (analytics, filters, limits)
and exact answers would need memory proportional to the data.
Not for money, stock, or anything users audit.`}
  },
  steps: [
    {path: ["q", "bloom"], chip: "add(BRK-PAD-01)", code: "bloom", hl: [0, 1, 2, 3, 4], k: "Bloom",
     t: "Bloom filter: a compact membership test", b: "Each item sets a few bits chosen by hash functions. A lookup checks those bits: any zero means definitely not present; all ones means probably present. About ten bits per item gives roughly 1% false positives.",
     set: {hll: {cls: "dim"}, cms: {cls: "dim"}, use: {cls: "dim"}, bloom: {cls: "good"}}},
    {path: ["bloom", "use"], chip: "skip disk reads", code: "bloomUse", hl: [0, 1, 2, 3], k: "Uses",
     t: "It saves expensive lookups", b: "Databases skip files that can't contain a key, and caches avoid querying for ids that don't exist.",
     key: "Bloom filters answer \"definitely not\" for almost no memory."},
    {path: ["q", "hll"], chip: "PFADD", code: "hll", hl: [0, 1, 2, 3, 4, 5], k: "HyperLogLog",
     t: "HyperLogLog: count unique items in 12 KB", b: "It estimates distinct counts from patterns in hashed values. Redis's PFADD and PFCOUNT count daily unique users within about 1% using 12 KB, and counters can be merged across days.",
     set: {bloom: {cls: ""}, hll: {cls: "good"}}},
    {path: ["q", "cms"], chip: "min of 4 rows", code: "cms", hl: [0, 1, 2, 3, 4], k: "Count-min",
     t: "Count-min sketch: approximate frequencies", b: "Each item increments one counter in each of several rows. Its estimated count is the smallest of those counters. Collisions can only inflate counts, so the answer never underestimates.",
     set: {hll: {cls: ""}, cms: {cls: "good"}}},
    {path: ["hll", "use", "cms", "use"], chip: "GB → KB", code: "exact", hl: [0, 1, 2, 3], k: "Memory",
     t: "The trade: a small error for huge savings", b: "Exact answers need memory proportional to the data. Sketches need a fixed, tiny amount, with a known error.",
     set: {use: {cls: "good"}}},
    {path: ["use"], chip: "not for money", code: "rule", hl: [0, 1, 2], k: "When",
     t: "Use them where approximate is fine", b: "Analytics, filters and rate limits can tolerate a percent of error. Stock levels, payments and audits can't.",
     key: "Probabilistic structures answer big questions approximately and cheaply."}
  ]
});
