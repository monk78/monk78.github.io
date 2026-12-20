// Module 5, caching.

lesson({
  id: "cache-layers", title: "Where caches live: browser, CDN, in-process, Redis",
  intro: "A parts catalogue page request passes up to four caches before reaching the database. See what each layer holds, how fast it is, and what it costs you in freshness.",
  w: 1260, h: 440,
  nodes: {
    br: {x: 120, y: 220, w: 170, t: "Browser cache", s: "0 ms"},
    cdn: {x: 360, y: 220, w: 170, t: "CDN edge", s: "~20 ms"},
    app: {x: 610, y: 220, w: 200, t: "In-process cache", s: "Caffeine, ~µs"},
    redis: {x: 870, y: 220, w: 180, t: "Redis", s: "~1 ms"},
    db: {x: 1120, y: 220, w: 180, t: "Database", s: "5–50 ms"}
  },
  edges: [["br","cdn"],["cdn","app"],["app","redis"],["redis","db"]],
  code: {
    br: {f: "Browser", l: "http", c: `Cache-Control: public, max-age=300
ETag: "cat-v42"
-> repeat visits within 5 minutes never leave the device`},
    cdn: {f: "CDN", l: "text", c: `Edge servers near users cache public responses (images, JS, catalogue JSON)
Shared by all users in a region; absorbs traffic spikes
Never cache personalised responses here (Cache-Control: private)`},
    local: {f: "In-process (Caffeine)", l: "java", c: `Cache<String, Part> parts = Caffeine.newBuilder()
    .maximumSize(10_000)
    .expireAfterWrite(Duration.ofMinutes(5))
    .build();
// Fastest possible: a map in the JVM heap. But each instance has its own
// copy, so 10 pods = 10 slightly different caches.`},
    redis: {f: "Distributed cache (Redis)", l: "text", c: `One cache shared by every instance
Survives app restarts and deploys
A network hop (~1 ms), serialisation cost, another system to run`},
    db: {f: "The database", l: "text", c: `Source of truth. Every layer above trades some freshness
for speed and less load here.`},
    choose: {f: "Choosing layers", l: "text", c: `Static assets         browser + CDN (versioned filenames, long max-age)
Public, shared data   CDN or Redis
Tiny, hot, read-only  in-process (config, reference data)
Per-user data         Redis, keyed by user
Each layer adds a place where data can be stale: invalidate deliberately.`}
  },
  steps: [
    {path: ["br"], chip: "max-age=300", code: "br", hl: [0, 1, 2], k: "Browser",
     t: "The fastest request is the one never sent", b: "With Cache-Control headers, the browser reuses its copy for 5 minutes with no network at all. After that, the ETag lets it ask cheaply whether anything changed.",
     set: {cdn: {cls: "dim"}, app: {cls: "dim"}, redis: {cls: "dim"}, db: {cls: "dim"}, br: {cls: "good"}}},
    {path: ["br", "cdn"], chip: "edge hit", code: "cdn", hl: [0, 1, 2], k: "CDN",
     t: "CDN edges serve many users at once", b: "A CDN keeps public responses in servers close to users. A thousand people loading the catalogue cause one request to your origin.",
     set: {cdn: {cls: "good"}, br: {cls: ""}}},
    {path: ["cdn", "app"], chip: "local hit", code: "local", hl: [0, 1, 2, 3, 4, 5, 6], k: "In-process",
     t: "An in-process cache is a map in memory", b: "Caffeine answers in microseconds without any network. The catch: every instance has its own copy, so instances can disagree for a while after a change.",
     set: {app: {cls: "good"}, cdn: {cls: ""}}},
    {path: ["app", "redis"], chip: "GET part:731", code: "redis", hl: [0, 1, 2], k: "Redis",
     t: "Redis is shared by every instance", b: "A distributed cache gives all pods the same view and survives deploys, at the cost of a network hop and serialisation.",
     set: {redis: {cls: "good"}, app: {cls: ""}}},
    {path: ["redis", "db"], chip: "miss → query", code: "db", hl: [0, 1], k: "Database",
     t: "Misses fall through to the database", b: "Only requests that miss every layer reach the source of truth. A good cache hierarchy can cut database load by 90% or more.",
     set: {db: {cls: ""}, redis: {cls: ""}}},
    {path: ["br", "cdn", "app", "redis", "db"], chip: "choose", code: "choose", hl: [0, 1, 2, 3, 4], k: "Choose",
     t: "Each layer buys speed with staleness", b: "Put data in the layer that matches who shares it and how fresh it must be. Every cache layer is one more place to invalidate.",
     key: "Cache as close to the user as freshness allows."}
  ]
});

