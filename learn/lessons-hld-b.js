// Module 10, high-level system design: SDE3 depth.

lesson({
  id: "hld-chat", title: "Design a chat system like WhatsApp",
  intro: "Send a message from Asha to Ben: persistent connections, routing to the right server, storage, delivery receipts and offline delivery, at hundreds of millions of users.",
  w: 1260, h: 470,
  nodes: {
    asha: {x: 110, y: 120, w: 160, t: "Asha", s: "phone"},
    gw1: {x: 370, y: 120, w: 200, t: "Chat server 7", s: "Asha's socket"},
    route: {x: 650, y: 235, w: 210, t: "Presence/route", s: "user → server"},
    store: {x: 650, y: 400, w: 210, t: "Message store", s: "per conversation"},
    gw2: {x: 930, y: 120, w: 200, t: "Chat server 3", s: "Ben's socket"},
    ben: {x: 1180, y: 120, w: 150, t: "Ben", s: "phone"},
    push: {x: 1080, y: 400, w: 200, t: "Push service", s: "if offline"}
  },
  edges: [["asha","gw1"],["gw1","route"],["gw1","store"],["route","gw2"],["gw2","ben"],["store","push"]],
  code: {
    req: {f: "Requirements", l: "text", c: `1:1 and group chats, delivered/read receipts, online presence
Messages delivered in order per conversation, never lost
Offline users get messages (and a push) when they reconnect
End-to-end encryption: servers relay ciphertext they can't read`},
    conn: {f: "Connections", l: "text", c: `Each phone keeps one persistent connection (WebSocket / MQTT-like)
to a chat server. Millions of idle connections per cluster:
servers optimised for many sockets (event loops), heartbeats.`},
    send: {f: "Sending", l: "text", c: `1. Asha -> server 7: {convId, clientMsgId, ciphertext}
2. Server 7 assigns a per-conversation sequence number and stores it
3. Ack to Asha: "sent" (one tick)
clientMsgId makes retries idempotent.`},
    routeIt: {f: "Routing", l: "text", c: `Presence store (Redis): ben -> chat server 3 (with TTL, refreshed by heartbeats)
Server 7 forwards to server 3 (direct RPC or via a message bus)
Server 3 pushes to Ben's socket; Ben acks -> "delivered" (two ticks)`},
    storeIt: {f: "Storage", l: "text", c: `Wide-column store keyed by (conversationId, sequence):
writes are appends, reads are "latest N for this conversation".
Huge write volume, simple access pattern: a good NoSQL fit.`},
    offline: {f: "Offline and groups", l: "text", c: `Ben offline: message waits in the store; push notification sent.
On reconnect, Ben's app asks "messages after seq 1,042" per conversation.
Groups: fan out to each member's server; large groups fan out lazily.`}
  },
  steps: [
    {path: ["asha", "gw1"], chip: "requirements", code: "req", hl: [0, 1, 2, 3], k: "Requirements",
     t: "Ordered, durable, encrypted delivery", b: "Messages must arrive in order and never be lost, including for offline users, with receipts and presence. With end-to-end encryption, servers only relay ciphertext.",
     set: {route: {cls: "dim"}, store: {cls: "dim"}, gw2: {cls: "dim"}, ben: {cls: "dim"}, push: {cls: "dim"}}},
    {path: ["asha", "gw1"], chip: "persistent socket", code: "conn", hl: [0, 1, 2], k: "Connections",
     t: "Every device holds one long-lived connection", b: "Phones keep a connection open to a chat server so messages can be pushed instantly. Chat servers are built to hold millions of mostly idle sockets.",
     set: {gw1: {cls: "good"}}},
    {path: ["asha", "gw1", "store"], chip: "seq 1,043", code: "send", hl: [0, 1, 2, 3], k: "Send",
     t: "Store first, then acknowledge", b: "The server assigns the next sequence number in the conversation, stores the message and acknowledges Asha. A client-generated id makes retries safe.",
     key: "Persist before acknowledging; sequence per conversation.", set: {store: {cls: "good"}}},
    {path: ["gw1", "route", "gw2", "ben"], chip: "ben → server 3", code: "routeIt", hl: [0, 1, 2], k: "Route",
     t: "Look up Ben's server and forward", b: "A presence store maps each online user to their chat server. Server 7 forwards to server 3, which pushes to Ben. Ben's ack becomes the delivered tick.",
     set: {route: {cls: "good"}, gw2: {cls: "good"}, ben: {cls: "good"}}},
    {path: ["gw1", "store"], chip: "(conv, seq)", code: "storeIt", hl: [0, 1, 2], k: "Storage",
     t: "A store built for appends", b: "Messages are appended and read by conversation in sequence order, a perfect fit for a wide-column store partitioned by conversation."},
    {path: ["store", "push"], chip: "Ben offline", code: "offline", hl: [0, 1, 2, 3], k: "Offline",
     t: "Offline users catch up on reconnect", b: "If Ben is offline, the message waits and a push notification is sent. When he reconnects, his app fetches everything after the last sequence it saw.",
     set: {ben: {cls: "dim", s: "offline"}, push: {cls: "good"}}}
  ]
});

