// Animated lessons, modules 13 to 17.

lesson({
  id: "obs-tracing", title: "How a distributed trace is built",
  intro: "A checkout request touches four services and takes 620 ms. A distributed trace shows exactly where that time went.",
  w: 1280, h: 480,
  nodes: {
    client: {x: 90, y: 240, w: 140, t: "Client", s: "POST /checkout"},
    gw: {x: 290, y: 240, w: 170, t: "API gateway", s: "starts the trace"},
    orders: {x: 520, y: 240, w: 170, t: "Order service", s: "span: checkout"},
    pay: {x: 760, y: 120, w: 180, t: "Payment service", s: "span: charge"},
    inv: {x: 760, y: 360, w: 180, t: "Inventory service", s: "span: reserve"},
    coll: {x: 1010, y: 240, w: 190, t: "OTel Collector", s: "batches spans"},
    ui: {x: 1170, y: 400, w: 170, t: "Tempo / Jaeger", s: "trace view"}
  },
  edges: [["client","gw"],["gw","orders"],["orders","pay"],["orders","inv"],["pay","coll"],["inv","coll"],["orders","coll"],["coll","ui"]],
  code: {
    tp: {f: "W3C traceparent header", l: "text", c: `traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
              ^  ^ trace ID (same everywhere)     ^ parent span ID  ^ sampled
// Every hop forwards the trace ID and names itself as the parent`},
    deps: {f: "pom.xml (Spring Boot 3)", l: "xml", c: `<dependency>
  <groupId>io.micrometer</groupId>
  <artifactId>micrometer-tracing-bridge-otel</artifactId>
</dependency>
<dependency>
  <groupId>io.opentelemetry</groupId>
  <artifactId>opentelemetry-exporter-otlp</artifactId>
</dependency>`},
    cfg: {f: "application.yml", l: "yaml", c: `management:
  tracing:
    sampling:
      probability: 0.1        # keep 10% of traces in production
  otlp:
    tracing:
      endpoint: http://otel-collector:4318/v1/traces
logging:
  pattern:
    level: "%5p [\${spring.application.name},%X{traceId},%X{spanId}]"`},
    span: {f: "A span", l: "text", c: `traceId   4bf92f35...
spanId    a3ce929d...
parentId  00f067aa...        (the order service's span)
name      POST /payments/charge
duration  480 ms
attributes  http.status_code=200, peer.service=stripe`},
    view: {f: "The trace view (waterfall)", l: "text", c: `checkout (gateway)      |=============================| 620 ms
  checkout (orders)      |============================|  600 ms
    reserve (inventory)   |===|                          60 ms
    charge (payment)          |=======================|  480 ms  <- here
      provider call            |=====================|   450 ms`}
  },
  steps: [
    {path: ["client", "gw"], chip: "POST /checkout", code: "tp", hl: [0, 1], k: "Start the trace",
     t: "The first service starts a trace", b: "The gateway sees no incoming trace header, so it creates a trace ID and a root span. The trace ID identifies this one request everywhere it goes.",
     key: "One trace = one request across all services; a span = one unit of work."},
    {path: ["gw", "orders"], chip: "traceparent", code: "tp", hl: [0, 1, 2], k: "Propagate",
     t: "Context travels in a header", b: "When the gateway calls the order service, it adds a traceparent header with the trace ID and its own span ID. The order service starts a child span under it. Spring Boot's instrumented HTTP clients do this automatically.",
     key: "Propagation is the whole trick: break it once and the trace splits in two."},
    {path: ["orders", "inv"], chip: "child span", code: "deps", hl: [1, 2, 5, 6], k: "Inventory",
     t: "Each downstream call becomes a child span", b: "The order service reserves stock. The inventory service continues the same trace with its own span, which finishes in 60 ms."},
    {path: ["orders", "pay"], chip: "child span", code: "span", hl: [0, 2, 3, 4], k: "Payment",
     t: "The payment span is slow", b: "The charge call creates another child span. It takes 480 ms because the payment provider is slow today. Without tracing, all you'd see is a slow checkout.",
     set: {pay: {cls: "bad"}}},
    {path: ["pay", "coll"], chip: "export spans", code: "cfg", hl: [0, 1, 2, 3, 4, 5, 6], k: "Export",
     t: "Spans are exported in the background", b: "Each service sends finished spans to an OpenTelemetry Collector in batches, off the request path. Sampling keeps costs in check: here 10% of traces are recorded.",
     key: "Tracing should never slow down the request it measures."},
    {path: ["coll", "ui"], chip: "assemble trace", code: "view", hl: [0, 1, 2, 3, 4], k: "Assemble",
     t: "The backend assembles the waterfall", b: "Tempo or Jaeger groups spans by trace ID and arranges them by parent and time. The waterfall shows at a glance that 480 of the 620 ms went to the payment call.",
     set: {ui: {cls: "good"}}},
    {path: ["ui"], chip: "traceId in logs", code: "cfg", hl: [8, 9], k: "Connect the signals",
     t: "Link traces with logs and metrics", b: "Adding traceId and spanId to every log line lets you jump from a slow trace straight to that request's logs in every service. Metrics tell you something is slow; traces tell you where; logs tell you why.",
     key: "Metrics → traces → logs: zoom in from symptom to cause."}
  ]
});

