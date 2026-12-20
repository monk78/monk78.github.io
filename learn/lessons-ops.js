// Module 12, containers, cloud, CI/CD and deployment.

lesson({
  id: "ops-docker", title: "Docker images, layers and multi-stage builds",
  intro: "A Spring Boot image that's 650 MB and rebuilds everything on every code change. Rebuild it with a multi-stage Dockerfile and layered jars: smaller, faster and safer.",
  w: 1240, h: 470,
  frames: [{x: 30, y: 36, w: 470, h: 410, label: "Stage 1: build"}, {x: 530, y: 36, w: 680, h: 410, label: "Stage 2: runtime image (layers)"}],
  nodes: {
    jdk: {x: 265, y: 130, w: 260, t: "JDK + Maven", s: "eclipse-temurin:21-jdk"},
    jar: {x: 265, y: 330, w: 260, t: "app.jar", s: "built + extracted"},
    base: {x: 870, y: 100, w: 300, t: "Base: JRE only", s: "temurin:21-jre"},
    deps: {x: 870, y: 190, w: 300, t: "dependencies/", s: "changes rarely"},
    loader: {x: 870, y: 280, w: 300, t: "spring-boot-loader/", s: "changes rarely"},
    app: {x: 870, y: 370, w: 300, t: "application/", s: "changes every commit"}
  },
  edges: [["jdk","jar"],["jar","deps"],["base","deps"],["deps","loader"],["loader","app"]],
  code: {
    naive: {f: "The naive Dockerfile", l: "dockerfile", c: `FROM eclipse-temurin:21-jdk
COPY . /src
RUN cd /src && ./mvnw package
CMD ["java", "-jar", "/src/target/app.jar"]
# ships the JDK, Maven, sources and caches: ~650 MB
# any code change invalidates the whole dependency layer`},
    multi: {f: "Multi-stage + layered jar", l: "dockerfile", c: `FROM eclipse-temurin:21-jdk AS build
WORKDIR /src
COPY pom.xml mvnw .mvn/ ./
RUN ./mvnw -q dependency:go-offline          # cached unless pom changes
COPY src ./src
RUN ./mvnw -q package -DskipTests && \\
    java -Djarmode=tools -jar target/app.jar extract --layers --launcher --destination /out

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /out/dependencies/ ./
COPY --from=build /out/spring-boot-loader/ ./
COPY --from=build /out/snapshot-dependencies/ ./
COPY --from=build /out/application/ ./
USER 10001
ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]`},
    layers: {f: "Why layers matter", l: "text", c: `Each instruction creates a layer, cached by content.
Order layers from least to most frequently changed:
a code change rebuilds and pushes only the small application/ layer
(a few hundred KB) instead of ~80 MB of dependencies.`},
    runtime: {f: "Runtime stage", l: "text", c: `JRE only: no compiler, no Maven, no sources
Run as a non-root user
Smaller image = faster pulls on deploy and autoscale,
fewer packages = fewer vulnerabilities to patch`},
    alt: {f: "Alternatives", l: "text", c: `./mvnw spring-boot:build-image   (Cloud Native Buildpacks: no Dockerfile)
Jib: builds layered images straight from Maven/Gradle, no Docker daemon
Distroless or minimal bases for an even smaller attack surface`},
    jvm: {f: "JVM in containers", l: "text", c: `Modern JVMs respect container memory limits.
-XX:MaxRAMPercentage=75 sizes the heap from the container limit,
leaving room for metaspace, threads and native memory.`}
  },
  steps: [
    {path: ["jdk", "jar"], chip: "650 MB", code: "naive", hl: [0, 1, 2, 3, 4, 5], k: "Naive",
     t: "One stage ships everything", b: "Building inside the final image ships the JDK, Maven, source code and caches. Any code change invalidates the expensive layers.",
     set: {base: {cls: "dim"}, deps: {cls: "dim"}, loader: {cls: "dim"}, app: {cls: "dim"}, jdk: {cls: "bad"}}},
    {path: ["jdk", "jar"], chip: "stage 1", code: "multi", hl: [0, 1, 2, 3, 4, 5, 6], k: "Build stage",
     t: "Build in one stage", b: "The first stage has the JDK and Maven. Copying the pom before the sources lets Docker cache downloaded dependencies until the pom changes. The jar is then extracted into layers.",
     set: {jdk: {cls: "good"}, jar: {cls: "good"}}},
    {path: ["jar", "deps", "loader", "app"], chip: "COPY --from=build", code: "multi", hl: [8, 9, 10, 11, 12, 13, 14, 15], k: "Runtime stage",
     t: "Copy only what runs into a slim image", b: "The final image starts from a JRE and copies the extracted layers, ordered from rarely to frequently changing, then runs as a non-root user.",
     set: {base: {cls: "good"}, deps: {cls: "good"}, loader: {cls: "good"}, app: {cls: "good"}}},
    {path: ["app"], chip: "only this layer changes", code: "layers", hl: [0, 1, 2, 3], k: "Layers",
     t: "A code change ships one small layer", b: "Dependencies sit in their own cached layer. A typical commit rebuilds and pushes only the application layer, a few hundred kilobytes.",
     key: "Order layers by how often they change.", set: {deps: {cls: "", s: "cached"}, loader: {cls: "", s: "cached"}}},
    {path: ["base"], chip: "JRE, non-root", code: "runtime", hl: [0, 1, 2, 3], k: "Security",
     t: "Smaller images are faster and safer", b: "No compiler or build tools means fewer vulnerabilities, and smaller images start pods faster during deploys and autoscaling.",
     set: {base: {cls: "good", s: "~200 MB total"}}},
    {path: ["jdk", "base"], chip: "buildpacks / Jib", code: "alt", hl: [0, 1, 2], k: "Alternatives",
     t: "Or let tools build it for you", b: "Buildpacks and Jib produce well-layered images without a Dockerfile."},
    {path: ["app"], chip: "MaxRAMPercentage", code: "jvm", hl: [0, 1, 2], k: "JVM",
     t: "Size the heap from the container limit", b: "Set the heap as a percentage of container memory, leaving room for non-heap memory, so pods aren't killed for exceeding their limit."}
  ]
});

lesson({
  id: "ops-compose", title: "Docker Compose for local development",
  intro: "A new developer clones the jobs service and needs PostgreSQL, Redis and Kafka running. One compose file and one command give everyone the same local stack.",
  w: 1240, h: 450,
  nodes: {
    dev: {x: 140, y: 225, w: 190, t: "Developer", s: "docker compose up"},
    app: {x: 480, y: 225, w: 210, t: "jobs-svc", s: "in the IDE"},
    pg: {x: 880, y: 90, w: 220, t: "postgres:16", s: "port 5432"},
    redis: {x: 880, y: 225, w: 220, t: "redis:7", s: "port 6379"},
    kafka: {x: 880, y: 360, w: 220, t: "kafka (KRaft)", s: "port 9092"}
  },
  edges: [["dev","app"],["app","pg"],["app","redis"],["app","kafka"]],
  code: {
    file: {f: "compose.yaml", l: "yaml", c: `services:
  postgres:
    image: postgres:16
    environment: { POSTGRES_DB: jobs, POSTGRES_USER: jobs, POSTGRES_PASSWORD: local-only }
    ports: [ "5432:5432" ]
    volumes: [ pgdata:/var/lib/postgresql/data ]
    healthcheck: { test: ["CMD", "pg_isready", "-U", "jobs"], interval: 5s }
  redis:
    image: redis:7
    ports: [ "6379:6379" ]
  kafka:
    image: apache/kafka:3.9.0          # KRaft mode, no ZooKeeper
    ports: [ "9092:9092" ]
volumes:
  pgdata: {}`},
    up: {f: "Commands", l: "bash", c: `docker compose up -d        # start everything in the background
docker compose ps           # health and ports
docker compose logs -f kafka
docker compose down -v      # stop and wipe volumes (fresh start)`},
    boot: {f: "Spring Boot integration", l: "xml", c: `<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-docker-compose</artifactId>
  <optional>true</optional>
</dependency>
<!-- Boot finds compose.yaml, starts it with the app, waits for health,
     and configures datasource/redis/kafka connection details itself -->`},
    whole: {f: "Running the whole system", l: "text", c: `Add the app itself (and other services) as images to run everything
for demos or end-to-end checks. depends_on with condition:
service_healthy orders startup.`},
    limits: {f: "Limits", l: "text", c: `Compose is for local dev and simple CI, not production orchestration.
Local != production: same major versions, but no replicas,
no real network policies, no autoscaling.
Integration tests: prefer Testcontainers (per-test, isolated).`}
  },
  steps: [
    {path: ["dev", "app"], chip: "needs 3 services", code: "file", hl: [0], k: "Problem",
     t: "Every developer needs the same dependencies", b: "Installing PostgreSQL, Redis and Kafka by hand takes hours and drifts between machines.",
     set: {pg: {cls: "dim"}, redis: {cls: "dim"}, kafka: {cls: "dim"}}},
    {path: ["app", "pg", "app", "redis", "app", "kafka"], chip: "compose.yaml", code: "file", hl: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], k: "Compose file",
     t: "Describe the stack in one file", b: "compose.yaml lists each service with its image version, settings, ports, persistent volumes and health checks. It lives in the repository with the code.",
     key: "Your local environment, as code.", set: {pg: {cls: "good"}, redis: {cls: "good"}, kafka: {cls: "good"}}},
    {path: ["dev", "app"], chip: "up -d", code: "up", hl: [0, 1, 2, 3], k: "Run",
     t: "One command to start, one to reset", b: "Start everything, check health, follow logs, and tear down with volumes for a clean slate."},
    {path: ["app", "pg"], chip: "auto-configured", code: "boot", hl: [0, 1, 2, 3, 4, 5, 6], k: "Boot",
     t: "Spring Boot can manage it for you", b: "With the docker-compose module, starting the app starts the compose stack, waits until it's healthy and wires connection details automatically.",
     set: {app: {cls: "good"}}},
    {path: ["dev", "app", "kafka"], chip: "full system", code: "whole", hl: [0, 1, 2], k: "Whole system",
     t: "Run other services too when needed", b: "Add other services' images to run an end-to-end flow locally, ordering startup with health conditions."},
    {path: ["app"], chip: "dev only", code: "limits", hl: [0, 1, 2, 3], k: "Limits",
     t: "Compose is for development", b: "It's not a production orchestrator. For automated integration tests, Testcontainers gives each test run its own isolated containers."}
  ]
});

