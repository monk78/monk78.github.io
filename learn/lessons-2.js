// Animated lessons, modules 7 to 12.

lesson({
  id: "dist-hashring", title: "Consistent hashing and virtual nodes",
  intro: "How do you spread keys across cache servers so that adding or removing a server moves only a few keys, not almost all of them?",
  w: 1200, h: 540, chipLift: 46,
  rings: [{cx: 600, cy: 270, r: 175, label: "hash ring: 0 … 2³² − 1"}],
  nodes: {
    A: {x: 688, y: 118, w: 130, h: 56, t: "Server A", s: "at 30°"},
    D: {x: 752, y: 357, w: 130, h: 56, t: "Server D", s: "new, at 120°"},
    B: {x: 688, y: 422, w: 130, h: 56, t: "Server B", s: "at 150°"},
    C: {x: 425, y: 270, w: 130, h: 56, t: "Server C", s: "at 270°"},
    k1: {x: 856, y: 225, w: 150, h: 56, t: "user:42", s: "hashes to 80°"},
    k2: {x: 475, y: 487, w: 150, h: 56, t: "cart:7", s: "hashes to 210°"},
    naive: {x: 150, y: 90, w: 220, h: 56, t: "hash(key) % N", s: "the naive way"}
  },
  edges: [],
  code: {
    mod: {f: "Why modulo breaks", l: "text", c: `server = hash(key) % N
N = 3 -> 4 servers:
  hash 10: 10 % 3 = 1   ->  10 % 4 = 2   (moved)
  hash 11: 11 % 3 = 2   ->  11 % 4 = 3   (moved)
// About 3 in 4 keys move: a mass cache miss`},
    ring: {f: "ConsistentHash.java", l: "java", c: `TreeMap<Long, String> ring = new TreeMap<>();
void addServer(String s) { ring.put(hash(s), s); }

String serverFor(String key) {
    Map.Entry<Long, String> e = ring.ceilingEntry(hash(key)); // next clockwise
    return (e != null ? e : ring.firstEntry()).getValue();    // wrap around
}`},
    add: {f: "Adding a server", l: "text", c: `Before: keys in (30°, 150°] -> B
After:  keys in (30°, 120°] -> D     <- only these move
        keys in (120°, 150°] -> B
// About 1/N of keys move, all from one neighbour`},
    remove: {f: "Removing a server", l: "text", c: `C fails. Its keys, (150°, 270°], go to the next
server clockwise: A.
// Every other key stays where it was`},
    virt: {f: "Virtual nodes", l: "java", c: `void addServer(String s) {
    for (int i = 0; i < 150; i++)
        ring.put(hash(s + "#" + i), s);   // 150 points per server
}
// Many small arcs instead of a few big ones: even load,
// and a failed server's keys spread across all others`}
  },
  steps: [
    {path: ["naive"], chip: "hash % N", code: "mod", hl: [0, 4], k: "The problem",
     t: "Modulo works until N changes", b: "hash(key) % N spreads keys evenly, but change N from 3 to 4 servers and most keys map to a different server. For a cache, that means most requests miss at once and hit the database together.",
     key: "We need a mapping where adding a server moves only a fair share of keys.", set: {D: {cls: "dim"}, naive: {cls: "bad"}}},
    {path: ["A"], chip: "hash(\"A\")", code: "ring", hl: [0, 1], k: "The ring",
     t: "Servers are placed on a ring", b: "Imagine the hash space bent into a circle. Each server is hashed by its name to a position: A at 30°, B at 150°, C at 270°. Server D isn't added yet.",
     set: {naive: {cls: "dim"}}},
    {path: ["k1", "B"], chip: "next clockwise", code: "ring", hl: [3, 4, 5], k: "Find a key",
     t: "A key goes to the next server clockwise", b: "user:42 hashes to 80°. Walking clockwise from 80°, the first server is B at 150°, so B stores it. In code, a sorted map's ceiling lookup finds it in O(log n).",
     set: {B: {cls: "good"}}},
    {path: ["k2", "C"], chip: "next clockwise", code: "ring", hl: [4, 5], k: "Another key",
     t: "Each server owns the arc before it", b: "cart:7 hashes to 210°, so it belongs to C at 270°. Each server is responsible for the arc between the previous server and itself.",
     set: {B: {cls: ""}, C: {cls: "good"}}},
    {path: ["k1", "D"], chip: "moved to D", code: "add", hl: [0, 1, 2, 3], k: "Add a server",
     t: "Adding D moves only one arc", b: "D joins at 120°. Keys between 30° and 120°, including user:42, now belong to D. Everything else, including cart:7 on C, stays put. Only about a quarter of keys move, and all from B.",
     key: "Adding a server moves about 1/N of the keys.", set: {D: {cls: "good"}, C: {cls: ""}}},
    {path: ["k2", "A"], chip: "C down → A", code: "remove", hl: [0, 1, 3], k: "Remove a server",
     t: "Losing C moves only C's keys", b: "If C fails, its arc passes to the next server clockwise, A. cart:7 is now served by A. Keys on B and D are untouched.",
     set: {C: {cls: "bad", s: "failed"}, A: {cls: "good"}, D: {cls: ""}}},
    {path: ["A"], chip: "150 points each", code: "virt", hl: [0, 1, 2, 4, 5], k: "Virtual nodes",
     t: "Virtual nodes even out the load", b: "With few servers, arcs are uneven and A just inherited all of C's load. Real systems hash each server to many points (virtual nodes), so load is even and a failure spreads across every survivor. DynamoDB-style stores and Cassandra use this idea; Redis Cluster uses a fixed 16,384 hash slots instead.",
     key: "Consistent hashing is for anything you partition by key: caches, shards, partitions."}
  ]
});