lesson({
  id: "cache-spring", title: "Spring Cache: @Cacheable, @CacheEvict, keys and TTLs",
  intro: "Cache part lookups with one annotation, evict them when a part changes, and configure Redis TTLs, all through Spring's cache abstraction.",
  w: 1220, h: 440,
  nodes: {
    ctrl: {x: 130, y: 220, w: 190, t: "Controller", s: "GET /parts/731"},
    proxy: {x: 440, y: 220, w: 210, t: "Cache proxy", s: "@Cacheable"},
    cache: {x: 780, y: 100, w: 220, t: "Redis cache", s: "parts::731"},
    svc: {x: 780, y: 340, w: 220, t: "PartService", s: "queries the DB"}
  },
  edges: [["ctrl","proxy"],["proxy","cache"],["proxy","svc"]],
  code: {
    enable: {f: "Setup", l: "java", c: `@SpringBootApplication
@EnableCaching
public class App { }
// + spring-boot-starter-data-redis: Boot auto-configures a RedisCacheManager`},
    cacheable: {f: "PartService.java", l: "java", c: `@Cacheable(cacheNames = "parts", key = "#id")
public PartDto get(long id) {
    return repo.findById(id).map(PartDto::from).orElseThrow();
}
// Redis key: "parts::731"`},
    evict: {f: "Evict on change", l: "java", c: `@CacheEvict(cacheNames = "parts", key = "#cmd.id")
public void update(UpdatePart cmd) { ... }

@CachePut(cacheNames = "parts", key = "#result.id")   // or refresh with the new value
public PartDto rename(long id, String name) { ... }`},
    ttl: {f: "TTLs and serialisation", l: "java", c: `@Bean
RedisCacheManagerBuilderCustomizer caches() {
    return b -> b
        .withCacheConfiguration("parts", RedisCacheConfiguration.defaultCacheConfig()
            .entryTtl(Duration.ofMinutes(10))
            .serializeValuesWith(SerializationPair.fromSerializer(new GenericJackson2JsonRedisSerializer())))
        .withCacheConfiguration("prices", RedisCacheConfiguration.defaultCacheConfig()
            .entryTtl(Duration.ofSeconds(30)));
}`},
    pitfalls: {f: "Pitfalls", l: "text", c: `Self-invocation: this.get(id) bypasses the proxy -> no caching
Caching entities: lazy fields, huge graphs -> cache DTOs instead
No TTL: entries live forever; a missed eviction is permanent
Null results: unless="#result == null" to avoid caching misses
key = "#id" -- without it, all parameters form the key`},
    hit: {f: "On a hit", l: "text", c: `proxy: GET parts::731 -> found
return it; PartService.get() is never called, no SQL`}
  },
  steps: [
    {path: ["ctrl", "proxy"], chip: "@EnableCaching", code: "enable", hl: [0, 1, 3], k: "Setup",
     t: "Turn on the cache abstraction", b: "@EnableCaching makes Spring wrap beans with cache annotations in a proxy. With Redis on the classpath, Boot configures a Redis-backed cache manager.",
     set: {svc: {cls: "dim"}}},
    {path: ["ctrl", "proxy", "cache", "proxy", "svc"], chip: "miss: parts::731", code: "cacheable", hl: [0, 1, 2, 4], k: "Miss",
     t: "First call: miss, run the method, store the result", b: "The proxy looks up parts::731, finds nothing, calls the real method, and stores its return value in Redis.",
     set: {svc: {cls: ""}, cache: {cls: "good", s: "parts::731 stored"}}},
    {path: ["ctrl", "proxy", "cache"], chip: "hit", code: "hit", hl: [0, 1], k: "Hit",
     t: "Next calls: hit, the method never runs", b: "The proxy finds the value and returns it immediately. No service code, no SQL.",
     key: "@Cacheable caches a method's return value by its arguments.", set: {svc: {cls: "dim"}}},
    {path: ["ctrl", "proxy", "svc", "proxy", "cache"], chip: "@CacheEvict", code: "evict", hl: [0, 1, 3, 4], k: "Evict",
     t: "Evict or update when data changes", b: "Updating a part evicts its cache entry so the next read reloads fresh data. @CachePut writes the new value instead.",
     set: {svc: {cls: ""}, cache: {cls: "", s: "parts::731 evicted"}}},
    {path: ["proxy", "cache"], chip: "TTL 10 min", code: "ttl", hl: [3, 4, 5, 6, 7, 8], k: "TTL",
     t: "Always set a TTL", b: "A time-to-live bounds how long a stale value can survive if an eviction is missed. Different caches get different TTLs: prices for 30 seconds, part details for 10 minutes. JSON serialisation keeps entries readable.",
     set: {cache: {cls: "good", s: "expires in 10 min"}}},
    {path: ["ctrl", "proxy"], chip: "this.get()?", code: "pitfalls", hl: [0, 1, 2, 3, 4], k: "Pitfalls",
     t: "The usual traps", b: "Calls from inside the same class skip the proxy. Cache small DTOs, not JPA entities. And be explicit about keys and nulls.",
     key: "Cache DTOs, with explicit keys and TTLs, through the proxy."}
  ]
});

lesson({
  id: "cache-redis-types", title: "Redis data structures and when to use each",
  intro: "Redis is more than GET and SET. Five platform features, each solved with the Redis data type that fits it.",
  w: 1240, h: 470,
  nodes: {
    app: {x: 140, y: 240, w: 200, t: "Platform", s: "5 features"},
    str: {x: 560, y: 60, w: 250, t: "String", s: "counters, cached JSON"},
    hash: {x: 560, y: 150, w: 250, t: "Hash", s: "object fields"},
    list: {x: 560, y: 240, w: 250, t: "List / Stream", s: "queues, event logs"},
    set: {x: 560, y: 330, w: 250, t: "Set", s: "unique members"},
    zset: {x: 560, y: 420, w: 250, t: "Sorted set", s: "rankings, time order"},
    note: {x: 1050, y: 240, w: 240, t: "One thread, atomic ops", s: "no read-modify-write"}
  },
  edges: [["app","str"],["app","hash"],["app","list"],["app","set"],["app","zset"]],
  code: {
    str: {f: "String", l: "text", c: `SET part:731 '{"name":"Brake pad"}' EX 600   cached JSON with TTL
INCR views:part:731                         atomic counter -> 1, 2, 3...
SET lock:job:731 worker-7 NX PX 30000        set only if absent`},
    hash: {f: "Hash", l: "text", c: `HSET session:9f2c userId 18 role SUPERVISOR depot DEL
HGET session:9f2c role             -> SUPERVISOR
HINCRBY stock:DEL BRK-PAD-01 -4    update one field without rewriting the object`},
    list: {f: "List and Stream", l: "text", c: `LPUSH jobs:pending 731 ; BRPOP jobs:pending 0   simple blocking queue
XADD events * type job.closed id 731            append-only stream
XREADGROUP GROUP workers w1 COUNT 10 STREAMS events >
-- Streams add consumer groups and acknowledgements (like a mini Kafka)`},
    set: {f: "Set", l: "text", c: `SADD online:depot:DEL tech:18 tech:7
SISMEMBER online:depot:DEL tech:18     -> 1
SINTER skills:welding skills:hydraulics   technicians with both skills`},
    zset: {f: "Sorted set", l: "text", c: `ZINCRBY leaderboard:2026-12 1 tech:18          score += 1 per closed job
ZREVRANGE leaderboard:2026-12 0 9 WITHSCORES   top 10
ZADD ratelimit:user:18 1766220000123 req-abc   timestamps for sliding windows`},
    atomic: {f: "Why the types matter", l: "text", c: `Every command runs atomically on Redis's single command thread.
INCR, HINCRBY, ZINCRBY change data in place: no race between
"read in Java, modify, write back". Pick the type whose
operations match what you need to do.`}
  },
  steps: [
    {path: ["app", "str"], chip: "INCR views", code: "str", hl: [0, 1, 2], k: "String",
     t: "Strings: values, counters and flags", b: "Strings hold cached JSON with a TTL, atomic counters, and set-if-absent flags used for simple locks.",
     set: {hash: {cls: "dim"}, list: {cls: "dim"}, set: {cls: "dim"}, zset: {cls: "dim"}, str: {cls: "good"}}},
    {path: ["app", "hash"], chip: "HSET session", code: "hash", hl: [0, 1, 2], k: "Hash",
     t: "Hashes: objects with fields", b: "A hash stores an object's fields separately, so you can read or change one field without loading and rewriting the whole object.",
     set: {str: {cls: ""}, hash: {cls: "good"}}},
    {path: ["app", "list"], chip: "XADD events", code: "list", hl: [0, 1, 2, 3], k: "List / Stream",
     t: "Lists and streams: queues and logs", b: "A list makes a simple blocking queue. Streams are append-only logs with consumer groups and acknowledgements, for lightweight event processing.",
     set: {hash: {cls: ""}, list: {cls: "good"}}},
    {path: ["app", "set"], chip: "SADD online", code: "set", hl: [0, 1, 2], k: "Set",
     t: "Sets: unique members and set maths", b: "Sets track who is online at a depot, or tags, with fast membership checks, intersections and unions.",
     set: {list: {cls: ""}, set: {cls: "good"}}},
    {path: ["app", "zset"], chip: "ZINCRBY board", code: "zset", hl: [0, 1, 2], k: "Sorted set",
     t: "Sorted sets: members ordered by a score", b: "A sorted set keeps members ordered by score: leaderboards, priority queues, and timestamps for sliding-window rate limits. Range queries by rank or score are fast.",
     set: {set: {cls: ""}, zset: {cls: "good"}}},
    {path: ["app", "note"], chip: "atomic", code: "atomic", hl: [0, 1, 2, 3], k: "Atomicity",
     t: "Use the type's own operations", b: "Because commands run one at a time, operations like INCR and ZINCRBY are atomic. Using them avoids lost updates from read-modify-write in application code.",
     key: "Choose the Redis type by the operations you need.", set: {zset: {cls: ""}, note: {cls: "good"}}}
  ]
});

