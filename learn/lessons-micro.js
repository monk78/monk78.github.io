// Module 8, microservices patterns.

lesson({
  id: "micro-arch", title: "Monolith vs modular monolith vs microservices",
  intro: "The workshop platform has jobs, inventory, workforce and billing. Three ways to structure it, and what each costs a team of eight engineers versus a team of eighty.",
  w: 1240, h: 470,
  frames: [{x: 30, y: 36, w: 340, h: 410, label: "Monolith"}, {x: 400, y: 36, w: 380, h: 410, label: "Modular monolith"}, {x: 810, y: 36, w: 400, h: 410, label: "Microservices"}],
  nodes: {
    mono: {x: 200, y: 200, w: 240, t: "One codebase", s: "anything calls anything"},
    monodb: {x: 200, y: 370, w: 200, t: "One database", s: "shared tables"},
    m1: {x: 500, y: 140, w: 150, t: "jobs", s: "module"},
    m2: {x: 680, y: 140, w: 150, t: "inventory", s: "module"},
    m3: {x: 500, y: 280, w: 150, t: "workforce", s: "module"},
    m4: {x: 680, y: 280, w: 150, t: "billing", s: "module"},
    mdb: {x: 590, y: 400, w: 220, t: "One DB, own schemas", s: "per module"},
    s1: {x: 910, y: 140, w: 160, t: "jobs-svc", s: "own DB"},
    s2: {x: 1110, y: 140, w: 160, t: "inventory-svc", s: "own DB"},
    s3: {x: 910, y: 330, w: 160, t: "workforce-svc", s: "own DB"},
    s4: {x: 1110, y: 330, w: 160, t: "billing-svc", s: "own DB"}
  },
  edges: [["mono","monodb"],["m1","m2"],["m3","m4"],["m1","mdb"],["s1","s2"],["s1","s3"],["s2","s4"]],
  code: {
    mono: {f: "Monolith", l: "text", c: `One deployable, one database.
+ simplest to build, test, debug and deploy; in-process calls; ACID everywhere
- without discipline, everything couples to everything ("big ball of mud")
- one team's change can break another's; deploys get slow and risky at scale`},
    modular: {f: "Modular monolith", l: "text", c: `Still one deployable, but strict module boundaries:
each module has a public API and owns its tables;
no reaching into another module's internals or tables.
Enforce with Java modules, ArchUnit tests, or Spring Modulith.
Most of the design benefit, almost none of the operational cost.`},
    archunit: {f: "Enforcing boundaries", l: "java", c: `@ArchTest
static final ArchRule billingIsolated = noClasses()
    .that().resideInAPackage("..jobs..")
    .should().dependOnClassesThat().resideInAPackage("..billing.internal..");`},
    micro: {f: "Microservices", l: "text", c: `Separate deployables, each owning its data, talking over the network.
+ teams deploy independently; scale and choose tech per service;
  a failure can be contained
- network calls fail and add latency; no cross-service transactions;
  distributed debugging, monitoring, versioning, platform work`},
    when: {f: "When", l: "text", c: `Small team, new product           -> monolith or modular monolith
Clear domains, growing teams      -> modular monolith, extract when needed
Many teams blocked on each other,
very different scaling needs      -> microservices
Microservices solve ORGANISATIONAL scaling more than technical scaling.`}
  },
  steps: [
    {path: ["mono", "monodb"], chip: "one deploy", code: "mono", hl: [0, 1, 2, 3], k: "Monolith",
     t: "A monolith: one app, one database", b: "Everything ships together, calls are in-process and transactions span everything. It's the fastest way to build, until boundaries erode and every change touches everything.",
     set: {m1: {cls: "dim"}, m2: {cls: "dim"}, m3: {cls: "dim"}, m4: {cls: "dim"}, mdb: {cls: "dim"}, s1: {cls: "dim"}, s2: {cls: "dim"}, s3: {cls: "dim"}, s4: {cls: "dim"}, mono: {cls: "good"}}},
    {path: ["m1", "m2"], chip: "public API only", code: "modular", hl: [0, 1, 2, 3, 4], k: "Modular",
     t: "A modular monolith keeps one deploy but strict boundaries", b: "Each module exposes an API and owns its tables. Modules call each other only through those APIs. You get clean boundaries without network calls.",
     set: {mono: {cls: "dim"}, monodb: {cls: "dim"}, m1: {cls: "good"}, m2: {cls: "good"}, m3: {cls: ""}, m4: {cls: ""}, mdb: {cls: ""}}},
    {path: ["m3", "m4"], chip: "ArchUnit", code: "archunit", hl: [0, 1, 2, 3], k: "Enforce",
     t: "Boundaries must be enforced by tests", b: "Architecture tests fail the build when one module reaches into another's internals. Spring Modulith offers the same checks for Spring apps.",
     key: "Boundaries that aren't enforced don't survive."},
    {path: ["s1", "s2", "s4"], chip: "HTTP / events", code: "micro", hl: [0, 1, 2, 3, 4], k: "Microservices",
     t: "Microservices: separate deploys over a network", b: "Each service deploys and scales on its own and owns its database. In exchange, every call can fail or be slow, transactions don't span services, and you need serious platform tooling.",
     set: {m1: {cls: "dim"}, m2: {cls: "dim"}, m3: {cls: "dim"}, m4: {cls: "dim"}, mdb: {cls: "dim"}, s1: {cls: "good"}, s2: {cls: "good"}, s3: {cls: ""}, s4: {cls: "good"}}},
    {path: ["m1", "s1"], chip: "extract later", code: "when", hl: [0, 1, 2, 3, 4], k: "Choose",
     t: "Start modular, extract when there's a reason", b: "Microservices mainly let many teams work independently. A small team usually moves fastest with a modular monolith, extracting a service when it needs independent scaling or ownership.",
     key: "Microservices are an answer to team scale, not a starting point.", set: {m1: {cls: "good"}, s3: {cls: ""}}}
  ]
});