lesson({
  id: "perf-pools", title: "Thread pools and connection pools as one system",
  intro: "Tomcat has 200 threads, HikariCP has 10 connections. One slow query is enough to make the whole service look down. Here's why.",
  w: 1260, h: 470,
  nodes: {
    users: {x: 95, y: 240, w: 150, t: "Clients", s: "300 concurrent"},
    queue: {x: 300, y: 240, w: 170, t: "Accept queue", s: "up to 100 waiting"},
    threads: {x: 530, y: 240, w: 190, t: "Tomcat threads", s: "200 max"},
    hikari: {x: 790, y: 240, w: 190, t: "HikariCP pool", s: "10 connections"},
    db: {x: 1080, y: 240, w: 190, t: "PostgreSQL", s: "query: 50 ms"},
    law: {x: 790, y: 90, w: 300, t: "Little's law", s: "L = λ × W"}
  },
  edges: [["users","queue"],["queue","threads"],["threads","hikari"],["hikari","db"]],
  code: {
    cfg: {f: "Spring Boot defaults", l: "properties", c: `server.tomcat.threads.max=200
server.tomcat.accept-count=100
spring.datasource.hikari.maximum-pool-size=10
spring.datasource.hikari.connection-timeout=30000   # ms`},
    law: {f: "Little's law", l: "text", c: `L = λ × W    (items in system = arrival rate × time in system)

Max DB throughput = connections / query time
  10 / 0.050 s = 200 queries per second`},
    slow: {f: "One query gets slow", l: "text", c: `query time 50 ms  -> 10 / 0.05 = 200 req/s
query time 500 ms -> 10 / 0.5  =  20 req/s   (10x less)
Arrivals still 200 req/s -> 180 req/s pile up behind the pool`},
    wait: {f: "What the threads are doing (thread dump)", l: "text", c: `"http-nio-8080-exec-57" WAITING
   at com.zaxxer.hikari.pool.HikariPool.getConnection
"http-nio-8080-exec-58" WAITING
   at com.zaxxer.hikari.pool.HikariPool.getConnection
... 190 threads waiting for 10 connections`},
    fix: {f: "Fixes, in order", l: "text", c: `1. Fix the slow query (index, plan, N+1)
2. Fail fast: connection-timeout=2000, query timeouts
3. Keep transactions short: no HTTP calls while holding a connection
4. Size the pool from measurements, not guesses
   (more connections can make PostgreSQL slower)
5. Bulkheads: separate pools for slow and fast work`}
  },
  steps: [
    {path: ["users", "queue", "threads"], chip: "request", code: "cfg", hl: [0, 1], k: "Threads",
     t: "Each request takes a thread", b: "Tomcat gives each request a thread from a pool of 200. If all are busy, new connections wait in an accept queue of 100; beyond that, they're refused.",
     set: {law: {cls: "dim"}}},
    {path: ["threads", "hikari", "db"], chip: "getConnection()", code: "cfg", hl: [2, 3], k: "Connections",
     t: "Each database call borrows a connection", b: "Only 10 database connections are shared by those 200 threads. Normally that's fine: each query holds a connection for about 50 ms, then returns it.",
     key: "Threads and connections are two pools in a chain; the smaller one sets the pace."},
    {path: ["law"], chip: "10 / 0.05 s", code: "law", hl: [0, 2, 3], k: "Capacity",
     t: "Little's law gives the ceiling", b: "With 10 connections and 50 ms per query, the database side can serve at most 200 queries per second. As long as traffic stays below that, requests barely wait.",
     key: "Capacity = concurrency ÷ latency.", set: {law: {cls: ""}}},
    {path: ["hikari", "db"], chip: "500 ms", code: "slow", hl: [0, 1, 2], k: "Slowdown",
     t: "One query slows to 500 ms", b: "A missing index or a lock makes a common query ten times slower. The same 10 connections can now serve only 20 requests per second, but 200 a second keep arriving.",
     set: {db: {cls: "bad", s: "query: 500 ms"}}},
    {path: ["threads", "hikari"], chip: "WAITING", code: "wait", hl: [0, 1, 4], k: "Pool exhausted",
     t: "Threads pile up waiting for connections", b: "Requests hold their threads while waiting up to 30 seconds for a connection. Within seconds, most of the 200 threads are blocked inside HikariPool.getConnection.",
     set: {hikari: {cls: "bad", s: "0 of 10 free"}, threads: {cls: "bad", s: "190 waiting"}}},
    {path: ["users", "queue"], chip: "timeouts", code: "wait", hl: [4], k: "Outage",
     t: "Now even fast endpoints fail", b: "With no free threads, requests that never touch the slow query, even health checks, wait in the accept queue and time out. One slow query has turned into a full outage.",
     key: "Shared pools let one slow dependency take down everything.", set: {queue: {cls: "bad", s: "full"}}},
    {path: ["hikari"], chip: "fix", code: "fix", hl: [0, 1, 2, 3, 5], k: "Fixes",
     t: "Fix the cause, then add guard rails", b: "Fix the query first. Then fail fast with short connection and query timeouts, keep transactions short, and isolate slow work in its own pool so it can't starve everything else.",
     set: {db: {cls: "good", s: "query: 50 ms"}, hikari: {cls: "", s: "10 connections"}, threads: {cls: "", s: "200 max"}, queue: {cls: "", s: "up to 100 waiting"}}}
  ]
});