lesson({
  id: "cache-eviction", title: "Eviction policies: LRU, LFU, TTL",
  intro: "A cache holds 4 items and a fifth arrives. Which one goes? Compare least recently used, least frequently used, and time-based expiry on the same access pattern.",
  w: 1240, h: 470,
  frames: [{x: 30, y: 36, w: 590, h: 200, label: "LRU: evict least recently used"}, {x: 640, y: 36, w: 570, h: 200, label: "LFU: evict least frequently used"}],
  nodes: {
    lru: {x: 325, y: 130, w: 500, t: "A  B  C  D", s: "recency order, oldest left"},
    lfu: {x: 925, y: 130, w: 480, t: "A:9  B:1  C:6  D:2", s: "hit counts"},
    ttl: {x: 325, y: 370, w: 500, t: "TTL", s: "expire after 10 min, regardless"},
    redis: {x: 925, y: 370, w: 480, t: "Redis maxmemory-policy", s: "default: noeviction"}
  },
  edges: [],
  code: {
    lru: {f: "LRU", l: "text", c: `Accesses: A B C D A  (A is now most recent: B C D A)
Insert E into a full cache -> evict B (least recently used)
Good for: recency-driven workloads (recent items get reused)
Weakness: one big scan of cold keys flushes the hot ones`},
    lfu: {f: "LFU", l: "text", c: `Hit counts: A 9, B 1, C 6, D 2
Insert E -> evict B (fewest hits)
Good for: stable popular items (top parts, home page data)
Weakness: old popularity lingers -> counts must decay over time`},
    scan: {f: "The scan problem", l: "text", c: `A nightly report reads 100k cold parts once each.
LRU: each one becomes "most recent" -> the hot set is evicted
LFU / W-TinyLFU: one hit isn't enough to displace popular items
Caffeine uses W-TinyLFU: admission by frequency, recency window`},
    ttl: {f: "TTL", l: "text", c: `Expiry is about FRESHNESS, eviction is about SPACE.
TTL removes an entry after a fixed time even if memory is free.
Use both: TTL for correctness bounds, LRU/LFU when memory fills.
Add jitter to TTLs so keys don't all expire at the same moment.`},
    redis: {f: "Redis policies", l: "text", c: `noeviction      (default) writes fail with an error when memory is full
allkeys-lru     evict any key, approximate LRU (samples 5 keys)
allkeys-lfu     evict any key by approximate frequency
volatile-lru / volatile-lfu / volatile-ttl   only keys that have a TTL
For a pure cache: maxmemory 4gb + allkeys-lru or allkeys-lfu`}
  },
  steps: [
    {path: ["lru"], chip: "insert E", code: "lru", hl: [0, 1, 2], k: "LRU",
     t: "LRU evicts what was used longest ago", b: "After the accesses A B C D A, B is the least recently used. Inserting E evicts B. LRU assumes recently used items will be used again soon.",
     set: {lfu: {cls: "dim"}, ttl: {cls: "dim"}, redis: {cls: "dim"}, lru: {cls: "good", s: "C  D  A  E  (B evicted)"}}},
    {path: ["lru"], chip: "100k cold reads", code: "scan", hl: [0, 1, 2], k: "Scans",
     t: "A big scan can wipe out an LRU cache", b: "A one-off report touching 100,000 cold items makes each look recent, pushing out the genuinely hot items. Hit rate collapses until they're reloaded.",
     set: {lru: {cls: "bad", s: "hot items flushed"}}},
    {path: ["lfu"], chip: "insert E", code: "lfu", hl: [0, 1, 2, 3], k: "LFU",
     t: "LFU evicts what is used least often", b: "Counting hits, B has only one, so it goes. Popular items survive one-off scans. Counts must decay, or yesterday's favourites stay forever.",
     key: "LRU tracks recency; LFU tracks popularity.", set: {lfu: {cls: "good", s: "A:9  C:6  D:2  E:1"}, lru: {cls: "dim", s: "recency order, oldest left"}}},
    {path: ["lfu"], chip: "W-TinyLFU", code: "scan", hl: [3, 4], k: "Hybrid",
     t: "Modern caches combine both", b: "Caffeine's W-TinyLFU only admits a new item if it's likely to be used more often than the one it would replace, while a small window still favours recent items. It handles scans and changing popularity well."},
    {path: ["ttl"], chip: "10 min + jitter", code: "ttl", hl: [0, 1, 2, 3], k: "TTL",
     t: "TTL limits staleness, not memory", b: "Expiry removes entries after a fixed time even when there's space. Use it to bound how stale data can get, and add random jitter so many keys don't expire together.",
     set: {ttl: {cls: "good"}, lfu: {cls: "dim"}}},
    {path: ["redis"], chip: "allkeys-lfu", code: "redis", hl: [0, 1, 2, 3, 4], k: "Redis",
     t: "Configure Redis explicitly", b: "By default Redis refuses writes when memory is full. For a cache, set maxmemory and an eviction policy such as allkeys-lru or allkeys-lfu. Redis approximates both by sampling keys.",
     key: "A Redis cache without maxmemory-policy will start failing writes.", set: {redis: {cls: "good"}}}
  ]
});