lesson({
  id: "micro-breaker", title: "Circuit breaker: closed, open, half-open",
  intro: "OrderService calls PaymentService. When payments start failing, a circuit breaker stops OrderService from waiting on a broken dependency, and tests carefully for recovery.",
  w: 1200, h: 470,
  nodes: {
    caller: {x: 130, y: 240, w: 190, t: "OrderService", s: "calls payments"},
    breaker: {x: 500, y: 240, w: 210, t: "Circuit breaker", s: "CLOSED"},
    pay: {x: 900, y: 140, w: 200, t: "PaymentService", s: "healthy"},
    fallback: {x: 900, y: 360, w: 200, t: "Fallback", s: "queue for retry"}
  },
  edges: [["caller","breaker"],["breaker","pay"],["breaker","fallback"]],
  code: {
    cfg: {f: "application.yml (Resilience4j)", l: "yaml", c: `resilience4j.circuitbreaker.instances.payment:
  sliding-window-size: 20
  failure-rate-threshold: 50          # open at 50% failures
  slow-call-duration-threshold: 2s    # slow calls count too
  wait-duration-in-open-state: 30s
  permitted-number-of-calls-in-half-open-state: 3`},
    code: {f: "PaymentClient.java", l: "java", c: `@CircuitBreaker(name = "payment", fallbackMethod = "later")
public PaymentResult charge(Order o) {
    return paymentApi.charge(o);         // the remote call
}

PaymentResult later(Order o, Throwable t) {
    retryQueue.add(o);                   // degrade gracefully
    return PaymentResult.pending();
}`},
    window: {f: "Sliding window, last 20 calls", l: "text", c: `ok ok ok ok ok ok ok ok ok ok ok ok ok ok ok ok ok ok ok ok   0% failed
ok ok ok ok ok ok ok ok ok ok ✗  ✗  ✗  ✗  ✗  ✗  ✗  ✗  ✗  ✗  50% failed
// 50% >= threshold -> OPEN`},
    states: {f: "State machine", l: "text", c: `CLOSED    --failure rate >= 50%-->  OPEN
OPEN      --after 30 seconds------>  HALF_OPEN
HALF_OPEN --3 trial calls succeed->  CLOSED
HALF_OPEN --a trial call fails---->  OPEN`}
  },
  steps: [
    {path: ["caller", "breaker", "pay"], chip: "charge()", code: "code", hl: [0, 1, 2], k: "Closed",
     t: "Closed: calls flow through", b: "In the CLOSED state the breaker is transparent. Every call goes to PaymentService, and the breaker records whether it succeeded, failed or was slow.",
     key: "Closed means current flows, like an electrical circuit.", set: {fallback: {cls: "dim"}}},
    {path: ["pay", "breaker", "caller"], chip: "200 OK", back: true, code: "window", hl: [0], k: "Recording",
     t: "Results fill a sliding window", b: "The breaker keeps the outcome of the last 20 calls. While failures stay under the threshold, nothing changes."},
    {path: ["caller", "breaker", "pay"], chip: "timeout", code: "window", hl: [1], k: "Failures",
     t: "PaymentService starts failing", b: "The payment provider degrades. Calls time out after 2 seconds or return errors. Without a breaker, every order request would hang for 2 seconds and tie up a thread, and the slowness would spread upstream.",
     set: {pay: {cls: "bad", s: "timing out"}}},
    {path: ["breaker"], chip: "50% failed", code: "states", hl: [0], k: "Open",
     t: "The breaker trips to OPEN", b: "Half of the last 20 calls failed, which meets the threshold. The breaker opens.",
     key: "Failing fast protects your threads, your users and the struggling service.", set: {breaker: {cls: "bad", s: "OPEN"}}},
    {path: ["caller", "breaker", "fallback"], chip: "fail fast", code: "code", hl: [5, 6, 7, 8], k: "Fallback",
     t: "Calls fail fast to the fallback", b: "While OPEN, calls never reach PaymentService. They fail in microseconds with CallNotPermittedException, and the fallback runs: here, the order is queued and marked payment pending.",
     set: {fallback: {cls: "good"}}},
    {path: ["breaker"], chip: "30 s later", code: "states", hl: [1], k: "Half-open",
     t: "After 30 seconds: HALF_OPEN", b: "After the wait duration, the breaker lets a few trial calls through to see if PaymentService has recovered. Other calls still go to the fallback.",
     set: {breaker: {cls: "", s: "HALF_OPEN"}, fallback: {cls: ""}, pay: {s: "recovering?"}}},
    {path: ["caller", "breaker", "pay"], chip: "trial 1 of 3", code: "states", hl: [2, 3], k: "Trial calls",
     t: "Trial calls decide", b: "Three permitted trial calls succeed, so the breaker closes and normal traffic resumes. If any had failed, it would open again for another 30 seconds.",
     set: {pay: {cls: "good", s: "healthy again"}}},
    {path: ["pay", "breaker", "caller"], chip: "CLOSED", back: true, code: "cfg", hl: [1, 2, 3, 4, 5], k: "Closed again",
     t: "Back to normal, with numbers you can tune", b: "Window size, failure threshold, slow-call limit and wait time are all tuning decisions. Combine the breaker with timeouts and bounded retries, and expose its state as a metric so you're alerted when it opens.",
     key: "A breaker without a timeout never sees the failure.", set: {breaker: {cls: "good", s: "CLOSED"}}}
  ]
});

