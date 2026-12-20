// Course catalog: every module and lesson.
// Lesson string format: optional "*" = strong animation candidate,
// optional "@id|" = fixed lesson id (used by animated lessons).
window.CATALOG = [
  { key: "java", title: "Core Java and the JVM",
    blurb: "What the JVM does under your code: memory, collections, concurrency and garbage collection.",
    core: [
      "*@java-run|How Java code runs: bytecode, class loading, the JIT compiler",
      "*@java-memory|JVM memory: stack, heap and metaspace",
      "*@java-hashmap|How HashMap stores and finds a key",
      "@java-collections|Collections internals: ArrayList, LinkedHashMap, TreeMap",
      "@java-equals|equals and hashCode contract, immutability, records",
      "@java-exceptions|Exceptions: checked vs unchecked, try-with-resources",
      "@java-generics|Generics, type erasure and wildcards",
      "*@java-streams|How a stream pipeline processes elements",
      "@java-optional|Optional and functional interfaces",
      "@java-modern|Java 17 to 21 features: records, sealed classes, pattern matching"
    ],
    depth: [
      "*@java-gc|Garbage collection: G1 regions, ZGC, reading GC logs",
      "*@java-jmm|Threads and the Java Memory Model: visibility, happens-before",
      "@java-locks|synchronized, ReentrantLock, ReadWriteLock, StampedLock",
      "*@java-pools|Thread pools and ExecutorService: queues, rejection, sizing",
      "@java-cf|CompletableFuture and async composition",
      "*@java-vthreads|Virtual threads vs platform threads",
      "*@java-chm|ConcurrentHashMap internals, atomics and CAS",
      "@java-deadlock|Deadlocks and reading a thread dump",
      "@java-leaks|Memory leaks, heap dumps and OutOfMemoryError types",
      "@java-classloaders|Class loaders and reflection"
    ] },
  { key: "spring", title: "Spring Boot internals",
    blurb: "What Spring does at startup and on every request, so the \"magic\" stops being magic.",
    core: [
      "*@spring-startup|What happens when a Spring Boot app starts",
      "*@spring-di|Inversion of control and dependency injection",
      "*@spring-lifecycle|Bean lifecycle: creation, injection, @PostConstruct, destruction",
      "@spring-scopes|Bean scopes: singleton, prototype, request, session",
      "@spring-autoconfig|Auto-configuration, starters and @Conditional",
      "@spring-config|Configuration: profiles, @ConfigurationProperties, environment variables",
      "*@rest-flow|How a REST request travels through Spring Boot",
      "@spring-validation|Validation with Bean Validation",
      "*@spring-errors|Exception handling with @RestControllerAdvice and ProblemDetail",
      "@spring-actuator|Spring Boot Actuator: health, metrics, info"
    ],
    depth: [
      "*@spring-aop|Proxies and AOP: how @Transactional, @Cacheable and @Async work",
      "*@spring-selfcall|The self-invocation trap with @Transactional",
      "@spring-circular|Circular dependencies and how to break them",
      "@spring-starter|Writing your own starter and auto-configuration",
      "@spring-webflux|WebFlux and reactive streams vs MVC with virtual threads",
      "@spring-startup-perf|Startup time and memory: lazy init, native images, CDS",
      "@spring-shutdown|Graceful shutdown in Kubernetes"
    ] },
  { key: "web", title: "APIs and the web",
    blurb: "Everything a request touches between the user's device and your service.",
    core: [
      "*@web-url|What happens when you type a URL",
      "@web-http|HTTP essentials: methods, status codes, headers, idempotency",
      "*@web-versions|HTTP/1.1 vs HTTP/2 vs HTTP/3",
      "@web-rest|REST API design: resources, versioning, pagination",
      "@web-openapi|Error responses, ProblemDetail and OpenAPI",
      "*@web-cors|CORS and the preflight request",
      "@web-clients|Calling other services: RestClient, WebClient, Feign, timeouts"
    ],
    depth: [
      "*@web-grpc|gRPC and Protocol Buffers vs REST",
      "@web-graphql|GraphQL: strengths, the N+1 problem, when not to use it",
      "*@web-realtime|Polling vs long polling vs SSE vs WebSockets",
      "*@web-idempotency|Idempotency keys for safe retries",
      "@web-compat|API backward compatibility and deprecation",
      "@web-webhooks|Webhooks: delivery, retries, signing",
      "*@web-gateway|API gateway responsibilities"
    ] },
  { key: "db", title: "Databases, SQL and JPA",
    blurb: "Indexes, transactions, JPA and scaling data, where most incidents and design questions end.",
    core: [
      "@db-sql|SQL fluency: joins, window functions, CTEs",
      "@db-schema|Schema design, normalisation and denormalisation",
      "*@db-btree|How a B-tree index finds a row",
      "*@db-explain|Reading EXPLAIN ANALYZE output",
      "*@db-acid|Transactions and ACID",
      "*@db-isolation|Isolation levels and their anomalies",
      "@db-jpa|JPA and Hibernate basics: entities, relationships, fetch types",
      "*@db-nplus1|The N+1 query problem and how to fix it",
      "*@db-dirty|Hibernate persistence context and dirty checking",
      "@db-propagation|@Transactional propagation and rollback rules",
      "*@db-hikari|Connection pooling with HikariCP",
      "@db-migrations|Database migrations with Flyway or Liquibase"
    ],
    depth: [
      "*@db-mvcc|MVCC in PostgreSQL",
      "*@db-locking|Optimistic vs pessimistic locking, deadlocks",
      "*@db-replication|Replication, replica lag and read-your-writes",
      "*@db-sharding|Sharding and partitioning",
      "*@db-nosql|NoSQL trade-offs: document, wide-column, key-value",
      "*@db-lsm|LSM trees vs B-trees",
      "@db-zerodowntime|Zero-downtime schema changes",
      "@db-search|Search with Elasticsearch",
      "@db-timeseries|Time-series and analytics stores"
    ] },
  { key: "cache", title: "Caching",
    blurb: "Where speed is won, and where subtle data bugs come from.",
    core: [
      "@cache-layers|Where caches live: browser, CDN, in-process, Redis",
      "*@cache-aside|Cache-aside: reads, writes and invalidation",
      "@cache-spring|Spring Cache: @Cacheable, @CacheEvict, keys and TTLs",
      "@cache-redis-types|Redis data structures and when to use each",
      "*@cache-eviction|Eviction policies: LRU, LFU, TTL"
    ],
    depth: [
      "*@cache-stampede|Cache stampede and how to prevent it",
      "*@cache-consistency|Keeping cache and database consistent",
      "@cache-hotkeys|Hot keys and big keys",
      "*@cache-redis-internals|Redis internals: event loop, persistence, cluster slots",
      "*@cache-locks|Distributed locks with Redis",
      "*@cache-ratelimit|Rate limiting with Redis: token bucket, sliding window",
      "@cache-cdn|CDN caching and Cache-Control headers"
    ] },
  { key: "msg", title: "Messaging and event-driven systems",
    blurb: "Kafka, Pub/Sub and the patterns that make asynchronous systems reliable.",
    core: [
      "@msg-why|Why queues: decoupling, buffering, async work",
      "@msg-compare|Queue vs pub/sub; Kafka vs RabbitMQ vs SQS vs Pub/Sub",
      "*@msg-kafka|How Kafka moves a message from producer to consumer",
      "*@msg-producer|Producers: partition keys, batching, acks",
      "*@msg-groups|Consumer groups and rebalancing",
      "@msg-spring|Spring Kafka: listeners, error handlers, retry topics",
      "*@msg-dlq|Dead letter queues and poison messages"
    ],
    depth: [
      "*@msg-delivery|Delivery guarantees: at-most-once, at-least-once, exactly-once",
      "*@msg-ordering|Message ordering and what breaks it",
      "*@msg-outbox|The transactional outbox pattern",
      "@msg-idempotent|Idempotent consumers and deduplication",
      "*@msg-lag|Consumer lag, backpressure and scaling consumers",
      "@msg-es|Event sourcing and CQRS",
      "@msg-schema|Schema evolution with Avro or Protobuf",
      "@msg-streams|Kafka Streams basics"
    ] },
  { key: "dist", title: "Distributed systems fundamentals",
    blurb: "The theory behind every \"what happens if this node dies?\" question.",
    core: [
      "@dist-scale|Scaling up vs scaling out",
      "*@dist-lb|Load balancing: L4 vs L7 and algorithms",
      "*@dist-stateless|Stateless services and where session state goes",
      "*@dist-cap|CAP and PACELC in plain terms",
      "@dist-consistency|Consistency models",
      "*@dist-retries|Timeouts, retries, backoff and jitter"
    ],
    depth: [
      "*@dist-hashring|Consistent hashing and virtual nodes",
      "*@dist-raft|Leader election with Raft",
      "*@dist-quorum|Quorums: N, R and W",
      "@dist-clocks|Clocks: Lamport and vector clocks",
      "*@dist-2pc|Two-phase commit vs sagas",
      "@dist-splitbrain|Split brain, fencing and failure detection",
      "*@dist-ids|Unique ID generation: UUIDv7 and Snowflake",
      "@dist-sketches|Bloom filters, HyperLogLog and count-min sketch"
    ] },
  { key: "micro", title: "Microservices patterns",
    blurb: "How services find each other, talk to each other and survive each other's failures.",
    core: [
      "@micro-arch|Monolith vs modular monolith vs microservices",
      "*@micro-discovery|Service discovery",
      "*@micro-bff|API gateway and backend-for-frontend",
      "@micro-sync|Synchronous vs asynchronous communication",
      "@micro-config|Configuration and secrets per environment",
      "*@micro-tracing|Distributed tracing basics"
    ],
    depth: [
      "*@micro-breaker|Circuit breaker: closed, open, half-open",
      "*@micro-bulkhead|Bulkheads, rate limiters and load shedding",
      "*@micro-cascade|Cascading failures",
      "*@micro-sagas|Sagas: choreography vs orchestration",
      "@micro-dbper|Database per service and data ownership",
      "@micro-ddd|Domain-driven design: bounded contexts and aggregates",
      "@micro-mesh|Service mesh: sidecars, mTLS, traffic splitting",
      "@micro-strangler|Strangler fig migration"
    ] },
  { key: "lld", title: "Low-level design and design patterns",
    blurb: "Classes that stay clean as requirements change, and the classic LLD interview problems.",
    core: [
      "@lld-solid|SOLID principles with before-and-after code",
      "@lld-composition|Composition over inheritance",
      "@lld-creational|Creational patterns: builder, factory, singleton",
      "*@lld-structural|Structural patterns: adapter, decorator, proxy, facade",
      "*@lld-behavioural|Behavioural patterns: strategy, observer, state, chain of responsibility",
      "@lld-uml|UML class and sequence diagrams"
    ],
    depth: [
      "*@lld-parking|Design a parking lot",
      "*@lld-elevator|Design an elevator system",
      "*@lld-ratelimiter|Design a rate limiter class",
      "*@lld-lru|Design an LRU cache",
      "@lld-splitwise|Design Splitwise",
      "@lld-booking|Design BookMyShow seat booking",
      "@lld-vending|Design a vending machine",
      "@lld-logging|Design a logging framework",
      "*@lld-kvstore|Design a thread-safe key-value store with TTL",
      "@lld-notify|Design a notification service"
    ] },
  { key: "hld", title: "High-level system design",
    blurb: "Case studies from requirements to architecture, with every request path animated.",
    core: [
      "@hld-framework|The system design interview framework",
      "*@hld-estimation|Back-of-envelope estimation",
      "*@hld-shortener|Design a URL shortener",
      "*@hld-ratelimiter|Design a rate limiter service",
      "@hld-pastebin|Design Pastebin",
      "*@hld-notifications|Design a notification system",
      "@hld-kv|Design a key-value store",
      "@hld-crawler|Design a web crawler"
    ],
    depth: [
      "*@hld-chat|Design a chat system like WhatsApp",
      "*@hld-feed|Design a news feed",
      "*@hld-ride|Design ride hailing like Uber",
      "*@hld-payment|Design a payment system",
      "@hld-video|Design video streaming like YouTube",
      "*@hld-tickets|Design ticket booking like BookMyShow",
      "@hld-autocomplete|Design search autocomplete",
      "@hld-scheduler|Design a distributed job scheduler",
      "@hld-collab|Design collaborative editing like Google Docs",
      "*@hld-workshop|Design a workshop and inventory management system"
    ] },
  { key: "sec", title: "Security",
    blurb: "From the login form to the service-to-service call.",
    core: [
      "@sec-authn|Authentication vs authorization",
      "*@sec-filters|The Spring Security filter chain",
      "*@sec-jwt|Login and JWT authentication, step by step",
      "*@sec-refresh|Access tokens and refresh tokens",
      "@sec-passwords|Password storage: bcrypt and argon2",
      "@sec-rbac|Role- and permission-based access",
      "@sec-owasp|OWASP API Top 10",
      "@sec-secrets|Secrets management"
    ],
    depth: [
      "*@sec-oauth|OAuth 2.0 and OpenID Connect with PKCE",
      "*@sec-tls|TLS and mutual TLS",
      "@sec-tenant|Multi-tenant data isolation",
      "@sec-zerotrust|Zero-trust networking basics",
      "@sec-audit|Audit logging and compliance",
      "@sec-threat|Threat modelling a feature"
    ] },
  { key: "ops", title: "Containers, cloud, CI/CD and deployment",
    blurb: "From a merged pull request to users, and how it runs once there.",
    core: [
      "*@ops-docker|Docker images, layers and multi-stage builds",
      "@ops-compose|Docker Compose for local development",
      "*@ops-k8s|Kubernetes building blocks",
      "*@ops-probes|Liveness, readiness and startup probes",
      "*@ops-pipeline|A CI/CD pipeline from push to production",
      "*@ops-deploy|Deployment strategies: rolling, blue-green, canary",
      "@ops-envs|Environments and promotion",
      "@ops-gcp|GCP essentials: GKE, Cloud SQL, Pub/Sub, IAM"
    ],
    depth: [
      "*@ops-scheduling|Kubernetes scheduling and autoscaling",
      "@ops-terraform|Infrastructure as code with Terraform",
      "@ops-gitops|GitOps with Argo CD",
      "@ops-flags|Feature flags and progressive delivery",
      "*@ops-zerodowntime|Zero-downtime deploys with migrations",
      "*@ops-dr|Multi-region and disaster recovery",
      "@ops-network|Cloud networking: VPCs, subnets, NAT",
      "@ops-cost|Cost awareness"
    ] },
  { key: "obs", title: "Observability and reliability",
    blurb: "Knowing when production is broken, why, and how to stop it happening again.",
    core: [
      "@obs-pillars|Logs, metrics and traces",
      "@obs-logging|Structured logging with correlation IDs",
      "*@obs-metrics|Metrics with Micrometer, Prometheus and Grafana",
      "*@obs-tracing|How a distributed trace is built",
      "@obs-golden|The four golden signals"
    ],
    depth: [
      "*@obs-slo|SLIs, SLOs and error budgets",
      "@obs-alerting|Alerting on symptoms, not causes",
      "*@obs-incident|Incident response",
      "@obs-postmortem|Blameless postmortems",
      "@obs-chaos|Chaos engineering and game days",
      "@obs-capacity|Capacity planning"
    ] },
  { key: "perf", title: "Performance and scalability",
    blurb: "Finding the real bottleneck before adding servers.",
    core: [
      "*@perf-latency|Latency, throughput and percentiles",
      "@perf-loadtest|Load testing with Gatling, k6 or JMeter",
      "*@perf-profiling|Profiling a Spring Boot app",
      "@perf-slowqueries|Hunting slow queries"
    ],
    depth: [
      "*@perf-littles|Little's law and queueing",
      "*@perf-tail|Tail latency and timeout budgets",
      "*@perf-pools|Thread pools and connection pools as one system",
      "*@perf-scaling|Scaling a service from 1k to 100k requests per second",
      "@perf-async|Async processing and batching",
      "@perf-jvm|JVM tuning for containers"
    ] },
  { key: "test", title: "Testing",
    blurb: "Tests that give you confidence to deploy on a Friday.",
    core: [
      "*@test-pyramid|The test pyramid",
      "@test-junit|JUnit 5 and Mockito",
      "@test-slices|Spring test slices",
      "*@test-containers|Integration tests with Testcontainers",
      "@test-rest|Testing REST APIs"
    ],
    depth: [
      "*@test-contract|Contract testing between services",
      "@test-async|Testing async and event-driven flows",
      "@test-mutation|Mutation testing",
      "@test-flaky|Flaky tests",
      "@test-prod|Testing in production"
    ] },
  { key: "dsa", title: "DSA for interviews",
    blurb: "Interview patterns, each animated on a small example.",
    core: [
      "*@dsa-twopointers|Two pointers",
      "*@dsa-window|Sliding window",
      "*@dsa-binary|Binary search, step by step",
      "@dsa-prefix|Hashing and prefix sums",
      "*@dsa-monostack|Monotonic stacks",
      "*@dsa-heaps|Heaps: top-k and running median",
      "*@dsa-trees|Trees: traversals, BST, lowest common ancestor",
      "*@dsa-graphs|Graphs: BFS, DFS, topological sort, union-find",
      "@dsa-backtrack|Recursion and backtracking",
      "*@dsa-dp|Dynamic programming patterns",
      "@dsa-intervals|Intervals and greedy"
    ],
    depth: [
      "*@dsa-shortest|Shortest paths: Dijkstra and Bellman-Ford",
      "@dsa-tries|Tries and string matching",
      "@dsa-segtree|Segment trees and Fenwick trees",
      "@dsa-concurrency|Concurrency coding rounds",
      "@dsa-complexity|Explaining complexity out loud"
    ] },
  { key: "lead", title: "SDE3 skills beyond code",
    blurb: "Scope, influence and judgement: what moves an engineer from SDE2 to SDE3.",
    core: [
      "*@lead-designdoc|From idea to shipped: the design document process",
      "@lead-review|Running a design review",
      "@lead-adr|Architecture decision records",
      "@lead-estimation|Milestones and estimation",
      "@lead-techdebt|Making the case for technical debt",
      "@lead-mentoring|Mentoring and code review",
      "@lead-incidents|Owning incidents and postmortems",
      "@lead-stakeholders|Working with product and other teams",
      "@lead-star|Behavioural interviews with STAR stories"
    ],
    depth: [] }
];