lesson({
  id: "hld-feed", title: "Design a news feed",
  intro: "When a user opens the app, show recent posts from the people they follow, ranked, in under 200 ms. The core decision: build feeds when posts are written, or when they're read?",
  w: 1240, h: 470,
  nodes: {
    author: {x: 130, y: 120, w: 180, t: "Author", s: "posts"},
    post: {x: 430, y: 120, w: 200, t: "Post service", s: "stores posts"},
    fan: {x: 760, y: 120, w: 210, t: "Fan-out workers", s: "push to followers"},
    feeds: {x: 760, y: 340, w: 210, t: "Feed cache", s: "per user: post ids"},
    reader: {x: 130, y: 340, w: 180, t: "Reader", s: "opens feed"},
    rank: {x: 1100, y: 340, w: 180, t: "Ranking", s: "score + hydrate"}
  },
  edges: [["author","post"],["post","fan"],["fan","feeds"],["reader","feeds"],["feeds","rank"]],
  code: {
    push: {f: "Fan-out on write (push)", l: "text", c: `On post: look up the author's followers and prepend the post id to
each follower's feed list in Redis (capped at, say, 800 ids).
Read = fetch your own list: very fast.
Cost: a user with 10M followers = 10M writes per post.`},
    pull: {f: "Fan-out on read (pull)", l: "text", c: `On read: fetch recent posts from everyone you follow and merge.
Writes are cheap; reads are expensive (hundreds of lookups),
slow for users who follow many accounts.`},
    hybrid: {f: "Hybrid", l: "text", c: `Normal authors: push to followers' feeds.
Celebrities (> ~100k followers): don't push; merge their recent posts
at read time. Inactive users: skip pushing; build on next login.`},
    read: {f: "Reading", l: "text", c: `1. Get ids from my feed cache (+ celebrity posts)
2. Hydrate: batch-fetch post bodies, authors, like counts (cached)
3. Rank: recency + engagement + affinity (ML model in big systems)
4. Return a page + cursor`},
    store: {f: "Storage", l: "text", c: `Posts: sharded by post id (or author id), cached
Social graph: followers/following lists, sharded by user
Feeds: Redis lists or a wide-column table, rebuilt if lost`},
    tradeoffs: {f: "Trade-offs to mention", l: "text", c: `Freshness vs cost: pushed feeds are slightly delayed for big fan-outs
Deletions/edits: store ids, not copies, so hydration sees the latest
Pagination by cursor; ranking makes "new posts" ordering tricky`}
  },
  steps: [
    {path: ["author", "post", "fan", "feeds"], chip: "push to followers", code: "push", hl: [0, 1, 2, 3], k: "Push",
     t: "Fan-out on write: precompute feeds", b: "When someone posts, workers add the post id to each follower's feed list. Opening the app is then one fast read.",
     set: {rank: {cls: "dim"}, reader: {cls: "dim"}, feeds: {cls: "good"}}},
    {path: ["author", "post", "fan"], chip: "10M followers", code: "push", hl: [3], k: "Celebrity",
     t: "Celebrities break pure push", b: "A post from an account with ten million followers would mean ten million writes. Pushing would be slow and expensive.",
     set: {fan: {cls: "bad", s: "10M writes"}}},
    {path: ["reader", "post"], chip: "merge at read", code: "pull", hl: [0, 1, 2], k: "Pull",
     t: "Fan-out on read: compute on demand", b: "Pulling posts from everyone you follow at read time keeps writes cheap but makes reads slow for people who follow many accounts.",
     set: {reader: {cls: ""}, fan: {cls: "dim"}}},
    {path: ["author", "post", "fan", "feeds", "reader"], chip: "hybrid", code: "hybrid", hl: [0, 1, 2], k: "Hybrid",
     t: "Hybrid: push for most, pull for celebrities", b: "Regular authors are pushed into feeds; celebrity posts are merged in at read time. Inactive users aren't pushed to at all.",
     key: "Push for the many, pull for the few with huge audiences.", set: {fan: {cls: "good", s: "push (non-celebs)"}}},
    {path: ["reader", "feeds", "rank"], chip: "ids → posts → score", code: "read", hl: [0, 1, 2, 3, 4], k: "Read",
     t: "Read: ids, hydrate, rank", b: "Fetch post ids, batch-load the posts and authors from caches, score them for relevance and return a page with a cursor.",
     set: {rank: {cls: "good"}, reader: {cls: "good", s: "feed in 150 ms"}}},
    {path: ["post", "feeds"], chip: "store ids", code: "tradeoffs", hl: [0, 1, 2], k: "Trade-offs",
     t: "Store references, not copies", b: "Feeds hold post ids, so edits and deletions show up immediately during hydration. Accept a little delay in large fan-outs."}
  ]
});