lesson({
  id: "ops-k8s", title: "Kubernetes building blocks",
  intro: "Deploy the jobs service to Kubernetes and follow a request from the internet to a container. Each object has one job: Deployment, Pod, Service, Ingress, ConfigMap, Secret.",
  w: 1260, h: 470,
  nodes: {
    user: {x: 110, y: 235, w: 160, t: "User", s: "HTTPS"},
    ing: {x: 360, y: 235, w: 190, t: "Ingress", s: "host + path rules"},
    svc: {x: 630, y: 235, w: 190, t: "Service", s: "stable name + IP"},
    p1: {x: 920, y: 100, w: 200, t: "Pod 1", s: "jobs container"},
    p2: {x: 920, y: 235, w: 200, t: "Pod 2", s: "jobs container"},
    p3: {x: 920, y: 370, w: 200, t: "Pod 3", s: "jobs container"},
    dep: {x: 1180, y: 235, w: 150, t: "Deployment", s: "replicas: 3"}
  },
  edges: [["user","ing"],["ing","svc"],["svc","p1"],["svc","p2"],["svc","p3"],["dep","p1"],["dep","p2"],["dep","p3"]],
  code: {
    pod: {f: "Pod", l: "text", c: `Smallest unit: one (or a few tightly coupled) containers sharing a
network namespace and volumes. Pods are disposable: they die and get
replaced with new IPs. You almost never create them directly.`},
    dep: {f: "Deployment", l: "yaml", c: `apiVersion: apps/v1
kind: Deployment
metadata: { name: jobs }
spec:
  replicas: 3
  selector: { matchLabels: { app: jobs } }
  template:
    metadata: { labels: { app: jobs } }
    spec:
      containers:
        - name: jobs
          image: asia-south1-docker.pkg.dev/acme/apps/jobs:1.42
          ports: [ { containerPort: 8080 } ]
          resources: { requests: { cpu: 500m, memory: 768Mi }, limits: { memory: 768Mi } }
          envFrom: [ { configMapRef: { name: jobs-config } }, { secretRef: { name: jobs-db } } ]`},
    reconcile: {f: "Desired state", l: "text", c: `You declare "3 replicas of image 1.42". Controllers continuously
compare actual with desired: a pod dies -> a new one is created;
a node dies -> pods are rescheduled elsewhere. This loop is Kubernetes.`},
    svc: {f: "Service", l: "yaml", c: `apiVersion: v1
kind: Service
metadata: { name: jobs }
spec:
  selector: { app: jobs }          # all ready pods with this label
  ports: [ { port: 80, targetPort: 8080 } ]
# DNS: jobs.default.svc.cluster.local -> load-balanced to the pods`},
    ing: {f: "Ingress", l: "yaml", c: `apiVersion: networking.k8s.io/v1
kind: Ingress
spec:
  tls: [ { hosts: [ api.acme.com ], secretName: api-tls } ]
  rules:
    - host: api.acme.com
      http: { paths: [ { path: /jobs, pathType: Prefix,
                         backend: { service: { name: jobs, port: { number: 80 } } } } ] }
# (Gateway API is the newer, richer alternative)`},
    cfg: {f: "ConfigMap and Secret", l: "text", c: `ConfigMap: non-secret settings injected as env vars or files
Secret: base64-encoded (NOT encrypted by default!) sensitive values;
enable encryption at rest and prefer an external secret manager.`}
  },
  steps: [
    {path: ["p1"], chip: "container", code: "pod", hl: [0, 1, 2], k: "Pod",
     t: "Pods run your containers", b: "A pod wraps one container, here the jobs service. Pods are disposable and get new IP addresses when replaced.",
     set: {ing: {cls: "dim"}, svc: {cls: "dim"}, dep: {cls: "dim"}, p2: {cls: "dim"}, p3: {cls: "dim"}, p1: {cls: "good"}}},
    {path: ["dep", "p1", "dep", "p2", "dep", "p3"], chip: "replicas: 3", code: "dep", hl: [0, 1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 14], k: "Deployment",
     t: "A Deployment keeps the right pods running", b: "It declares the image, replica count, resources and configuration. Kubernetes creates three pods and manages rolling updates.",
     set: {dep: {cls: "good"}, p2: {cls: "good"}, p3: {cls: "good"}}},
    {path: ["dep", "p2"], chip: "pod died → new pod", code: "reconcile", hl: [0, 1, 2], k: "Reconcile",
     t: "Controllers reconcile desired and actual state", b: "When a pod or node dies, the controller notices the difference from the declared state and creates a replacement. You describe what you want, not the steps.",
     key: "Kubernetes is a loop that makes reality match your YAML.", set: {p2: {cls: "good", s: "replaced"}}},
    {path: ["svc", "p1", "svc", "p2", "svc", "p3"], chip: "jobs:80", code: "svc", hl: [0, 1, 2, 3, 4, 5, 6], k: "Service",
     t: "A Service gives the pods one stable address", b: "The Service selects ready pods by label and load-balances across them under a fixed DNS name, however often pods change.",
     set: {svc: {cls: "good"}, p2: {s: "jobs container"}}},
    {path: ["user", "ing", "svc"], chip: "api.acme.com/jobs", code: "ing", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Ingress",
     t: "Ingress brings outside traffic in", b: "An Ingress terminates TLS for api.acme.com and routes /jobs to the jobs Service. The Gateway API is the newer alternative.",
     set: {ing: {cls: "good"}, user: {cls: "good"}}},
    {path: ["dep", "p1"], chip: "envFrom", code: "cfg", hl: [0, 1, 2], k: "Config",
     t: "Configuration comes from ConfigMaps and Secrets", b: "Settings and credentials are injected at runtime. Kubernetes Secrets are only encoded, not encrypted, unless you enable encryption or use an external manager."}
  ]
});