lesson({
  id: "lld-lru", title: "Design an LRU cache",
  intro: "Build a cache with capacity 3 where get and put are both O(1), and the least recently used entry is evicted when it's full.",
  w: 1200, h: 470,
  frames: [{x: 150, y: 250, w: 1010, h: 150, label: "Doubly linked list: most recent → least recent"}],
  nodes: {
    op: {x: 110, y: 110, w: 170, t: "Operation", s: "get(A)"},
    map: {x: 520, y: 110, w: 240, t: "HashMap<K, Node>", s: "A, B, C"},
    head: {x: 250, y: 330, w: 110, h: 56, t: "head", s: "sentinel"},
    s1: {x: 440, y: 330, w: 130, h: 56, t: "C = 3", s: ""},
    s2: {x: 620, y: 330, w: 130, h: 56, t: "B = 2", s: ""},
    s3: {x: 800, y: 330, w: 130, h: 56, t: "A = 1", s: ""},
    tail: {x: 990, y: 330, w: 110, h: 56, t: "tail", s: "sentinel"}
  },
  edges: [["op","map"],["map","s1"],["map","s2"],["map","s3"],["head","s1"],["s1","s2"],["s2","s3"],["s3","tail"]],
  code: {
    cls: {f: "LRUCache.java", l: "java", c: `class LRUCache<K, V> {
    private final int capacity;
    private final Map<K, Node<K, V>> map = new HashMap<>();
    private final Node<K, V> head = new Node<>(), tail = new Node<>();

    LRUCache(int capacity) {
        this.capacity = capacity;
        head.next = tail; tail.prev = head;   // empty list
    }
}`},
    get: {f: "get()", l: "java", c: `V get(K key) {
    Node<K, V> n = map.get(key);   // O(1) lookup
    if (n == null) return null;
    unlink(n);                     // O(1): we have prev and next
    addFirst(n);                   // now most recently used
    return n.value;
}`},
    put: {f: "put()", l: "java", c: `void put(K key, V value) {
    Node<K, V> n = map.get(key);
    if (n != null) { n.value = value; unlink(n); addFirst(n); return; }
    if (map.size() == capacity) {
        Node<K, V> lru = tail.prev;    // least recently used
        unlink(lru);
        map.remove(lru.key);
    }
    n = new Node<>(key, value);
    map.put(key, n);
    addFirst(n);
}`},
    link: {f: "The two helpers", l: "java", c: `void unlink(Node<K, V> n) {
    n.prev.next = n.next;
    n.next.prev = n.prev;
}
void addFirst(Node<K, V> n) {
    n.next = head.next; n.prev = head;
    head.next.prev = n; head.next = n;
}`},
    jdk: {f: "The JDK shortcut, and thread safety", l: "java", c: `Map<K, V> lru = new LinkedHashMap<>(16, 0.75f, true) {   // accessOrder = true
    protected boolean removeEldestEntry(Map.Entry<K, V> e) {
        return size() > 3;
    }
};
// Not thread-safe: wrap with locks, or use Caffeine in production`}
  },
  steps: [
    {path: ["map"], chip: "capacity 3", code: "cls", hl: [2, 3, 7], k: "The design",
     t: "Two structures, each doing one job", b: "A HashMap gives O(1) lookup from key to node. A doubly linked list keeps nodes in order of use, most recent at the front. Sentinel head and tail nodes remove all the null checks at the edges. Right now the cache holds C, B, A, with A least recently used.",
     key: "Map for finding, list for ordering."},
    {path: ["op", "map", "s3"], chip: "get(A)", code: "get", hl: [1, 2], k: "Lookup",
     t: "get(A) finds the node through the map", b: "The map returns A's node directly, with no list scan. A is currently at the back, the least recently used position.",
     set: {s3: {cls: "good"}}},
    {path: ["s3", "s1"], chip: "move to front", code: "link", hl: [0, 1, 2, 4, 5, 6], k: "Move to front",
     t: "Unlink A and add it at the front", b: "Because each node knows its prev and next, unlinking takes four pointer updates and no search. A is then inserted right after head. The order is now A, C, B: B is least recently used.",
     key: "The doubly linked list is what makes removal O(1).", set: {s1: {t: "A = 1", cls: "good"}, s2: {t: "C = 3"}, s3: {t: "B = 2", cls: ""}}},
    {path: ["s1", "map", "op"], chip: "returns 1", back: true, code: "get", hl: [5], k: "Return",
     t: "The value comes back", b: "get returns 1. Both the lookup and the reordering were constant time.", set: {s1: {cls: ""}}},
    {path: ["op", "map"], chip: "put(D, 4)", code: "put", hl: [0, 1, 3], k: "put(D)",
     t: "put(D) on a full cache", b: "D isn't in the map, and the cache already holds 3 entries, so something has to go.",
     set: {op: {s: "put(D, 4)"}}},
    {path: ["map", "s3", "tail"], chip: "evict tail.prev", code: "put", hl: [4, 5, 6], k: "Evict",
     t: "Evict the least recently used: B", b: "The node just before tail is always the least recently used. B is unlinked from the list and removed from the map.",
     set: {s3: {cls: "bad", s: "evicted"}, map: {s: "A, C"}}},
    {path: ["head", "s1"], chip: "addFirst(D)", code: "put", hl: [8, 9, 10], k: "Insert",
     t: "D goes in at the front", b: "A new node for D is added to the map and placed after head. The order is D, A, C.",
     set: {s1: {t: "D = 4", cls: "good"}, s2: {t: "A = 1"}, s3: {t: "C = 3", cls: "", s: ""}, map: {s: "A, C, D"}}},
    {path: ["map"], chip: "O(1) both", code: "jdk", hl: [0, 1, 2, 5], k: "Follow-ups",
     t: "Interview follow-ups", b: "Java's LinkedHashMap in access order with removeEldestEntry gives the same behaviour in five lines. Expect follow-ups on thread safety (a lock, or striped locks), TTLs, and LFU. In production, use Caffeine.",
     set: {s1: {cls: ""}}}
  ]
});