lesson({
  id: "cache-stampede", title: "Cache stampede and how to prevent it",
  intro: "The cached home-page catalogue expires at 10:00:00. In the next 50 ms, 800 requests all miss and all query the database at once. Here's how to stop the herd.",
  w: 1240, h: 460,
  nodes: {
    reqs: {x: 140, y: 230, w: 210, t: "800 requests", s: "same key"},
    cache: {x: 500, y: 110, w: 230, t: "Cache", s: "catalog:home"},
    lock: {x: 500, y: 360, w: 230, t: "Rebuild lock", s: "one winner"},
    db: {x: 900, y: 230, w: 230, t: "Database", s: "800 ms query"}
  },
  edges: [["reqs","cache"],["reqs","lock"],["lock","db"],["cache","db"]],
  code: {
    herd: {f: "The stampede", l: "text", c: `10:00:00.000  catalog:home expires
10:00:00.001  800 requests miss, all run the 800 ms query
database CPU 100%, connection pool exhausted, everything slows
other pages time out too`},
    lock: {f: "Fix 1: one rebuild, others wait or serve stale", l: "java", c: `String v = redis.get(key);
if (v != null) return v;
if (redis.set("lock:" + key, me, SetArgs.nx().px(5000))) {   // winner
    v = loadFromDb();
    redis.setex(key, ttlWithJitter(), v);
    return v;
}
Thread.sleep(50); return redis.get(key);   // losers wait briefly, then reread`},
    stale: {f: "Fix 2: serve stale while refreshing", l: "text", c: `Store {value, softExpiry} with a hard TTL much longer than softExpiry.
After softExpiry: return the old value immediately AND trigger
one background refresh (guarded by the lock).
Users never wait; the database sees one query.`},
    early: {f: "Fix 3: probabilistic early refresh", l: "text", c: `Each reader may refresh a little before expiry, with probability
rising as expiry approaches ("XFetch").
One request usually refreshes early; the herd never forms.`},
    local: {f: "Inside one JVM", l: "java", c: `@Cacheable(cacheNames = "catalog", sync = true)
// sync = true: only one thread per instance computes a missing value
// Caffeine: cache.get(key, k -> load(k)) does the same
// Across 20 pods you still need a distributed approach`},
    jitter: {f: "Jitter", l: "text", c: `Keys written together expire together.
TTL = 600 s + random(0..60 s) spreads expiries out.`}
  },
  steps: [
    {path: ["reqs", "cache"], chip: "expired!", code: "herd", hl: [0], k: "Expiry",
     t: "A popular key expires", b: "The home-page catalogue is read hundreds of times a second. At 10:00 its TTL runs out.",
     set: {lock: {cls: "dim"}, cache: {cls: "bad", s: "empty"}}},
    {path: ["reqs", "cache", "db"], chip: "800 × query", code: "herd", hl: [1, 2, 3], k: "Stampede",
     t: "Every request misses and rebuilds it", b: "All 800 in-flight requests see a miss and run the same expensive query. The database saturates, the pool runs out, and unrelated pages time out too.",
     key: "Popular keys turn a cache miss into a load spike.", set: {db: {cls: "bad", s: "800 identical queries"}}},
    {path: ["reqs", "lock", "db", "cache"], chip: "SET NX lock", code: "lock", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Single rebuild",
     t: "Let only one request rebuild", b: "The first request to take a short lock in Redis rebuilds the value. The others wait a moment and read the fresh value. The database runs the query once.",
     set: {lock: {cls: "good"}, db: {cls: "good", s: "1 query"}, cache: {cls: "good", s: "rebuilt"}}},
    {path: ["reqs", "cache"], chip: "stale + refresh", code: "stale", hl: [0, 1, 2, 3, 4], k: "Serve stale",
     t: "Better: serve the old value while refreshing", b: "Keep the value past its soft expiry. When it's soft-expired, return it immediately and let one background task refresh it. Nobody waits.",
     set: {cache: {cls: "good", s: "stale-but-served"}}},
    {path: ["reqs", "cache"], chip: "refresh early", code: "early", hl: [0, 1, 2], k: "Early refresh",
     t: "Or refresh probabilistically before expiry", b: "Readers occasionally refresh shortly before expiry, more likely the closer it gets. Usually one request renews the key and it never actually expires under load."},
    {path: ["reqs", "cache"], chip: "sync = true", code: "local", hl: [0, 1, 2, 3], k: "Per JVM",
     t: "Spring's sync flag protects one instance", b: "@Cacheable(sync = true) lets only one thread per JVM compute a missing value. With many pods, combine it with a distributed lock or stale-while-refresh."},
    {path: ["cache"], chip: "TTL + jitter", code: "jitter", hl: [0, 1], k: "Jitter",
     t: "Spread expiries with jitter", b: "Keys cached at the same moment, after a deploy or a warm-up, would all expire together. Random jitter on TTLs avoids synchronised misses.",
     key: "Lock, serve stale, refresh early, and jitter TTLs.", set: {lock: {cls: ""}}}
  ]
});

lesson({
  id: "cache-consistency", title: "Keeping cache and database consistent",
  intro: "A part's price changes. Two concurrent requests and a badly ordered invalidation leave the old price cached for hours. Here's the race, and the patterns that avoid it.",
  w: 1240, h: 460,
  nodes: {
    w: {x: 140, y: 120, w: 210, t: "Writer", s: "price 450 → 520"},
    r: {x: 140, y: 340, w: 210, t: "Reader", s: "cache miss"},
    db: {x: 560, y: 230, w: 220, t: "Database", s: "price 450"},
    cache: {x: 960, y: 230, w: 220, t: "Cache", s: "empty"},
    cdc: {x: 960, y: 400, w: 220, t: "Change stream", s: "CDC / outbox"}
  },
  edges: [["w","db"],["r","db"],["w","cache"],["r","cache"],["db","cdc"],["cdc","cache"]],
  code: {
    update: {f: "Updating the cache directly", l: "text", c: `Writer 1: DB price = 500           Writer 2: DB price = 520
Writer 2: cache = 520              Writer 1: cache = 500   (arrives late)
DB says 520, cache says 500 until the TTL ends.
-> Prefer DELETING the cache entry over writing it.`},
    race: {f: "The delete race", l: "text", c: `Reader: miss, reads DB price 450 ......(slow)
Writer: DB price = 520, DELETE cache
Reader: ...... SET cache = 450         <- stale value written AFTER the delete
Cache holds 450 until it expires.`},
    order: {f: "Write the DB, then delete", l: "java", c: `@Transactional
public void changePrice(long id, int price) { repo.updatePrice(id, price); }
// after commit:
@TransactionalEventListener(phase = AFTER_COMMIT)
void on(PriceChanged e) { redis.del("part:" + e.id()); }
// Deleting before commit lets a reader cache the OLD value again`},
    delay: {f: "Delayed double delete", l: "text", c: `delete after commit, then delete AGAIN ~500 ms later
catches the slow reader that wrote a stale value in between
(a mitigation, not a guarantee)`},
    cdc: {f: "Invalidate from the change stream", l: "text", c: `Debezium reads the database WAL -> Kafka "parts" topic
an invalidator consumes it and deletes cache keys
Every committed change invalidates, whatever code path wrote it,
with retries if Redis is briefly unavailable.`},
    ttl: {f: "Always keep a TTL", l: "text", c: `Every pattern has edge cases. A TTL bounds the damage:
worst case, the stale value lives for one TTL.
Decide per data type how stale is acceptable:
prices 30 s, part names 10 min, reference data 1 h.`}
  },
  steps: [
    {path: ["w", "db", "w", "cache"], chip: "SET cache = 500", code: "update", hl: [0, 1, 2, 3], k: "Update vs delete",
     t: "Writing new values into the cache can reorder", b: "Two writers update the database and then the cache. If their cache writes arrive in the opposite order, the cache keeps the older value. Deleting the entry is safer: the next read loads the truth.",
     key: "On writes, invalidate the cache rather than updating it.", set: {cdc: {cls: "dim"}}},
    {path: ["r", "cache", "r", "db"], chip: "miss → read 450", code: "race", hl: [0], k: "Slow reader",
     t: "A reader misses and loads the old price", b: "A reader misses and fetches price 450 from the database, but is slow to write it back.",
     set: {cache: {s: "empty"}}},
    {path: ["w", "db", "w", "cache"], chip: "520 + DELETE", code: "race", hl: [1], k: "Writer",
     t: "Meanwhile the writer updates and deletes", b: "The writer commits 520 and deletes the cache entry, which was already empty.",
     set: {db: {cls: "good", s: "price 520"}}},
    {path: ["r", "cache"], chip: "SET 450 (stale)", code: "race", hl: [2, 3], k: "Race",
     t: "The slow reader writes the old value back", b: "The reader finally stores 450, after the delete. The cache now disagrees with the database until the entry expires.",
     set: {cache: {cls: "bad", s: "price 450 (stale)"}}},
    {path: ["w", "db", "w", "cache"], chip: "delete after commit", code: "order", hl: [0, 1, 3, 4, 5], k: "Order",
     t: "Delete after the transaction commits", b: "Deleting before the commit lets readers re-cache the old row. Do it after commit, and repeat the delete shortly after to catch slow readers.",
     set: {cache: {cls: "", s: "deleted twice"}}},
    {path: ["db", "cdc", "cache"], chip: "WAL → invalidate", code: "cdc", hl: [0, 1, 2, 3], k: "CDC",
     t: "Most robust: invalidate from the database's change stream", b: "Change data capture reads committed changes from the database log and deletes cache keys. Every write path is covered, including batch jobs and manual fixes, and failures are retried.",
     set: {cdc: {cls: "good"}, cache: {cls: "good", s: "invalidated"}}},
    {path: ["cache"], chip: "TTL bound", code: "ttl", hl: [0, 1, 2, 3, 4], k: "TTL",
     t: "Keep a TTL as the safety net", b: "No scheme is perfect under every race. A TTL bounds the worst case, so choose it by how much staleness each kind of data can tolerate.",
     key: "Cache consistency is eventual: bound it with TTLs."}
  ]
});