lesson({
  id: "ops-probes", title: "Liveness, readiness and startup probes",
  intro: "Three probes, three questions: has the app finished starting? Should it get traffic right now? Is it stuck and needs restarting? Getting them wrong causes outages.",
  w: 1240, h: 460,
  nodes: {
    kubelet: {x: 140, y: 230, w: 200, t: "kubelet", s: "runs the probes"},
    startup: {x: 540, y: 100, w: 240, t: "startupProbe", s: "finished booting?"},
    ready: {x: 540, y: 230, w: 240, t: "readinessProbe", s: "send traffic?"},
    live: {x: 540, y: 360, w: 240, t: "livenessProbe", s: "stuck? restart"},
    svc: {x: 960, y: 230, w: 220, t: "Service endpoints", s: "who gets traffic"},
    restart: {x: 960, y: 380, w: 220, t: "Container restart", s: "last resort"}
  },
  edges: [["kubelet","startup"],["kubelet","ready"],["kubelet","live"],["ready","svc"],["live","restart"]],
  code: {
    yaml: {f: "Probes for a Spring Boot app", l: "yaml", c: `startupProbe:
  httpGet: { path: /actuator/health/liveness, port: 8080 }
  periodSeconds: 5
  failureThreshold: 30            # allow up to 150 s to start
readinessProbe:
  httpGet: { path: /actuator/health/readiness, port: 8080 }
  periodSeconds: 5
livenessProbe:
  httpGet: { path: /actuator/health/liveness, port: 8080 }
  periodSeconds: 10
  failureThreshold: 3`},
    startup: {f: "Startup probe", l: "text", c: `While it hasn't succeeded, liveness and readiness are NOT run.
Slow-starting apps (migrations, cache warm-up) aren't killed
by an impatient liveness probe during boot.`},
    ready: {f: "Readiness", l: "text", c: `Failing readiness removes the pod from Service endpoints:
no new traffic, but the container keeps running.
Spring Boot: readiness = ACCEPTING_TRAFFIC after startup,
REFUSING_TRAFFIC during graceful shutdown.`},
    live: {f: "Liveness", l: "text", c: `Failing liveness RESTARTS the container.
Use it only for "this process is broken and won't recover by itself"
(deadlock, wedged event loop). Spring's liveness state reflects that.`},
    trap: {f: "The classic mistake", l: "text", c: `Putting the database check in LIVENESS:
DB slow -> every pod fails liveness -> all restart together ->
cold caches + connection storm -> outage gets worse.
Dependencies belong (carefully) in readiness, if anywhere.`}
  },
  steps: [
    {path: ["kubelet", "startup"], chip: "booting…", code: "yaml", hl: [0, 1, 2, 3], k: "Config",
     t: "Three probes, three different questions", b: "Spring Boot exposes liveness and readiness health groups; Kubernetes probes them with different thresholds and consequences.",
     set: {svc: {cls: "dim"}, restart: {cls: "dim"}, startup: {cls: "good"}}},
    {path: ["kubelet", "startup"], chip: "up to 150 s", code: "startup", hl: [0, 1, 2], k: "Startup",
     t: "The startup probe protects slow boots", b: "Until the startup probe succeeds, the other probes are paused, so an app running migrations isn't killed halfway through starting.",
     set: {startup: {cls: "good", s: "started"}}},
    {path: ["kubelet", "ready", "svc"], chip: "ACCEPTING_TRAFFIC", code: "ready", hl: [0, 1, 2, 3], k: "Readiness",
     t: "Readiness controls traffic, not restarts", b: "When ready, the pod joins the Service endpoints. If readiness fails, traffic stops but the container keeps running, for example while warming up or shutting down.",
     key: "Readiness: send me traffic or not. Liveness: restart me or not.", set: {ready: {cls: "good"}, svc: {cls: "good"}}},
    {path: ["kubelet", "live", "restart"], chip: "deadlocked", code: "live", hl: [0, 1, 2], k: "Liveness",
     t: "Liveness restarts a stuck process", b: "Liveness should fail only when the process can't recover on its own, like a deadlock. Then a restart is the right fix.",
     set: {live: {cls: "good"}, restart: {cls: "good"}}},
    {path: ["live", "restart"], chip: "DB in liveness?", code: "trap", hl: [0, 1, 2, 3], k: "Trap",
     t: "Never put dependencies in liveness", b: "If liveness checks the database, a slow database restarts every pod at once, turning a slowdown into a full outage with cold caches and connection storms.",
     set: {live: {cls: "bad", s: "all pods restart!"}, restart: {cls: "bad"}}}
  ]
});

lesson({
  id: "ops-deploy", title: "Deployment strategies: rolling, blue-green, canary",
  intro: "Version 1.43 of the jobs service is ready. Three ways to replace 1.42 in production, each trading speed, cost and risk differently.",
  w: 1240, h: 470,
  frames: [{x: 30, y: 36, w: 380, h: 410, label: "Rolling"}, {x: 430, y: 36, w: 380, h: 410, label: "Blue-green"}, {x: 830, y: 36, w: 380, h: 410, label: "Canary"}],
  nodes: {
    r1: {x: 220, y: 130, w: 260, t: "v1.42 ×4 → ×2", s: "replaced gradually"},
    r2: {x: 220, y: 320, w: 260, t: "v1.43 ×0 → ×2", s: "maxSurge / maxUnavailable"},
    blue: {x: 620, y: 130, w: 260, t: "Blue: v1.42", s: "live"},
    green: {x: 620, y: 320, w: 260, t: "Green: v1.43", s: "full copy, idle"},
    c1: {x: 1020, y: 130, w: 260, t: "v1.42", s: "95% of traffic"},
    c2: {x: 1020, y: 320, w: 260, t: "v1.43 canary", s: "5% of traffic"}
  },
  edges: [["r1","r2"],["blue","green"],["c1","c2"]],
  code: {
    rolling: {f: "Rolling update (Kubernetes default)", l: "yaml", c: `strategy:
  type: RollingUpdate
  rollingUpdate: { maxSurge: 25%, maxUnavailable: 0 }
# Start a new pod, wait for readiness, remove an old one, repeat.
# No extra capacity needed; old and new versions run side by side.
# Rollback = roll forward to the old image (takes as long as the rollout).`},
    bg: {f: "Blue-green", l: "text", c: `Run a full copy of the new version (green) next to the live one (blue).
Test green, then switch ALL traffic at the router in one step.
Instant rollback: switch back. Cost: double capacity during the release.
Database must work with both versions.`},
    canary: {f: "Canary", l: "text", c: `Send a small slice (1%, 5%, 25%...) to the new version.
Compare its error rate and latency with the old version.
Healthy -> increase; unhealthy -> route everything back.
Limits the blast radius of a bad release to a few users.`},
    auto: {f: "Automated analysis", l: "text", c: `Argo Rollouts / Flagger: step weights automatically and query
Prometheus: if v1.43's 5xx rate or p99 is worse than v1.42's
beyond a threshold, abort and roll back without a human.`},
    compat: {f: "Prerequisite for all of them", l: "text", c: `Old and new versions run at the same time:
APIs, events and the database schema must be compatible both ways
(expand/contract migrations, tolerant readers).`}
  },
  steps: [
    {path: ["r1", "r2"], chip: "one pod at a time", code: "rolling", hl: [0, 1, 2, 3, 4, 5, 6], k: "Rolling",
     t: "Rolling: replace pods gradually", b: "Kubernetes adds a new pod, waits until it's ready, then removes an old one, until all run v1.43. No extra capacity, but rollback is just as gradual.",
     set: {blue: {cls: "dim"}, green: {cls: "dim"}, c1: {cls: "dim"}, c2: {cls: "dim"}, r2: {cls: "good"}}},
    {path: ["blue", "green"], chip: "switch router", code: "bg", hl: [0, 1, 2, 3], k: "Blue-green",
     t: "Blue-green: switch all traffic at once", b: "A complete green environment runs v1.43. After testing, the router flips all traffic from blue to green. Rolling back is flipping again, instantly, at the cost of double capacity.",
     set: {r1: {cls: "dim"}, r2: {cls: "dim"}, blue: {cls: "", s: "standby"}, green: {cls: "good", s: "live"}}},
    {path: ["c1", "c2"], chip: "5% → 25% → 100%", code: "canary", hl: [0, 1, 2, 3], k: "Canary",
     t: "Canary: try it on a few users first", b: "A small share of traffic goes to v1.43. If its metrics match the old version, the share grows step by step; if not, traffic returns to v1.42 and only a few users noticed.",
     key: "Canaries limit the blast radius of a bad release.", set: {blue: {cls: "dim"}, green: {cls: "dim"}, c1: {cls: ""}, c2: {cls: "good"}}},
    {path: ["c2", "c1"], chip: "p99 worse: abort", code: "auto", hl: [0, 1, 2], k: "Automate",
     t: "Let metrics decide automatically", b: "Progressive delivery tools compare the canary's error rate and latency with the stable version and roll back on their own when it's worse.",
     set: {c2: {cls: "bad", s: "aborted"}, c1: {cls: "good", s: "100% again"}}},
    {path: ["r1", "blue", "c1"], chip: "both versions live", code: "compat", hl: [0, 1, 2], k: "Compatibility",
     t: "Every strategy needs compatibility", b: "During any rollout, old and new versions coexist, so APIs, events and the schema must work for both.",
     set: {r1: {cls: ""}, r2: {cls: ""}, blue: {cls: ""}, green: {cls: ""}, c2: {cls: ""}}}
  ]
});