lesson({
  id: "micro-discovery", title: "Service discovery",
  intro: "The jobs service needs to call inventory, which runs as 4 pods whose IP addresses change on every deploy. How does a caller find a healthy instance?",
  w: 1240, h: 460,
  nodes: {
    jobs: {x: 140, y: 230, w: 200, t: "jobs-svc", s: "calls inventory"},
    dns: {x: 500, y: 110, w: 240, t: "Kubernetes Service", s: "inventory:8080"},
    reg: {x: 500, y: 350, w: 240, t: "Registry", s: "Eureka / Consul"},
    p1: {x: 950, y: 90, w: 200, t: "pod 10.4.1.7", s: "ready"},
    p2: {x: 950, y: 200, w: 200, t: "pod 10.4.2.3", s: "ready"},
    p3: {x: 950, y: 310, w: 200, t: "pod 10.4.3.9", s: "starting"},
    p4: {x: 950, y: 420, w: 200, t: "pod 10.4.1.12", s: "ready"}
  },
  edges: [["jobs","dns"],["jobs","reg"],["dns","p1"],["dns","p2"],["dns","p4"],["reg","p3"]],
  code: {
    problem: {f: "The problem", l: "text", c: `Instances come and go: deploys, autoscaling, crashes.
Their IPs change every time.
Hard-coding addresses breaks on the next deploy.`},
    k8s: {f: "Kubernetes: server-side discovery", l: "yaml", c: `apiVersion: v1
kind: Service
metadata: { name: inventory }
spec:
  selector: { app: inventory }
  ports: [ { port: 8080 } ]
# Callers use http://inventory:8080 (DNS). kube-proxy routes to READY pods.`},
    ready: {f: "Only ready pods receive traffic", l: "text", c: `EndpointSlices list the pods matching the selector that pass readiness.
pod 10.4.3.9 is still starting -> not in the list yet.
A pod failing readiness is removed automatically.`},
    client: {f: "Client-side discovery", l: "java", c: `// Spring Cloud with Eureka or Consul
@Bean @LoadBalanced
RestClient.Builder lbClient() { return RestClient.builder(); }
// http://inventory-service/... -> client asks the registry for instances
// and picks one (Spring Cloud LoadBalancer)`},
    reg: {f: "Registration", l: "text", c: `Each instance registers itself on startup and sends heartbeats;
missing heartbeats -> removed from the registry.
Useful outside Kubernetes (VMs) or across clusters.`},
    choose: {f: "Choosing", l: "text", c: `On Kubernetes: use Services + DNS (built in, nothing to run)
Add a service mesh for smarter routing, retries, mTLS
Eureka/Consul: VMs, hybrid estates, or multi-cluster needs`}
  },
  steps: [
    {path: ["jobs"], chip: "where is inventory?", code: "problem", hl: [0, 1, 2], k: "Problem",
     t: "Instances move constantly", b: "Inventory runs as four pods whose IPs change with every deploy and autoscaling event. A caller can't keep a list of addresses.",
     set: {reg: {cls: "dim"}}},
    {path: ["jobs", "dns"], chip: "inventory:8080", code: "k8s", hl: [0, 1, 2, 3, 4, 5, 6], k: "K8s Service",
     t: "Kubernetes gives each service a stable name", b: "A Service named inventory gets a DNS name and a stable virtual IP. Callers always use http://inventory:8080.",
     set: {dns: {cls: "good"}}},
    {path: ["dns", "p1", "dns", "p2", "dns", "p4"], chip: "ready pods only", code: "ready", hl: [0, 1, 2], k: "Endpoints",
     t: "Traffic goes only to ready pods", b: "Kubernetes tracks which pods match the service and pass their readiness probe. The pod still starting gets nothing until it's ready.",
     key: "Readiness probes decide who receives traffic.", set: {p1: {cls: "good"}, p2: {cls: "good"}, p4: {cls: "good"}, p3: {cls: "dim"}}},
    {path: ["jobs", "reg"], chip: "@LoadBalanced", code: "client", hl: [0, 1, 2, 3, 4], k: "Client-side",
     t: "Client-side discovery asks a registry", b: "With Eureka or Consul, the caller asks the registry for instances and balances between them itself.",
     set: {dns: {cls: "dim"}, reg: {cls: "good"}}},
    {path: ["p3", "reg"], chip: "register + heartbeat", code: "reg", hl: [0, 1, 2], k: "Registration",
     t: "Instances register and heartbeat", b: "Each instance registers when it starts and keeps sending heartbeats. Silent ones are dropped.",
     set: {p3: {cls: "good", s: "registered"}}},
    {path: ["jobs", "dns"], chip: "choose", code: "choose", hl: [0, 1, 2], k: "Choose",
     t: "On Kubernetes, use what's built in", b: "Kubernetes Services cover most needs with nothing extra to run. Registries make sense on VMs or across clusters.",
     set: {dns: {cls: "good"}, reg: {cls: ""}}}
  ]
});

lesson({
  id: "micro-bff", title: "API gateway and backend-for-frontend",
  intro: "The technician's mobile app and the manager's web dashboard need very different data from the same services. A backend-for-frontend per client shapes it for each.",
  w: 1240, h: 470,
  nodes: {
    mob: {x: 130, y: 120, w: 190, t: "Mobile app", s: "slow network"},
    web: {x: 130, y: 350, w: 190, t: "Web dashboard", s: "big screens"},
    gw: {x: 420, y: 235, w: 190, t: "API gateway", s: "auth, limits"},
    bffm: {x: 720, y: 120, w: 210, t: "Mobile BFF", s: "owned by app team"},
    bffw: {x: 720, y: 350, w: 210, t: "Web BFF", s: "owned by web team"},
    jobs: {x: 1080, y: 110, w: 190, t: "jobs-svc", s: ""},
    inv: {x: 1080, y: 235, w: 190, t: "inventory-svc", s: ""},
    wf: {x: 1080, y: 360, w: 190, t: "workforce-svc", s: ""}
  },
  edges: [["mob","gw"],["web","gw"],["gw","bffm"],["gw","bffw"],["bffm","jobs"],["bffm","inv"],["bffw","jobs"],["bffw","wf"],["bffw","inv"]],
  code: {
    chatty: {f: "Without a BFF", l: "text", c: `Mobile "My jobs" screen calls:
GET /jobs?tech=18, then GET /jobs/{id}/tasks for each,
then GET /items/{sku} for each part...  25 requests on 3G.
Every client re-implements the same aggregation.`},
    bff: {f: "Mobile BFF endpoint", l: "java", c: `@GetMapping("/mobile/my-jobs")
MyJobsScreen myJobs(@AuthenticationPrincipal Tech me) {
    var jobs = jobsClient.openFor(me.id());                       // parallel calls
    var parts = inventoryClient.lookup(partSkus(jobs));
    return MyJobsScreen.of(jobs, parts);    // exactly what the screen shows
}`},
    shape: {f: "Shaped for each client", l: "text", c: `Mobile: small payloads, fewer fields, one call per screen,
        tolerant of old app versions still in the field
Web:    richer tables, filters, export endpoints
Each BFF is owned by the team building that front end.`},
    gw: {f: "Gateway vs BFF", l: "text", c: `Gateway: generic cross-cutting concerns for everyone
         (TLS, auth, rate limits, routing)
BFF:     client-specific composition and shaping
They often sit in sequence: gateway -> BFF -> services.`},
    risk: {f: "Watch out for", l: "text", c: `Business logic creeping into BFFs (keep it in services)
Duplicate code across BFFs (share libraries, not logic)
GraphQL is an alternative: one flexible endpoint clients query.`}
  },
  steps: [
    {path: ["mob", "gw", "jobs", "mob", "gw", "inv"], chip: "25 requests", code: "chatty", hl: [0, 1, 2, 3], k: "Chatty",
     t: "Generic APIs make clients chatty", b: "To draw one screen, the mobile app makes dozens of calls over a slow network, and every client duplicates that orchestration.",
     set: {bffm: {cls: "dim"}, bffw: {cls: "dim"}, mob: {cls: "bad", s: "slow screen"}}},
    {path: ["mob", "gw", "bffm"], chip: "/mobile/my-jobs", code: "bff", hl: [0, 1, 2, 3, 4], k: "BFF",
     t: "A backend-for-frontend serves one client", b: "The mobile BFF exposes one endpoint per screen. It calls the services in parallel inside the data centre and returns exactly what the screen needs.",
     key: "One round trip per screen, aggregated server-side.", set: {bffm: {cls: "good"}, mob: {cls: "good", s: "1 request"}}},
    {path: ["bffm", "jobs", "bffm", "inv"], chip: "parallel, fast", code: "bff", hl: [2, 3], k: "Aggregate",
     t: "Aggregation happens close to the services", b: "Internal calls are fast and parallel, so the BFF builds the response far quicker than the phone could."},
    {path: ["web", "gw", "bffw", "wf"], chip: "rich tables", code: "shape", hl: [0, 1, 2, 3, 4], k: "Per client",
     t: "Each front end gets its own BFF", b: "The web dashboard's BFF returns richer data and exports. Each BFF is owned by the team that builds its front end, so they evolve together.",
     set: {bffw: {cls: "good"}}},
    {path: ["mob", "gw", "web", "gw"], chip: "TLS, auth, limits", code: "gw", hl: [0, 1, 2, 3, 4], k: "Gateway",
     t: "The gateway stays generic", b: "Cross-cutting concerns like TLS, authentication and rate limits stay in the shared gateway. BFFs handle per-client composition.",
     set: {gw: {cls: "good"}}},
    {path: ["bffm", "bffw"], chip: "keep logic in services", code: "risk", hl: [0, 1, 2], k: "Risks",
     t: "Keep business rules out of BFFs", b: "BFFs should compose and shape, not decide. Rules belong in the services, or they'll be implemented twice, differently."}
  ]
});

