// Module 10, high-level system design: SDE2 core.

lesson({
  id: "hld-framework", title: "The system design interview framework",
  intro: "45 minutes, one vague prompt: \"design a URL shortener\". A repeatable structure keeps you from drawing boxes too early or running out of time before the interesting parts.",
  w: 1260, h: 440,
  nodes: {
    req: {x: 120, y: 220, w: 180, t: "1. Requirements", s: "5–8 min"},
    est: {x: 340, y: 220, w: 180, t: "2. Estimates", s: "3–5 min"},
    api: {x: 560, y: 220, w: 180, t: "3. API + data", s: "5 min"},
    hl: {x: 780, y: 220, w: 180, t: "4. High level", s: "10 min"},
    deep: {x: 1000, y: 220, w: 180, t: "5. Deep dives", s: "15 min"},
    wrap: {x: 1170, y: 380, w: 160, t: "6. Wrap up", s: "3 min"}
  },
  edges: [["req","est"],["est","api"],["api","hl"],["hl","deep"],["deep","wrap"]],
  code: {
    req: {f: "1. Requirements", l: "text", c: `Functional: what must it do? (shorten, redirect, custom alias? expiry? analytics?)
Non-functional: scale, latency, availability vs consistency, durability
Out of scope: say it explicitly
Ask; don't assume. Write the list where the interviewer can see it.`},
    est: {f: "2. Estimates", l: "text", c: `Users, requests/second (average and peak), read:write ratio,
storage per year, bandwidth. Rough is fine; the point is what the
numbers DECIDE: "100:1 reads -> cache heavily", "1 TB/yr -> one DB is fine".`},
    api: {f: "3. API and data model", l: "text", c: `POST /urls {longUrl, alias?, expiresAt?} -> {shortCode}
GET /{code} -> 301/302 to longUrl
Table urls(code PK, long_url, user_id, created_at, expires_at)
Choose SQL vs NoSQL from the access patterns, and say why.`},
    hl: {f: "4. High-level design", l: "text", c: `Client -> LB -> stateless API -> cache -> DB, plus any async parts.
Walk ONE request through end to end: the write path and the read path.
Keep it simple first; complexity comes in the deep dives.`},
    deep: {f: "5. Deep dives", l: "text", c: `Pick the 2-3 hardest parts (or ask which the interviewer prefers):
id generation, hot keys, consistency, failure modes, scaling the DB.
For each: options, trade-offs, a decision, and why.`},
    wrap: {f: "6. Wrap up", l: "text", c: `Bottlenecks and how you'd find them, monitoring and alerts,
what you'd do with more time. Summarise the key trade-offs.`}
  },
  steps: [
    {path: ["req"], chip: "clarify", code: "req", hl: [0, 1, 2, 3], k: "Requirements",
     t: "Spend the first minutes on requirements", b: "List functional requirements, then non-functional ones like scale and latency, and say what's out of scope. Strong candidates ask questions here instead of designing for an imagined problem.",
     key: "The design is only as good as the requirements it answers.", set: {req: {cls: "good"}}},
    {path: ["req", "est"], chip: "100M URLs/mo", code: "est", hl: [0, 1, 2, 3], k: "Estimates",
     t: "Estimate to make decisions", b: "Rough numbers for traffic, storage and read/write ratio tell you whether one database is enough and whether caching matters. Say what each number implies.",
     set: {est: {cls: "good"}}},
    {path: ["est", "api"], chip: "POST /urls", code: "api", hl: [0, 1, 2, 3], k: "API + data",
     t: "Define the API and data model", b: "A few endpoints and the main table make the design concrete and catch misunderstandings early.",
     set: {api: {cls: "good"}}},
    {path: ["api", "hl"], chip: "boxes + arrows", code: "hl", hl: [0, 1, 2], k: "High level",
     t: "Draw the simple version first", b: "Load balancer, stateless services, cache, database. Walk one write and one read through it. A working simple design beats an unfinished complex one.",
     set: {hl: {cls: "good"}}},
    {path: ["hl", "deep"], chip: "the hard parts", code: "deep", hl: [0, 1, 2, 3], k: "Deep dives",
     t: "Go deep where it's hard", b: "Choose the two or three hardest problems and discuss options, trade-offs and your decision for each. This is where senior-level signal comes from.",
     key: "Every decision: options, trade-offs, choice, reason.", set: {deep: {cls: "good"}}},
    {path: ["deep", "wrap"], chip: "bottlenecks", code: "wrap", hl: [0, 1, 2], k: "Wrap up",
     t: "Close with bottlenecks and monitoring", b: "Summarise where the system would break first, how you'd monitor it, and what you'd improve next.",
     set: {wrap: {cls: "good"}}}
  ]
});