lesson({
  id: "cache-hotkeys", title: "Hot keys and big keys",
  intro: "A Redis cluster looks healthy on average, yet one node is at 100% CPU. One key gets most of the traffic, and another is 40 MB. Find them and split the load.",
  w: 1240, h: 460,
  nodes: {
    app: {x: 140, y: 230, w: 200, t: "App instances", s: "50 pods"},
    n1: {x: 560, y: 100, w: 230, t: "Redis node 1", s: "CPU 20%"},
    n2: {x: 560, y: 230, w: 230, t: "Redis node 2", s: "CPU 100%"},
    n3: {x: 560, y: 360, w: 230, t: "Redis node 3", s: "CPU 20%"},
    local: {x: 960, y: 230, w: 230, t: "Local L1 cache", s: "1 s TTL"}
  },
  edges: [["app","n1"],["app","n2"],["app","n3"],["app","local"]],
  code: {
    hot: {f: "Hot key", l: "text", c: `catalog:home is read 80,000 times per second.
In a cluster a key lives on exactly ONE node,
so that node takes all 80,000 reads while others idle.
Find them: redis-cli --hotkeys (with an LFU policy), or client-side metrics.`},
    l1: {f: "Fix 1: small local cache in front", l: "java", c: `Cache<String, Catalog> l1 = Caffeine.newBuilder()
    .expireAfterWrite(Duration.ofSeconds(1)).maximumSize(100).build();
Catalog get() { return l1.get("home", k -> redis.get("catalog:home")); }
// 50 pods -> at most ~50 Redis reads per second for this key`},
    split: {f: "Fix 2: replicate the key", l: "text", c: `Write catalog:home:0 ... catalog:home:9 (same value)
Readers pick a random copy -> keys hash to different slots/nodes
Writes update all copies (or let them expire together)`},
    big: {f: "Big key", l: "text", c: `stock:all  a hash with 2 million fields, 40 MB
HGETALL blocks Redis's single command thread for a long time
DEL blocks too; replication and migration of the slot stall
Find them: redis-cli --bigkeys, MEMORY USAGE key`},
    bigfix: {f: "Fixing big keys", l: "text", c: `Split by a natural dimension: stock:DEL, stock:JHS, ...
Read with HSCAN / pagination instead of HGETALL
Delete with UNLINK (frees memory in the background)
Keep values small: well under ~1 MB is a good rule`}
  },
  steps: [
    {path: ["app", "n2"], chip: "80k reads/s", code: "hot", hl: [0, 1, 2, 3], k: "Hot key",
     t: "One key, one node, all the traffic", b: "A cluster spreads keys across nodes, but each key lives on just one. A very popular key concentrates its traffic on a single node, which saturates while the others idle.",
     set: {local: {cls: "dim"}, n2: {cls: "bad"}}},
    {path: ["app", "local"], chip: "L1, 1 s TTL", code: "l1", hl: [0, 1, 2, 3], k: "Local cache",
     t: "Absorb it with a tiny local cache", b: "A one-second in-process cache in each pod serves almost every read. Redis sees about one request per pod per second for that key. One second of staleness is usually fine for a home page.",
     key: "For hot read-mostly keys, a short local cache takes the load.", set: {local: {cls: "good"}, n2: {cls: "good", s: "CPU 25%"}}},
    {path: ["app", "n1", "app", "n3"], chip: "copies :0…:9", code: "split", hl: [0, 1, 2], k: "Replicate",
     t: "Or spread copies across nodes", b: "Storing several copies under different key names puts them on different nodes. Readers choose a copy at random, dividing the load.",
     set: {n1: {cls: "good"}, n3: {cls: "good"}}},
    {path: ["app", "n2"], chip: "HGETALL 40 MB", code: "big", hl: [0, 1, 2, 3], k: "Big key",
     t: "Big keys block the whole node", b: "A 40 MB hash takes a long time to read or delete. Because Redis executes commands one at a time, every other client on that node waits.",
     set: {n1: {cls: ""}, n3: {cls: ""}, n2: {cls: "bad", s: "blocked by one command"}}},
    {path: ["app", "n1", "app", "n2", "app", "n3"], chip: "stock:DEL, stock:JHS", code: "bigfix", hl: [0, 1, 2, 3], k: "Split",
     t: "Split big keys and iterate in pages", b: "Break the key up by depot, read with HSCAN, and delete with UNLINK so memory is freed in the background.",
     key: "Redis is fast when every key and command is small.", set: {n2: {cls: "good", s: "CPU 30%"}, n1: {cls: "good"}, n3: {cls: "good"}}}
  ]
});