lesson({
  id: "hld-ride", title: "Design ride hailing like Uber",
  intro: "Riders request trips; the system must find a nearby available driver in seconds, among millions of moving locations. Geospatial indexing and matching are the heart of it.",
  w: 1260, h: 470,
  nodes: {
    drivers: {x: 120, y: 110, w: 180, t: "Drivers", s: "GPS every 4 s"},
    loc: {x: 430, y: 110, w: 220, t: "Location service", s: "in-memory geo index"},
    rider: {x: 120, y: 360, w: 180, t: "Rider", s: "requests a ride"},
    match: {x: 430, y: 360, w: 220, t: "Matching", s: "nearby + available"},
    trip: {x: 790, y: 360, w: 210, t: "Trip service", s: "state machine"},
    eta: {x: 790, y: 110, w: 210, t: "ETA / maps", s: "road network"},
    pay: {x: 1110, y: 360, w: 180, t: "Payments", s: "at trip end"}
  },
  edges: [["drivers","loc"],["rider","match"],["match","loc"],["match","eta"],["match","trip"],["trip","pay"]],
  code: {
    req: {f: "Requirements (assumed)", l: "text", c: `Match within seconds; show driver location live; fares and payment
Scale: 1M active drivers sending location every 4 s = 250k updates/s
Location data is hot and short-lived; trips must be durable`},
    geo: {f: "Geospatial index", l: "text", c: `Divide the map into cells (geohash, S2 or H3 hexagons).
Index: cell -> set of available driver ids, held in memory (Redis GEO
or a custom sharded service). Update when a driver moves cells.
"Nearby" = this cell + neighbouring cells.`},
    update: {f: "Location updates", l: "text", c: `250k writes/s, each overwriting the last position.
Keep only the latest in memory; stream raw points to Kafka for
trip history and analytics. Never write each ping to an SQL table.`},
    matching: {f: "Matching", l: "text", c: `1. Candidate drivers in nearby cells (available, right vehicle type)
2. Rank by ETA on the road network, not straight-line distance
3. Offer to the best driver; timeout 10 s -> next candidate
4. Lock the driver (atomic status change) so two riders can't get them`},
    tripState: {f: "Trip lifecycle", l: "text", c: `REQUESTED -> DRIVER_ASSIGNED -> ARRIVED -> IN_PROGRESS -> COMPLETED
Durable in a database; every transition is an event (receipts,
payments, ratings, analytics consume them).`},
    scale: {f: "Scaling", l: "text", c: `Shard location and matching by city/region: most trips are local
Surge pricing: supply/demand per cell, recomputed every minute
Failover: in-memory index rebuilt from the next round of pings`}
  },
  steps: [
    {path: ["drivers", "loc"], chip: "250k updates/s", code: "req", hl: [0, 1, 2], k: "Requirements",
     t: "Hot, high-volume location data", b: "A million drivers each sending a location every four seconds is a quarter of a million updates a second, but only the latest position matters for matching.",
     set: {match: {cls: "dim"}, trip: {cls: "dim"}, eta: {cls: "dim"}, pay: {cls: "dim"}, rider: {cls: "dim"}}},
    {path: ["drivers", "loc"], chip: "cell → drivers", code: "geo", hl: [0, 1, 2, 3, 4], k: "Geo index",
     t: "Index drivers by map cell", b: "The map is split into cells. Each cell keeps the set of available drivers in it, in memory. Finding nearby drivers means reading a few cells, not scanning everyone.",
     key: "Geospatial cells turn \"nearby\" into a few lookups.", set: {loc: {cls: "good"}}},
    {path: ["drivers", "loc"], chip: "keep latest only", code: "update", hl: [0, 1, 2, 3], k: "Updates",
     t: "Overwrite positions; stream history elsewhere", b: "The live index only keeps the latest position. Raw GPS points go to a stream for trip records and analytics, not into a transactional table."},
    {path: ["rider", "match", "loc", "match", "eta"], chip: "candidates by ETA", code: "matching", hl: [0, 1, 2, 3, 4], k: "Match",
     t: "Match by road ETA, then lock the driver", b: "Matching fetches available drivers from nearby cells, ranks them by real driving time, offers the trip to the best, and atomically marks them busy so no one else gets them.",
     set: {rider: {cls: ""}, match: {cls: "good"}, eta: {cls: "good"}}},
    {path: ["match", "trip", "pay"], chip: "IN_PROGRESS", code: "tripState", hl: [0, 1, 2], k: "Trip",
     t: "Trips are durable state machines", b: "Each trip moves through defined states stored durably, and each transition emits an event for payment, receipts and ratings.",
     set: {trip: {cls: "good"}, pay: {cls: "good"}}},
    {path: ["loc", "match"], chip: "shard by city", code: "scale", hl: [0, 1, 2], k: "Scale",
     t: "Shard by geography", b: "Trips are local, so location and matching services shard by city. Surge pricing uses supply and demand per cell. A lost in-memory index refills from the next pings."}
  ]
});

lesson({
  id: "hld-payment", title: "Design a payment system",
  intro: "Charge a customer for an order through an external payment provider. Correctness beats everything: never charge twice, never lose a payment, and reconcile every rupee.",
  w: 1260, h: 470,
  nodes: {
    order: {x: 120, y: 235, w: 180, t: "Order service", s: "pay ₹1,499"},
    pay: {x: 420, y: 235, w: 210, t: "Payment service", s: "idempotent"},
    db: {x: 420, y: 400, w: 210, t: "Payments DB", s: "state + ledger"},
    psp: {x: 780, y: 120, w: 210, t: "Payment provider", s: "cards, UPI"},
    hook: {x: 780, y: 330, w: 210, t: "Webhooks", s: "async results"},
    recon: {x: 1110, y: 235, w: 190, t: "Reconciliation", s: "daily, vs PSP"}
  },
  edges: [["order","pay"],["pay","db"],["pay","psp"],["psp","hook"],["hook","pay"],["db","recon"]],
  code: {
    req: {f: "Requirements", l: "text", c: `Exactly-once effect: never double charge, never lose a success
Every state change auditable; money tracked in a double-entry ledger
External provider (PSP) is slow, sometimes times out, sometimes lies late
Correctness over latency`},
    idem: {f: "Idempotency end to end", l: "text", c: `Order service sends Idempotency-Key = order 42's payment attempt id.
Payment service: INSERT payment(attempt_id UNIQUE, status=CREATED)
Calls the PSP with the SAME key -> the PSP dedupes retries too.`},
    states: {f: "Payment state machine", l: "text", c: `CREATED -> PENDING (sent to PSP) -> SUCCEEDED | FAILED
PENDING can last minutes (3-D Secure, UPI approval on the phone).
Every transition is written before acting on it.`},
    timeout: {f: "The timeout problem", l: "text", c: `Call to PSP times out: did it charge or not? UNKNOWN.
Never assume failure and retry with a new key.
Keep PENDING; query the PSP status API with the same key,
and accept the webhook when it arrives.`},
    ledger: {f: "Double-entry ledger", l: "text", c: `Each movement = balanced entries:
  debit  customer_receivable  1,499
  credit merchant_payable     1,499
Append-only; balances are sums. Errors are fixed with reversing entries.`},
    recon: {f: "Reconciliation", l: "text", c: `Daily: compare our records with the PSP's settlement file.
Mismatches (we say FAILED, PSP says captured) -> investigation/refund.
The last line of defence that catches every bug above.`}
  },
  steps: [
    {path: ["order", "pay"], chip: "requirements", code: "req", hl: [0, 1, 2, 3], k: "Requirements",
     t: "Correctness first", b: "Payments must never double charge or lose a success, every change must be auditable, and the external provider is unreliable.",
     set: {psp: {cls: "dim"}, hook: {cls: "dim"}, recon: {cls: "dim"}}},
    {path: ["order", "pay", "db", "pay", "psp"], chip: "Idempotency-Key", code: "idem", hl: [0, 1, 2], k: "Idempotency",
     t: "One key from the order to the provider", b: "The order's payment attempt id is the idempotency key. A unique constraint stops duplicate payments in our database, and the same key sent to the provider stops duplicate charges there.",
     key: "Idempotency keys must flow through every hop.", set: {db: {cls: "good"}, psp: {cls: ""}}},
    {path: ["pay", "db"], chip: "PENDING", code: "states", hl: [0, 1, 2], k: "States",
     t: "Record every state before acting", b: "The payment moves through CREATED, PENDING and a final state, each persisted first. UPI or card authentication can keep it pending for minutes.",
     set: {db: {cls: "good", s: "PENDING"}}},
    {path: ["pay", "psp"], chip: "timeout: unknown", code: "timeout", hl: [0, 1, 2, 3], k: "Unknown",
     t: "A timeout is not a failure", b: "If the provider doesn't answer, the charge may or may not have happened. Keep the payment pending, query its status with the same key, and wait for the webhook. Retrying with a new key risks charging twice.",
     set: {psp: {cls: "bad", s: "timed out"}}},
    {path: ["psp", "hook", "pay", "db"], chip: "SUCCEEDED", code: "ledger", hl: [0, 1, 2, 3, 4], k: "Ledger",
     t: "Confirm and write balanced ledger entries", b: "The webhook confirms success. The payment moves to SUCCEEDED and the ledger records balanced debit and credit entries, append-only.",
     set: {psp: {cls: "good"}, hook: {cls: "good"}, db: {cls: "good", s: "SUCCEEDED + ledger"}}},
    {path: ["db", "recon", "psp"], chip: "daily diff", code: "recon", hl: [0, 1, 2], k: "Reconcile",
     t: "Reconcile against the provider every day", b: "A daily comparison with the provider's settlement report catches anything every other safeguard missed.",
     key: "In payments, reconciliation is not optional.", set: {recon: {cls: "good"}}}
  ]
});