lesson({
  id: "hld-estimation", title: "Back-of-envelope estimation",
  intro: "Estimate a parts-tracking platform: requests per second, storage per year, and cache size, with round numbers you can do in your head. All figures are assumptions for practice.",
  w: 1240, h: 460,
  nodes: {
    users: {x: 140, y: 230, w: 200, t: "Assumptions", s: "10M users/day"},
    qps: {x: 500, y: 100, w: 230, t: "Requests/sec", s: "avg and peak"},
    store: {x: 500, y: 230, w: 230, t: "Storage", s: "per year"},
    bw: {x: 500, y: 360, w: 230, t: "Bandwidth", s: "in and out"},
    cache: {x: 900, y: 160, w: 230, t: "Cache size", s: "hot 20%"},
    decide: {x: 900, y: 330, w: 230, t: "Decisions", s: "what it implies"}
  },
  edges: [["users","qps"],["users","store"],["users","bw"],["qps","cache"],["store","decide"],["cache","decide"]],
  code: {
    numbers: {f: "Handy numbers", l: "text", c: `1 day ≈ 86,400 s ≈ 10^5 s (round!)
1 million/day ≈ 12/s         1 billion/day ≈ 12,000/s
Peak ≈ 2-3x average (more for spiky traffic)
1 KB x 1 million = 1 GB      1 KB x 1 billion = 1 TB
Memory read ~100 ns, SSD read ~100 µs, same-DC round trip ~0.5 ms`},
    qps: {f: "Requests per second", l: "text", c: `10M daily users x 20 reads each  = 200M reads/day  ≈ 2,300/s avg
                 x 2 writes each = 20M writes/day  ≈ 230/s avg
Peak (x3): ~7,000 reads/s, ~700 writes/s
Read:write = 10:1`},
    storage: {f: "Storage", l: "text", c: `Each write: one record ≈ 500 bytes (+ indexes, say x2 = 1 KB)
20M/day x 1 KB = 20 GB/day ≈ 7.3 TB/year
x3 replicas ≈ 22 TB/year`},
    bw: {f: "Bandwidth", l: "text", c: `Reads: 7,000/s x 2 KB response ≈ 14 MB/s ≈ 112 Mbit/s at peak
Writes: 700/s x 1 KB ≈ 0.7 MB/s`},
    cache: {f: "Cache", l: "text", c: `80/20 rule: 20% of items get most reads
Daily distinct items read ≈ 50M x 1 KB = 50 GB; 20% hot ≈ 10 GB
-> fits comfortably in a small Redis cluster`},
    decide: {f: "What the numbers decide", l: "text", c: `700 writes/s: one well-tuned PostgreSQL primary can handle it
7 TB/yr: partition by month, archive old data; sharding not yet needed
10:1 reads with a 10 GB hot set: cache + read replicas
State assumptions out loud; being within ~10x is the goal.`}
  },
  steps: [
    {path: ["users"], chip: "10^5 s/day", code: "numbers", hl: [0, 1, 2, 3, 4], k: "Shortcuts",
     t: "Memorise a few round numbers", b: "A day is about 100,000 seconds, so a million events a day is about 12 per second. These shortcuts make the arithmetic quick.",
     set: {qps: {cls: "dim"}, store: {cls: "dim"}, bw: {cls: "dim"}, cache: {cls: "dim"}, decide: {cls: "dim"}}},
    {path: ["users", "qps"], chip: "~7k reads/s peak", code: "qps", hl: [0, 1, 2, 3], k: "Traffic",
     t: "Turn users into requests per second", b: "Ten million daily users making 20 reads and 2 writes each gives about 2,300 reads and 230 writes a second on average, roughly triple at peak.",
     set: {qps: {cls: "good"}}},
    {path: ["users", "store"], chip: "~7 TB/yr", code: "storage", hl: [0, 1, 2], k: "Storage",
     t: "Turn writes into storage", b: "Twenty million 1 KB records a day is about 20 GB daily and 7 TB a year, more with replicas.",
     set: {store: {cls: "good"}}},
    {path: ["users", "bw"], chip: "~110 Mbit/s", code: "bw", hl: [0, 1], k: "Bandwidth",
     t: "Check bandwidth quickly", b: "Peak reads times response size gives about 14 MB per second, easily handled. Bandwidth matters more for media.",
     set: {bw: {cls: "good"}}},
    {path: ["qps", "cache"], chip: "10 GB hot set", code: "cache", hl: [0, 1, 2], k: "Cache",
     t: "Size the cache from the hot set", b: "If 20% of items get most traffic, the hot set is about 10 GB, small enough for one Redis cluster.",
     set: {cache: {cls: "good"}}},
    {path: ["store", "decide", "cache"], chip: "so what?", code: "decide", hl: [0, 1, 2, 3], k: "Decide",
     t: "Always say what the numbers imply", b: "700 writes a second fits one primary; 7 TB a year calls for partitioning, not sharding; the read ratio justifies caching. Estimates exist to drive decisions.",
     key: "An estimate is only useful if it changes a decision.", set: {decide: {cls: "good"}}}
  ]
});