lesson({
  id: "micro-sync", title: "Synchronous vs asynchronous communication",
  intro: "Placing an order touches inventory, payment and notifications. Compare a chain of synchronous calls with an event-driven flow: latency, availability and coupling.",
  w: 1240, h: 470,
  frames: [{x: 30, y: 36, w: 1180, h: 190, label: "Synchronous chain"}, {x: 30, y: 246, w: 1180, h: 200, label: "Asynchronous events"}],
  nodes: {
    o1: {x: 150, y: 130, w: 180, t: "order-svc", s: "waits for all"},
    i1: {x: 430, y: 130, w: 180, t: "inventory", s: "99.9%, 50 ms"},
    p1: {x: 710, y: 130, w: 180, t: "payment", s: "99.9%, 300 ms"},
    n1: {x: 990, y: 130, w: 180, t: "notify", s: "99.9%, 100 ms"},
    o2: {x: 150, y: 345, w: 180, t: "order-svc", s: "publishes event"},
    bus: {x: 520, y: 345, w: 220, t: "Broker", s: "OrderPlaced"},
    i2: {x: 900, y: 290, w: 180, t: "inventory", s: "consumes"},
    n2: {x: 1090, y: 400, w: 180, t: "notify", s: "consumes"}
  },
  edges: [["o1","i1"],["i1","p1"],["p1","n1"],["o2","bus"],["bus","i2"],["bus","n2"]],
  code: {
    lat: {f: "Latency adds up", l: "text", c: `order -> inventory (50 ms) -> payment (300 ms) -> notify (100 ms)
Total >= 450 ms, plus each hop's tail latency.
The slowest dependency sets the pace for everyone.`},
    avail: {f: "Availability multiplies", l: "text", c: `Each service 99.9% available, all required:
0.999 x 0.999 x 0.999 x 0.999 ≈ 99.6%
≈ 35 hours of failed orders a year instead of 9.`},
    when: {f: "When synchronous is right", l: "text", c: `The caller needs the answer NOW to continue:
  "is this payment authorised?", "is the part in stock?"
Queries for a screen. Simple request-response with clear errors.`},
    async: {f: "Asynchronous", l: "text", c: `order-svc commits the order + an OrderPlaced event (outbox) and returns.
Inventory, notifications, analytics react in their own time.
A notify outage delays emails; orders still succeed.`},
    cost: {f: "Async costs", l: "text", c: `The user sees "order received", not "order complete"
Failures must be handled later (compensation, retries, DLQs)
Harder to follow a flow: tracing and correlation ids matter`},
    mix: {f: "Mix them", l: "text", c: `Synchronous for what the user must wait for (payment authorisation)
Asynchronous for everything that can happen after (stock, email,
analytics, loyalty points)`}
  },
  steps: [
    {path: ["o1", "i1", "p1", "n1"], chip: "call, call, call", code: "lat", hl: [0, 1, 2], k: "Latency",
     t: "Synchronous chains add latencies", b: "The order service waits for inventory, which waits for payment, which waits for notifications. The user waits for the sum of all of them.",
     set: {o2: {cls: "dim"}, bus: {cls: "dim"}, i2: {cls: "dim"}, n2: {cls: "dim"}}},
    {path: ["o1", "i1", "p1", "n1"], chip: "99.6%", code: "avail", hl: [0, 1, 2], k: "Availability",
     t: "And multiply failure probabilities", b: "If every service must be up, overall availability is the product. Four services at 99.9% give about 99.6%, four times the downtime of any one.",
     key: "Every synchronous dependency is a way for you to fail.", set: {n1: {cls: "bad", s: "down: order fails"}, o1: {cls: "bad"}}},
    {path: ["o1", "p1"], chip: "need it now", code: "when", hl: [0, 1, 2], k: "Use sync",
     t: "Use synchronous calls when you need the answer", b: "Payment authorisation must finish before telling the user the order worked. That call stays synchronous.",
     set: {n1: {cls: "", s: "99.9%, 100 ms"}, o1: {cls: ""}, p1: {cls: "good"}}},
    {path: ["o2", "bus", "i2", "bus", "n2"], chip: "OrderPlaced", code: "async", hl: [0, 1, 2], k: "Async",
     t: "Events decouple the rest", b: "The order service records the order and an event, then responds. Inventory and notifications react independently. If notifications are down, emails wait and orders still succeed.",
     set: {o2: {cls: "good"}, bus: {cls: "good"}, i2: {cls: ""}, n2: {cls: "bad", s: "down: emails wait"}}},
    {path: ["bus", "i2"], chip: "later…", code: "cost", hl: [0, 1, 2], k: "Costs",
     t: "Async has its own costs", b: "Outcomes arrive later, failures surface later and need handling, and following one order through the system needs tracing.",
     set: {n2: {cls: "", s: "consumes"}}},
    {path: ["o1", "p1", "o2", "bus"], chip: "sync + async", code: "mix", hl: [0, 1, 2], k: "Mix",
     t: "Combine both deliberately", b: "Keep the minimum the user must wait for synchronous; move everything else to events.",
     key: "Synchronous for answers, asynchronous for reactions."}
  ]
});

lesson({
  id: "micro-config", title: "Configuration and secrets per environment",
  intro: "The same container image runs in dev, staging and production. Configuration comes from the environment and secrets come from a vault, never from the image or Git.",
  w: 1240, h: 460,
  nodes: {
    image: {x: 140, y: 230, w: 210, t: "Container image", s: "jobs-svc:1.42"},
    cm: {x: 520, y: 100, w: 230, t: "ConfigMap", s: "per environment"},
    sec: {x: 520, y: 230, w: 230, t: "Secret Manager", s: "DB password, keys"},
    flags: {x: 520, y: 360, w: 230, t: "Feature flags", s: "runtime toggles"},
    pod: {x: 950, y: 230, w: 230, t: "Running pod", s: "prod"}
  },
  edges: [["image","pod"],["cm","pod"],["sec","pod"],["flags","pod"]],
  code: {
    image: {f: "Build once", l: "text", c: `One image, promoted through dev -> staging -> prod unchanged.
Nothing environment-specific baked in: no URLs, no passwords.
What you tested is exactly what you run.`},
    cm: {f: "ConfigMap", l: "yaml", c: `apiVersion: v1
kind: ConfigMap
metadata: { name: jobs-config }
data:
  SPRING_PROFILES_ACTIVE: prod
  PAYMENTS_BASE_URL: https://api.pay.example.com
  JOBS_PAGE_SIZE_MAX: "200"`},
    secret: {f: "Secrets", l: "yaml", c: `# GCP Secret Manager via External Secrets Operator (or the CSI driver)
apiVersion: external-secrets.io/v1beta1
kind: ExternalSecret
spec:
  secretStoreRef: { name: gcp-secret-manager, kind: ClusterSecretStore }
  target: { name: jobs-db }
  data:
    - secretKey: SPRING_DATASOURCE_PASSWORD
      remoteRef: { key: jobs-db-password }`},
    rules: {f: "Rules for secrets", l: "text", c: `Never in Git, never in the image, never in logs
Least privilege: each service reads only its own secrets
Rotate regularly; prefer short-lived credentials
(Workload Identity / IAM instead of long-lived keys where possible)
Audit who read what`},
    flags: {f: "Feature flags", l: "text", c: `Config that changes WITHOUT a deploy: enable a feature for 5% of
depots, turn off a misbehaving integration instantly.
Tools: Unleash, LaunchDarkly, OpenFeature-compatible SDKs.
Remove flags once a rollout is finished.`},
    refresh: {f: "Changing config", l: "text", c: `Changing a ConfigMap + rolling restart = config deploy (reviewed in Git)
Spring Cloud Kubernetes / Config Server can reload some values live
Prefer restarts: simpler and every pod gets the same values`}
  },
  steps: [
    {path: ["image", "pod"], chip: "jobs-svc:1.42", code: "image", hl: [0, 1, 2], k: "Build once",
     t: "Build one image, run it everywhere", b: "The image contains code and no environment details. The exact artifact tested in staging is promoted to production.",
     key: "Build once, configure per environment.", set: {cm: {cls: "dim"}, sec: {cls: "dim"}, flags: {cls: "dim"}}},
    {path: ["cm", "pod"], chip: "env vars", code: "cm", hl: [4, 5, 6, 7], k: "Config",
     t: "Non-secret config comes from the environment", b: "A ConfigMap per environment sets the profile, URLs and limits as environment variables. Spring binds them through relaxed binding.",
     set: {cm: {cls: "good"}}},
    {path: ["sec", "pod"], chip: "DB password", code: "secret", hl: [0, 1, 2, 4, 5, 6, 7, 8], k: "Secrets",
     t: "Secrets come from a secret manager", b: "Passwords and keys live in a secret manager. An operator syncs them into the pod at runtime, so they never appear in Git or the image.",
     set: {sec: {cls: "good"}}},
    {path: ["sec"], chip: "least privilege", code: "rules", hl: [0, 1, 2, 3, 4], k: "Hygiene",
     t: "Treat secrets carefully", b: "Each service reads only its own secrets, credentials rotate, short-lived identities replace static keys where possible, and access is audited."},
    {path: ["flags", "pod"], chip: "5% of depots", code: "flags", hl: [0, 1, 2, 3], k: "Flags",
     t: "Feature flags change behaviour without deploys", b: "Flags turn features on gradually or switch off a broken integration in seconds. Clean them up after rollout.",
     set: {flags: {cls: "good"}}},
    {path: ["cm", "pod"], chip: "rolling restart", code: "refresh", hl: [0, 1, 2], k: "Change",
     t: "Change config like code", b: "Config changes are reviewed in Git and rolled out with a restart, so every pod runs the same values.",
     set: {pod: {cls: "good"}}}
  ]
});