lesson({
  id: "hld-shortener", title: "Design a URL shortener",
  intro: "Design a service like bit.ly: create short links, and redirect millions of clicks quickly. Follow the write path, then the read path.",
  w: 1280, h: 470,
  nodes: {
    client: {x: 95, y: 240, w: 150, t: "Client", s: "browser or app"},
    lb: {x: 290, y: 240, w: 160, t: "Load balancer", s: "TLS, routing"},
    api: {x: 500, y: 240, w: 170, t: "Shortener API", s: "stateless pods"},
    idgen: {x: 720, y: 100, w: 190, t: "ID allocator", s: "hands out ranges"},
    cache: {x: 760, y: 380, w: 170, t: "Redis", s: "code → URL"},
    db: {x: 1060, y: 240, w: 210, t: "Database", s: "code → long URL"},
    est: {x: 1060, y: 80, w: 230, t: "Estimates", s: "assumed load"}
  },
  edges: [["client","lb"],["lb","api"],["api","idgen"],["api","cache"],["api","db"],["cache","db"]],
  code: {
    req: {f: "Requirements", l: "text", c: `Functional:  POST /links {url} -> short code
             GET /{code}       -> redirect to the long URL
Non-functional: redirects fast (p99 < 50 ms), highly available,
                codes unguessable enough, links never collide`},
    est: {f: "Back-of-envelope (assumed numbers)", l: "text", c: `Writes: 100M links/month  ≈ 40 per second
Reads:  100 reads per write ≈ 4,000 per second (peaks ~10x)
Storage: 500 bytes x 100M x 12 x 5 years ≈ 3 TB
Code length: 62^7 ≈ 3.5 trillion codes with 7 base62 characters`},
    write: {f: "POST /links", l: "http", c: `POST /links
{"url": "https://example.com/very/long/path?with=params"}

201 Created
{"short": "https://sho.rt/2blNmw"}`},
    id: {f: "Unique IDs without coordination per request", l: "text", c: `Each API pod leases a block of IDs: 2,000,000,000 .. 2,000,000,999
from a counter table (or ZooKeeper / a database sequence).
IDs are handed out from memory, so no shared lock per request.`},
    b62: {f: "Base62 encoding", l: "java", c: `String ALPHABET = "0-9a-zA-Z";   // 62 characters
String encode(long id) {
    StringBuilder s = new StringBuilder();
    while (id > 0) { s.append(ALPHABET.charAt((int) (id % 62))); id /= 62; }
    return s.reverse().toString();   // 2000000000 -> "2blNmw"
}`},
    db: {f: "Data model", l: "sql", c: `CREATE TABLE links (
  code       VARCHAR(10) PRIMARY KEY,
  long_url   TEXT NOT NULL,
  owner_id   BIGINT,
  created_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ
);   -- key-value access: also fits DynamoDB or Cassandra`},
    read: {f: "GET /2blNmw", l: "http", c: `GET /2blNmw HTTP/1.1
Host: sho.rt

HTTP/1.1 302 Found
Location: https://example.com/very/long/path?with=params
// 301 is cacheable by browsers (fewer hits, no click stats);
// 302 sends every click to you (analytics)`}
  },
  steps: [
    {path: ["client"], chip: "requirements", code: "req", hl: [0, 1, 2, 3], k: "Requirements",
     t: "Pin down what we're building", b: "Two operations: create a short code and redirect. The hard requirements are non-functional: redirects must be fast and always available, and codes must never collide.",
     key: "Always start a design by agreeing on requirements and scale.", set: {est: {cls: "dim"}}},
    {path: ["est"], chip: "~4,000 reads/s", code: "est", hl: [0, 1, 2, 3], k: "Estimates",
     t: "Estimate the load", b: "Assuming 100 million new links a month and 100 clicks per link, writes are about 40 per second and reads about 4,000 per second. The system is heavily read-dominated, so the design should optimise redirects. Five years of links is only around 3 TB.",
     key: "The read-to-write ratio tells you where to spend complexity.", set: {est: {cls: ""}}},
    {path: ["client", "lb", "api"], chip: "POST /links", code: "write", hl: [0, 1], k: "Write path",
     t: "Create a link", b: "The client posts the long URL. The load balancer sends it to any API pod; pods are stateless, so they scale horizontally."},
    {path: ["api", "idgen"], chip: "next ID", code: "id", hl: [0, 1, 2], k: "Unique ID",
     t: "Get a unique ID without a bottleneck", b: "Hashing the URL risks collisions, and a single database counter is a bottleneck. Instead, each pod leases a block of 1,000 IDs from an allocator and hands them out from memory. A crashed pod just wastes the rest of its block.",
     key: "Range allocation trades a few unused IDs for no per-request coordination."},
    {path: ["idgen", "api"], chip: "2000000000 → 2blNmw", back: true, code: "b62", hl: [0, 1, 4, 5], k: "Encode",
     t: "Encode the ID in base62", b: "Base62 (0-9, a-z, A-Z) turns the numeric ID into a short, URL-safe code: 2,000,000,000 becomes 2blNmw. Seven characters would cover 3.5 trillion links. Sequential IDs are guessable, so shuffle the bits first if that matters."},
    {path: ["api", "db"], chip: "INSERT 2blNmw", code: "db", hl: [0, 1, 2], k: "Store",
     t: "Store the mapping", b: "The code and long URL are saved. The access pattern is pure key-value by code, so a relational table with a primary key works, and so does DynamoDB or Cassandra at larger scale."},
    {path: ["client", "lb", "api", "cache"], chip: "GET /2blNmw", code: "read", hl: [0, 1], k: "Read path",
     t: "A click arrives: check the cache", b: "Redirects are 99% of traffic and a small set of links gets most clicks, so the API checks Redis first. A hit answers in about a millisecond.",
     set: {cache: {cls: "good"}}},
    {path: ["cache", "db"], chip: "miss → load", code: "db", hl: [1, 2], k: "Cache miss",
     t: "On a miss, load and cache", b: "If Redis doesn't have the code, the API reads it from the database and caches it. Links rarely change, so cached entries stay valid for a long time."},
    {path: ["db", "cache", "api", "lb", "client"], chip: "302 Location", back: true, code: "read", hl: [3, 4, 5, 6], k: "Redirect",
     t: "Redirect the browser", b: "The API returns 302 with the long URL in the Location header. 301 would let browsers cache the redirect and save load, but you'd lose click analytics. That trade-off is exactly the kind of decision interviewers want you to name.",
     key: "Name the trade-off, then pick: here, 302 for analytics."}
  ]
});