lesson({
  id: "hld-ratelimiter", title: "Design a rate limiter service",
  intro: "A public API platform needs per-customer limits enforced across 50 gateway instances in several regions, with almost no added latency.",
  w: 1240, h: 460,
  nodes: {
    client: {x: 130, y: 230, w: 180, t: "API clients", s: "key per customer"},
    gw: {x: 420, y: 230, w: 210, t: "Gateways ×50", s: "check before routing"},
    redis: {x: 790, y: 110, w: 230, t: "Redis cluster", s: "counters per key"},
    rules: {x: 790, y: 350, w: 230, t: "Rules service", s: "limits per plan"},
    api: {x: 1120, y: 230, w: 180, t: "Backend APIs", s: "protected"}
  },
  edges: [["client","gw"],["gw","redis"],["gw","rules"],["gw","api"]],
  code: {
    req: {f: "Requirements", l: "text", c: `Limits per API key, per plan: free 100/min, pro 5,000/min
Accurate across all gateway instances
< 2 ms added latency; must not become a single point of failure
Clients get 429 + Retry-After + remaining quota headers`},
    algo: {f: "Algorithm", l: "text", c: `Token bucket per key (smooth, allows bursts), or sliding window counter
(weighted current + previous minute: cheap and close to exact).
Implemented as one Lua script in Redis: atomic read-modify-write.`},
    shard: {f: "Scaling Redis", l: "text", c: `Keys spread over a Redis cluster by hash of the API key.
50 gateways x thousands of req/s -> pipeline/batch where possible.
Hot customer? Their key lives on one shard; local pre-aggregation helps.`},
    rules: {f: "Rules", l: "text", c: `Limits per plan and per endpoint stored in a DB, cached in each gateway
(refresh every 30 s or on change events). No lookup on the hot path.`},
    fail: {f: "When Redis is unavailable", l: "text", c: `Fail open: allow traffic (protects availability; risk of abuse)
Fail closed: reject (protects backends; customers see errors)
Common: fail open with a LOCAL in-memory limiter as a rough fallback
(global limit / number of gateways).`},
    multi: {f: "Multi-region", l: "text", c: `Strict global limits need cross-region coordination: slow.
Usually: enforce per region with a share of the limit, or sync counters
asynchronously and accept small overshoot.`}
  },
  steps: [
    {path: ["client", "gw"], chip: "requirements", code: "req", hl: [0, 1, 2, 3], k: "Requirements",
     t: "Clarify limits, accuracy and latency", b: "Per-key limits by plan, enforced consistently across every gateway, adding only a millisecond or two.",
     set: {redis: {cls: "dim"}, rules: {cls: "dim"}}},
    {path: ["gw", "redis"], chip: "Lua: take token", code: "algo", hl: [0, 1, 2], k: "Algorithm",
     t: "Shared counters in Redis, updated atomically", b: "Each gateway runs a small Lua script per request that refills and takes a token for the key, atomically. All gateways share the same counters.",
     key: "Centralised counters + atomic scripts = consistent limits.", set: {redis: {cls: "good"}}},
    {path: ["gw", "rules"], chip: "pro: 5,000/min", code: "rules", hl: [0, 1], k: "Rules",
     t: "Cache the rules in each gateway", b: "Which limit applies to which key and endpoint lives in a rules store, cached locally and refreshed periodically, keeping the hot path to one Redis call.",
     set: {rules: {cls: "good"}}},
    {path: ["gw", "redis"], chip: "shard by key", code: "shard", hl: [0, 1, 2], k: "Scale",
     t: "Scale Redis by sharding keys", b: "A Redis cluster spreads keys across nodes. Very large customers can get local pre-aggregation to avoid one hot shard."},
    {path: ["gw", "api"], chip: "Redis down?", code: "fail", hl: [0, 1, 2, 3], k: "Failure",
     t: "Decide what happens when the limiter fails", b: "Failing open keeps the API up but unprotected; failing closed protects backends but rejects customers. A local approximate limiter is a good middle ground.",
     set: {redis: {cls: "bad", s: "unavailable"}, gw: {cls: "good", s: "local fallback"}}},
    {path: ["client", "gw", "redis"], chip: "regions", code: "multi", hl: [0, 1, 2], k: "Regions",
     t: "Global limits across regions are a trade-off", b: "Exact global limits need slow cross-region checks. Most systems split the limit per region or sync counters asynchronously and accept a small overshoot.",
     set: {redis: {cls: "good", s: "per region"}}}
  ]
});