lesson({
  id: "cache-redis-internals", title: "Redis internals: event loop, persistence, cluster slots",
  intro: "How one Redis process serves 100,000 commands a second on one thread, how it saves data to disk, and how a cluster decides which node owns a key.",
  w: 1240, h: 470,
  nodes: {
    clients: {x: 130, y: 230, w: 190, t: "Clients", s: "thousands"},
    loop: {x: 460, y: 230, w: 230, t: "Event loop", s: "one command thread"},
    rdb: {x: 820, y: 100, w: 220, t: "RDB snapshot", s: "fork + dump"},
    aof: {x: 820, y: 230, w: 220, t: "AOF log", s: "every write"},
    slots: {x: 820, y: 370, w: 230, t: "16,384 hash slots", s: "spread over nodes"}
  },
  edges: [["clients","loop"],["loop","rdb"],["loop","aof"],["loop","slots"]],
  code: {
    loop: {f: "Single-threaded execution", l: "text", c: `epoll watches thousands of sockets; when one is readable,
Redis parses the command, runs it in memory, queues the reply.
One command at a time: no locks, every command is atomic.
Redis 6+ can use I/O threads for socket reads/writes,
but commands still execute on one thread.`},
    slow: {f: "So slow commands hurt everyone", l: "text", c: `KEYS *         O(N) over every key: blocks the server -> use SCAN
HGETALL huge   same problem with big keys
Long Lua scripts block too
SLOWLOG GET 10 shows the worst offenders`},
    rdb: {f: "RDB", l: "text", c: `save 3600 1 300 100 60 10000   (snapshot if N changes in M seconds)
fork() a child; the child writes a compact snapshot file,
copy-on-write keeps the parent serving
Crash -> lose writes since the last snapshot`},
    aof: {f: "AOF", l: "text", c: `appendonly yes
appendfsync everysec      (default: lose at most ~1 s on power loss)
Every write command is appended; replayed on restart
Rewritten in the background to stay compact
Common setup: RDB + AOF, or none for a pure cache`},
    cluster: {f: "Cluster slots", l: "text", c: `slot = CRC16(key) mod 16384
node A: slots 0-5460, node B: 5461-10922, node C: 10923-16383
Client sends GET part:731 to the wrong node -> "MOVED 7638 10.0.0.12:6379"
Smart clients cache the slot map and go direct.`},
    tags: {f: "Multi-key operations", l: "text", c: `MGET part:1 part:2  -> CROSSSLOT error if they hash to different slots
Hash tags: only the part inside {} is hashed
  cart:{user18}:items and cart:{user18}:total -> same slot
Resharding moves slots between nodes while serving traffic`}
  },
  steps: [
    {path: ["clients", "loop"], chip: "epoll", code: "loop", hl: [0, 1, 2, 3, 4], k: "Event loop",
     t: "One thread runs every command", b: "Redis keeps all data in memory and runs commands one after another on a single thread, using an event loop to handle thousands of connections. No locking is needed and every command is atomic.",
     set: {rdb: {cls: "dim"}, aof: {cls: "dim"}, slots: {cls: "dim"}, loop: {cls: "good"}}},
    {path: ["clients", "loop"], chip: "KEYS *", code: "slow", hl: [0, 1, 2, 3], k: "Slow commands",
     t: "A slow command stalls every client", b: "Because there's one command thread, an O(N) command like KEYS * blocks everyone until it finishes. Use SCAN and keep keys small.",
     key: "Redis is fast because every command is short; keep it that way.", set: {loop: {cls: "bad", s: "blocked"}}},
    {path: ["loop", "rdb"], chip: "fork()", code: "rdb", hl: [0, 1, 2, 3], k: "RDB",
     t: "RDB: periodic snapshots from a forked child", b: "Redis forks; the child writes a point-in-time snapshot while the parent keeps serving, using copy-on-write memory. Compact and quick to restore, but a crash loses everything since the last snapshot.",
     set: {loop: {cls: "good", s: "one command thread"}, rdb: {cls: "good"}}},
    {path: ["loop", "aof"], chip: "fsync everysec", code: "aof", hl: [0, 1, 2, 3, 4], k: "AOF",
     t: "AOF: an append-only log of writes", b: "Every write command is appended to a log and fsynced once a second by default, so at most about a second is lost. The log is compacted in the background. Pure caches often disable persistence entirely.",
     set: {aof: {cls: "good"}}},
    {path: ["loop", "slots"], chip: "CRC16 mod 16384", code: "cluster", hl: [0, 1, 2, 3], k: "Cluster",
     t: "A cluster splits keys into 16,384 slots", b: "Each key hashes to a slot, and each node owns a range of slots. A client asking the wrong node gets a MOVED redirect; smart clients cache the map and go straight to the owner.",
     set: {slots: {cls: "good"}}},
    {path: ["clients", "loop", "slots"], chip: "{user18}", code: "tags", hl: [0, 1, 2, 3], k: "Hash tags",
     t: "Keep related keys in one slot with hash tags", b: "Multi-key commands and transactions only work within one slot. Putting a shared tag in braces makes related keys hash together.",
     key: "Design key names with the cluster in mind."}
  ]
});