lesson({
  id: "ops-envs", title: "Environments and promotion",
  intro: "One build artifact moves from dev to staging to production, gaining confidence at each step. What each environment is for, and what promotes a release to the next.",
  w: 1260, h: 440,
  nodes: {
    ci: {x: 120, y: 220, w: 170, t: "CI build", s: "image jobs:1.43"},
    dev: {x: 400, y: 220, w: 190, t: "Dev", s: "every merge"},
    stg: {x: 700, y: 220, w: 190, t: "Staging", s: "prod-like"},
    prod: {x: 1000, y: 220, w: 190, t: "Production", s: "canary → all"},
    gate: {x: 700, y: 380, w: 260, t: "Promotion gates", s: "tests, approvals, metrics"}
  },
  edges: [["ci","dev"],["dev","stg"],["stg","prod"],["stg","gate"]],
  code: {
    once: {f: "Build once, promote the same artifact", l: "text", c: `CI builds jobs:1.43 ONCE (tagged with the commit SHA).
Every environment runs that exact image; only config differs.
Rebuilding per environment means production runs something untested.`},
    dev: {f: "Dev", l: "text", c: `Deployed automatically on every merge to main.
Integration with other services' dev versions; may be unstable.
Fast feedback for developers.`},
    stg: {f: "Staging", l: "text", c: `As close to production as you can afford: same Kubernetes setup,
same config shape, realistic (anonymised) data volumes.
End-to-end tests, performance checks, migration rehearsals.`},
    gates: {f: "Promotion gates", l: "text", c: `Automated: unit + integration tests, contract tests, vulnerability
scan, e2e suite on staging, no new alerts for 30 minutes
Manual (where required): change approval for regulated systems
Recorded: who promoted what, when (audit trail)`},
    prod: {f: "Production", l: "text", c: `Canary first, watch SLO metrics, then full rollout.
Feature flags decouple deploy (code is there) from release
(users see it).`},
    drift: {f: "Avoiding drift", l: "text", c: `Environments defined as code (Terraform, Helm/Kustomize overlays)
Config differences reviewed in Git, minimal and explicit
Data: never copy raw production personal data into lower environments`}
  },
  steps: [
    {path: ["ci", "dev"], chip: "jobs:1.43 (sha a1f3)", code: "once", hl: [0, 1, 2], k: "Build once",
     t: "One artifact for every environment", b: "CI builds the image once, tagged by commit. The same image is promoted through each environment with only configuration changing.",
     key: "Promote artifacts, don't rebuild them.", set: {stg: {cls: "dim"}, prod: {cls: "dim"}, gate: {cls: "dim"}, dev: {cls: "good"}}},
    {path: ["dev"], chip: "every merge", code: "dev", hl: [0, 1, 2], k: "Dev",
     t: "Dev: fast, automatic, a bit unstable", b: "Every merge deploys to dev so developers see their change working with other services within minutes."},
    {path: ["dev", "stg"], chip: "promote", code: "stg", hl: [0, 1, 2, 3], k: "Staging",
     t: "Staging: as production-like as possible", b: "The same platform setup and realistic data volumes, where end-to-end tests, performance checks and migration rehearsals run.",
     set: {stg: {cls: "good"}}},
    {path: ["stg", "gate"], chip: "all checks green", code: "gates", hl: [0, 1, 2, 3, 4], k: "Gates",
     t: "Gates decide what moves forward", b: "Automated tests, scans and a quiet period on staging, plus approvals where regulation requires them. Every promotion is recorded.",
     set: {gate: {cls: "good"}}},
    {path: ["stg", "prod"], chip: "canary 5%", code: "prod", hl: [0, 1, 2], k: "Production",
     t: "Production: canary, then everyone", b: "Even after all gates, release to a small slice first. Feature flags separate deploying code from exposing features.",
     set: {prod: {cls: "good"}}},
    {path: ["dev", "stg", "prod"], chip: "env as code", code: "drift", hl: [0, 1, 2], k: "Drift",
     t: "Keep environments from drifting apart", b: "Define every environment in code with small, reviewed differences, and never copy raw production personal data downward."}
  ]
});

lesson({
  id: "ops-gcp", title: "GCP essentials: GKE, Cloud SQL, Pub/Sub, IAM",
  intro: "The jobs platform on Google Cloud: which managed service does what, and how they connect securely. The same patterns map to AWS and Azure.",
  w: 1260, h: 470,
  nodes: {
    lb: {x: 120, y: 235, w: 180, t: "Cloud Load Balancing", s: "HTTPS, global"},
    gke: {x: 430, y: 235, w: 210, t: "GKE", s: "jobs, inventory pods"},
    sql: {x: 800, y: 90, w: 210, t: "Cloud SQL", s: "PostgreSQL, HA"},
    ps: {x: 800, y: 235, w: 210, t: "Pub/Sub", s: "job-events"},
    gcs: {x: 800, y: 380, w: 210, t: "Cloud Storage", s: "photos, exports"},
    iam: {x: 1140, y: 235, w: 180, t: "IAM", s: "Workload Identity"}
  },
  edges: [["lb","gke"],["gke","sql"],["gke","ps"],["gke","gcs"],["iam","gke"]],
  code: {
    gke: {f: "GKE", l: "text", c: `Managed Kubernetes: Google runs the control plane.
Standard (you manage node pools) or Autopilot (pay per pod,
Google manages nodes). Regional clusters spread across zones.
Artifact Registry holds the images.`},
    sql: {f: "Cloud SQL", l: "text", c: `Managed PostgreSQL/MySQL: backups, point-in-time recovery,
HA with a standby in another zone, read replicas, patching.
Connect via private IP + the Cloud SQL Java connector or Auth Proxy
(IAM-authenticated, encrypted). Bigger scale: AlloyDB, Spanner.`},
    ps: {f: "Pub/Sub", l: "java", c: `// spring-cloud-gcp-starter-pubsub
pubSubTemplate.publish("job-events", jobClosedJson);

@Bean MessageReceiver: subscriptions, ack deadlines, dead-letter topics,
ordering keys for per-job ordering, push or pull delivery.`},
    gcs: {f: "Cloud Storage", l: "text", c: `Object storage for photos, exports, backups.
Signed URLs for direct uploads/downloads from clients.
Lifecycle rules move old objects to cheaper classes or delete them.`},
    iam: {f: "IAM and Workload Identity", l: "text", c: `Each service gets its own Google service account, mapped to its
Kubernetes service account (Workload Identity): no key files.
Grant narrow roles: jobs-sa may publish to job-events and connect
to the jobs DB, nothing else.`},
    ops: {f: "Around it", l: "text", c: `Cloud Logging/Monitoring/Trace (or Prometheus + Grafana via
Managed Service for Prometheus), Secret Manager, Cloud Armor (WAF),
VPC with private service access, budgets and billing alerts.`}
  },
  steps: [
    {path: ["lb", "gke"], chip: "HTTPS", code: "gke", hl: [0, 1, 2, 3], k: "GKE",
     t: "GKE runs the services", b: "A regional GKE cluster spreads pods across zones. Autopilot removes node management; images come from Artifact Registry.",
     set: {sql: {cls: "dim"}, ps: {cls: "dim"}, gcs: {cls: "dim"}, iam: {cls: "dim"}, gke: {cls: "good"}}},
    {path: ["gke", "sql"], chip: "private IP + connector", code: "sql", hl: [0, 1, 2, 3, 4], k: "Cloud SQL",
     t: "Cloud SQL provides managed PostgreSQL", b: "Backups, point-in-time recovery, zonal failover and replicas are managed for you. Services connect privately with IAM-authenticated connectors.",
     set: {sql: {cls: "good"}}},
    {path: ["gke", "ps"], chip: "job-events", code: "ps", hl: [0, 1, 2, 3, 4], k: "Pub/Sub",
     t: "Pub/Sub carries events between services", b: "A managed, autoscaling messaging service with subscriptions, dead-letter topics and ordering keys, used through Spring Cloud GCP.",
     set: {ps: {cls: "good"}}},
    {path: ["gke", "gcs"], chip: "signed URL", code: "gcs", hl: [0, 1, 2], k: "Storage",
     t: "Cloud Storage holds files", b: "Photos and exports go to buckets, uploaded directly by clients with signed URLs, with lifecycle rules controlling cost.",
     set: {gcs: {cls: "good"}}},
    {path: ["iam", "gke", "sql", "gke", "ps"], chip: "jobs-sa", code: "iam", hl: [0, 1, 2, 3], k: "IAM",
     t: "IAM ties it together without keys", b: "Workload Identity maps each Kubernetes service account to a Google identity with narrowly scoped roles. No key files to leak.",
     key: "Give every service its own identity with least privilege.", set: {iam: {cls: "good"}}},
    {path: ["lb", "gke"], chip: "logging, WAF, budgets", code: "ops", hl: [0, 1, 2, 3], k: "Around it",
     t: "Managed operations services complete the picture", b: "Logging, monitoring, tracing, secrets, a web application firewall, private networking and billing alerts round out a production setup."}
  ]
});