lesson({
  id: "hld-pastebin", title: "Design Pastebin",
  intro: "Users paste text and get a short link; anyone with the link can read it until it expires. Small metadata, potentially large content: store them differently.",
  w: 1240, h: 460,
  nodes: {
    user: {x: 130, y: 230, w: 180, t: "User", s: "paste / read"},
    api: {x: 420, y: 230, w: 200, t: "Paste API", s: "stateless"},
    meta: {x: 790, y: 100, w: 230, t: "Metadata DB", s: "id, expiry, owner"},
    blob: {x: 790, y: 230, w: 230, t: "Object storage", s: "paste content"},
    cdn: {x: 790, y: 360, w: 230, t: "CDN / cache", s: "popular pastes"},
    janitor: {x: 1130, y: 100, w: 170, t: "Expiry job", s: "deletes old"}
  },
  edges: [["user","api"],["api","meta"],["api","blob"],["user","cdn"],["cdn","api"],["meta","janitor"]],
  code: {
    req: {f: "Requirements and numbers (assumed)", l: "text", c: `Create paste (up to 10 MB), read by link, optional expiry, unlisted by default
1M new pastes/day (~12/s), reads 10x that; average 10 KB
Content: 10 GB/day ≈ 3.6 TB/year -> too big for the main DB's rows`},
    write: {f: "Write path", l: "text", c: `1. Generate id: random 8 chars of base62 (62^8 ≈ 2 x 10^14 possibilities)
2. PUT content to object storage at pastes/{id}
3. INSERT metadata (id, size, created_at, expires_at, owner)
4. Return https://paste.example/{id}`},
    read: {f: "Read path", l: "text", c: `GET /{id} -> CDN/cache hit? return
-> metadata lookup: exists and not expired?
-> fetch content from object storage (or redirect to a signed URL)`},
    ids: {f: "Why random ids", l: "text", c: `Sequential ids are guessable: anyone could enumerate "unlisted" pastes.
Random base62 ids are unguessable; check for the rare collision on insert
(primary key constraint, retry with a new id).`},
    expire: {f: "Expiry", l: "text", c: `Reads check expires_at, so expired pastes vanish immediately.
A background job deletes expired metadata and content in batches.
Object storage lifecycle rules can also expire content by prefix/date.`},
    abuse: {f: "Abuse and limits", l: "text", c: `Rate limit creation per IP/account, max size, malware/spam scanning,
takedown process. Public services attract abuse quickly.`}
  },
  steps: [
    {path: ["user", "api"], chip: "estimates", code: "req", hl: [0, 1, 2], k: "Requirements",
     t: "Separate small metadata from bulky content", b: "Pastes can be up to 10 MB and add terabytes a year. Keeping that in the main database would bloat it, so content and metadata go to different stores.",
     set: {cdn: {cls: "dim"}, janitor: {cls: "dim"}}},
    {path: ["user", "api", "blob", "api", "meta"], chip: "PUT + INSERT", code: "write", hl: [0, 1, 2, 3, 4], k: "Write",
     t: "Write content to object storage, metadata to the DB", b: "The API generates an id, stores the text in object storage, records metadata in the database and returns the link.",
     set: {blob: {cls: "good"}, meta: {cls: "good"}}},
    {path: ["api"], chip: "random base62", code: "ids", hl: [0, 1, 2], k: "Ids",
     t: "Use unguessable ids", b: "Unlisted pastes are only private if links can't be guessed. Random 8-character ids make enumeration impractical; collisions are caught by the primary key.",
     key: "If the link is the only protection, the id must be unguessable."},
    {path: ["user", "cdn", "api", "meta", "api", "blob"], chip: "GET /k3Xp9aQz", code: "read", hl: [0, 1, 2], k: "Read",
     t: "Reads hit the cache first", b: "Popular pastes are served from a CDN or cache. Otherwise the API checks metadata, then streams content from storage or redirects to a signed URL.",
     set: {cdn: {cls: "good"}}},
    {path: ["meta", "janitor"], chip: "expires_at < now", code: "expire", hl: [0, 1, 2], k: "Expiry",
     t: "Expire lazily, delete in the background", b: "Reads ignore expired pastes immediately; a batch job removes their data later. Storage lifecycle rules help too.",
     set: {janitor: {cls: "good"}}},
    {path: ["user", "api"], chip: "abuse", code: "abuse", hl: [0, 1], k: "Abuse",
     t: "Plan for abuse", b: "Rate limits, size caps, scanning and a takedown process are part of any public paste service."}
  ]
});