lesson({
  id: "cache-locks", title: "Distributed locks with Redis",
  intro: "Only one of 10 instances should run the nightly stock reconciliation. A Redis lock looks simple, but pauses and expiry make it subtle. Here's how to do it safely.",
  w: 1240, h: 460,
  nodes: {
    a: {x: 140, y: 120, w: 210, t: "Instance A", s: "wants the job"},
    b: {x: 140, y: 340, w: 210, t: "Instance B", s: "wants the job"},
    redis: {x: 560, y: 230, w: 230, t: "Redis", s: "lock:reconcile"},
    store: {x: 980, y: 230, w: 230, t: "Stock table", s: "checks fencing token"}
  },
  edges: [["a","redis"],["b","redis"],["a","store"],["b","store"]],
  code: {
    acquire: {f: "Acquire", l: "text", c: `SET lock:reconcile <random-uuid> NX PX 30000
NX: only if it doesn't exist   PX: expire after 30 s (if the owner dies)
Reply OK -> you hold it.  Reply nil -> someone else does.`},
    release: {f: "Release safely", l: "lua", c: `-- Only delete it if it's still YOURS
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
else
  return 0
end
-- A plain DEL could delete a lock that expired and was taken by someone else`},
    pause: {f: "The pause problem", l: "text", c: `A holds the lock (30 s TTL)
A pauses: long GC, VM freeze, network stall... 35 s
Lock expires; B acquires it and starts working
A wakes up, still believes it holds the lock -> two writers`},
    fence: {f: "Fencing tokens", l: "text", c: `Each acquisition gets a number that only goes up:  INCR lock:reconcile:token
A got token 33, B got token 34
Writes carry the token; the store rejects any token lower than the last seen:
  UPDATE ... WHERE id = ? AND last_token < :token
A's late write with 33 is refused.`},
    renew: {f: "Long jobs", l: "text", c: `Renew the TTL periodically while working (Redisson's "watchdog")
Check you still hold the lock before each critical step
If correctness matters, rely on fencing or database constraints,
not only on the lock. Redlock across nodes doesn't remove the pause problem.`},
    alt: {f: "Alternatives", l: "text", c: `Scheduled jobs: ShedLock (lock row in your DB or Redis)
PostgreSQL advisory locks: pg_try_advisory_lock(42)
ZooKeeper / etcd: leases with session-based ownership
Often simplest: let the database enforce uniqueness`}
  },
  steps: [
    {path: ["a", "redis"], chip: "SET NX PX 30000", code: "acquire", hl: [0, 1, 2], k: "Acquire",
     t: "Acquire: set the key only if it's absent", b: "A sets the lock key with a random value it alone knows, only if the key doesn't exist, with a 30-second expiry so a crashed holder can't block forever. Redis answers OK.",
     set: {redis: {cls: "good", s: "held by A"}, store: {cls: "dim"}}},
    {path: ["b", "redis", "b"], chip: "nil", code: "acquire", hl: [2], k: "Contention",
     t: "Others are turned away", b: "B's identical command finds the key and gets nil. B skips the job or retries later.",
     set: {b: {cls: "dim", s: "skips"}}},
    {path: ["a", "redis"], chip: "compare + DEL", code: "release", hl: [0, 1, 2, 3, 4, 5, 6], k: "Release",
     t: "Release only your own lock", b: "A releases with a small Lua script that deletes the key only if it still holds A's value. Atomic compare-and-delete prevents A from removing a lock that someone else now owns.",
     key: "Never release a lock with a plain DEL."},
    {path: ["a", "redis", "b", "redis"], chip: "A paused 35 s", code: "pause", hl: [0, 1, 2, 3], k: "The pause",
     t: "A pause outlives the TTL", b: "A stops for 35 seconds in a long GC pause. Its lock expires, B acquires it and starts. A wakes, unaware, and continues. Two instances now write at once.",
     set: {a: {cls: "bad", s: "thinks it holds the lock"}, b: {cls: "", s: "holds the lock"}, redis: {cls: "", s: "held by B"}}},
    {path: ["a", "store", "b", "store"], chip: "token 33 < 34", code: "fence", hl: [0, 1, 2, 3, 4, 5], k: "Fencing",
     t: "Fencing tokens make the resource refuse stale holders", b: "Each lock acquisition gets an increasing token, and writes carry it. The stock table rejects writes with a token older than the newest it has seen, so A's late write fails.",
     key: "A lock gives efficiency; fencing gives correctness.", set: {store: {cls: "good"}, a: {cls: "bad", s: "write rejected"}}},
    {path: ["b", "redis"], chip: "renew TTL", code: "renew", hl: [0, 1, 2, 3], k: "Long jobs",
     t: "Renew while working, and verify", b: "For long work, extend the TTL periodically and re-check ownership before critical steps. When correctness truly matters, let the data store enforce it.",
     set: {a: {cls: "dim"}}},
    {path: ["a", "store"], chip: "ShedLock", code: "alt", hl: [0, 1, 2, 3], k: "Alternatives",
     t: "Consider simpler tools", b: "ShedLock handles the common case of scheduled jobs; database advisory locks and unique constraints often remove the need for Redis locks entirely.",
     set: {a: {cls: ""}, b: {cls: ""}}}
  ]
});

lesson({
  id: "cache-ratelimit", title: "Rate limiting with Redis: token bucket, sliding window",
  intro: "Each API key may make 100 requests per minute, enforced across 20 gateway pods. Compare a fixed window, a sliding window and a token bucket, all stored in Redis.",
  w: 1240, h: 460,
  nodes: {
    client: {x: 130, y: 230, w: 190, t: "API client", s: "key k-18"},
    gw: {x: 440, y: 230, w: 200, t: "Gateway pods", s: "×20, shared state"},
    fixed: {x: 860, y: 90, w: 280, t: "Fixed window", s: "INCR per minute"},
    slide: {x: 860, y: 230, w: 280, t: "Sliding window", s: "sorted set of times"},
    bucket: {x: 860, y: 370, w: 280, t: "Token bucket", s: "refill rate + burst"}
  },
  edges: [["client","gw"],["gw","fixed"],["gw","slide"],["gw","bucket"]],
  code: {
    fixed: {f: "Fixed window", l: "text", c: `key = rl:k-18:202612201015          (current minute)
n = INCR key ; if n == 1: EXPIRE key 60
if n > 100 -> 429 Too Many Requests
Simple and cheap: one counter per minute.`},
    edge: {f: "The boundary problem", l: "text", c: `100 requests at 10:15:59, 100 more at 10:16:00
-> 200 requests in 2 seconds, both windows "within limit"`},
    slide: {f: "Sliding window log (sorted set)", l: "lua", c: `local now = tonumber(ARGV[1])
redis.call("ZREMRANGEBYSCORE", KEYS[1], 0, now - 60000)  -- drop entries older than 60 s
if redis.call("ZCARD", KEYS[1]) >= 100 then return 0 end
redis.call("ZADD", KEYS[1], now, ARGV[2])                 -- ARGV[2]: unique request id
redis.call("PEXPIRE", KEYS[1], 60000)
return 1
-- exact, but stores one entry per request`},
    bucket: {f: "Token bucket", l: "text", c: `Bucket holds up to 20 tokens (burst), refills at 100/60 per second.
Each request takes 1 token; empty bucket -> 429.
Stored as {tokens, lastRefill}; refill computed lazily on each call
inside one Lua script so it's atomic across all pods.`},
    headers: {f: "Tell the client", l: "http", c: `HTTP/1.1 429 Too Many Requests
Retry-After: 12
RateLimit-Limit: 100
RateLimit-Remaining: 0`},
    choose: {f: "Choosing", l: "text", c: `Fixed window     cheapest; allows bursts at window edges
Sliding log      exact; memory per request
Sliding counter  approximate: weight previous + current window counters
Token bucket     smooth rate with controlled bursts (most API gateways)`}
  },
  steps: [
    {path: ["client", "gw"], chip: "20 pods", code: "fixed", hl: [3], k: "Shared state",
     t: "The limit must be shared across pods", b: "Requests from one key land on any of 20 gateway pods. Counting in each pod's memory would allow 20 times the limit, so the count lives in Redis.",
     set: {fixed: {cls: "dim"}, slide: {cls: "dim"}, bucket: {cls: "dim"}}},
    {path: ["gw", "fixed"], chip: "INCR rl:k-18:1015", code: "fixed", hl: [0, 1, 2, 3], k: "Fixed window",
     t: "Fixed window: one counter per minute", b: "Increment a key named after the current minute; over 100 means reject. One command, tiny memory.",
     set: {fixed: {cls: "good"}}},
    {path: ["gw", "fixed"], chip: "200 in 2 s", code: "edge", hl: [0, 1], k: "Boundary",
     t: "But bursts slip through at window edges", b: "A client can send 100 at the end of one minute and 100 at the start of the next: double the intended rate in two seconds.",
     set: {fixed: {cls: "bad", s: "edge bursts"}}},
    {path: ["gw", "slide"], chip: "ZREMRANGEBYSCORE", code: "slide", hl: [0, 1, 2, 3, 4, 5, 6], k: "Sliding window",
     t: "Sliding window: count the last 60 seconds exactly", b: "Store each request's timestamp in a sorted set, remove ones older than 60 seconds, and count what's left. A Lua script makes it atomic. Exact, but memory grows with traffic.",
     set: {slide: {cls: "good"}, fixed: {cls: "dim", s: "INCR per minute"}}},
    {path: ["gw", "bucket"], chip: "take 1 token", code: "bucket", hl: [0, 1, 2, 3], k: "Token bucket",
     t: "Token bucket: steady rate with a controlled burst", b: "Tokens refill continuously at the allowed rate up to a burst capacity. Each request spends one. Two numbers per key, smooth behaviour, and the model most gateways use.",
     key: "Token bucket: average rate plus burst size, in two numbers.", set: {bucket: {cls: "good"}, slide: {cls: ""}}},
    {path: ["gw", "client"], chip: "429 + Retry-After", back: true, code: "headers", hl: [0, 1, 2, 3], k: "Respond",
     t: "Tell clients when to come back", b: "Reject with 429 and a Retry-After header, and expose limits in headers so well-behaved clients slow down on their own.",
     set: {client: {cls: "bad", s: "throttled"}}},
    {path: ["gw", "fixed", "gw", "slide", "gw", "bucket"], chip: "choose", code: "choose", hl: [0, 1, 2, 3], k: "Choose",
     t: "Pick by precision and cost", b: "Fixed windows are cheapest, sliding logs are exact, sliding counters approximate cheaply, and token buckets give the smoothest API experience.",
     set: {client: {cls: ""}, fixed: {cls: ""}, slide: {cls: ""}, bucket: {cls: ""}}}
  ]
});