lesson({
  id: "ops-scheduling", title: "Kubernetes scheduling and autoscaling",
  intro: "Traffic doubles at shift change. Watch the HorizontalPodAutoscaler add pods, the scheduler place them using resource requests, and the cluster autoscaler add a node when nothing fits.",
  w: 1260, h: 470,
  nodes: {
    hpa: {x: 130, y: 120, w: 200, t: "HPA", s: "CPU 85% → scale"},
    sched: {x: 130, y: 360, w: 200, t: "Scheduler", s: "places pods"},
    n1: {x: 560, y: 120, w: 240, t: "Node 1", s: "3.6 / 4 CPU requested"},
    n2: {x: 560, y: 360, w: 240, t: "Node 2", s: "3.8 / 4 CPU requested"},
    pending: {x: 940, y: 240, w: 220, t: "Pending pod", s: "doesn't fit"},
    ca: {x: 1160, y: 380, w: 170, t: "Node 3", s: "added by CA"}
  },
  edges: [["hpa","sched"],["sched","n1"],["sched","n2"],["sched","pending"],["pending","ca"]],
  code: {
    req: {f: "Requests and limits", l: "yaml", c: `resources:
  requests: { cpu: 500m, memory: 768Mi }   # what the scheduler reserves
  limits:   { memory: 768Mi }              # exceeding memory -> OOMKilled
# CPU limits throttle; many teams set CPU requests but no CPU limit.
# Requests too low -> overcommitted nodes; too high -> wasted money.`},
    hpa: {f: "HorizontalPodAutoscaler", l: "yaml", c: `minReplicas: 4
maxReplicas: 30
metrics:
  - type: Resource
    resource: { name: cpu, target: { type: Utilization, averageUtilization: 65 } }
# Utilization is relative to REQUESTS. desired = current x (actual / target)
# 6 pods at 85% vs 65% target -> ceil(6 x 85/65) = 8 pods`},
    sched: {f: "Scheduling", l: "text", c: `For each new pod the scheduler filters nodes with enough unreserved
requests (and matching affinity/taints), then scores them
(spread, balance) and binds the pod to the best node.`},
    spread: {f: "Spreading for resilience", l: "yaml", c: `topologySpreadConstraints:
  - maxSkew: 1
    topologyKey: topology.kubernetes.io/zone
    whenUnsatisfiable: DoNotSchedule
    labelSelector: { matchLabels: { app: jobs } }
# plus a PodDisruptionBudget: minAvailable: 75%`},
    ca: {f: "Cluster autoscaler", l: "text", c: `Pods stuck Pending because no node has room -> add a node
(takes a minute or two). Nodes underused for a while -> drain and remove.
GKE Autopilot does this implicitly.`},
    custom: {f: "Scaling on the right signal", l: "text", c: `CPU is a proxy. Better signals: requests/s per pod, queue lag
(KEDA scales consumers on Kafka/PubSub lag), latency.
Scale-up fast, scale-down slowly (stabilization windows).`}
  },
  steps: [
    {path: ["sched", "n1"], chip: "requests: 500m", code: "req", hl: [0, 1, 2, 3, 4, 5], k: "Requests",
     t: "Requests decide where pods fit", b: "Each pod requests CPU and memory. The scheduler reserves those amounts on a node. A memory limit protects the node; exceeding it gets the container killed.",
     set: {hpa: {cls: "dim"}, pending: {cls: "dim"}, ca: {cls: "dim"}}},
    {path: ["hpa"], chip: "6 → 8 pods", code: "hpa", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "HPA",
     t: "The HPA adds pods when load rises", b: "Average CPU is 85% of requests against a 65% target, so the HPA scales from six to eight pods. Utilisation is measured against requests, so accurate requests matter.",
     set: {hpa: {cls: "good"}}},
    {path: ["hpa", "sched", "n1", "sched", "n2"], chip: "find room", code: "sched", hl: [0, 1, 2], k: "Schedule",
     t: "The scheduler filters and scores nodes", b: "It looks for nodes with enough unreserved capacity and the right labels, then picks the best by spreading and balance.",
     set: {sched: {cls: "good"}}},
    {path: ["sched", "pending"], chip: "no room", code: "sched", hl: [0, 1], k: "Pending",
     t: "If nothing fits, the pod waits", b: "Both nodes are nearly full of reservations, so the new pod stays Pending.",
     set: {pending: {cls: "bad"}, n1: {cls: "bad"}, n2: {cls: "bad"}}},
    {path: ["pending", "ca"], chip: "+1 node", code: "ca", hl: [0, 1, 2], k: "Cluster autoscaler",
     t: "The cluster autoscaler adds a node", b: "Seeing pending pods, it adds a node, and the pod is scheduled there a minute or two later. Underused nodes are later drained and removed.",
     key: "HPA adds pods; the cluster autoscaler adds nodes for them.", set: {ca: {cls: "good"}, pending: {cls: "good", s: "scheduled"}, n1: {cls: ""}, n2: {cls: ""}}},
    {path: ["sched", "n1", "sched", "ca"], chip: "spread zones", code: "spread", hl: [0, 1, 2, 3, 4, 5], k: "Spread",
     t: "Spread replicas across zones", b: "Topology spread constraints keep replicas balanced across zones, and a disruption budget limits how many go down during maintenance."},
    {path: ["hpa"], chip: "scale on lag", code: "custom", hl: [0, 1, 2], k: "Signals",
     t: "Scale on the signal that matters", b: "CPU is only a proxy. Request rate, queue lag or latency often predict load better. Scale up quickly and down slowly.",
     set: {hpa: {cls: "good", s: "KEDA on lag"}}}
  ]
});

lesson({
  id: "ops-terraform", title: "Infrastructure as code with Terraform",
  intro: "Create the Cloud SQL instance, buckets and IAM bindings from code instead of console clicks: reviewed, repeatable and identical across environments.",
  w: 1240, h: 460,
  nodes: {
    code: {x: 130, y: 230, w: 190, t: ".tf files", s: "desired infra"},
    plan: {x: 450, y: 230, w: 200, t: "terraform plan", s: "diff"},
    state: {x: 450, y: 400, w: 220, t: "State (GCS)", s: "what exists, locked"},
    apply: {x: 790, y: 230, w: 200, t: "terraform apply", s: "make it so"},
    cloud: {x: 1110, y: 230, w: 190, t: "GCP", s: "real resources"}
  },
  edges: [["code","plan"],["plan","state"],["plan","apply"],["apply","cloud"],["apply","state"]],
  code: {
    tf: {f: "main.tf", l: "hcl", c: `resource "google_sql_database_instance" "jobs" {
  name             = "jobs-\${var.env}"
  database_version = "POSTGRES_16"
  region           = "asia-south1"
  settings {
    tier              = var.db_tier
    availability_type = var.env == "prod" ? "REGIONAL" : "ZONAL"
    backup_configuration { enabled = true, point_in_time_recovery_enabled = true }
  }
  deletion_protection = true
}`},
    plan: {f: "terraform plan", l: "text", c: `  # google_sql_database_instance.jobs will be updated in-place
  ~ settings {
      ~ tier = "db-custom-2-7680" -> "db-custom-4-15360"
    }
Plan: 0 to add, 1 to change, 0 to destroy.`},
    state: {f: "State", l: "hcl", c: `terraform {
  backend "gcs" { bucket = "acme-tf-state", prefix = "jobs/prod" }
}
# State maps code to real resource ids. Remote + locked so two people
# can't apply at once. Contains sensitive values: restrict access.`},
    ci: {f: "Workflow", l: "text", c: `Pull request -> CI runs fmt, validate, plan -> plan posted on the PR
Review the PLAN (not just the code) -> merge -> CI applies
Nobody changes production in the console ("click-ops" causes drift)`},
    modules: {f: "Modules and environments", l: "text", c: `A module "service-db" used by every service with parameters
envs/dev, envs/staging, envs/prod call the same modules with
different variables: environments differ only where you intend.`},
    care: {f: "Careful with", l: "text", c: `Changes that force REPLACEMENT (destroy + create) of databases
-> deletion_protection, prevent_destroy, read plans carefully
Drift: run plan regularly to detect manual changes`}
  },
  steps: [
    {path: ["code"], chip: "Cloud SQL as code", code: "tf", hl: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], k: "Code",
     t: "Describe infrastructure as code", b: "The database instance, its size, high availability and backups are declared in Terraform, reviewed in Git like application code.",
     set: {plan: {cls: "dim"}, state: {cls: "dim"}, apply: {cls: "dim"}, cloud: {cls: "dim"}, code: {cls: "good"}}},
    {path: ["code", "plan", "state"], chip: "compare", code: "plan", hl: [0, 1, 2, 3, 4], k: "Plan",
     t: "Plan shows exactly what will change", b: "Terraform compares the code with its recorded state and the real cloud, and prints a diff: here, one in-place resize, nothing destroyed.",
     key: "Review the plan, not just the code.", set: {plan: {cls: "good"}, state: {cls: "good"}}},
    {path: ["plan", "state"], chip: "remote + locked", code: "state", hl: [0, 1, 2, 3, 4], k: "State",
     t: "State lives remotely, with locking", b: "The state file maps code to real resources. Stored in a bucket with locking, two applies can't run at once. It can contain secrets, so access is restricted."},
    {path: ["plan", "apply", "cloud"], chip: "apply", code: "ci", hl: [0, 1, 2], k: "Apply",
     t: "Apply through CI after review", b: "Plans run on pull requests, reviewers approve the plan, and CI applies after merge. Manual console changes are avoided.",
     set: {apply: {cls: "good"}, cloud: {cls: "good"}}},
    {path: ["code", "plan"], chip: "modules × envs", code: "modules", hl: [0, 1, 2], k: "Reuse",
     t: "Modules keep environments consistent", b: "Shared modules with per-environment variables mean dev, staging and production differ only where intended."},
    {path: ["plan", "apply"], chip: "forces replacement!", code: "care", hl: [0, 1, 2, 3], k: "Care",
     t: "Watch for destructive plans", b: "Some changes replace a resource, which for a database means losing it. Deletion protection and careful plan reading prevent disasters; regular plans detect drift.",
     set: {apply: {cls: "bad", s: "read before apply"}}}
  ]
});