lesson({
  id: "micro-tracing", title: "Distributed tracing basics",
  intro: "Closing a job takes 3 seconds, but each service's logs say it was fast. A trace follows the request across services and shows exactly where the time went. Numbers are illustrative.",
  w: 1240, h: 470,
  nodes: {
    gw: {x: 130, y: 230, w: 180, t: "Gateway", s: "starts trace"},
    jobs: {x: 400, y: 230, w: 190, t: "jobs-svc", s: "span: close"},
    inv: {x: 700, y: 110, w: 200, t: "inventory-svc", s: "span: release"},
    bill: {x: 700, y: 350, w: 200, t: "billing-svc", s: "span: invoice"},
    db: {x: 1020, y: 350, w: 200, t: "billing DB", s: "span: INSERT"},
    ui: {x: 1020, y: 110, w: 200, t: "Trace viewer", s: "Jaeger / Tempo"}
  },
  edges: [["gw","jobs"],["jobs","inv"],["jobs","bill"],["bill","db"],["inv","ui"]],
  code: {
    concepts: {f: "Traces and spans", l: "text", c: `Trace: the whole request, one trace id
Span:  one operation (an HTTP call, a query), with start, duration,
       parent span id and attributes (http.route, db.statement)
Spans nest: gateway > jobs close > billing invoice > INSERT`},
    prop: {f: "Context propagation", l: "http", c: `POST /jobs/731/close
traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
             version-trace id-parent span id-flags (W3C Trace Context)
Each service reads it, creates child spans, and forwards it.
Kafka messages carry it in headers too.`},
    setup: {f: "Spring Boot setup", l: "yaml", c: `# micrometer-tracing-bridge-otel + opentelemetry-exporter-otlp
management:
  tracing:
    sampling:
      probability: 0.1          # keep 10% of traces
  otlp:
    tracing:
      endpoint: http://otel-collector:4318/v1/traces
# RestClient, WebClient, Kafka, JDBC (with extras) are instrumented automatically`},
    view: {f: "The waterfall (illustrative)", l: "text", c: `gateway  POST /jobs/731/close            |=============================| 3.1 s
 jobs    close                            |============================|
  inv    release stock                    |==|                     80 ms
  bill   create invoice                       |=====================| 2.8 s
   db    INSERT invoices                       |====================| 2.7 s  <- waiting on a lock`},
    logs: {f: "Link logs to traces", l: "text", c: `Log pattern includes traceId and spanId:
  2026-12-20 10:15:02 INFO [jobs,4bf92f35...,00f067aa...] closing job 731
Search logs by trace id to see every line for this one request.`},
    sample: {f: "Sampling", l: "text", c: `Tracing everything is expensive at scale.
Head sampling: decide at the start (e.g. 10%).
Tail sampling (in the collector): keep all slow or failed traces,
and a sample of the rest.`}
  },
  steps: [
    {path: ["gw", "jobs"], chip: "trace 4bf92f…", code: "concepts", hl: [0, 1, 2, 3], k: "Trace",
     t: "A trace gets one id for the whole request", b: "The gateway starts a trace. Each operation along the way records a span: what it did, when, for how long, and which span called it.",
     set: {ui: {cls: "dim"}}},
    {path: ["jobs", "inv", "jobs", "bill"], chip: "traceparent", code: "prop", hl: [0, 1, 2, 3, 4], k: "Propagate",
     t: "The trace context travels with each call", b: "A traceparent header carries the trace id and parent span id to every downstream call and Kafka message. That's what stitches spans from different services together.",
     key: "No propagation, no trace: every hop must forward the context."},
    {path: ["bill", "db"], chip: "OTLP export", code: "setup", hl: [0, 1, 2, 3, 4, 5, 6, 7, 8], k: "Setup",
     t: "Spring Boot instruments most calls for you", b: "With Micrometer Tracing and an OpenTelemetry exporter, HTTP clients, servers and Kafka are traced automatically and sent to a collector.",
     set: {bill: {cls: "good"}, db: {cls: "good"}}},
    {path: ["inv", "ui"], chip: "waterfall", code: "view", hl: [0, 1, 2, 3, 4], k: "Find it",
     t: "The waterfall shows where time goes", b: "In the trace viewer, nearly all 3.1 seconds sit in billing's INSERT, which was waiting on a database lock. Each service's own logs looked normal.",
     set: {ui: {cls: "good"}, db: {cls: "bad", s: "2.7 s: lock wait"}}},
    {path: ["jobs"], chip: "traceId in logs", code: "logs", hl: [0, 1, 2], k: "Logs",
     t: "Put trace ids in every log line", b: "With the trace id in the log pattern, you can pull every log line for this one request across all services.",
     set: {jobs: {cls: "good"}}},
    {path: ["gw"], chip: "keep slow ones", code: "sample", hl: [0, 1, 2, 3], k: "Sampling",
     t: "Sample to control cost", b: "Keeping every trace is costly. Sample a fraction, and use tail sampling to always keep slow and failed ones, the traces you'll actually need.",
     key: "Traces explain latency across services; logs explain what happened inside one."}
  ]
});