lesson({
  id: "sec-jwt", title: "Login and JWT authentication, step by step",
  intro: "A user logs in once, gets a signed token, and sends it with every request. Follow the token from the password check to a protected endpoint.",
  w: 1280, h: 470,
  frames: [{x: 230, y: 30, w: 1030, h: 420, label: "Spring Boot application"}],
  nodes: {
    client: {x: 110, y: 240, w: 160, t: "Client", s: "SPA or mobile app"},
    login: {x: 360, y: 110, w: 170, t: "AuthController", s: "POST /auth/login"},
    mgr: {x: 600, y: 110, w: 210, t: "AuthenticationManager", s: "DaoAuthProvider"},
    users: {x: 870, y: 110, w: 200, t: "UserDetailsService", s: "loads user + hash"},
    jwt: {x: 600, y: 240, w: 210, t: "Token service", s: "signs the JWT"},
    filter: {x: 400, y: 370, w: 210, t: "Bearer token filter", s: "in the filter chain"},
    api: {x: 870, y: 370, w: 200, t: "OrderController", s: "@PreAuthorize"},
    db: {x: 1150, y: 110, w: 150, t: "Users DB", s: "bcrypt hashes"}
  },
  edges: [["client","login"],["login","mgr"],["mgr","users"],["users","db"],["mgr","jwt"],["client","filter"],["filter","api"]],
  code: {
    login: {f: "POST /auth/login", l: "http", c: `POST /auth/login HTTP/1.1
Content-Type: application/json

{"username": "asha", "password": "••••••••"}   // only ever over HTTPS`},
    check: {f: "How the password is checked", l: "java", c: `UserDetails u = userDetailsService.loadUserByUsername("asha");
// u.getPassword() = "$2a$10$N9qo8uLOickgx2ZMRZoMye..."  (bcrypt)
passwordEncoder.matches(rawPassword, u.getPassword());   // true / false
// The plain password is never stored or compared directly`},
    token: {f: "The JWT: header.payload.signature", l: "text", c: `header   {"alg":"RS256","typ":"JWT"}
payload  {"sub":"asha","roles":["USER"],
          "iat":1766224800,"exp":1766225700}     // 15 minutes
signature = RS256(header + "." + payload, privateKey)
// Base64url-encoded, NOT encrypted: never put secrets in it`},
    resp: {f: "Login response", l: "http", c: `HTTP/1.1 200 OK
Set-Cookie: refresh_token=...; HttpOnly; Secure; SameSite=Strict
Content-Type: application/json

{"access_token": "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOi...", "expires_in": 900}`},
    call: {f: "A protected request", l: "http", c: `GET /api/orders HTTP/1.1
Authorization: Bearer eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOi...`},
    cfg: {f: "SecurityConfig.java", l: "java", c: `@Bean
SecurityFilterChain api(HttpSecurity http) throws Exception {
    return http
        .csrf(c -> c.disable())                        // stateless API, no session cookie
        .sessionManagement(s -> s.sessionCreationPolicy(STATELESS))
        .authorizeHttpRequests(a -> a.requestMatchers("/auth/**").permitAll()
                                     .anyRequest().authenticated())
        .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()))
        .build();
}`},
    authz: {f: "OrderController.java", l: "java", c: `@GetMapping("/api/orders")
@PreAuthorize("hasRole('USER')")
public List<OrderDto> mine(@AuthenticationPrincipal Jwt jwt) {
    return orders.findByCustomer(jwt.getSubject());   // "asha"
}`},
    expiry: {f: "When the access token expires", l: "text", c: `GET /api/orders  ->  401 Unauthorized (token expired)
POST /auth/refresh (refresh_token cookie)  ->  new access token
// Short access tokens limit damage if one leaks.
// Revoking a JWT early needs a denylist or very short expiry.`}
  },
  steps: [
    {path: ["client", "login"], chip: "username + password", code: "login", hl: [0, 3], k: "Login",
     t: "The user submits credentials", b: "The client sends the username and password to the login endpoint, which is open to unauthenticated users. TLS protects the password in transit.",
     set: {filter: {cls: "dim"}, api: {cls: "dim"}}},
    {path: ["login", "mgr", "users", "db"], chip: "load \"asha\"", code: "check", hl: [0, 1], k: "Load the user",
     t: "Spring Security loads the user", b: "The AuthenticationManager delegates to a DaoAuthenticationProvider, which asks your UserDetailsService for the user. The database holds a bcrypt hash, never the password itself."},
    {path: ["db", "users", "mgr"], chip: "bcrypt matches?", back: true, code: "check", hl: [2, 3], k: "Verify",
     t: "The password is checked against the hash", b: "PasswordEncoder.matches hashes the submitted password with the stored salt and compares. bcrypt is deliberately slow, which makes guessing millions of passwords expensive for an attacker.",
     key: "Store slow, salted hashes: bcrypt or argon2.", set: {mgr: {cls: "good"}}},
    {path: ["mgr", "jwt"], chip: "sign JWT", code: "token", hl: [0, 1, 2, 3, 4], k: "Sign",
     t: "A signed access token is created", b: "The token service builds a JWT with the user (sub), roles and an expiry 15 minutes ahead, and signs it with the server's private key. Anyone can read a JWT; only the key holder can produce a valid signature.",
     key: "A JWT is signed, not encrypted."},
    {path: ["jwt", "login", "client"], chip: "access_token", back: true, code: "resp", hl: [1, 4], k: "Tokens issued",
     t: "The client receives its tokens", b: "The short-lived access token goes back in the response body. A longer-lived refresh token is set as an HttpOnly cookie, which JavaScript can't read, protecting it from cross-site scripting."},
    {path: ["client", "filter"], chip: "Bearer eyJ…", code: "call", hl: [0, 1], k: "Use the token",
     t: "Every request carries the token", b: "The client calls the API with Authorization: Bearer and the token. The server keeps no session: everything it needs is in the token.",
     set: {filter: {cls: ""}}},
    {path: ["filter"], chip: "signature ✓ exp ✓", code: "cfg", hl: [4, 5, 7, 8], k: "Verify the token",
     t: "The filter verifies the JWT without a database call", b: "Spring's BearerTokenAuthenticationFilter checks the signature with the public key and rejects expired tokens. If valid, it builds an Authentication from the claims and puts it in the SecurityContext.",
     key: "Stateless: any instance can verify any token, so the API scales freely.", set: {filter: {cls: "good"}}},
    {path: ["filter", "api"], chip: "ROLE_USER", code: "authz", hl: [1, 2, 3], k: "Authorize",
     t: "Authorization rules run, then the controller", b: "@PreAuthorize checks the user has the USER role, and the controller reads the subject from the token to load only this user's orders. Checking ownership like this prevents users reading each other's data.",
     set: {api: {cls: "good"}}},
    {path: ["api", "filter", "client"], chip: "401 after 15 min", back: true, code: "expiry", hl: [0, 1, 2, 3], k: "Expiry",
     t: "Expiry and refresh", b: "When the access token expires, the API returns 401 and the client quietly uses the refresh token to get a new one. Short expiry limits the damage of a stolen token, because a plain JWT can't easily be revoked early.",
     key: "Short-lived access tokens plus refresh tokens balance security and convenience."}
  ]
});