lesson({
  id: "ops-gitops", title: "GitOps with Argo CD",
  intro: "Instead of CI pushing kubectl commands into the cluster, the cluster pulls its desired state from Git. Every change is a commit, and drift is corrected automatically.",
  w: 1240, h: 460,
  nodes: {
    ci: {x: 130, y: 120, w: 190, t: "CI", s: "builds jobs:1.43"},
    repo: {x: 470, y: 120, w: 230, t: "Config repo", s: "manifests per env"},
    argo: {x: 470, y: 350, w: 230, t: "Argo CD", s: "in the cluster"},
    k8s: {x: 880, y: 350, w: 230, t: "Cluster", s: "live state"},
    human: {x: 880, y: 120, w: 230, t: "kubectl edit", s: "manual change"}
  },
  edges: [["ci","repo"],["repo","argo"],["argo","k8s"],["human","k8s"]],
  code: {
    push: {f: "Push-based CD", l: "text", c: `CI pipeline holds cluster credentials and runs kubectl/helm.
The cluster's real state is whatever the last pipeline did,
plus any manual changes since. Hard to audit, credentials everywhere.`},
    repo: {f: "Config repo", l: "yaml", c: `# envs/prod/jobs/kustomization.yaml
resources: [ ../../../base/jobs ]
images:
  - name: jobs
    newTag: "1.43"        # CI opens a PR changing 1.42 -> 1.43
replicas:
  - name: jobs
    count: 6`},
    app: {f: "Argo CD Application", l: "yaml", c: `apiVersion: argoproj.io/v1alpha1
kind: Application
spec:
  source: { repoURL: https://git.acme.com/platform/config, path: envs/prod/jobs }
  destination: { server: https://kubernetes.default.svc, namespace: jobs }
  syncPolicy: { automated: { prune: true, selfHeal: true } }`},
    sync: {f: "Sync", l: "text", c: `Argo CD watches the repo. Commit merged -> it renders the manifests,
diffs them with the cluster and applies the difference.
Status visible per app: Synced / OutOfSync, Healthy / Degraded.`},
    heal: {f: "Self-healing drift", l: "text", c: `Someone runs kubectl edit to change replicas to 2.
Argo CD sees live != Git -> OutOfSync -> reverts to 6 (selfHeal).
The only way to change production is a reviewed commit.`},
    rollback: {f: "Rollback and audit", l: "text", c: `Rollback = git revert of the image bump.
Git history = complete record of who changed what, when, and why.
Cluster credentials stay inside the cluster.`}
  },
  steps: [
    {path: ["ci", "k8s"], chip: "kubectl apply", code: "push", hl: [0, 1, 2], k: "Push",
     t: "Push-based deploys spread credentials and drift", b: "When pipelines push changes with kubectl, many systems hold cluster credentials and the live state becomes the sum of past pipelines and manual edits.",
     set: {repo: {cls: "dim"}, argo: {cls: "dim"}, human: {cls: "dim"}}},
    {path: ["ci", "repo"], chip: "PR: tag 1.43", code: "repo", hl: [0, 1, 2, 3, 4], k: "Git as truth",
     t: "Git holds the desired state", b: "A config repository describes every environment. CI's only job after building is to open a pull request bumping the image tag.",
     key: "In GitOps, Git is the single source of truth for what runs.", set: {repo: {cls: "good"}}},
    {path: ["repo", "argo"], chip: "watch", code: "app", hl: [0, 1, 2, 3, 4, 5], k: "Argo CD",
     t: "Argo CD watches Git from inside the cluster", b: "An Application points at a path in the repo and a namespace, with automatic sync, pruning of removed resources and self-healing.",
     set: {argo: {cls: "good"}}},
    {path: ["repo", "argo", "k8s"], chip: "sync 1.43", code: "sync", hl: [0, 1, 2], k: "Sync",
     t: "Merged changes sync automatically", b: "When the pull request merges, Argo CD renders the manifests, diffs them with the cluster and applies the difference. The dashboard shows sync and health status.",
     set: {k8s: {cls: "good", s: "jobs:1.43"}}},
    {path: ["human", "k8s", "argo", "k8s"], chip: "replicas 2 → 6", code: "heal", hl: [0, 1, 2], k: "Self-heal",
     t: "Manual drift is reverted", b: "A manual edit makes the cluster differ from Git. Argo CD notices and restores the declared state. Production changes only through reviewed commits.",
     set: {human: {cls: "bad", s: "reverted"}, k8s: {cls: "good", s: "back to Git state"}}},
    {path: ["repo"], chip: "git revert", code: "rollback", hl: [0, 1, 2], k: "Rollback",
     t: "Rollback is a revert; audit is git log", b: "Reverting the commit rolls back the deployment, and Git history records every change and its reviewer.",
     set: {human: {cls: "dim"}}}
  ]
});

lesson({
  id: "ops-flags", title: "Feature flags and progressive delivery",
  intro: "The new incentive calculation ships to production switched off, is enabled for one depot, then 25% of depots, then all, and can be switched off in seconds without a deploy.",
  w: 1240, h: 460,
  nodes: {
    deploy: {x: 130, y: 230, w: 190, t: "Deploy 1.44", s: "flag OFF"},
    flag: {x: 470, y: 230, w: 220, t: "Flag service", s: "new-incentive-calc"},
    one: {x: 870, y: 100, w: 220, t: "Depot JHS", s: "on (pilot)"},
    quarter: {x: 870, y: 230, w: 220, t: "25% of depots", s: "on"},
    rest: {x: 870, y: 360, w: 220, t: "Other depots", s: "old calculation"}
  },
  edges: [["deploy","flag"],["flag","one"],["flag","quarter"],["flag","rest"]],
  code: {
    code: {f: "In code", l: "java", c: `// OpenFeature API with any provider (Unleash, LaunchDarkly, flagd...)
boolean useNew = flags.getBooleanValue("new-incentive-calc", false,
        new MutableContext(user.id()).add("depot", user.depot()));
Money incentive = useNew ? newCalculator.compute(month) : legacy.compute(month);`},
    decouple: {f: "Deploy != release", l: "text", c: `Deploy: the code is running in production (flag off, dark)
Release: users get the behaviour (flag on for them)
Merging unfinished work behind a flag keeps trunk-based development safe.`},
    target: {f: "Targeting rules", l: "text", c: `new-incentive-calc:
  on for depot in [JHS]                   pilot with one depot
  then 25% of depots (sticky by depot id)
  then 100%
Compare metrics and user feedback at each step.`},
    kill: {f: "Kill switch", l: "text", c: `Discrepancies reported at JHS -> turn the flag off:
every instance picks it up within seconds (streaming or polling),
no deploy, no rollback of other changes in 1.44.`},
    types: {f: "Kinds of flags", l: "text", c: `Release flags: short-lived, remove after rollout
Ops flags / kill switches: long-lived (disable an expensive feature)
Permission flags: entitlements per customer
Experiment flags: A/B tests with metrics`},
    debt: {f: "Flag debt", l: "text", c: `Every flag doubles code paths. Give flags owners and expiry dates;
delete the flag and the old path once fully rolled out.
Test both paths while the flag exists.`}
  },
  steps: [
    {path: ["deploy", "flag"], chip: "dark launch", code: "decouple", hl: [0, 1, 2], k: "Decouple",
     t: "Deploy the code, don't release it yet", b: "Version 1.44 contains the new calculation, switched off. Deploying and releasing become separate decisions.",
     key: "Feature flags separate deploying code from releasing features.", set: {one: {cls: "dim"}, quarter: {cls: "dim"}, rest: {cls: "dim"}, flag: {cls: "good"}}},
    {path: ["flag"], chip: "getBooleanValue", code: "code", hl: [0, 1, 2, 3], k: "Code",
     t: "The code asks the flag per request", b: "The flag is evaluated with context like the user's depot, choosing between new and old calculations.",
     set: {rest: {cls: ""}}},
    {path: ["flag", "one"], chip: "pilot: JHS", code: "target", hl: [0, 1], k: "Pilot",
     t: "Enable it for one pilot group", b: "Jhansi gets the new calculation first while everyone else stays on the old one.",
     set: {one: {cls: "good"}}},
    {path: ["flag", "quarter"], chip: "25%", code: "target", hl: [2, 3, 4], k: "Ramp",
     t: "Ramp up gradually", b: "With good results, a quarter of depots get it, chosen stickily so each depot sees consistent behaviour. Metrics are compared at each step.",
     set: {quarter: {cls: "good"}}},
    {path: ["flag", "one", "flag", "quarter"], chip: "OFF in seconds", code: "kill", hl: [0, 1, 2], k: "Kill switch",
     t: "Turn it off instantly if something's wrong", b: "A discrepancy is reported. Switching the flag off reverts everyone within seconds, without a deploy or rolling back unrelated changes.",
     set: {one: {cls: "bad", s: "off"}, quarter: {cls: "bad", s: "off"}}},
    {path: ["flag"], chip: "kinds of flags", code: "types", hl: [0, 1, 2, 3], k: "Types",
     t: "Different flags, different lifetimes", b: "Release flags are temporary; kill switches, permissions and experiments may live longer.",
     set: {one: {cls: "good", s: "on"}, quarter: {cls: "good", s: "on"}, rest: {cls: "good", s: "on (100%)"}}},
    {path: ["deploy", "flag"], chip: "delete old path", code: "debt", hl: [0, 1, 2], k: "Cleanup",
     t: "Remove flags after rollout", b: "Each flag adds a code path to test. Give flags owners and expiry dates, and delete them once the rollout is complete."}
  ]
});