lesson({
  id: "micro-bulkhead", title: "Bulkheads, rate limiters and load shedding",
  intro: "The reports feature calls a slow analytics service and uses up every thread, so job closing stops working too. Partition resources so one feature's trouble stays contained.",
  w: 1240, h: 470,
  frames: [{x: 300, y: 36, w: 560, h: 410, label: "jobs-svc (200 threads)"}],
  nodes: {
    users: {x: 140, y: 235, w: 190, t: "Requests", s: "mixed traffic"},
    close: {x: 470, y: 120, w: 220, t: "Close-job pool", s: "max 120"},
    report: {x: 470, y: 350, w: 220, t: "Reports pool", s: "max 20"},
    shed: {x: 720, y: 235, w: 200, t: "Load shedder", s: "reject early"},
    ana: {x: 1060, y: 350, w: 200, t: "Analytics svc", s: "slow: 30 s"},
    db: {x: 1060, y: 120, w: 200, t: "Jobs DB", s: "healthy"}
  },
  edges: [["users","close"],["users","report"],["close","db"],["report","ana"],["users","shed"]],
  code: {
    problem: {f: "No isolation", l: "text", c: `All 200 request threads are shared.
Analytics slows to 30 s; report requests pile up holding threads.
After a minute all 200 threads wait on analytics.
Job closing, which never touches analytics, stops too.`},
    bulk: {f: "Bulkhead (Resilience4j)", l: "java", c: `@Bulkhead(name = "analytics", type = Bulkhead.Type.SEMAPHORE)
public Report build(ReportRequest r) { return analyticsClient.run(r); }

resilience4j.bulkhead.instances.analytics:
  maxConcurrentCalls: 20
  maxWaitDuration: 0          # full -> reject immediately`},
    rl: {f: "Rate limiter", l: "yaml", c: `resilience4j.ratelimiter.instances.reports:
  limitForPeriod: 50          # 50 calls
  limitRefreshPeriod: 1s      # per second
  timeoutDuration: 0
# Protects a dependency (or yourself) from too many calls`},
    shed: {f: "Load shedding", l: "text", c: `When overloaded, reject SOME work fast instead of slowing ALL work:
- queue full or latency over budget -> 503 immediately
- prioritise: close-job and payments before reports and exports
- shed at the edge (gateway) before work is done
A fast "try again" beats a 30-second timeout.`},
    sizing: {f: "Sizing compartments", l: "text", c: `Size each bulkhead from expected concurrency
(Little's law: rate x latency) plus headroom.
Too small: rejects during normal peaks. Too big: no isolation.
Watch rejections as a metric.`}
  },
  steps: [
    {path: ["users", "report", "ana"], chip: "30 s each", code: "problem", hl: [0, 1, 2, 3], k: "No isolation",
     t: "One slow dependency drains the shared pool", b: "Reports call analytics, which is now taking 30 seconds. Report requests hold threads while waiting, and soon all 200 shared threads are stuck.",
     set: {ana: {cls: "bad"}, report: {cls: "bad", s: "200 threads stuck"}, close: {cls: "bad", s: "no threads left"}, shed: {cls: "dim"}}},
    {path: ["users", "close", "db"], chip: "close job 731", code: "problem", hl: [3], k: "Collateral",
     t: "Unrelated features fail too", b: "Closing a job doesn't need analytics, but there are no threads left to run it. A reporting problem has become a core outage.",
     key: "Shared resources let one failure spread to everything."},
    {path: ["users", "report", "ana"], chip: "max 20 concurrent", code: "bulk", hl: [0, 1, 3, 4, 5, 6], k: "Bulkhead",
     t: "Bulkheads give each dependency its own compartment", b: "Like a ship's watertight compartments, a bulkhead caps how many calls to analytics may run at once. The 21st report request is rejected immediately instead of taking a thread.",
     set: {report: {cls: "good", s: "max 20, rest rejected"}, close: {cls: "good", s: "threads available"}}},
    {path: ["users", "close", "db"], chip: "works normally", code: "bulk", hl: [0], k: "Contained",
     t: "Core features keep working", b: "Reports degrade, but job closing has its threads and runs normally. The failure stays in its compartment.",
     set: {db: {cls: "good"}}},
    {path: ["users", "report"], chip: "50 per second", code: "rl", hl: [0, 1, 2, 3, 4], k: "Rate limiter",
     t: "Rate limiters cap call rates", b: "A rate limiter allows a fixed number of calls per period, protecting a fragile dependency or a costly operation."},
    {path: ["users", "shed"], chip: "503 fast", code: "shed", hl: [0, 1, 2, 3, 4], k: "Load shedding",
     t: "Under overload, shed low-priority work early", b: "When the service is saturated, reject reports and exports with a quick 503 so payments and job closing stay fast. A prompt refusal is better than everyone timing out.",
     key: "Isolate, limit, and shed: degrade partially instead of failing completely.", set: {shed: {cls: "good"}}},
    {path: ["report"], chip: "size from data", code: "sizing", hl: [0, 1, 2, 3], k: "Sizing",
     t: "Size compartments from measurements", b: "Use request rates and latencies to size each bulkhead, then monitor rejections and adjust."}
  ]
});

lesson({
  id: "micro-cascade", title: "Cascading failures",
  intro: "A slow database query in the stock service ripples outward until the whole platform is down. Watch the cascade happen, then see which defence breaks each link.",
  w: 1260, h: 460,
  nodes: {
    gw: {x: 120, y: 230, w: 170, t: "Gateway", s: "retries ×3"},
    jobs: {x: 380, y: 230, w: 180, t: "jobs-svc", s: "no timeout"},
    stock: {x: 660, y: 230, w: 180, t: "stock-svc", s: "threads waiting"},
    db: {x: 940, y: 230, w: 180, t: "stock DB", s: "slow query"},
    other: {x: 380, y: 400, w: 180, t: "workforce-svc", s: "shares gateway"},
    fix: {x: 1160, y: 230, w: 150, t: "Defences", s: "per link"}
  },
  edges: [["gw","jobs"],["jobs","stock"],["stock","db"],["gw","other"]],
  code: {
    start: {f: "1. The trigger", l: "text", c: `A new report runs an unindexed query on the stock DB.
Queries that took 5 ms now take 4 s. CPU 100%.`},
    up1: {f: "2. Threads pile up", l: "text", c: `stock-svc threads wait on the DB; its pool fills;
health checks time out -> Kubernetes restarts pods -> fewer pods,
each with more load (and cold caches).`},
    up2: {f: "3. Callers wait too", l: "text", c: `jobs-svc calls stock-svc with no timeout: its threads wait as well.
The gateway retries each failure 3 times: 4x the load downstream.`},
    up3: {f: "4. Everything goes down", l: "text", c: `Gateway's connection pool is full of requests stuck on jobs-svc.
workforce-svc, which is healthy, can't be reached through the gateway.
One slow query took down the platform.`},
    fixes: {f: "Breaking each link", l: "text", c: `DB:        statement timeouts, query review, separate replica for reports
stock-svc: bounded pools, liveness probes that don't depend on the DB
jobs-svc:  timeouts + circuit breaker -> fail fast, serve a fallback
Gateway:   retry budgets, per-route bulkheads, load shedding
Everyone:  autoscaling limits, and alerts on latency, not just errors`},
    probe: {f: "The probe trap", l: "text", c: `Liveness probe calls the DB -> DB slow -> probe fails -> pod restarted
Restarts reduce capacity exactly when it's needed most.
Liveness: "is this process stuck?" only. Put DB checks in readiness, carefully.`}
  },
  steps: [
    {path: ["db"], chip: "4 s queries", code: "start", hl: [0, 1], k: "Trigger",
     t: "It starts with one slow component", b: "An unindexed report query saturates the stock database. Ordinary queries slow from milliseconds to seconds.",
     set: {db: {cls: "bad"}, fix: {cls: "dim"}}},
    {path: ["db", "stock"], chip: "pool full", back: true, code: "up1", hl: [0, 1, 2], k: "Spread",
     t: "The service in front of it saturates", b: "stock-svc threads all wait on the database. Health checks time out and Kubernetes restarts pods, leaving fewer pods to carry the load.",
     set: {stock: {cls: "bad", s: "pods restarting"}}},
    {path: ["stock", "jobs"], chip: "no timeout + retries", back: true, code: "up2", hl: [0, 1], k: "Callers",
     t: "Callers without timeouts join in", b: "jobs-svc waits indefinitely on stock-svc, and the gateway retries every failure three times, quadrupling the load on the struggling services.",
     set: {jobs: {cls: "bad", s: "threads stuck"}, gw: {cls: "bad", s: "retry storm"}}},
    {path: ["gw", "other"], chip: "unreachable", code: "up3", hl: [0, 1, 2], k: "Collapse",
     t: "Healthy services become unreachable", b: "The gateway's resources are consumed by stuck requests, so even workforce-svc, which is fine, can't be reached. A single query has taken everything down.",
     key: "Cascades travel upstream through waiting.", set: {other: {cls: "bad", s: "healthy but unreachable"}}},
    {path: ["stock"], chip: "liveness ≠ DB check", code: "probe", hl: [0, 1, 2], k: "Probes",
     t: "Probes can make it worse", b: "A liveness probe that depends on the database restarts healthy processes during a database slowdown. Liveness should only detect a stuck process."},
    {path: ["gw", "jobs", "stock", "db", "fix"], chip: "timeouts, breakers…", code: "fixes", hl: [0, 1, 2, 3, 4], k: "Defences",
     t: "Defend every link", b: "Statement timeouts, bounded pools, client timeouts, circuit breakers, retry budgets, bulkheads and load shedding each stop the failure from crossing one boundary.",
     key: "Every boundary needs a timeout, a limit and a way to fail fast.",
     set: {db: {cls: ""}, stock: {cls: "good", s: "bounded"}, jobs: {cls: "good", s: "breaker open: fallback"}, gw: {cls: "good", s: "budgeted"}, other: {cls: "good", s: "reachable"}, fix: {cls: "good"}}}
  ]
});