lesson({
  id: "hld-notifications", title: "Design a notification system",
  intro: "Millions of notifications a day across push, SMS and email, from many services, with user preferences, priorities and providers that fail. The scaled-up version of the LLD lesson.",
  w: 1260, h: 470,
  nodes: {
    svcs: {x: 120, y: 235, w: 180, t: "Services", s: "send requests"},
    api: {x: 380, y: 235, w: 200, t: "Notification API", s: "validate, dedupe"},
    prefs: {x: 380, y: 400, w: 200, t: "Prefs + templates", s: "cached"},
    kafka: {x: 680, y: 235, w: 200, t: "Queues", s: "per channel + priority"},
    push: {x: 1000, y: 100, w: 200, t: "Push workers", s: "FCM / APNs"},
    sms: {x: 1000, y: 235, w: 200, t: "SMS workers", s: "2 providers"},
    email: {x: 1000, y: 370, w: 200, t: "Email workers", s: "ESP"},
    track: {x: 1180, y: 235, w: 120, t: "Status", s: "receipts"}
  },
  edges: [["svcs","api"],["api","prefs"],["api","kafka"],["kafka","push"],["kafka","sms"],["kafka","email"]],
  code: {
    req: {f: "Requirements (assumed scale)", l: "text", c: `Channels: push, SMS, email (in-app later)
50M notifications/day, peaks of 10x during incidents or campaigns
OTPs within seconds; marketing can wait; never send twice
Respect opt-outs and quiet hours; track delivery status`},
    api: {f: "Intake", l: "text", c: `POST /notifications {userId, type, data, priority, idempotencyKey}
Validate, dedupe by idempotency key, look up preferences + device tokens,
expand into one delivery per channel, enqueue. Return 202 Accepted.`},
    queues: {f: "Queues", l: "text", c: `Separate topics per channel AND priority:
sms.critical (OTPs), sms.normal, email.bulk ...
A marketing blast of 5M emails can't delay an OTP.
Workers scale independently per channel.`},
    workers: {f: "Workers", l: "text", c: `Render template -> call provider with per-provider rate limits
Retry transient failures with backoff; DLQ for permanent ones
Circuit breaker per provider; fail over SMS provider A -> B`},
    status: {f: "Tracking", l: "text", c: `Store each delivery: QUEUED -> SENT -> DELIVERED / FAILED
Provider webhooks report delivery; a status store (Cassandra/DynamoDB-style
for write volume) powers support tools and analytics.`},
    scale: {f: "Scaling notes", l: "text", c: `Preferences and tokens cached (Redis) - one lookup per notification
Campaigns: spread sends over time; respect provider throughput caps
Clean invalid push tokens from provider feedback`}
  },
  steps: [
    {path: ["svcs", "api"], chip: "requirements", code: "req", hl: [0, 1, 2, 3], k: "Requirements",
     t: "Different notifications need different guarantees", b: "OTPs must arrive in seconds; marketing can wait hours. Volume spikes tenfold. Nothing may be sent twice, and opt-outs are mandatory.",
     set: {kafka: {cls: "dim"}, push: {cls: "dim"}, sms: {cls: "dim"}, email: {cls: "dim"}, track: {cls: "dim"}}},
    {path: ["svcs", "api", "prefs"], chip: "202 Accepted", code: "api", hl: [0, 1, 2, 3], k: "Intake",
     t: "Accept quickly, decide channels", b: "The API dedupes by idempotency key, reads cached preferences and device tokens, expands the request into one delivery per channel and returns immediately.",
     set: {api: {cls: "good"}, prefs: {cls: "good"}}},
    {path: ["api", "kafka"], chip: "sms.critical", code: "queues", hl: [0, 1, 2, 3], k: "Queues",
     t: "Separate queues by channel and priority", b: "Critical OTPs get their own queues so a campaign of millions of emails can't delay them. Each channel's workers scale independently.",
     key: "Isolate priorities with separate queues.", set: {kafka: {cls: "good"}}},
    {path: ["kafka", "push", "kafka", "sms", "kafka", "email"], chip: "render + send", code: "workers", hl: [0, 1, 2], k: "Workers",
     t: "Workers render, rate-limit and send", b: "Workers render templates and call providers within their rate limits, retrying transient failures and failing over between providers.",
     set: {push: {cls: "good"}, sms: {cls: "good"}, email: {cls: "good"}}},
    {path: ["sms", "track"], chip: "DELIVERED", code: "status", hl: [0, 1, 2], k: "Tracking",
     t: "Track every delivery", b: "Each delivery's status is recorded and updated by provider receipts, powering support tools and delivery-rate dashboards.",
     set: {track: {cls: "good"}}},
    {path: ["kafka", "email"], chip: "5M campaign", code: "scale", hl: [0, 1, 2], k: "Scale",
     t: "Smooth out campaigns", b: "Large campaigns are spread over time to respect provider limits, and invalid tokens are cleaned up from provider feedback."}
  ]
});