lesson({
  id: "ops-zerodowntime", title: "Zero-downtime deploys with migrations",
  intro: "Deploy a release that changes the schema without a maintenance window. The order of migration, rollout and cleanup is what keeps every request succeeding.",
  w: 1260, h: 460,
  nodes: {
    mig: {x: 130, y: 230, w: 200, t: "Migration job", s: "expand schema"},
    db: {x: 450, y: 230, w: 210, t: "Database", s: "compatible with v1 + v2"},
    old: {x: 800, y: 110, w: 210, t: "Pods v1", s: "draining"},
    new: {x: 800, y: 350, w: 210, t: "Pods v2", s: "rolling in"},
    lb: {x: 1140, y: 230, w: 180, t: "Load balancer", s: "only ready pods"}
  },
  edges: [["mig","db"],["db","old"],["db","new"],["old","lb"],["new","lb"]],
  code: {
    order: {f: "The order of operations", l: "text", c: `1. Run backward-compatible migrations (expand) BEFORE the new code
2. Roll out v2 gradually; v1 and v2 run together on the expanded schema
3. Later release: remove what only v1 needed (contract)`},
    migjob: {f: "Running migrations", l: "text", c: `Run Flyway as a separate step (a Kubernetes Job or pipeline stage)
before the rollout, not inside each of 10 starting pods racing for a lock.
Migrations must be fast or online: no long table locks.`},
    rolling: {f: "Rolling with readiness", l: "yaml", c: `strategy: { rollingUpdate: { maxSurge: 25%, maxUnavailable: 0 } }
readinessProbe: { httpGet: { path: /actuator/health/readiness, port: 8080 } }
# New pods get traffic only when ready; old pods are removed only after`},
    drain: {f: "Draining old pods", l: "text", c: `server.shutdown=graceful + preStop sleep:
in-flight requests on v1 finish; load balancers stop routing first.
(See the graceful shutdown lesson in Module 2.)`},
    compat: {f: "Compatibility checklist", l: "text", c: `Schema: additive only in this release
APIs: no removed fields; new fields optional
Events: consumers tolerate both old and new shapes
Caches: new code can read entries written by old code (and vice versa)`},
    rollback: {f: "Rollback", l: "text", c: `Because the schema change is backward compatible, rolling back
to v1 is just redeploying v1. Never ship a migration that v1 can't run on
in the same release as the code that needs it.`}
  },
  steps: [
    {path: ["mig", "db"], chip: "expand first", code: "order", hl: [0, 1, 2], k: "Order",
     t: "Migrate before deploying, compatibly", b: "The schema change is additive and runs before any new code, so the database works for both old and new versions.",
     key: "Expand before the deploy, contract a release later.", set: {old: {cls: "good", s: "serving"}, new: {cls: "dim"}, db: {cls: "good"}}},
    {path: ["mig", "db"], chip: "one Flyway Job", code: "migjob", hl: [0, 1, 2], k: "Run once",
     t: "Run migrations once, as their own step", b: "A single migration job before rollout avoids pods racing on startup, and keeps slow migrations from blocking pod readiness.",
     set: {mig: {cls: "good"}}},
    {path: ["db", "new", "lb"], chip: "ready → traffic", code: "rolling", hl: [0, 1, 2], k: "Roll out",
     t: "Roll out with readiness gates", b: "New pods join the load balancer only when ready, and old pods leave only after replacements are ready, so capacity never drops.",
     set: {new: {cls: "good", s: "2 of 4 ready"}}},
    {path: ["old", "lb"], chip: "graceful drain", code: "drain", hl: [0, 1, 2], k: "Drain",
     t: "Old pods drain gracefully", b: "Each v1 pod stops receiving traffic, finishes in-flight requests, then exits.",
     set: {old: {cls: "dim", s: "drained"}, new: {cls: "good", s: "4 of 4 ready"}}},
    {path: ["old", "db", "new"], chip: "both versions live", code: "compat", hl: [0, 1, 2, 3], k: "Compatibility",
     t: "Both versions must coexist everywhere", b: "Not just the schema: APIs, events and cached data must all work for both versions during the overlap."},
    {path: ["new", "lb"], chip: "redeploy v1", code: "rollback", hl: [0, 1, 2], k: "Rollback",
     t: "Compatible changes make rollback trivial", b: "Since v1 still works with the expanded schema, rolling back is simply redeploying v1.",
     set: {lb: {cls: "good", s: "0 failed requests"}}}
  ]
});

lesson({
  id: "ops-dr", title: "Multi-region and disaster recovery",
  intro: "The whole Mumbai region goes down. How much data can you lose, and how long until users are back? RPO and RTO drive the design, from backups to active-active.",
  w: 1240, h: 470,
  nodes: {
    users: {x: 120, y: 235, w: 170, t: "Users", s: "India-wide"},
    dns: {x: 380, y: 235, w: 200, t: "Global LB / DNS", s: "health-based routing"},
    r1: {x: 760, y: 110, w: 240, t: "Mumbai region", s: "primary"},
    r2: {x: 760, y: 360, w: 240, t: "Delhi region", s: "standby"},
    backup: {x: 1120, y: 235, w: 170, t: "Backups", s: "other region"}
  },
  edges: [["users","dns"],["dns","r1"],["dns","r2"],["r1","r2"],["r1","backup"]],
  code: {
    terms: {f: "RPO and RTO", l: "text", c: `RPO (recovery point objective): how much data you may lose
   "at most 5 minutes of stock movements"
RTO (recovery time objective): how long until service is back
   "within 1 hour"
Business decides the numbers; cost grows steeply as they shrink.`},
    tiers: {f: "Strategies", l: "text", c: `Backup & restore     RPO hours, RTO hours-days      cheapest
Pilot light          data replicated, minimal compute; scale up on failover
Warm standby         scaled-down full copy running; RTO minutes
Active-active        both regions serve traffic; RTO ~0, hardest (data conflicts)`},
    repl: {f: "Data replication", l: "text", c: `Async cross-region replica (Cloud SQL cross-region replica):
RPO = replication lag (seconds), no write latency cost.
Sync cross-region: RPO 0 but every write waits ~20-40 ms more.
Object storage: dual/multi-region buckets.`},
    failover: {f: "Failover", l: "text", c: `1. Detect: region health checks fail (and confirm it's real)
2. Promote the Delhi replica to primary
3. Scale up Delhi services; route traffic there (global LB / DNS)
4. Communicate; later, fail back deliberately`},
    test: {f: "Test it", l: "text", c: `An untested DR plan is a hope, not a plan.
Restore backups regularly into a scratch environment.
Run failover game days; measure the real RPO/RTO you achieve.
Runbooks + automation; know who decides to fail over.`},
    backups: {f: "Backups still matter", l: "text", c: `Replication copies mistakes instantly (a bad DELETE).
Point-in-time recovery and immutable backups in another region
protect against corruption, ransomware and human error.`}
  },
  steps: [
    {path: ["users", "dns", "r1"], chip: "RPO 5 min, RTO 1 h", code: "terms", hl: [0, 1, 2, 3, 4, 5], k: "Objectives",
     t: "Start from RPO and RTO", b: "How much data loss and how much downtime are acceptable is a business decision. Every design choice follows from those two numbers.",
     key: "RPO: data you may lose. RTO: time you may be down.", set: {r2: {cls: "dim"}, backup: {cls: "dim"}, r1: {cls: "good"}}},
    {path: ["r1", "r2"], chip: "4 tiers", code: "tiers", hl: [0, 1, 2, 3, 4], k: "Strategies",
     t: "Choose a strategy that meets them", b: "From cheap backup-and-restore to fully active-active, each tier lowers RPO and RTO at a higher cost and complexity. A warm standby suits a one-hour RTO.",
     set: {r2: {cls: "", s: "warm standby"}}},
    {path: ["r1", "r2"], chip: "async replica", code: "repl", hl: [0, 1, 2, 3], k: "Replicate",
     t: "Replicate data across regions", b: "An asynchronous cross-region replica keeps data seconds behind without slowing writes. Synchronous replication reaches zero loss at a latency cost.",
     set: {r2: {cls: "good", s: "replica, seconds behind"}}},
    {path: ["users", "dns", "r2"], chip: "Mumbai down", code: "failover", hl: [0, 1, 2, 3], k: "Failover",
     t: "Fail over: promote, scale, reroute", b: "When Mumbai fails, the Delhi replica is promoted, services scale up, and the global load balancer routes users there.",
     set: {r1: {cls: "bad", s: "region outage"}, r2: {cls: "good", s: "PRIMARY now"}}},
    {path: ["r1", "backup"], chip: "bad DELETE?", code: "backups", hl: [0, 1, 2], k: "Backups",
     t: "Replication isn't backup", b: "A mistaken delete replicates instantly. Point-in-time recovery and immutable backups in another region protect against errors and attacks.",
     set: {backup: {cls: "good"}}},
    {path: ["dns", "r2"], chip: "game day", code: "test", hl: [0, 1, 2, 3], k: "Test",
     t: "Practice the recovery", b: "Restore backups and rehearse failovers regularly, measuring the RPO and RTO you actually achieve. Untested plans fail when needed most.",
     set: {r1: {cls: "", s: "primary"}}}
  ]
});