lesson({
  id: "micro-sagas", title: "Sagas: choreography vs orchestration",
  intro: "An order needs stock reserved, payment taken and a delivery scheduled, across three services. Run the same saga two ways: services reacting to each other's events, and a central orchestrator.",
  w: 1240, h: 470,
  nodes: {
    order: {x: 150, y: 235, w: 200, t: "order-svc", s: "PENDING"},
    orch: {x: 470, y: 235, w: 210, t: "Orchestrator", s: "saga state machine"},
    inv: {x: 880, y: 100, w: 210, t: "inventory-svc", s: "reserve"},
    pay: {x: 880, y: 235, w: 210, t: "payment-svc", s: "charge"},
    del: {x: 880, y: 370, w: 210, t: "delivery-svc", s: "schedule"}
  },
  edges: [["order","orch"],["orch","inv"],["orch","pay"],["orch","del"],["inv","pay"],["pay","del"]],
  code: {
    chore: {f: "Choreography", l: "text", c: `order-svc:     OrderCreated
inventory-svc: hears OrderCreated -> reserves -> StockReserved
payment-svc:   hears StockReserved -> charges -> PaymentCompleted
delivery-svc:  hears PaymentCompleted -> schedules -> DeliveryScheduled
order-svc:     hears DeliveryScheduled -> CONFIRMED
No coordinator: each service knows which event to react to.`},
    choreFail: {f: "Failure, choreographed", l: "text", c: `payment-svc: PaymentFailed
inventory-svc hears PaymentFailed -> releases stock
order-svc hears PaymentFailed -> CANCELLED
Who knows the whole flow? Nobody: it's spread across services.`},
    orch: {f: "Orchestration", l: "java", c: `// a persisted state machine, one instance per order
switch (state) {
  case STARTED         -> send(new ReserveStock(orderId));      // command
  case STOCK_RESERVED  -> send(new ChargePayment(orderId));
  case PAID            -> send(new ScheduleDelivery(orderId));
  case PAYMENT_FAILED  -> send(new ReleaseStock(orderId));      // compensate
}
// replies come back as events; state saved after each step`},
    tools: {f: "Tools", l: "text", c: `Temporal / Cadence: write the saga as ordinary code, durable execution
Camunda / Zeebe: BPMN workflows
Or a hand-written state table + outbox`},
    compare: {f: "Comparison", l: "text", c: `Choreography   + loose coupling, no central component
               - flow is implicit; cycles; hard to change or debug
               good for short flows (2-3 steps)
Orchestration  + flow explicit in one place, easy to see status,
                 timeouts and compensations centralised
               - orchestrator knows about every participant
               good for longer, business-critical flows`}
  },
  steps: [
    {path: ["order", "inv", "pay", "del"], chip: "event chain", code: "chore", hl: [0, 1, 2, 3, 4, 5], k: "Choreography",
     t: "Choreography: services react to events", b: "Each service listens for the previous step's event, does its part and publishes the next event. Nobody is in charge; the flow emerges from the subscriptions.",
     set: {orch: {cls: "dim"}, inv: {cls: "good"}, pay: {cls: "good"}, del: {cls: "good"}, order: {cls: "good", s: "CONFIRMED"}}},
    {path: ["pay", "inv", "pay", "order"], chip: "PaymentFailed", code: "choreFail", hl: [0, 1, 2, 3], k: "Compensate",
     t: "Failures are handled by more reactions", b: "When payment fails, inventory reacts by releasing stock and the order service marks the order cancelled. It works, but the whole flow is only visible by reading every service.",
     key: "Choreography is simple to start and hard to see.",
     set: {pay: {cls: "bad", s: "declined"}, inv: {cls: "", s: "released"}, order: {cls: "bad", s: "CANCELLED"}, del: {cls: "dim"}}},
    {path: ["order", "orch", "inv", "orch", "pay"], chip: "ReserveStock", code: "orch", hl: [0, 1, 2, 3], k: "Orchestration",
     t: "Orchestration: one component directs the steps", b: "An orchestrator holds the saga's state and sends commands to each service in turn, waiting for replies. The flow is written down in one place.",
     set: {orch: {cls: "good", s: "step: PAY"}, inv: {cls: "good", s: "reserved"}, pay: {cls: "", s: "charge"}, order: {cls: "", s: "PENDING"}, del: {cls: ""}}},
    {path: ["pay", "orch", "inv"], chip: "ReleaseStock", code: "orch", hl: [5], k: "Compensate",
     t: "The orchestrator runs compensations", b: "When payment fails, the orchestrator sends ReleaseStock and marks the order cancelled. Timeouts and retries live in one place too.",
     set: {pay: {cls: "bad", s: "declined"}, orch: {cls: "good", s: "compensating"}, inv: {cls: "", s: "released"}}},
    {path: ["orch"], chip: "Temporal", code: "tools", hl: [0, 1, 2], k: "Tools",
     t: "Workflow engines make this durable", b: "Engines like Temporal let you write the saga as normal code whose state survives crashes and restarts.",
     set: {pay: {cls: ""}}},
    {path: ["order", "orch"], chip: "choose", code: "compare", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Choose",
     t: "Short flows: choreograph; long, critical flows: orchestrate", b: "Choreography keeps services independent for simple flows. Orchestration makes complex, business-critical flows visible, testable and easier to change.",
     key: "Choose by how much you need to see and change the flow."}
  ]
});

lesson({
  id: "micro-dbper", title: "Database per service and data ownership",
  intro: "Billing reads the jobs table directly to build invoices. It works, until the jobs team renames a column. Each service owning its data, and sharing it through APIs and events, fixes this.",
  w: 1240, h: 460,
  nodes: {
    jobs: {x: 150, y: 120, w: 200, t: "jobs-svc", s: "owns jobs"},
    bill: {x: 150, y: 350, w: 200, t: "billing-svc", s: "needs job data"},
    jdb: {x: 560, y: 120, w: 220, t: "jobs DB", s: "jobs table"},
    bdb: {x: 560, y: 350, w: 220, t: "billing DB", s: "invoices + job copy"},
    bus: {x: 980, y: 235, w: 220, t: "Events", s: "JobClosed"}
  },
  edges: [["jobs","jdb"],["bill","bdb"],["bill","jdb"],["jobs","bus"],["bus","bill"]],
  code: {
    shared: {f: "Shared database", l: "sql", c: `-- billing-svc, reaching into the jobs schema
SELECT j.id, j.tech_name, j.closed_at FROM jobs.jobs j WHERE j.status = 'CLOSED';
-- The jobs team renames tech_name -> billing breaks in production.
-- Nobody knew billing depended on it.`},
    own: {f: "Ownership", l: "text", c: `Each service's tables are private, like private fields of a class.
Other services use its API or its events, never its tables.
The owning team can change its schema freely behind that contract.`},
    api: {f: "Option 1: ask via API", l: "text", c: `billing -> GET jobs-svc/jobs/731 when it needs details
Simple, always fresh. Adds runtime coupling: jobs-svc must be up.`},
    events: {f: "Option 2: keep a local copy from events", l: "java", c: `@KafkaListener(topics = "job-events")
void on(JobClosed e) {
    jobCopies.upsert(new JobCopy(e.jobId(), e.technicianName(), e.closedAt()));
}
// billing keeps only the fields IT needs; works even if jobs-svc is down`},
    queries: {f: "Cross-service queries", l: "text", c: `"Revenue per technician per depot" needs jobs + billing + workforce.
Options: API composition in a BFF, a read model built from events (CQRS),
or a reporting warehouse fed by CDC. Not joins across service databases.`},
    infra: {f: "Doesn't mean one server each", l: "text", c: `Separate schemas or databases on the same PostgreSQL instance is fine,
with separate credentials so services CAN'T read each other's data.
The rule is about ownership, not hardware.`}
  },
  steps: [
    {path: ["bill", "jdb"], chip: "SELECT jobs.*", code: "shared", hl: [0, 1, 2, 3], k: "Shared DB",
     t: "Reading another service's tables couples you to its internals", b: "Billing queries the jobs table directly. When the jobs team renames a column, billing breaks, and nobody knew the dependency existed.",
     set: {bus: {cls: "dim"}, bill: {cls: "bad", s: "broken by a rename"}}},
    {path: ["jobs", "jdb"], chip: "private tables", code: "own", hl: [0, 1, 2], k: "Ownership",
     t: "Each service owns its data", b: "Treat a service's tables like private fields: only that service touches them. Its API and events are the public contract.",
     key: "Share data through contracts, never through tables.", set: {bill: {cls: ""}, jdb: {cls: "good"}}},
    {path: ["bill", "jobs"], chip: "GET /jobs/731", code: "api", hl: [0, 1], k: "API",
     t: "Ask the owner when you need data", b: "Billing can call the jobs API for details. Always fresh, but billing now depends on jobs being up."},
    {path: ["jobs", "bus", "bill", "bdb"], chip: "JobClosed", code: "events", hl: [0, 1, 2, 3, 4], k: "Events",
     t: "Or keep a local copy updated by events", b: "Billing listens for JobClosed and stores just the fields it needs. It can invoice even while jobs-svc is down. The copy is eventually consistent.",
     set: {bus: {cls: "good"}, bdb: {cls: "good"}, bill: {cls: "good"}}},
    {path: ["bdb", "bus"], chip: "reports?", code: "queries", hl: [0, 1, 2, 3], k: "Queries",
     t: "Cross-service reports use read models", b: "Queries spanning services are answered by API composition, by a read model built from events, or by a reporting warehouse, not by joining other services' databases."},
    {path: ["jdb", "bdb"], chip: "same server is OK", code: "infra", hl: [0, 1, 2], k: "Infra",
     t: "Separate ownership, not necessarily separate servers", b: "Schemas on a shared PostgreSQL instance are fine, as long as each service has credentials only for its own."}
  ]
});