lesson({
  id: "test-containers", title: "Integration tests with Testcontainers",
  intro: "Test your repository against a real PostgreSQL, started in Docker for the test and thrown away afterwards: no shared test database, no H2 differences.",
  w: 1240, h: 470,
  frames: [{x: 560, y: 40, w: 330, h: 180, label: "Docker"}],
  nodes: {
    test: {x: 110, y: 240, w: 180, t: "JUnit test", s: "OrderRepositoryIT"},
    tc: {x: 360, y: 130, w: 190, t: "Testcontainers", s: "@Container"},
    pg: {x: 725, y: 130, w: 210, t: "postgres:16", s: "random port"},
    ctx: {x: 360, y: 350, w: 190, t: "Spring context", s: "@ServiceConnection"},
    fly: {x: 725, y: 350, w: 190, t: "Flyway", s: "runs migrations"},
    repo: {x: 1060, y: 240, w: 210, t: "OrderRepository", s: "real SQL"}
  },
  edges: [["test","tc"],["tc","pg"],["test","ctx"],["ctx","fly"],["fly","pg"],["ctx","repo"],["repo","pg"]],
  code: {
    test: {f: "OrderRepositoryIT.java", l: "java", c: `@SpringBootTest
@Testcontainers
class OrderRepositoryIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> db = new PostgreSQLContainer<>("postgres:16");

    @Autowired OrderRepository orders;

    @Test
    void findsOpenOrdersByCustomer() {
        orders.save(new Order("asha", OPEN));
        assertThat(orders.findOpenByCustomer("asha")).hasSize(1);
    }
}`},
    start: {f: "Test log", l: "text", c: `Creating container for image: postgres:16
Container postgres:16 is starting: 3f2c9a...
Container postgres:16 started in PT2.4S
// Waits until PostgreSQL logs that it accepts connections`},
    conn: {f: "What @ServiceConnection does (Spring Boot 3.1+)", l: "text", c: `spring.datasource.url      = jdbc:postgresql://localhost:54329/test
spring.datasource.username = test
spring.datasource.password = test
// Taken from the running container; no properties to write`},
    fly: {f: "src/main/resources/db/migration", l: "text", c: `V1__create_orders.sql
V2__add_status_index.sql
// The same migrations as production run on the fresh database`},
    sql: {f: "What the test really runs", l: "sql", c: `insert into orders (customer, status) values ('asha', 'OPEN');
select * from orders where customer = 'asha' and status = 'OPEN';
-- PostgreSQL itself checks your SQL, types and constraints`},
    clean: {f: "After the tests", l: "text", c: `static container -> shared by all tests in the class, stopped after
Ryuk (a helper container) removes everything, even if the JVM crashes
Tip: one shared container per test run keeps suites fast`}
  },
  steps: [
    {path: ["test"], chip: "@Testcontainers", code: "test", hl: [0, 1, 4, 5, 6], k: "The test",
     t: "A test declares the database it needs", b: "The test class asks for a PostgreSQL 16 container. Because the field is static, one container is shared by every test method in the class.",
     key: "Test against the same database engine you run in production.", set: {pg: {cls: "dim"}, fly: {cls: "dim"}, repo: {cls: "dim"}}},
    {path: ["test", "tc", "pg"], chip: "docker run postgres:16", code: "start", hl: [0, 1, 2, 3], k: "Start container",
     t: "Testcontainers starts PostgreSQL in Docker", b: "Before the Spring context loads, Testcontainers asks Docker to start postgres:16 on a random free port, then waits until the database is actually ready to accept connections.",
     set: {pg: {cls: "good"}}},
    {path: ["test", "ctx"], chip: "datasource url", code: "conn", hl: [0, 1, 2, 3], k: "Wire Spring",
     t: "Spring connects to the container automatically", b: "@ServiceConnection reads the container's host, port and credentials and configures the DataSource. No test-specific properties files, and parallel builds can't collide on ports."},
    {path: ["ctx", "fly", "pg"], chip: "V1, V2", code: "fly", hl: [0, 1, 2], k: "Migrate",
     t: "The real migrations build the schema", b: "Flyway applies the same migration scripts that production uses. If a migration is broken, the test fails here instead of in a deploy.",
     set: {fly: {cls: ""}}},
    {path: ["test", "ctx", "repo", "pg"], chip: "save + query", code: "sql", hl: [0, 1, 2], k: "Run the test",
     t: "The test runs real SQL", b: "The repository's queries run against real PostgreSQL, so a typo in a native query, a wrong type or a missing index on a unique constraint shows up now. An in-memory H2 database would hide many of these differences.",
     key: "Mocks test your logic; Testcontainers tests your integration.", set: {repo: {cls: "good"}}},
    {path: ["pg"], chip: "cleanup", code: "clean", hl: [0, 1, 2], k: "Clean up",
     t: "Everything is thrown away", b: "When the tests finish, the container is stopped and removed. A small helper container called Ryuk makes sure of it even if the test JVM crashes. Each run starts from a clean database.",
     set: {pg: {cls: "dim", s: "removed"}}}
  ]
});