lesson({
  id: "ops-network", title: "Cloud networking: VPCs, subnets, NAT",
  intro: "Where the jobs platform's resources sit on the network: public entry points, private workloads, a database with no public IP, and controlled outbound internet access.",
  w: 1260, h: 480,
  frames: [{x: 300, y: 36, w: 930, h: 420, label: "VPC 10.0.0.0/16 (asia-south1)"}],
  nodes: {
    inet: {x: 130, y: 240, w: 180, t: "Internet", s: "users, partners"},
    lb: {x: 450, y: 110, w: 220, t: "External LB", s: "public IP, WAF"},
    gke: {x: 450, y: 330, w: 220, t: "GKE subnet", s: "10.0.0.0/20, private"},
    sql: {x: 820, y: 110, w: 220, t: "Cloud SQL", s: "private IP only"},
    nat: {x: 820, y: 330, w: 220, t: "Cloud NAT", s: "outbound only"},
    fw: {x: 1120, y: 220, w: 180, t: "Firewall rules", s: "allow-lists"}
  },
  edges: [["inet","lb"],["lb","gke"],["gke","sql"],["gke","nat"],["nat","inet"],["fw","gke"]],
  code: {
    vpc: {f: "VPC and subnets", l: "text", c: `A VPC is your private network in the cloud.
Subnets carve its address space per region/purpose:
  10.0.0.0/20   GKE nodes      10.4.0.0/14 pods (secondary range)
  10.0.16.0/24  internal tools
Plan ranges up front; overlapping ranges block future peering/VPN.`},
    ingress: {f: "Inbound", l: "text", c: `Only the load balancer has a public IP.
It terminates TLS (and WAF rules) and forwards to private backends.
Nodes and pods have no public IPs: they can't be reached directly.`},
    private: {f: "Private services", l: "text", c: `Cloud SQL with private IP via private services access:
reachable only from inside the VPC. No public endpoint to attack.
Google APIs via Private Google Access (no internet needed).`},
    nat: {f: "Outbound", l: "text", c: `Private pods still need to call a payment provider or SMS API.
Cloud NAT gives them outbound internet through shared NAT IPs,
without allowing any inbound connections.
Fixed NAT IPs can be allow-listed by partners.`},
    fw: {f: "Firewall rules", l: "text", c: `Default deny ingress; allow LB health-check ranges to node ports;
allow internal traffic only where needed (plus Kubernetes NetworkPolicies
inside the cluster). Egress rules can restrict destinations too.`},
    more: {f: "Connecting further", l: "text", c: `VPC peering / Shared VPC between projects
Cloud VPN / Interconnect to the on-premise railway network
DNS: private zones for internal names`}
  },
  steps: [
    {path: ["gke"], chip: "10.0.0.0/16", code: "vpc", hl: [0, 1, 2, 3, 4, 5], k: "VPC",
     t: "A VPC is your private network", b: "Subnets divide the address space for nodes, pods and other uses. Plan the ranges carefully so they never collide with networks you'll connect later.",
     set: {lb: {cls: "dim"}, sql: {cls: "dim"}, nat: {cls: "dim"}, fw: {cls: "dim"}, gke: {cls: "good"}}},
    {path: ["inet", "lb", "gke"], chip: "only the LB is public", code: "ingress", hl: [0, 1, 2], k: "Inbound",
     t: "One public front door", b: "Only the load balancer has a public address. It terminates TLS, applies firewall rules and forwards to private pods that the internet can't reach directly.",
     key: "Keep everything private except the front door.", set: {lb: {cls: "good"}}},
    {path: ["gke", "sql"], chip: "private IP", code: "private", hl: [0, 1, 2], k: "Private",
     t: "Databases get no public endpoint", b: "Cloud SQL uses only a private IP inside the VPC, so there's nothing on the internet to attack.",
     set: {sql: {cls: "good"}}},
    {path: ["gke", "nat", "inet"], chip: "call SMS API", code: "nat", hl: [0, 1, 2, 3], k: "Outbound",
     t: "NAT for outbound calls only", b: "Pods reach external APIs through Cloud NAT, which allows outbound connections without opening any inbound path. Partners can allow-list the fixed NAT addresses.",
     set: {nat: {cls: "good"}}},
    {path: ["fw", "gke"], chip: "default deny", code: "fw", hl: [0, 1, 2], k: "Firewall",
     t: "Firewall rules allow only what's needed", b: "Ingress is denied by default, with narrow exceptions for health checks and internal traffic, complemented by network policies inside the cluster.",
     set: {fw: {cls: "good"}}},
    {path: ["gke", "sql"], chip: "VPN to on-prem", code: "more", hl: [0, 1, 2], k: "Beyond",
     t: "Connect to other networks deliberately", b: "Peering, shared VPCs, VPNs to on-premise networks and private DNS extend the network without exposing it."}
  ]
});

lesson({
  id: "ops-cost", title: "Cost awareness",
  intro: "The cloud bill doubled in six months while traffic grew 20%. Find where the money goes and the levers that cut it without hurting reliability. Figures are illustrative.",
  w: 1240, h: 460,
  nodes: {
    bill: {x: 140, y: 230, w: 200, t: "Monthly bill", s: "₹8 lakh (example)"},
    compute: {x: 540, y: 80, w: 240, t: "Compute", s: "over-requested pods"},
    db: {x: 540, y: 190, w: 240, t: "Databases", s: "oversized, idle envs"},
    egress: {x: 540, y: 300, w: 240, t: "Network egress", s: "cross-region traffic"},
    logs: {x: 540, y: 410, w: 240, t: "Logs + storage", s: "DEBUG in prod"},
    save: {x: 980, y: 230, w: 230, t: "Savings", s: "same reliability"}
  },
  edges: [["bill","compute"],["bill","db"],["bill","egress"],["bill","logs"],["compute","save"],["logs","save"]],
  code: {
    see: {f: "First, see it", l: "text", c: `Label everything: team, service, environment
Billing export to BigQuery; dashboards per service
Unit costs: cost per 1,000 jobs closed, per active depot
Budgets and alerts on unexpected growth`},
    compute: {f: "Compute", l: "text", c: `Pods request 2 CPU, use 0.3 -> nodes 80% reserved, 15% used
Right-size requests from real usage (VPA recommendations)
Autoscale down at night; spot/preemptible nodes for batch work
Committed use discounts for the steady baseline`},
    db: {f: "Databases and environments", l: "text", c: `Dev/staging databases sized like prod and running 24x7
-> smaller tiers, stop non-prod at night and weekends
Prod: right-size from metrics; read replicas only where used`},
    egress: {f: "Network", l: "text", c: `Cross-zone/region traffic and internet egress are billed.
Chatty services split across regions, large exports downloaded
repeatedly -> keep traffic local, compress, cache at the CDN.`},
    logs: {f: "Logs and storage", l: "text", c: `DEBUG logging in production can cost more than the service.
Sample noisy logs, shorter retention for verbose ones,
lifecycle rules move old objects to cheaper storage classes.`},
    culture: {f: "Culture", l: "text", c: `Cost is a non-functional requirement like latency.
Show teams their own service's cost; review it with performance.
Don't cut redundancy that your SLOs depend on.`}
  },
  steps: [
    {path: ["bill"], chip: "label + measure", code: "see", hl: [0, 1, 2, 3], k: "Visibility",
     t: "You can't reduce what you can't see", b: "Label resources by team and service, export billing data, and track unit costs like cost per thousand jobs closed.",
     key: "Measure cost per unit of business value.", set: {compute: {cls: "dim"}, db: {cls: "dim"}, egress: {cls: "dim"}, logs: {cls: "dim"}, save: {cls: "dim"}}},
    {path: ["bill", "compute"], chip: "2 CPU req, 0.3 used", code: "compute", hl: [0, 1, 2, 3], k: "Compute",
     t: "Over-requested pods waste nodes", b: "Requests far above real usage force extra nodes. Right-sizing, scaling down at night, spot nodes for batch work and commitments for the baseline cut compute spend.",
     set: {compute: {cls: "bad"}, save: {cls: ""}}},
    {path: ["bill", "db"], chip: "staging = prod size", code: "db", hl: [0, 1, 2], k: "Databases",
     t: "Non-production often costs like production", b: "Staging and dev databases sized like production and running all week are pure waste. Shrink them and stop them outside working hours.",
     set: {db: {cls: "bad"}}},
    {path: ["bill", "egress"], chip: "cross-region chatter", code: "egress", hl: [0, 1, 2], k: "Network",
     t: "Data movement is billed", b: "Services talking across regions, or users repeatedly downloading big exports, add up. Keep traffic local and use the CDN.",
     set: {egress: {cls: "bad"}}},
    {path: ["bill", "logs"], chip: "DEBUG in prod", code: "logs", hl: [0, 1, 2], k: "Logs",
     t: "Logging can be surprisingly expensive", b: "Verbose production logging can rival compute costs. Sample, shorten retention, and tier old storage.",
     set: {logs: {cls: "bad"}}},
    {path: ["compute", "save", "logs", "save"], chip: "−35% (example)", code: "culture", hl: [0, 1, 2], k: "Culture",
     t: "Make cost part of engineering", b: "Give teams visibility of their own costs and treat cost like latency: a requirement to balance, never at the expense of the reliability your SLOs need.",
     set: {compute: {cls: "good"}, db: {cls: "good"}, egress: {cls: "good"}, logs: {cls: "good"}, save: {cls: "good"}}}
  ]
});