lesson({
  id: "hld-kv", title: "Design a key-value store",
  intro: "Build a Dynamo-style distributed key-value store: partition data with consistent hashing, replicate it, tune consistency with quorums, and keep working when nodes fail.",
  w: 1240, h: 470,
  nodes: {
    client: {x: 130, y: 235, w: 180, t: "Client", s: "put / get"},
    coord: {x: 420, y: 235, w: 200, t: "Coordinator", s: "any node"},
    ring: {x: 760, y: 235, w: 230, t: "Hash ring", s: "vnodes"},
    n1: {x: 1100, y: 100, w: 180, t: "Node A", s: "replica 1"},
    n2: {x: 1100, y: 235, w: 180, t: "Node B", s: "replica 2"},
    n3: {x: 1100, y: 370, w: 180, t: "Node C", s: "replica 3"}
  },
  edges: [["client","coord"],["coord","ring"],["ring","n1"],["ring","n2"],["ring","n3"]],
  code: {
    req: {f: "Requirements", l: "text", c: `put(key, value), get(key); values up to ~1 MB
Huge scale: add nodes to grow; high availability; tunable consistency
Survive node and rack failures without downtime`},
    part: {f: "Partitioning", l: "text", c: `Consistent hashing: hash(key) to a position on a ring;
the first N nodes clockwise hold its replicas.
Virtual nodes: each server owns many small ranges, so load is even and
adding a node takes a little data from everyone.`},
    quorum: {f: "Replication and quorums", l: "text", c: `N = 3 replicas. Writes wait for W acks, reads ask R replicas.
W = 2, R = 2 -> R + W > N: reads overlap the latest write.
Latency-sensitive: R = 1, W = 1 (eventual).`},
    conflict: {f: "Conflicts", l: "text", c: `Concurrent writes to one key on different replicas:
last-write-wins (timestamps: simple, may drop a write)
or vector clocks + return siblings for the client to merge.`},
    fail: {f: "Failures", l: "text", c: `Gossip protocol: nodes share membership and health
Sloppy quorum + hinted handoff: a temporary node takes writes for a
down replica and hands them back later
Anti-entropy: Merkle trees compare replicas and repair differences`},
    storage: {f: "On each node", l: "text", c: `LSM tree: commit log + memtable + SSTables + compaction,
Bloom filters per SSTable. Fast writes, good reads.
(RocksDB is a common embedded engine.)`}
  },
  steps: [
    {path: ["client", "coord"], chip: "requirements", code: "req", hl: [0, 1, 2], k: "Requirements",
     t: "Scale, availability and tunable consistency", b: "The store must grow by adding machines, stay up through failures, and let callers trade consistency for latency.",
     set: {n1: {cls: "dim"}, n2: {cls: "dim"}, n3: {cls: "dim"}}},
    {path: ["coord", "ring"], chip: "hash(key)", code: "part", hl: [0, 1, 2, 3, 4], k: "Partition",
     t: "Consistent hashing spreads keys", b: "Keys hash onto a ring; each key's replicas are the next N nodes clockwise. Virtual nodes keep load even and make adding capacity smooth.",
     set: {ring: {cls: "good"}}},
    {path: ["ring", "n1", "ring", "n2", "ring", "n3"], chip: "W = 2 of 3", code: "quorum", hl: [0, 1, 2], k: "Replicate",
     t: "Replicate with quorums", b: "Writes go to three replicas and succeed after two confirm; reads ask two. Overlapping quorums mean reads see the latest acknowledged write.",
     key: "Partition with a ring, replicate with quorums.", set: {n1: {cls: "good"}, n2: {cls: "good"}, n3: {cls: ""}}},
    {path: ["n1", "coord", "n2"], chip: "two versions", code: "conflict", hl: [0, 1, 2, 3], k: "Conflicts",
     t: "Decide how conflicts resolve", b: "Concurrent writes can leave replicas with different values. Last-write-wins is simple but can lose data; vector clocks keep both versions for the client to merge."},
    {path: ["ring", "n3"], chip: "node C down", code: "fail", hl: [0, 1, 2, 3, 4], k: "Failures",
     t: "Keep working through failures", b: "Gossip spreads membership. While C is down, another node holds its writes as hints and hands them back later. Merkle-tree comparisons repair any remaining drift.",
     set: {n3: {cls: "bad", s: "down: hints stored"}}},
    {path: ["n2"], chip: "LSM", code: "storage", hl: [0, 1, 2], k: "Storage",
     t: "Each node uses a write-optimised engine", b: "An LSM-tree engine with a commit log, memtable and compacted SSTables gives fast writes, with Bloom filters keeping reads efficient.",
     set: {n3: {cls: "good", s: "repaired"}}}
  ]
});