lesson({
  id: "dsa-binary", title: "Binary search, step by step",
  intro: "Find 56 in a sorted array of nine numbers. Each comparison throws away half of what's left, so it takes 3 steps instead of 8.",
  w: 1200, h: 420, chipLift: 56,
  notes: [{x: 600, y: 380, t: "lo and hi mark the range still possible; mid is the element being compared"}],
  nodes: {
    c0: {x: 130, y: 220, w: 100, h: 80, t: "3", s: "i = 0"},
    c1: {x: 247, y: 220, w: 100, h: 80, t: "8", s: "i = 1"},
    c2: {x: 364, y: 220, w: 100, h: 80, t: "12", s: "i = 2"},
    c3: {x: 481, y: 220, w: 100, h: 80, t: "17", s: "i = 3"},
    c4: {x: 598, y: 220, w: 100, h: 80, t: "23", s: "i = 4"},
    c5: {x: 715, y: 220, w: 100, h: 80, t: "31", s: "i = 5"},
    c6: {x: 832, y: 220, w: 100, h: 80, t: "42", s: "i = 6"},
    c7: {x: 949, y: 220, w: 100, h: 80, t: "56", s: "i = 7"},
    c8: {x: 1066, y: 220, w: 100, h: 80, t: "70", s: "i = 8"},
    tgt: {x: 130, y: 70, w: 160, h: 56, t: "target = 56", s: ""}
  },
  edges: [],
  code: {
    bs: {f: "BinarySearch.java", l: "java", c: `int search(int[] a, int target) {
    int lo = 0, hi = a.length - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;      // not (lo + hi) / 2: avoids overflow
        if (a[mid] == target) return mid;
        if (a[mid] < target) lo = mid + 1; // discard the left half
        else hi = mid - 1;                 // discard the right half
    }
    return -1;                             // not found
}`},
    answer: {f: "Binary search on the answer", l: "java", c: `// "Minimum ship capacity to deliver all packages in D days"
int lo = max(weights), hi = sum(weights);
while (lo < hi) {
    int mid = lo + (hi - lo) / 2;
    if (canShip(weights, D, mid)) hi = mid;   // feasible: try smaller
    else lo = mid + 1;                        // not feasible: go bigger
}
return lo;
// Works whenever feasibility is monotonic: false, false, true, true`}
  },
  steps: [
    {path: ["c0"], chip: "lo = 0, hi = 8", code: "bs", hl: [1], k: "Set up",
     t: "Start with the whole array", b: "The array is sorted. lo and hi mark the range where 56 could still be: at first, everything from index 0 to 8.",
     key: "Binary search needs sorted data, or any monotonic yes/no condition.",
     set: {c0: {s: "lo"}, c8: {s: "hi"}}},
    {path: ["c0", "c4"], chip: "mid = 4 → 23", code: "bs", hl: [2, 3, 4], k: "Step 1",
     t: "Compare with the middle", b: "mid = 0 + (8 - 0) / 2 = 4. a[4] is 23, which is not 56."},
    {path: ["c4", "c5"], chip: "23 < 56 → lo = 5", code: "bs", hl: [5], k: "Discard left",
     t: "23 is too small: drop the left half", b: "Because the array is sorted, 56 can't be at index 4 or anywhere left of it. Five elements are eliminated with one comparison.",
     set: {c0: {cls: "dim", s: "i = 0"}, c1: {cls: "dim"}, c2: {cls: "dim"}, c3: {cls: "dim"}, c4: {cls: "dim"}, c5: {s: "lo"}}},
    {path: ["c5", "c6"], chip: "mid = 6 → 42", code: "bs", hl: [3, 4], k: "Step 2",
     t: "Compare with the new middle", b: "mid = 5 + (8 - 5) / 2 = 6. a[6] is 42, still smaller than 56."},
    {path: ["c6", "c7"], chip: "42 < 56 → lo = 7", code: "bs", hl: [5], k: "Discard left",
     t: "Drop the left half again", b: "Indexes 5 and 6 are eliminated. Only 7 and 8 remain.",
     set: {c5: {cls: "dim", s: "i = 5"}, c6: {cls: "dim"}, c7: {s: "lo"}}},
    {path: ["c7"], chip: "mid = 7 → 56", code: "bs", hl: [3, 4], k: "Step 3",
     t: "Found it on the third comparison", b: "mid = 7 + (8 - 7) / 2 = 7. a[7] is 56: return 7. A linear scan would have needed 8 comparisons; binary search needed 3.",
     key: "O(log n): a million elements take about 20 comparisons.", set: {c7: {cls: "good", s: "found"}}},
    {path: ["tgt"], chip: "on the answer", code: "answer", hl: [1, 2, 3, 4, 5, 8], k: "The real pattern",
     t: "Interviews use it on the answer", b: "The same loop finds the smallest value for which a yes/no check becomes true: minimum ship capacity, minimum eating speed, smallest maximum sum. If a guess works, every bigger guess works too, so you can binary search the guesses.",
     key: "Look for \"minimum X such that…\" with a monotonic check."}
  ]
});