lesson({
  id: "ops-pipeline", title: "A CI/CD pipeline from push to production",
  intro: "A merged pull request becomes a tested, scanned container image, runs in staging, and rolls out to production with no downtime.",
  w: 1300, h: 470,
  nodes: {
    dev: {x: 90, y: 240, w: 140, t: "git push", s: "merge to main"},
    ci: {x: 270, y: 240, w: 170, t: "Build and test", s: "GitHub Actions"},
    image: {x: 470, y: 240, w: 170, t: "Build image", s: "tag: git SHA"},
    scan: {x: 470, y: 380, w: 170, t: "Scan", s: "Trivy, CVEs"},
    reg: {x: 690, y: 240, w: 190, t: "Container registry", s: "Artifact Registry"},
    stg: {x: 920, y: 120, w: 170, t: "Staging", s: "GKE, smoke tests"},
    gate: {x: 920, y: 360, w: 170, t: "Approval", s: "manual or automatic"},
    prod: {x: 1170, y: 240, w: 180, t: "Production", s: "rolling update"}
  },
  edges: [["dev","ci"],["ci","image"],["image","scan"],["image","reg"],["reg","stg"],["stg","gate"],["gate","prod"],["reg","prod"]],
  code: {
    wf: {f: ".github/workflows/deploy.yml", l: "yaml", c: `on:
  push:
    branches: [main]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: 21 }
      - run: ./mvnw -B verify        # unit + Testcontainers tests`},
    docker: {f: "Dockerfile (multi-stage)", l: "docker", c: `FROM eclipse-temurin:21-jdk AS build
WORKDIR /app
COPY . .
RUN ./mvnw -B -DskipTests package

FROM eclipse-temurin:21-jre
COPY --from=build /app/target/app.jar /app.jar
USER 1000
ENTRYPOINT ["java", "-jar", "/app.jar"]`},
    scan: {f: "Scan step", l: "yaml", c: `      - run: docker build -t $IMAGE:$GITHUB_SHA .
      - uses: aquasecurity/trivy-action@0.28.0
        with:
          image-ref: \${{ env.IMAGE }}:\${{ github.sha }}
          severity: CRITICAL,HIGH
          exit-code: 1              # fail the build on serious CVEs`},
    push: {f: "Push the image", l: "yaml", c: `      - run: docker push $IMAGE:$GITHUB_SHA
# Tag with the commit SHA, never only "latest":
# every deployment points at one exact, immutable build`},
    stg: {f: "Deploy to staging", l: "bash", c: `helm upgrade --install orders ./chart \\
  --namespace staging \\
  --set image.tag=$GITHUB_SHA --wait
./smoke-test.sh https://staging.example.com   # health, login, one order`},
    roll: {f: "deployment.yaml", l: "yaml", c: `spec:
  replicas: 4
  strategy:
    rollingUpdate:
      maxSurge: 1          # one extra pod during the rollout
      maxUnavailable: 0    # never drop below 4 ready pods
  template:
    spec:
      containers:
        - readinessProbe:
            httpGet: { path: /actuator/health/readiness, port: 8080 }`},
    undo: {f: "If something goes wrong", l: "bash", c: `kubectl rollout status deployment/orders -n prod   # watch it
kubectl rollout undo   deployment/orders -n prod   # back to the previous image`}
  },
  steps: [
    {path: ["dev", "ci"], chip: "commit a1b2c3d", code: "wf", hl: [0, 1, 2, 10], k: "Trigger",
     t: "A merge to main starts the pipeline", b: "The workflow runs on every push to main. It checks out the exact commit, sets up Java 21 and runs mvn verify: unit tests plus integration tests against real PostgreSQL and Kafka in Testcontainers.",
     key: "If tests fail, nothing after this step runs."},
    {path: ["ci", "image"], chip: "app.jar", code: "docker", hl: [0, 3, 5, 6, 7], k: "Build image",
     t: "Build a small, reproducible image", b: "A multi-stage Dockerfile compiles with the full JDK, then copies only the JAR into a slim JRE image. The final image has no build tools and runs as a non-root user.",
     key: "Build once; promote the same image through every environment."},
    {path: ["image", "scan"], chip: "CRITICAL? HIGH?", code: "scan", hl: [1, 4, 5], k: "Scan",
     t: "Scan for known vulnerabilities", b: "Trivy checks the image's OS packages and libraries against vulnerability databases. A critical or high finding fails the pipeline before the image is published.",
     set: {scan: {cls: "good"}}},
    {path: ["scan", "image", "reg"], chip: "orders:a1b2c3d", code: "push", hl: [0, 1, 2], k: "Publish",
     t: "Push the image, tagged with the commit", b: "The image is pushed to the registry tagged with the commit SHA. Every environment will run this exact build, and you can always tell which commit is live."},
    {path: ["reg", "stg"], chip: "helm upgrade", code: "stg", hl: [0, 1, 2, 3], k: "Staging",
     t: "Deploy to staging and smoke test", b: "Helm deploys the new tag to the staging namespace and waits until pods are ready. Smoke tests then exercise the critical paths against the real deployment.",
     set: {stg: {cls: "good"}}},
    {path: ["stg", "gate"], chip: "approve", code: "stg", hl: [3], k: "Gate",
     t: "A gate before production", b: "Teams choose: a manual approval in GitHub environments, or automatic promotion when staging checks pass. Either way, production only ever receives an image that already ran in staging."},
    {path: ["gate", "prod"], chip: "rolling 4 pods", code: "roll", hl: [1, 3, 4, 5, 9, 10], k: "Rolling update",
     t: "Roll out one pod at a time", b: "Kubernetes starts one new pod (maxSurge 1), waits for its readiness probe to pass, then stops one old pod, and repeats. With maxUnavailable 0, capacity never drops, so users see no downtime.",
     key: "Readiness probes are what make rolling updates safe.", set: {prod: {cls: "good"}}},
    {path: ["prod"], chip: "rollout undo", code: "undo", hl: [0, 1], k: "Rollback",
     t: "Rollback is one command", b: "If error rates rise, kubectl rollout undo returns to the previous image within a minute. Database changes must stay backward compatible for this to be safe, which is why migrations use expand-and-contract.",
     key: "A deploy is only as safe as its fastest rollback."}
  ]
});