lesson({
  id: "hld-video", title: "Design video streaming like YouTube",
  intro: "Upload a 2 GB video, have it playable on phones and TVs within minutes, and stream it smoothly to millions over changing networks.",
  w: 1260, h: 470,
  nodes: {
    up: {x: 120, y: 120, w: 180, t: "Uploader", s: "2 GB file"},
    raw: {x: 420, y: 120, w: 200, t: "Raw storage", s: "resumable upload"},
    tx: {x: 720, y: 120, w: 220, t: "Transcoding DAG", s: "parallel chunks"},
    out: {x: 1060, y: 120, w: 210, t: "Renditions", s: "240p…4K, HLS/DASH"},
    cdn: {x: 1060, y: 360, w: 210, t: "CDN", s: "edge caches"},
    viewer: {x: 720, y: 360, w: 200, t: "Player", s: "adaptive bitrate"},
    meta: {x: 420, y: 360, w: 200, t: "Metadata", s: "title, status"}
  },
  edges: [["up","raw"],["raw","tx"],["tx","out"],["out","cdn"],["cdn","viewer"],["viewer","meta"]],
  code: {
    upload: {f: "Upload", l: "text", c: `Client gets a signed URL and uploads directly to object storage
in resumable chunks (a dropped connection resumes, not restarts).
API servers never handle the video bytes.`},
    transcode: {f: "Transcoding", l: "text", c: `Split the video into segments; transcode segments in parallel
into several resolutions and codecs (H.264, VP9/AV1), plus thumbnails.
A DAG of tasks on a worker fleet; each task retryable.
2 GB in minutes because hundreds of segments run at once.`},
    abr: {f: "Adaptive bitrate", l: "text", c: `Output: HLS/DASH manifests listing renditions, each split into
~4 s segments. The player measures bandwidth and picks the
next segment's quality: drops to 480p in a tunnel, back to 1080p after.`},
    cdn: {f: "CDN", l: "text", c: `Segments are static files: perfect for CDN caching.
Popular videos served almost entirely from edges near viewers.
Long-tail videos: fetched from origin storage on demand.`},
    meta: {f: "Metadata and counts", l: "text", c: `Video metadata in a sharded DB, cached.
View counts: aggregate in streams (Kafka) and update periodically,
never one DB write per view.`},
    cost: {f: "Cost levers", l: "text", c: `Storage and egress dominate cost.
Fewer renditions for videos nobody watches; more efficient codecs
for popular ones; tiered storage for old content.`}
  },
  steps: [
    {path: ["up", "raw"], chip: "signed URL", code: "upload", hl: [0, 1, 2], k: "Upload",
     t: "Upload straight to storage, in resumable chunks", b: "The client uploads directly to object storage with a signed URL. Chunked, resumable uploads survive flaky connections, and API servers never touch the bytes.",
     set: {tx: {cls: "dim"}, out: {cls: "dim"}, cdn: {cls: "dim"}, viewer: {cls: "dim"}, raw: {cls: "good"}}},
    {path: ["raw", "tx"], chip: "segments in parallel", code: "transcode", hl: [0, 1, 2, 3], k: "Transcode",
     t: "Transcode segments in parallel", b: "The video is split into segments that a fleet of workers transcodes at the same time into many resolutions and codecs. That's how a long video is ready in minutes.",
     key: "Split big work into independent pieces and run them in parallel.", set: {tx: {cls: "good"}}},
    {path: ["tx", "out"], chip: "HLS manifest", code: "abr", hl: [0, 1, 2, 3], k: "Renditions",
     t: "Package for adaptive streaming", b: "Each rendition is cut into short segments described by a manifest. The player picks segment quality one by one based on measured bandwidth.",
     set: {out: {cls: "good"}}},
    {path: ["out", "cdn", "viewer"], chip: "segment 37 @ 720p", code: "cdn", hl: [0, 1, 2], k: "CDN",
     t: "Serve segments from the CDN", b: "Segments are ordinary static files, so CDN edges cache them near viewers. Popular videos almost never reach the origin.",
     set: {cdn: {cls: "good"}, viewer: {cls: "good"}}},
    {path: ["viewer", "meta"], chip: "+1 view", code: "meta", hl: [0, 1, 2], k: "Metadata",
     t: "Aggregate counters in streams", b: "Metadata lives in a sharded, cached database. View events are aggregated in a stream and applied in batches, not one write per view.",
     set: {meta: {cls: "good"}}},
    {path: ["raw", "out"], chip: "storage + egress", code: "cost", hl: [0, 1, 2], k: "Cost",
     t: "Design for cost too", b: "Storage and bandwidth dominate. Tailor renditions and codecs to popularity and move old content to cheaper storage."}
  ]
});