lesson({
  id: "cache-cdn", title: "CDN caching and Cache-Control headers",
  intro: "The headers your API returns decide what browsers and CDNs may store, for how long, and for whom. Follow three responses: a static bundle, a public catalogue, and a user's own orders.",
  w: 1240, h: 460,
  nodes: {
    user: {x: 130, y: 230, w: 190, t: "Browser", s: "Delhi"},
    edge: {x: 470, y: 230, w: 220, t: "CDN edge", s: "Mumbai PoP"},
    origin: {x: 860, y: 230, w: 220, t: "Origin", s: "your API + assets"},
    purge: {x: 860, y: 400, w: 220, t: "Purge API", s: "invalidate paths"}
  },
  edges: [["user","edge"],["edge","origin"],["purge","edge"]],
  code: {
    stat: {f: "Static assets", l: "http", c: `GET /assets/app.3f9a1c.js
Cache-Control: public, max-age=31536000, immutable
-- the filename contains a content hash: a new build = a new URL,
-- so the old file can be cached for a year`},
    pub: {f: "Public API data", l: "http", c: `GET /api/catalog
Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=60
-- browsers: 60 s; CDN (s-maxage): 5 min;
-- after that, serve stale for up to 60 s while refetching in the background`},
    priv: {f: "Private data", l: "http", c: `GET /api/me/orders
Cache-Control: private, no-store
-- private: only the user's browser may cache; no-store: nobody may
-- A CDN caching this would show one user's orders to another!`},
    vary: {f: "Variants and revalidation", l: "http", c: `Vary: Accept-Encoding, Accept-Language
  -> separate cached copies per encoding and language
ETag: "cat-v42"
  -> after expiry: If-None-Match -> 304 Not Modified (no body re-sent)
no-cache = may store, but MUST revalidate before every use`},
    purge: {f: "Invalidation", l: "text", c: `Prices changed and you can't wait 5 minutes:
purge /api/catalog (or a surrogate key / cache tag) through the CDN API.
Versioned URLs for assets avoid purges entirely.`},
    spring: {f: "In Spring", l: "java", c: `return ResponseEntity.ok()
    .cacheControl(CacheControl.maxAge(Duration.ofSeconds(60)).cachePublic()
        .sMaxAge(Duration.ofMinutes(5)).staleWhileRevalidate(Duration.ofSeconds(60)))
    .eTag("\\"cat-v" + version + "\\"")
    .body(catalog);`}
  },
  steps: [
    {path: ["user", "edge", "origin"], chip: "app.3f9a1c.js", code: "stat", hl: [0, 1, 2, 3], k: "Static",
     t: "Hashed static files: cache for a year", b: "Build tools put a content hash in asset filenames. A new deploy produces new URLs, so each file can be marked immutable and cached for a year by browsers and the CDN.",
     key: "Version the URL, then cache forever.", set: {purge: {cls: "dim"}, edge: {cls: "good", s: "cached 1 year"}}},
    {path: ["user", "edge"], chip: "/api/catalog", code: "pub", hl: [0, 1, 2, 3], k: "Public",
     t: "Public data: short browser TTL, longer CDN TTL", b: "s-maxage applies only to shared caches like the CDN, so the edge keeps the catalogue for 5 minutes while browsers revalidate sooner. stale-while-revalidate hides refetch latency.",
     set: {edge: {cls: "good", s: "s-maxage 300"}}},
    {path: ["edge", "origin", "edge"], chip: "If-None-Match", code: "vary", hl: [3, 4, 5], k: "Revalidate",
     t: "Expired doesn't mean re-download", b: "When the copy expires, the CDN asks the origin with the ETag. If nothing changed, a tiny 304 response renews it. Vary keeps separate copies per language or encoding."},
    {path: ["user", "edge", "origin"], chip: "/api/me/orders", code: "priv", hl: [0, 1, 2, 3], k: "Private",
     t: "Personal data must never be shared-cached", b: "Responses for a signed-in user get private, no-store. If a CDN cached them, the next visitor could see someone else's orders.",
     key: "Personalised responses: Cache-Control: private or no-store.", set: {edge: {cls: "bad", s: "must NOT cache"}}},
    {path: ["purge", "edge"], chip: "purge /api/catalog", code: "purge", hl: [0, 1, 2], k: "Purge",
     t: "Purge when you can't wait for expiry", b: "After an urgent price change, purge the path or a cache tag through the CDN's API, and every edge refetches.",
     set: {purge: {cls: "good"}, edge: {cls: "", s: "refetching"}}},
    {path: ["origin"], chip: "CacheControl", code: "spring", hl: [0, 1, 2, 3, 4], k: "Spring",
     t: "Set headers deliberately in code", b: "Spring's CacheControl builder sets these headers per endpoint. Treat them as part of the API design.",
     set: {purge: {cls: ""}}}
  ]
});