lesson({
  id: "lead-designdoc", title: "From idea to shipped: the design document process",
  intro: "An SDE3 is judged on how a large change gets decided and delivered, not only on the code. Here's the path, with an illustrative example: moving incentive calculation to Kafka events.",
  w: 1280, h: 470,
  nodes: {
    problem: {x: 110, y: 130, w: 170, t: "Problem", s: "with evidence"},
    draft: {x: 330, y: 130, w: 170, t: "Design doc", s: "goals, non-goals"},
    options: {x: 560, y: 130, w: 190, t: "Options", s: "2 to 3, trade-offs"},
    review: {x: 800, y: 130, w: 180, t: "Design review", s: "feedback, risks"},
    adr: {x: 1050, y: 130, w: 190, t: "Decision", s: "recorded as an ADR"},
    plan: {x: 1050, y: 340, w: 190, t: "Milestones", s: "each one shippable"},
    rollout: {x: 760, y: 340, w: 200, t: "Rollout", s: "flags, metrics"},
    retro: {x: 480, y: 340, w: 190, t: "Results and retro", s: "did it work?"}
  },
  edges: [["problem","draft"],["draft","options"],["options","review"],["review","adr"],["adr","plan"],["plan","rollout"],["rollout","retro"],["review","draft"]],
  code: {
    problem: {f: "Problem statement", l: "markdown", c: `## Problem
Monthly incentive sheets take 6 hours to generate and time out
twice a month. They block the attendance database while running.

## Evidence
- 2 failed runs in the last 3 months (incident links)
- p99 attendance API latency triples during the run`},
    doc: {f: "Design doc outline", l: "markdown", c: `1. Context and problem
2. Goals        - sheets ready within 15 minutes of month end
3. Non-goals    - changing incentive rules
4. Options considered
5. Proposed design
6. Risks and open questions
7. Rollout and rollback plan`},
    options: {f: "Options considered", l: "markdown", c: `| Option                          | Effort | Risk   | Fixes root cause |
| A. Bigger database, same job    | Low    | Low    | No               |
| B. Batch job on a read replica  | Medium | Low    | Partly           |
| C. Incremental totals via Kafka | High   | Medium | Yes              |`},
    review: {f: "Running the review", l: "text", c: `Send the doc 2 days ahead; reviewers comment inline.
In the meeting: open questions only, not a read-through.
Invite whoever will run it, secure it, and depend on it.
Disagree and commit: decide, record dissent, move on.`},
    adr: {f: "ADR-014: Incremental incentive totals", l: "markdown", c: `Status: Accepted
Context: monthly batch blocks the attendance DB (see design doc)
Decision: compute running totals from attendance events in Kafka
Consequences: + sheets in minutes, no month-end load spike
              - new consumer to operate; replay needed for fixes`},
    plan: {f: "Milestones", l: "markdown", c: `M1  Publish attendance events (outbox)          2 weeks
M2  Consumer computes totals, shadow mode       3 weeks
M3  Compare with batch output for one month     4 weeks
M4  Switch sheets to new totals behind a flag   1 week
M5  Remove the batch job                        1 week`},
    rollout: {f: "Rollout and success metrics", l: "text", c: `Flag: incentives.source = batch | events (per region)
Shadow mode: both run, differences alerted
Success: sheets < 15 min, zero mismatches for a full month
Rollback: flip the flag back to batch`},
    retro: {f: "Retro questions", l: "text", c: `Did we hit the goals? Show the numbers.
What did we underestimate, and why?
What would we decide differently with what we know now?
What should other teams reuse?`}
  },
  steps: [
    {path: ["problem"], chip: "6-hour batch", code: "problem", hl: [0, 1, 2, 4, 5, 6], k: "Problem",
     t: "Start from a problem with evidence", b: "A good proposal starts with a measurable pain, not a technology. Incidents, latency graphs and cost numbers turn \"we should use Kafka\" into a problem others agree is worth solving.",
     key: "Lead with the problem; the solution comes later."},
    {path: ["problem", "draft"], chip: "goals, non-goals", code: "doc", hl: [1, 2, 3], k: "Design doc",
     t: "Write the design document", b: "Goals make success measurable. Non-goals stop the scope from growing. Writing forces clear thinking and lets people review asynchronously, across time zones."},
    {path: ["draft", "options"], chip: "A, B, C", code: "options", hl: [0, 1, 2, 3], k: "Options",
     t: "Compare real alternatives", b: "Show two or three options with honest trade-offs, including the cheap one. Reviewers trust a recommendation more when they can see what was rejected and why.",
     key: "A design doc with one option is a decision looking for approval."},
    {path: ["options", "review"], chip: "review", code: "review", hl: [0, 1, 2, 3], k: "Design review",
     t: "Review with the right people", b: "Include those who will operate, secure and depend on the system. Use the meeting for open questions and risks. Feedback often sends the doc back for a revision, and that loop is healthy.",
     set: {draft: {cls: "past"}}},
    {path: ["review", "draft", "options", "review"], chip: "revise", code: "review", hl: [3], k: "Iterate",
     t: "Revise, then decide", b: "Address comments in the doc, not in side chats, so the reasoning stays in one place. When views still differ, the owner decides and records the dissent."},
    {path: ["review", "adr"], chip: "ADR-014", code: "adr", hl: [0, 1, 2, 3, 4], k: "Decision",
     t: "Record the decision", b: "An architecture decision record captures the context, the decision and its consequences in a few lines. A year later, it answers \"why is it built like this?\"",
     key: "Decisions without a record get relitigated.", set: {adr: {cls: "good"}}},
    {path: ["adr", "plan"], chip: "M1 … M5", code: "plan", hl: [0, 1, 2, 3, 4], k: "Milestones",
     t: "Split the work into shippable milestones", b: "Each milestone delivers something that works on its own and can be checked. Shadow mode, running old and new side by side, is how risky backend changes get proven safely."},
    {path: ["plan", "rollout"], chip: "flag per region", code: "rollout", hl: [0, 1, 2, 3], k: "Rollout",
     t: "Roll out gradually, with a way back", b: "A feature flag moves one region at a time from the batch to the event-driven totals. Success is defined by numbers decided up front, and rolling back is a flag flip.",
     set: {rollout: {cls: "good"}}},
    {path: ["rollout", "retro"], chip: "15 min, 0 mismatches", back: true, code: "retro", hl: [0, 1, 2, 3], k: "Retro",
     t: "Close the loop", b: "Compare the results with the goals, write down what you'd change, and share what others can reuse. This story, told with real numbers, is also your strongest SDE3 behavioural interview answer.",
     key: "Scope, influence and measured results are what SDE3 interviews probe."}
  ]
});