lesson({
  id: "hld-tickets", title: "Design ticket booking like BookMyShow",
  intro: "A blockbuster's tickets go on sale at 10:00 and two million people arrive at once for 50,000 seats. The LLD gave correct seat holds; here's how to survive the stampede.",
  w: 1260, h: 470,
  nodes: {
    crowd: {x: 120, y: 235, w: 180, t: "2M users", s: "10:00:00"},
    queue: {x: 420, y: 235, w: 210, t: "Waiting room", s: "admit at a rate"},
    browse: {x: 760, y: 110, w: 210, t: "Show + seat map", s: "cached reads"},
    hold: {x: 760, y: 360, w: 210, t: "Seat holds", s: "atomic per seat"},
    pay: {x: 1080, y: 360, w: 190, t: "Payments", s: "10-min window"},
    db: {x: 1080, y: 110, w: 190, t: "Bookings DB", s: "sharded by show"}
  },
  edges: [["crowd","queue"],["queue","browse"],["queue","hold"],["hold","pay"],["hold","db"],["browse","db"]],
  code: {
    spike: {f: "The spike", l: "text", c: `Normal: 2,000 req/s. At 10:00: 200,000 req/s for one show.
Letting everyone in at once overwhelms the database, payment
provider and everything else, and nobody gets tickets.`},
    room: {f: "Virtual waiting room", l: "text", c: `Everyone gets a signed queue token with a position.
Users are admitted at a rate the booking system can handle
(e.g. 2,000 per minute). The room page itself is static, served by CDN.
Fair (first come, first served) and protective.`},
    reads: {f: "Reads from cache", l: "text", c: `Seat maps change constantly but are read far more:
serve availability from a cache updated on every hold/release,
accept a second of staleness; the hold itself is the real check.`},
    hold: {f: "Holds", l: "text", c: `Atomic conditional update per seat (see the LLD lesson),
or Redis SET seat:{show}:{seat} user NX EX 600 for the hot path,
persisted to the DB. Max seats per user enforced at hold time.`},
    shard: {f: "Data layout", l: "text", c: `Partition by show: all of one show's seats in one shard,
so a hold never needs cross-shard coordination.
A single huge show is still one hot shard: keep its work tiny.`},
    bots: {f: "Bots and fairness", l: "text", c: `CAPTCHA/verification before entering the queue, per-account limits,
rate limits by device and IP; queue tokens are signed and single-use.`}
  },
  steps: [
    {path: ["crowd"], chip: "200k req/s", code: "spike", hl: [0, 1, 2], k: "Spike",
     t: "Demand far beyond capacity", b: "Sales open and traffic jumps a hundredfold for a single show. Letting it all through would collapse every component.",
     set: {queue: {cls: "dim"}, browse: {cls: "dim"}, hold: {cls: "dim"}, pay: {cls: "dim"}, db: {cls: "dim"}, crowd: {cls: "bad"}}},
    {path: ["crowd", "queue"], chip: "position 18,204", code: "room", hl: [0, 1, 2, 3, 4], k: "Waiting room",
     t: "A virtual waiting room admits people at a safe rate", b: "Users get a signed place in line, shown on a static page from the CDN. The system lets them in at the rate booking can actually serve, fairly and in order.",
     key: "When demand exceeds capacity, queue it explicitly.", set: {crowd: {cls: ""}, queue: {cls: "good"}}},
    {path: ["queue", "browse"], chip: "seat map", code: "reads", hl: [0, 1, 2], k: "Reads",
     t: "Seat maps come from a cache", b: "Admitted users see availability from a cache updated with each hold. It may be a second stale; the hold step is the authority.",
     set: {browse: {cls: "good"}}},
    {path: ["queue", "hold", "db"], chip: "SET NX F7", code: "hold", hl: [0, 1, 2], k: "Hold",
     t: "Holds are atomic per seat", b: "Each seat is claimed with one atomic operation and a 10-minute expiry, with per-user seat limits checked at the same time.",
     set: {hold: {cls: "good"}, db: {cls: "good"}}},
    {path: ["hold", "pay"], chip: "pay within 10 min", code: "shard", hl: [0, 1, 2], k: "Shard",
     t: "Keep each show's data together", b: "Partitioning by show keeps holds local to one shard. Expired holds release seats back to the next people in line.",
     set: {pay: {cls: "good"}}},
    {path: ["crowd", "queue"], chip: "bots", code: "bots", hl: [0, 1], k: "Fairness",
     t: "Protect fairness from bots", b: "Verification before queueing, signed single-use tokens and per-account limits keep scalpers from taking most of the seats."}
  ]
});