lesson({
  id: "micro-ddd", title: "Domain-driven design: bounded contexts and aggregates",
  intro: "\"Job\" means different things to the workshop floor, to billing and to planning. Bounded contexts let each keep its own model, and aggregates protect each model's rules.",
  w: 1240, h: 470,
  frames: [{x: 30, y: 36, w: 370, h: 410, label: "Workshop context"}, {x: 430, y: 36, w: 370, h: 410, label: "Billing context"}, {x: 830, y: 36, w: 380, h: 410, label: "Planning context"}],
  nodes: {
    wjob: {x: 215, y: 130, w: 260, t: "Job", s: "tasks, parts, checklist"},
    agg: {x: 215, y: 330, w: 260, t: "Aggregate root", s: "Job guards its tasks"},
    bjob: {x: 615, y: 130, w: 260, t: "BillableJob", s: "labour hours, rates"},
    acl: {x: 615, y: 330, w: 260, t: "Translation", s: "anti-corruption layer"},
    pjob: {x: 1020, y: 130, w: 260, t: "PlannedSlot", s: "bay, date, crew"},
    ev: {x: 1020, y: 330, w: 260, t: "Domain events", s: "JobClosed, SlotMoved"}
  },
  edges: [["wjob","agg"],["agg","acl"],["acl","bjob"],["agg","ev"],["ev","pjob"]],
  code: {
    lang: {f: "Ubiquitous language", l: "text", c: `Workshop: a Job has tasks, parts issued, a checklist, a technician.
Billing:  a "job" is labour hours x rates + parts at cost + tax.
Planning: a "job" is a slot in a bay on a date with a crew.
One giant Job class serving all three becomes a mess.`},
    bc: {f: "Bounded contexts", l: "text", c: `A bounded context is a boundary inside which one model and one
vocabulary apply consistently. Usually one team, often one service.
Same word, different meaning across boundaries: that's fine.`},
    aggregate: {f: "Aggregate", l: "java", c: `public class Job {                       // aggregate root
    private final List<Task> tasks = new ArrayList<>();
    private JobStatus status;

    public void close() {
        if (tasks.stream().anyMatch(t -> !t.done()))
            throw new DomainException("All tasks must be done before closing");
        status = CLOSED;
        events.add(new JobClosed(id));
    }
    // Tasks are changed only through Job's methods: the rules live in one place
}`},
    rules: {f: "Aggregate rules of thumb", l: "text", c: `One transaction modifies one aggregate
Reference other aggregates by id, not object
Keep aggregates small; consistency between them is eventual (events)`},
    acl: {f: "Anti-corruption layer", l: "java", c: `// Billing translates the workshop's event into its own model
BillableJob from(JobClosed e, LabourRates rates) {
    return new BillableJob(e.jobId(), hours(e), rates.forDepot(e.depot()));
}
// Billing never imports workshop classes`},
    map: {f: "Context map", l: "text", c: `Workshop -> Billing   (events, translated by Billing's ACL)
Workshop -> Planning  (events: JobClosed frees the bay)
Drawing these relationships shows where service boundaries belong.`}
  },
  steps: [
    {path: ["wjob", "bjob", "pjob"], chip: "\"job\" ×3", code: "lang", hl: [0, 1, 2, 3], k: "Language",
     t: "One word, three meanings", b: "The workshop, billing and planning all talk about jobs, but care about completely different things. A single shared Job class tries to serve all of them and serves none well.",
     set: {agg: {cls: "dim"}, acl: {cls: "dim"}, ev: {cls: "dim"}}},
    {path: ["wjob"], chip: "bounded context", code: "bc", hl: [0, 1, 2], k: "Contexts",
     t: "Bounded contexts give each its own model", b: "Inside each boundary, one model and vocabulary apply. Billing's BillableJob and planning's PlannedSlot are separate, purpose-built models.",
     key: "Bounded contexts are the best guide to service boundaries.", set: {wjob: {cls: "good"}, bjob: {cls: "good"}, pjob: {cls: "good"}}},
    {path: ["wjob", "agg"], chip: "job.close()", code: "aggregate", hl: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], k: "Aggregate",
     t: "Aggregates guard business rules", b: "The Job aggregate root is the only way to change its tasks or status. \"All tasks done before closing\" is enforced in one method, not scattered across services.",
     set: {agg: {cls: "good"}}},
    {path: ["agg"], chip: "one per transaction", code: "rules", hl: [0, 1, 2], k: "Rules",
     t: "Keep aggregates small and separate", b: "Change one aggregate per transaction and refer to others by id. Consistency between aggregates comes through events."},
    {path: ["agg", "acl", "bjob"], chip: "translate", code: "acl", hl: [0, 1, 2, 3, 4], k: "Translate",
     t: "Translate at the boundary", b: "Billing turns the workshop's JobClosed event into its own BillableJob through an anti-corruption layer, so workshop changes don't leak into billing's model.",
     set: {acl: {cls: "good"}}},
    {path: ["agg", "ev", "pjob"], chip: "JobClosed", code: "map", hl: [0, 1, 2], k: "Context map",
     t: "Map how contexts relate", b: "A context map shows which contexts depend on which and how they communicate. It's a practical blueprint for services and team ownership.",
     set: {ev: {cls: "good"}}}
  ]
});