lesson({
  id: "hld-crawler", title: "Design a web crawler",
  intro: "Crawl a billion pages a month to build a search index. Politeness, deduplication and a smart frontier matter more than raw download speed.",
  w: 1260, h: 470,
  nodes: {
    seeds: {x: 110, y: 235, w: 160, t: "Seed URLs", s: "start points"},
    frontier: {x: 380, y: 235, w: 210, t: "URL frontier", s: "priority + politeness"},
    fetch: {x: 680, y: 110, w: 200, t: "Fetchers", s: "DNS, robots.txt"},
    parse: {x: 680, y: 360, w: 200, t: "Parser", s: "extract links"},
    dedup: {x: 960, y: 360, w: 210, t: "Seen-URL filter", s: "Bloom + store"},
    store: {x: 960, y: 110, w: 210, t: "Content store", s: "pages + hashes"}
  },
  edges: [["seeds","frontier"],["frontier","fetch"],["fetch","store"],["fetch","parse"],["parse","dedup"],["dedup","frontier"]],
  code: {
    req: {f: "Requirements (assumed)", l: "text", c: `1 billion pages/month ≈ 400 pages/s; average 100 KB -> 40 MB/s
Polite: obey robots.txt, limit requests per host
Avoid duplicates and traps; refresh pages that change often`},
    frontier: {f: "The frontier", l: "text", c: `Front queues by PRIORITY (page importance, change rate)
Back queues one per HOST, each with a next-allowed-time
A fetcher only takes from a host whose delay has passed:
politeness and parallelism together.`},
    fetch: {f: "Fetching", l: "text", c: `Cache DNS lookups (a major bottleneck at scale)
Fetch and cache robots.txt per host; respect crawl-delay
Timeouts, max size, follow a limited number of redirects`},
    parse: {f: "Parsing and dedup", l: "text", c: `Extract links, normalise (lowercase host, drop fragments, sort params)
Seen-URL check: Bloom filter first, then a persistent store
Content dedup: hash (or SimHash) of page text -> skip mirrors`},
    traps: {f: "Crawler traps", l: "text", c: `Infinite calendars, session ids in URLs, endless generated pages
Limit depth per site, URL length, pages per host per crawl`},
    scale: {f: "Distribution", l: "text", c: `Partition hosts across crawler nodes by hash(host):
one node owns each host's politeness queue.
Content to object storage; metadata and URL state to a distributed store.`}
  },
  steps: [
    {path: ["seeds", "frontier"], chip: "~400 pages/s", code: "req", hl: [0, 1, 2], k: "Requirements",
     t: "Scale with politeness", b: "A billion pages a month is around 400 a second, but crawlers must also avoid overloading any single site.",
     set: {fetch: {cls: "dim"}, parse: {cls: "dim"}, dedup: {cls: "dim"}, store: {cls: "dim"}}},
    {path: ["frontier"], chip: "queue per host", code: "frontier", hl: [0, 1, 2, 3], k: "Frontier",
     t: "The frontier balances priority and politeness", b: "Important URLs are prioritised, and each host has its own queue with a minimum delay between requests. Fetchers pick from hosts that are ready, so the crawl is fast overall but gentle per site.",
     key: "Politeness lives in the frontier's per-host queues.", set: {frontier: {cls: "good"}}},
    {path: ["frontier", "fetch", "store"], chip: "GET page", code: "fetch", hl: [0, 1, 2], k: "Fetch",
     t: "Fetchers download, respecting robots.txt", b: "Fetchers cache DNS and robots.txt per host, apply timeouts and size limits, and store pages.",
     set: {fetch: {cls: "good"}, store: {cls: "good"}}},
    {path: ["fetch", "parse", "dedup"], chip: "120 links", code: "parse", hl: [0, 1, 2], k: "Parse",
     t: "Extract links and drop duplicates", b: "Links are normalised, checked against a Bloom filter of seen URLs, and page content is hashed to skip mirror copies.",
     set: {parse: {cls: "good"}, dedup: {cls: "good"}}},
    {path: ["dedup", "frontier"], chip: "new URLs", code: "traps", hl: [0, 1], k: "Traps",
     t: "Defend against infinite traps", b: "Generated calendars and session-id URLs can create endless pages. Depth, length and per-host caps keep the crawl finite."},
    {path: ["frontier", "fetch"], chip: "hash(host) → node", code: "scale", hl: [0, 1, 2], k: "Scale",
     t: "Distribute by host", b: "Assign each host to one crawler node so its politeness queue lives in one place, and store content and URL state in distributed storage."}
  ]
});