lesson({
  id: "hld-autocomplete", title: "Design search autocomplete",
  intro: "As a technician types \"bra…\", suggest the most popular part searches within 50 ms. Precompute top results per prefix and serve them from memory.",
  w: 1240, h: 460,
  nodes: {
    user: {x: 130, y: 120, w: 180, t: "Typing", s: "\"bra\""},
    svc: {x: 440, y: 120, w: 210, t: "Suggest service", s: "in-memory"},
    trie: {x: 800, y: 120, w: 230, t: "Prefix → top 10", s: "trie / map"},
    logs: {x: 130, y: 360, w: 180, t: "Search logs", s: "queries"},
    agg: {x: 440, y: 360, w: 210, t: "Aggregation job", s: "counts per query"},
    build: {x: 800, y: 360, w: 230, t: "Index builder", s: "new snapshot"}
  },
  edges: [["user","svc"],["svc","trie"],["logs","agg"],["agg","build"],["build","trie"]],
  code: {
    req: {f: "Requirements", l: "text", c: `Top 10 suggestions for a prefix, < 50 ms end to end
Ranked by popularity (recent searches count more)
Handles 10x more requests than searches (every keystroke)
Suggestions may lag new trends by minutes: acceptable`},
    trie: {f: "Precomputed prefixes", l: "text", c: `Trie node for each prefix stores its TOP 10 completions already sorted:
"b" -> [brake pad, battery, bearing ...]
"bra" -> [brake pad, brake disc, bracket ...]
Lookup = walk 3 nodes, return the stored list. No sorting at query time.`},
    build: {f: "Building it", l: "text", c: `Search logs -> stream/batch aggregation: count per query,
with time decay (last day weighs more than last month).
Builder creates a new trie snapshot every 15 min and swaps it in.
Reads never block on writes.`},
    client: {f: "Client tricks", l: "text", c: `Debounce: send after ~100 ms pause, not every keystroke
Cache responses in the browser per prefix
Cancel in-flight requests when the user types on`},
    scale: {f: "Scaling", l: "text", c: `Whole index often fits in memory on each node: replicate, don't shard
If too big: shard by first letters (watch for skew: "s" is huge)
Filter offensive suggestions at build time`}
  },
  steps: [
    {path: ["user", "svc"], chip: "every keystroke", code: "req", hl: [0, 1, 2, 3], k: "Requirements",
     t: "Fast, frequent, slightly stale is fine", b: "Every keystroke asks for suggestions, so latency must be tiny and volume is high. Suggestions can lag real trends by minutes.",
     set: {logs: {cls: "dim"}, agg: {cls: "dim"}, build: {cls: "dim"}}},
    {path: ["user", "svc", "trie"], chip: "\"bra\" → top 10", code: "trie", hl: [0, 1, 2, 3, 4], k: "Lookup",
     t: "Store the answers, not just the data", b: "Each prefix node already holds its top ten completions in order. Answering is a short walk down the trie, with no ranking work at query time.",
     key: "Precompute what's expensive; make the hot path a lookup.", set: {trie: {cls: "good"}, svc: {cls: "good"}}},
    {path: ["logs", "agg", "build"], chip: "counts + decay", code: "build", hl: [0, 1, 2, 3], k: "Build",
     t: "Build offline from search logs", b: "A job counts queries with recent ones weighted more, and builds a new trie snapshot every few minutes.",
     set: {logs: {cls: ""}, agg: {cls: "good"}, build: {cls: "good"}}},
    {path: ["build", "trie"], chip: "swap snapshot", code: "build", hl: [2, 3], k: "Swap",
     t: "Swap snapshots atomically", b: "Servers load the new snapshot and switch to it in one step, so reads never wait on updates."},
    {path: ["user", "svc"], chip: "debounce 100 ms", code: "client", hl: [0, 1, 2], k: "Client",
     t: "The client cuts load too", b: "Debouncing, caching per prefix and cancelling outdated requests reduce traffic dramatically.",
     set: {user: {cls: "good"}}},
    {path: ["svc", "trie"], chip: "replicate", code: "scale", hl: [0, 1, 2], k: "Scale",
     t: "Replicate the in-memory index", b: "The index usually fits in memory, so each server holds a full copy. Shard by prefix only if it doesn't fit, watching for uneven letters."}
  ]
});

lesson({
  id: "hld-scheduler", title: "Design a distributed job scheduler",
  intro: "Run millions of scheduled tasks, like 'send the overdue-job reminder at 09:00 for each depot', exactly when due, exactly once in effect, even when workers crash.",
  w: 1240, h: 470,
  nodes: {
    api: {x: 130, y: 235, w: 180, t: "Schedule API", s: "cron / run-at"},
    store: {x: 440, y: 235, w: 210, t: "Task store", s: "next_run_at index"},
    poll: {x: 780, y: 110, w: 220, t: "Dispatchers", s: "claim due tasks"},
    queue: {x: 780, y: 360, w: 220, t: "Work queue", s: "ready tasks"},
    workers: {x: 1100, y: 360, w: 180, t: "Workers", s: "execute"},
    hist: {x: 1100, y: 110, w: 180, t: "Run history", s: "status, logs"}
  },
  edges: [["api","store"],["store","poll"],["poll","queue"],["queue","workers"],["workers","hist"],["workers","store"]],
  code: {
    model: {f: "Data model", l: "sql", c: `CREATE TABLE tasks (
  id uuid PRIMARY KEY, schedule text,         -- '0 9 * * *' or one-off
  next_run_at timestamptz NOT NULL, payload jsonb,
  status text, lease_until timestamptz, attempts int
);
CREATE INDEX ON tasks (next_run_at) WHERE status = 'SCHEDULED';`},
    claim: {f: "Claiming due tasks", l: "sql", c: `UPDATE tasks SET status = 'CLAIMED', lease_until = now() + interval '60 seconds'
WHERE id IN (
  SELECT id FROM tasks
  WHERE status = 'SCHEDULED' AND next_run_at <= now()
  ORDER BY next_run_at LIMIT 500
  FOR UPDATE SKIP LOCKED                 -- many dispatchers, no double claims
) RETURNING id, payload;`},
    exec: {f: "Execution", l: "text", c: `Workers run the task with the task id + scheduled time as an
idempotency key (a retry must not send two reminders).
Success: record the run, compute next_run_at from the cron, SCHEDULED again.
Failure: retry with backoff up to N attempts, then alert.`},
    crash: {f: "Crashed workers", l: "text", c: `A worker dies mid-task: its lease expires after 60 s;
a sweeper returns the task to SCHEDULED; it runs again.
This is at-least-once: the idempotency key makes the EFFECT once.`},
    scale: {f: "Scaling", l: "text", c: `Partition tasks by hash(id) across DB shards; dispatchers per shard
Timing wheels / in-memory buckets for the next few minutes of tasks
Spread "9:00 sharp" thundering herds with small jitter where allowed`},
    ops: {f: "Operability", l: "text", c: `Run history and logs per task, pause/resume, manual trigger,
alerts on missed schedules and repeated failures.`}
  },
  steps: [
    {path: ["api", "store"], chip: "0 9 * * *", code: "model", hl: [0, 1, 2, 3, 4, 5], k: "Model",
     t: "Store tasks with their next run time", b: "Each task records its schedule and the next time it's due, with an index on that time so finding due tasks is cheap.",
     set: {poll: {cls: "dim"}, queue: {cls: "dim"}, workers: {cls: "dim"}, hist: {cls: "dim"}, store: {cls: "good"}}},
    {path: ["store", "poll"], chip: "SKIP LOCKED", code: "claim", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Claim",
     t: "Dispatchers claim due tasks without collisions", b: "Several dispatchers poll for due tasks. FOR UPDATE SKIP LOCKED lets each claim a different batch with a lease, so no task is claimed twice.",
     key: "SKIP LOCKED turns a table into a safe multi-consumer queue.", set: {poll: {cls: "good"}}},
    {path: ["poll", "queue", "workers"], chip: "send reminder", code: "exec", hl: [0, 1, 2, 3], k: "Execute",
     t: "Workers execute idempotently", b: "The task runs with its id and scheduled time as an idempotency key. On success the next run is computed from the cron expression.",
     set: {queue: {cls: "good"}, workers: {cls: "good"}}},
    {path: ["workers", "store"], chip: "lease expired", code: "crash", hl: [0, 1, 2], k: "Crash",
     t: "Leases recover from crashed workers", b: "If a worker dies, its lease runs out and the task becomes due again. It may run twice, but the idempotency key keeps the effect single.",
     set: {workers: {cls: "bad", s: "crashed"}, store: {cls: "good", s: "task re-queued"}}},
    {path: ["store", "poll", "queue"], chip: "shard + timing wheel", code: "scale", hl: [0, 1, 2], k: "Scale",
     t: "Scale by sharding tasks", b: "Shard tasks across databases with dispatchers per shard; keep the next few minutes of tasks in memory; add jitter to avoid everything firing at 9:00:00.",
     set: {workers: {cls: "good", s: "execute"}}},
    {path: ["workers", "hist"], chip: "run history", code: "ops", hl: [0, 1], k: "Operate",
     t: "Make it observable", b: "Run history, manual triggers and alerts on missed or failing schedules make the scheduler trustworthy.",
     set: {hist: {cls: "good"}}}
  ]
});