lesson({
  id: "micro-mesh", title: "Service mesh: sidecars, mTLS, traffic splitting",
  intro: "Every service needs retries, mTLS and metrics. Instead of each team coding them, a service mesh puts a proxy next to every pod and handles them uniformly.",
  w: 1240, h: 470,
  frames: [{x: 60, y: 120, w: 400, h: 220, label: "jobs pod"}, {x: 780, y: 120, w: 400, h: 220, label: "inventory pod"}],
  nodes: {
    app1: {x: 160, y: 230, w: 150, t: "jobs app", s: "plain HTTP"},
    sc1: {x: 360, y: 230, w: 150, t: "sidecar", s: "Envoy"},
    sc2: {x: 880, y: 230, w: 150, t: "sidecar", s: "Envoy"},
    app2: {x: 1080, y: 230, w: 150, t: "inventory", s: "v1 / v2"},
    cp: {x: 620, y: 410, w: 240, t: "Control plane", s: "istiod: policy, certs"}
  },
  edges: [["app1","sc1"],["sc1","sc2"],["sc2","app2"],["cp","sc1"],["cp","sc2"]],
  code: {
    sidecar: {f: "Sidecar proxies", l: "text", c: `Each pod gets a proxy container (Envoy) that intercepts all
inbound and outbound traffic. The app talks plain HTTP to localhost;
the proxy handles the network.`},
    mtls: {f: "Mutual TLS everywhere", l: "text", c: `Control plane issues each workload a short-lived certificate
(identity: spiffe://cluster/ns/jobs/sa/jobs-svc).
Proxies encrypt and authenticate every hop, automatically rotated.
Policy: "only jobs-svc may call inventory /reserve".`},
    traffic: {f: "Traffic splitting (Istio)", l: "yaml", c: `apiVersion: networking.istio.io/v1
kind: VirtualService
spec:
  hosts: [ inventory ]
  http:
    - route:
        - destination: { host: inventory, subset: v1 }
          weight: 95
        - destination: { host: inventory, subset: v2 }
          weight: 5
      retries: { attempts: 2, perTryTimeout: 300ms }
      timeout: 1s`},
    obs: {f: "Uniform telemetry", l: "text", c: `Every proxy reports request rate, errors and latency per route,
and propagates tracing headers, for every service, in every language.`},
    cost: {f: "Costs", l: "text", c: `Extra hop and CPU/memory per pod; another complex system to run.
Sidecar-less modes (Istio ambient, Cilium) reduce the overhead.
Worth it with many services and strict security needs;
overkill for a handful of services.`}
  },
  steps: [
    {path: ["app1", "sc1"], chip: "localhost", code: "sidecar", hl: [0, 1, 2], k: "Sidecar",
     t: "A proxy sits next to every app", b: "The mesh injects an Envoy proxy into each pod. The app makes ordinary calls; the proxy intercepts them and deals with the network.",
     set: {cp: {cls: "dim"}, sc1: {cls: "good"}}},
    {path: ["cp", "sc1", "cp", "sc2"], chip: "certificates", code: "mtls", hl: [0, 1, 2, 3], k: "Control plane",
     t: "The control plane configures every proxy", b: "It distributes routing rules and issues each workload a short-lived certificate that proves its identity.",
     set: {cp: {cls: "good"}, sc2: {cls: "good"}}},
    {path: ["sc1", "sc2"], chip: "mTLS", code: "mtls", hl: [2, 3], k: "mTLS",
     t: "Every hop is encrypted and authenticated", b: "Proxies use mutual TLS: both sides prove who they are. Policies can then say which services may call which, without any application code.",
     key: "A mesh gives you zero-trust networking without changing apps."},
    {path: ["sc1", "sc2", "app2"], chip: "95% v1 / 5% v2", code: "traffic", hl: [4, 5, 6, 7, 8, 9, 10, 11, 12], k: "Traffic",
     t: "Split traffic and set retries declaratively", b: "A routing rule sends 5% of traffic to inventory v2 for a canary, with retries and timeouts configured centrally rather than in each client.",
     set: {app2: {cls: "good", s: "5% on v2"}}},
    {path: ["sc1", "cp"], chip: "metrics + traces", code: "obs", hl: [0, 1], k: "Telemetry",
     t: "Consistent telemetry for every service", b: "Every proxy reports the same golden metrics and forwards trace headers, whatever language the service is written in."},
    {path: ["sc1", "sc2"], chip: "worth it?", code: "cost", hl: [0, 1, 2, 3], k: "Costs",
     t: "Powerful, and not free", b: "Sidecars add latency, resources and operational complexity. A mesh pays off with many services and strong security needs.",
     set: {sc1: {cls: ""}, sc2: {cls: ""}}}
  ]
});

lesson({
  id: "micro-strangler", title: "Strangler fig migration",
  intro: "A 10-year-old monolith runs the inventory system. Rewriting it in one go is too risky. Instead, route features one at a time to new services until the old system can be switched off.",
  w: 1240, h: 460,
  nodes: {
    users: {x: 130, y: 230, w: 180, t: "Users", s: "same URLs"},
    proxy: {x: 420, y: 230, w: 210, t: "Routing layer", s: "gateway / proxy"},
    mono: {x: 820, y: 110, w: 240, t: "Legacy monolith", s: "all features"},
    svc: {x: 820, y: 350, w: 240, t: "New stock service", s: "Spring Boot"},
    sync: {x: 1140, y: 230, w: 160, t: "Data sync", s: "CDC / events"}
  },
  edges: [["users","proxy"],["proxy","mono"],["proxy","svc"],["mono","sync"],["sync","svc"]],
  code: {
    idea: {f: "The idea", l: "text", c: `Like a strangler fig growing around a tree:
put a routing layer in front, build new pieces beside the old system,
move traffic over feature by feature, until the old one can be removed.
The system keeps working throughout.`},
    route: {f: "Routing rules", l: "yaml", c: `routes:
  - id: stock-new
    uri: http://stock-service
    predicates: [ Path=/api/stock/** ]
  - id: legacy
    uri: http://legacy-inventory
    predicates: [ Path=/** ]        # everything else, for now`},
    data: {f: "The hard part: data", l: "text", c: `Legacy and new code both need stock data during the transition.
Options: new service reads legacy DB at first (temporary!),
CDC from the legacy DB into the new service's DB,
then flip ownership: the new service becomes the source of truth.`},
    shadow: {f: "Reduce risk", l: "text", c: `Shadow traffic: send copies of requests to the new service,
compare responses, don't return them to users yet.
Then canary: 5% of depots, then 50%, then all.
Keep the legacy route ready for instant rollback.`},
    pick: {f: "What to move first", l: "text", c: `A well-bounded feature with clear value and few dependencies
(e.g. stock lookup) -- not the most tangled core on day one.
Each step delivers value; the project can pause safely.`},
    done: {f: "Finishing", l: "text", c: `When no route points at the monolith, decommission it.
Track remaining routes as a visible burn-down.
Many migrations stall at 80%: budget for the last mile.`}
  },
  steps: [
    {path: ["users", "proxy", "mono"], chip: "all traffic", code: "idea", hl: [0, 1, 2, 3], k: "Routing layer",
     t: "Put a routing layer in front first", b: "Users keep the same URLs. A gateway in front of the monolith gives you a single place to redirect individual features later.",
     set: {svc: {cls: "dim"}, sync: {cls: "dim"}, proxy: {cls: "good"}}},
    {path: ["proxy", "svc"], chip: "/api/stock/**", code: "route", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "First feature",
     t: "Move one feature at a time", b: "The new stock service handles /api/stock; everything else still goes to the monolith. Users notice nothing except, ideally, speed.",
     key: "Migrate incrementally behind a routing layer; never big-bang.", set: {svc: {cls: "good"}}},
    {path: ["mono", "sync", "svc"], chip: "CDC", code: "data", hl: [0, 1, 2, 3], k: "Data",
     t: "Keep data in sync during the transition", b: "Both systems need stock data for a while. Change data capture copies changes from the legacy database until the new service becomes the owner.",
     set: {sync: {cls: "good"}}},
    {path: ["proxy", "svc", "proxy", "mono"], chip: "shadow, compare", code: "shadow", hl: [0, 1, 2, 3], k: "De-risk",
     t: "Shadow, then canary", b: "Copy real traffic to the new service and compare its answers without showing them. Then switch a few depots, then more, with instant rollback available."},
    {path: ["proxy", "mono"], chip: "next feature", code: "pick", hl: [0, 1, 2], k: "Order",
     t: "Pick well-bounded features first", b: "Start where boundaries are clear and value is visible. Each step is useful on its own, so the migration can pause without leaving a mess.",
     set: {mono: {s: "fewer features"}}},
    {path: ["proxy", "svc"], chip: "monolith off", code: "done", hl: [0, 1, 2], k: "Finish",
     t: "Finish the last mile", b: "When no routes point at the monolith, switch it off. Tracking the remaining routes keeps the migration from stalling at 80%.",
     set: {mono: {cls: "dim", s: "decommissioned"}, svc: {cls: "good", s: "+ the other services"}}}
  ]
});