lesson({
  id: "hld-collab", title: "Design collaborative editing like Google Docs",
  intro: "Two engineers edit the same design document at once, and both see each other's typing instantly without overwriting it. The core problem is merging concurrent edits.",
  w: 1240, h: 470,
  nodes: {
    a: {x: 130, y: 120, w: 180, t: "Editor A", s: "types \"fast \""},
    b: {x: 130, y: 360, w: 180, t: "Editor B", s: "deletes \"slow\""},
    ws: {x: 470, y: 235, w: 210, t: "Collab server", s: "one per document"},
    ot: {x: 820, y: 120, w: 220, t: "Merge engine", s: "OT or CRDT"},
    store: {x: 820, y: 360, w: 220, t: "Op log + snapshots", s: "durable history"}
  },
  edges: [["a","ws"],["b","ws"],["ws","ot"],["ws","store"]],
  code: {
    problem: {f: "The problem", l: "text", c: `Doc: "the slow cache"
A inserts "fast " at position 4  -> "the fast slow cache"
B deletes 5 chars at position 4  -> "the cache"
Applied naively in different orders, A and B end up with different documents.`},
    ot: {f: "Operational transformation", l: "text", c: `The server orders operations. When an op arrives that was made
against an older version, it is TRANSFORMED against the ops it missed:
B's delete at 4 is shifted to 9 because A inserted 5 chars before it.
Result on both sides: "the fast cache".`},
    crdt: {f: "CRDTs", l: "text", c: `Give every character a unique, ordered id instead of a position.
Inserts and deletes refer to ids, so they commute: apply in any order,
same result. Works peer-to-peer and offline (Yjs, Automerge).
Cost: more metadata per character.`},
    arch: {f: "Architecture", l: "text", c: `Clients hold WebSocket connections to the server owning the document
(route by document id). Ops are applied locally at once (optimistic),
sent to the server, transformed/merged, broadcast to other clients.`},
    store: {f: "Persistence", l: "text", c: `Append every op to a log (also gives version history and undo)
Snapshot periodically so loading doesn't replay millions of ops
Presence (cursors, selections) is ephemeral: never stored`}
  },
  steps: [
    {path: ["a", "ws", "b", "ws"], chip: "concurrent edits", code: "problem", hl: [0, 1, 2, 3], k: "Problem",
     t: "Positions shift under concurrent edits", b: "A inserts text at position 4 while B deletes text at position 4. Applying each other's edits blindly leaves the two documents different.",
     set: {ot: {cls: "dim"}, store: {cls: "dim"}, ws: {cls: "bad", s: "documents diverge"}}},
    {path: ["a", "ws", "ot"], chip: "transform op", code: "ot", hl: [0, 1, 2, 3], k: "OT",
     t: "OT: transform edits against what they missed", b: "The server orders operations and adjusts each incoming one against edits it didn't know about. B's delete is shifted past A's insertion, and both end with the same text.",
     key: "Concurrent edits need a merge rule, not just a last write.", set: {ws: {cls: "good", s: "one per document"}, ot: {cls: "good", s: "OT"}}},
    {path: ["b", "ws", "ot"], chip: "ids, not positions", code: "crdt", hl: [0, 1, 2, 3], k: "CRDT",
     t: "CRDTs: make edits commute", b: "Giving every character a unique id means edits refer to ids, not shifting positions. Operations can apply in any order and still converge, even offline.",
     set: {ot: {cls: "good", s: "or CRDT"}}},
    {path: ["a", "ws", "b"], chip: "broadcast", code: "arch", hl: [0, 1, 2], k: "Architecture",
     t: "Apply locally, sync through one server per document", b: "Each client applies its edit immediately so typing feels instant, then sends it to the document's server, which merges and broadcasts to everyone else.",
     set: {a: {cls: "good"}, b: {cls: "good"}}},
    {path: ["ws", "store"], chip: "op log", code: "store", hl: [0, 1, 2], k: "Persist",
     t: "Persist an operation log with snapshots", b: "Every operation is appended, providing history and undo; periodic snapshots keep loading fast. Cursors are broadcast but never stored.",
     set: {store: {cls: "good"}}}
  ]
});

lesson({
  id: "hld-workshop", title: "Design a workshop and inventory management system",
  intro: "A system like the one Varun built: railway workshops opening job cards, issuing parts from stores, tracking technicians and incentives, across several depots. Put the whole course together.",
  w: 1260, h: 480,
  nodes: {
    apps: {x: 120, y: 240, w: 180, t: "Web + mobile", s: "supervisors, techs"},
    gw: {x: 380, y: 240, w: 180, t: "Gateway + BFFs", s: "auth, limits"},
    jobs: {x: 680, y: 90, w: 200, t: "Jobs service", s: "job cards, tasks"},
    inv: {x: 680, y: 240, w: 200, t: "Inventory service", s: "stock, issues"},
    wf: {x: 680, y: 390, w: 200, t: "Workforce service", s: "attendance, incentives"},
    bus: {x: 980, y: 240, w: 180, t: "Kafka / Pub/Sub", s: "domain events"},
    rep: {x: 1170, y: 90, w: 160, t: "Reporting", s: "warehouse"},
    db: {x: 1170, y: 390, w: 160, t: "PostgreSQL ×3", s: "one per service"}
  },
  edges: [["apps","gw"],["gw","jobs"],["gw","inv"],["gw","wf"],["jobs","bus"],["inv","bus"],["wf","bus"],["bus","rep"],["bus","db"]],
  code: {
    req: {f: "Requirements", l: "text", c: `Job cards for coach maintenance with tasks, inspections and sign-offs
Parts issued from stores against jobs; stock never negative; audit trail
Attendance, absentee records and monthly incentive sheets per technician
20 depots, ~5,000 users, peaks at shift change; reports for management`},
    bounds: {f: "Bounded contexts -> services", l: "text", c: `Jobs:      job cards, tasks, inspections (aggregate: Job)
Inventory: items, stock per store, issues/receipts (aggregate: StockItem)
Workforce: technicians, attendance, incentive rules
Each owns its PostgreSQL schema; a modular monolith is a valid start.`},
    issue: {f: "Issuing parts", l: "text", c: `Technician requests 4 brake pads for job 731
Inventory: conditional UPDATE (on_hand >= 4) + issue row, one transaction
Outbox -> PartsIssued event -> Jobs records parts used on the job card`},
    close: {f: "Closing a job", l: "text", c: `Jobs validates all tasks done (aggregate rule) -> JobClosed event
Workforce consumes it -> credits hours toward the technician's incentive
Reporting consumes it -> throughput dashboards
Consumers idempotent by event id.`},
    incent: {f: "Monthly incentives", l: "text", c: `Scheduled job per depot on the 1st, guarded by ShedLock
Computes from attendance + closed-job hours; writes an incentive sheet
Immutable once approved; corrections as adjustment entries.`},
    nfr: {f: "Cross-cutting", l: "text", c: `Auth: SSO + roles (technician, supervisor, storekeeper); depot-scoped access
Observability: traces through gateway -> services -> Kafka
Deploy: Docker + Kubernetes (GKE), Flyway migrations, canary releases
Reliability: timeouts, retries with backoff, DLQs, daily stock reconciliation`}
  },
  steps: [
    {path: ["apps", "gw"], chip: "requirements", code: "req", hl: [0, 1, 2, 3], k: "Requirements",
     t: "Start from the workshop's real needs", b: "Job cards, parts issued from stores, attendance and incentives, across 20 depots with peaks at shift change. Correct stock and an audit trail matter more than raw scale.",
     set: {bus: {cls: "dim"}, rep: {cls: "dim"}, db: {cls: "dim"}}},
    {path: ["gw", "jobs", "gw", "inv", "gw", "wf"], chip: "3 contexts", code: "bounds", hl: [0, 1, 2, 3, 4], k: "Boundaries",
     t: "Split along bounded contexts", b: "Jobs, inventory and workforce each own their data and rules. They can start as modules in one app and become services as teams grow.",
     key: "Boundaries from the domain, not from technology.", set: {jobs: {cls: "good"}, inv: {cls: "good"}, wf: {cls: "good"}, db: {cls: ""}}},
    {path: ["apps", "gw", "inv", "bus", "jobs"], chip: "issue 4 pads", code: "issue", hl: [0, 1, 2], k: "Issue parts",
     t: "Issue parts atomically, then publish", b: "Inventory decrements stock with a guarded update and records the issue in one transaction, writing an outbox event. The jobs service records the parts on the job card when the event arrives.",
     set: {bus: {cls: "good"}}},
    {path: ["jobs", "bus", "wf", "bus", "rep"], chip: "JobClosed", code: "close", hl: [0, 1, 2, 3], k: "Close job",
     t: "Closing a job fans out as an event", b: "The job aggregate enforces its rules and emits JobClosed. Workforce credits incentive hours and reporting updates dashboards, each idempotently.",
     set: {rep: {cls: "good"}}},
    {path: ["wf", "bus", "db"], chip: "1st of the month", code: "incent", hl: [0, 1, 2], k: "Incentives",
     t: "Scheduled, locked, immutable incentive runs", b: "A monthly job per depot computes incentive sheets once, guarded by a lock. Approved sheets never change; corrections are new entries.",
     set: {db: {cls: "good"}}},
    {path: ["apps", "gw", "jobs", "bus", "rep"], chip: "everything else", code: "nfr", hl: [0, 1, 2, 3], k: "Cross-cutting",
     t: "Wrap it in the platform practices", b: "Role- and depot-based access, tracing across services and Kafka, Kubernetes deployments with migrations and canaries, and the reliability patterns from earlier modules complete the design.",
     key: "A good design is mostly well-chosen fundamentals applied consistently."}
  ]
});
