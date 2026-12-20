// Module 13, observability and reliability; Module 14, performance and scalability.

lesson({
  id: "obs-pillars", title: "Logs, metrics and traces",
  intro: "Users say closing jobs is slow. Metrics tell you that something is wrong, traces tell you where, and logs tell you why. Watch the three work together on one incident.",
  w: 1240, h: 460,
  nodes: {
    alert: {x: 140, y: 230, w: 200, t: "Alert fires", s: "p99 latency 4 s"},
    metrics: {x: 520, y: 100, w: 230, t: "Metrics", s: "what and how much"},
    traces: {x: 520, y: 230, w: 230, t: "Traces", s: "where in the flow"},
    logs: {x: 520, y: 360, w: 230, t: "Logs", s: "why, in detail"},
    cause: {x: 950, y: 230, w: 240, t: "Root cause", s: "lock on invoices"}
  },
  edges: [["alert","metrics"],["metrics","traces"],["traces","logs"],["logs","cause"]],
  code: {
    m: {f: "Metrics", l: "text", c: `Numbers over time, cheap to store and query:
http_server_requests_seconds{uri="/jobs/{id}/close", quantile="0.99"} = 4.1
Great for dashboards and alerts; aggregated, so no per-request detail.
Watch cardinality: never put user ids or job ids in labels.`},
    t: {f: "Traces", l: "text", c: `One request across services as a tree of timed spans.
The slow close request: 3.9 s of 4.1 s spent in billing-svc's
INSERT INTO invoices. Pinpoints WHERE, across service boundaries.`},
    l: {f: "Logs", l: "text", c: `Discrete events with full context, searchable by traceId:
WARN billing - lock wait 3.8s on invoices (blocking pid 4412:
  "UPDATE invoices SET ... WHERE month = '2026-12'" from month-end job)
Explains WHY.`},
    flow: {f: "The usual investigation", l: "text", c: `Alert (metric) -> dashboard narrows it (which endpoint, since when)
-> exemplar/trace of a slow request (which hop)
-> logs for that trace (what happened)
Linking them by trace id is what makes this take minutes, not hours.`},
    cost: {f: "Costs and trade-offs", l: "text", c: `Metrics: cheapest, keep long (but low detail)
Traces: sample (keep slow and failed ones)
Logs: most expensive at volume; structure them, set retention per level`}
  },
  steps: [
    {path: ["alert", "metrics"], chip: "p99 = 4.1 s", code: "m", hl: [0, 1, 2, 3], k: "Metrics",
     t: "Metrics tell you something is wrong", b: "A latency metric for the close endpoint crosses its threshold and fires an alert. Metrics are cheap aggregates, ideal for detection, but they don't say why.",
     set: {traces: {cls: "dim"}, logs: {cls: "dim"}, cause: {cls: "dim"}, metrics: {cls: "good"}}},
    {path: ["metrics", "traces"], chip: "slow trace", code: "t", hl: [0, 1, 2], k: "Traces",
     t: "Traces tell you where", b: "Opening a slow request's trace shows nearly all the time in one database insert inside billing-svc.",
     set: {traces: {cls: "good"}}},
    {path: ["traces", "logs"], chip: "traceId=4bf9…", code: "l", hl: [0, 1, 2, 3], k: "Logs",
     t: "Logs tell you why", b: "Filtering logs by that trace id reveals a lock wait caused by a month-end batch job updating the same table.",
     set: {logs: {cls: "good"}}},
    {path: ["logs", "cause"], chip: "found it", code: "flow", hl: [0, 1, 2, 3], k: "Together",
     t: "The three signals form one workflow", b: "Alert, dashboard, trace, logs: connected by trace ids, an investigation takes minutes.",
     key: "Metrics detect, traces locate, logs explain.", set: {cause: {cls: "good"}}},
    {path: ["metrics", "traces", "logs"], chip: "sample, retain", code: "cost", hl: [0, 1, 2], k: "Cost",
     t: "Balance detail against cost", b: "Keep metrics long, sample traces smartly, and control log volume and retention."}
  ]
});

lesson({
  id: "obs-logging", title: "Structured logging with correlation IDs",
  intro: "Searching 40 GB of text logs for one failed job close is hopeless. Structured JSON logs with a correlation id make it a one-line query.",
  w: 1240, h: 450,
  nodes: {
    req: {x: 130, y: 225, w: 180, t: "Request", s: "traceId 4bf9…"},
    svc: {x: 450, y: 225, w: 210, t: "Service", s: "MDC + JSON encoder"},
    ship: {x: 800, y: 110, w: 220, t: "Collector", s: "stdout → agent"},
    store: {x: 800, y: 340, w: 220, t: "Log store", s: "Loki / Elastic"},
    query: {x: 1120, y: 225, w: 180, t: "Query", s: "by field"}
  },
  edges: [["req","svc"],["svc","ship"],["ship","store"],["store","query"]],
  code: {
    bad: {f: "Unstructured", l: "text", c: `2026-12-20 10:15:02 INFO Closing job 731 for user 18 at depot JHS took 4123ms
-> regexes to extract anything; formats drift; multi-line stack traces break parsing`},
    json: {f: "Structured (JSON)", l: "json", c: `{"ts":"2026-12-20T10:15:02.331Z","level":"INFO","logger":"JobService",
 "msg":"job closed","jobId":731,"userId":"u-18","depot":"JHS","durationMs":4123,
 "traceId":"4bf92f3577b34da6","spanId":"00f067aa0ba902b7","service":"jobs","version":"1.43"}`},
    boot: {f: "Spring Boot 3.4+", l: "properties", c: `logging.structured.format.console=ecs     # or logstash / gelf
# traceId/spanId added automatically with Micrometer Tracing
# add your own fields:
log.atInfo().addKeyValue("jobId", id).addKeyValue("durationMs", ms).log("job closed");`},
    corr: {f: "Correlation", l: "text", c: `One id ties together every line for a request, across services:
the W3C trace id from tracing, propagated in headers and Kafka.
Put it in error responses too: support can ask users for it.`},
    q: {f: "Querying", l: "text", c: `{service="jobs"} | json | durationMs > 2000 and depot = "JHS"
traceId = "4bf92f3577b34da6"     -> every line from every service
count by level, version over 15 minutes -> did 1.43 add errors?`},
    rules: {f: "Rules", l: "text", c: `Log to stdout; let the platform ship logs
Levels mean something: ERROR = someone should look
Never log secrets or full personal data
Log events with context, not "entering method x"`}
  },
  steps: [
    {path: ["req", "svc"], chip: "free text", code: "bad", hl: [0, 1], k: "Before",
     t: "Free-text logs are hard to search", b: "Useful facts are buried in sentences. Finding slow closes at one depot needs fragile regular expressions.",
     set: {ship: {cls: "dim"}, store: {cls: "dim"}, query: {cls: "dim"}, svc: {cls: "bad"}}},
    {path: ["req", "svc"], chip: "JSON fields", code: "json", hl: [0, 1, 2], k: "Structured",
     t: "Log events as structured fields", b: "Each line is JSON with named fields: job id, user, depot, duration, trace id, service version. Machines can filter and aggregate them directly.",
     key: "Log data, not sentences.", set: {svc: {cls: "good"}}},
    {path: ["svc"], chip: "logging.structured", code: "boot", hl: [0, 1, 2, 3, 4], k: "Boot",
     t: "Spring Boot supports it natively", b: "Structured console logging in ECS or Logstash format is a single property, and SLF4J's fluent API adds key-value fields."},
    {path: ["req", "svc", "ship"], chip: "traceId everywhere", code: "corr", hl: [0, 1, 2], k: "Correlation",
     t: "One id follows the request everywhere", b: "The trace id is added to every log line in every service, and returned in error responses so support can find the exact request.",
     set: {ship: {cls: "good"}}},
    {path: ["ship", "store", "query"], chip: "durationMs > 2000", code: "q", hl: [0, 1, 2], k: "Query",
     t: "Queries become simple filters", b: "Find slow closes at one depot, pull every line for one request, or compare error counts between versions.",
     set: {store: {cls: "good"}, query: {cls: "good"}}},
    {path: ["svc"], chip: "stdout, no secrets", code: "rules", hl: [0, 1, 2, 3], k: "Rules",
     t: "A few rules keep logs useful", b: "Log to stdout, use levels meaningfully, never log secrets, and log business events with context rather than noise."}
  ]
});

lesson({
  id: "obs-metrics", title: "Metrics with Micrometer, Prometheus and Grafana",
  intro: "Instrument the jobs service, let Prometheus scrape it, and turn the numbers into a dashboard and an alert. Including the label mistake that can take Prometheus down.",
  w: 1240, h: 460,
  nodes: {
    app: {x: 140, y: 230, w: 200, t: "jobs-svc", s: "Micrometer"},
    ep: {x: 470, y: 230, w: 220, t: "/actuator/prometheus", s: "text exposition"},
    prom: {x: 820, y: 110, w: 220, t: "Prometheus", s: "scrape every 15 s"},
    graf: {x: 820, y: 350, w: 220, t: "Grafana", s: "dashboards"},
    am: {x: 1130, y: 110, w: 170, t: "Alertmanager", s: "pages on-call"}
  },
  edges: [["app","ep"],["ep","prom"],["prom","graf"],["prom","am"]],
  code: {
    types: {f: "Meter types", l: "java", c: `Counter   jobsClosed = Counter.builder("jobs.closed").tag("depot", depot).register(reg);
Timer     Timer.builder("jobs.close.duration").publishPercentileHistogram().register(reg)
Gauge     Gauge.builder("jobs.open", repo, JobRepo::countOpen).register(reg);
// Counters only go up; gauges go up and down; timers record durations (+ count)`},
    auto: {f: "Free with Boot", l: "text", c: `HTTP server/client requests (by uri template, status, method),
JVM memory, GC, threads, HikariCP pool, Kafka consumers, Tomcat...
@Timed / @Counted / Observation API for your own code`},
    scrape: {f: "Prometheus scrapes", l: "text", c: `jobs_closed_total{depot="JHS"} 18233
http_server_requests_seconds_bucket{uri="/jobs/{id}/close",status="200",le="0.5"} 17104
Prometheus pulls this every 15 s from each pod (found via Kubernetes
service discovery) and stores it as time series.`},
    promql: {f: "PromQL", l: "text", c: `rate(jobs_closed_total[5m])                                   # closes per second
sum by (status) (rate(http_server_requests_seconds_count[5m]))  # traffic by status
histogram_quantile(0.99, sum by (le) (
  rate(http_server_requests_seconds_bucket{uri="/jobs/{id}/close"}[5m])))  # p99`},
    alert: {f: "Alert rule", l: "yaml", c: `- alert: JobCloseSlow
  expr: histogram_quantile(0.99, sum by (le) (rate(http_server_requests_seconds_bucket{uri="/jobs/{id}/close"}[5m]))) > 2
  for: 10m
  labels: { severity: page }
  annotations: { summary: "p99 close latency above 2 s for 10 minutes" }`},
    card: {f: "Cardinality", l: "text", c: `Every unique label combination is a separate time series.
tag("jobId", id) -> millions of series -> Prometheus runs out of memory.
Labels: small, bounded sets (status, uri template, depot). Never ids.`}
  },
  steps: [
    {path: ["app"], chip: "Counter, Timer, Gauge", code: "types", hl: [0, 1, 2, 3], k: "Instrument",
     t: "Record business and technical metrics", b: "Micrometer offers counters for things that happen, timers for durations and gauges for current values. Here: jobs closed, close duration, open jobs.",
     set: {ep: {cls: "dim"}, prom: {cls: "dim"}, graf: {cls: "dim"}, am: {cls: "dim"}, app: {cls: "good"}}},
    {path: ["app", "ep"], chip: "auto-instrumented", code: "auto", hl: [0, 1, 2], k: "Built-in",
     t: "Spring Boot instruments a lot for free", b: "HTTP requests, JVM, connection pools and Kafka consumers are measured automatically and exposed on the Prometheus endpoint.",
     set: {ep: {cls: "good"}}},
    {path: ["ep", "prom"], chip: "scrape 15 s", code: "scrape", hl: [0, 1, 2, 3, 4], k: "Scrape",
     t: "Prometheus pulls the numbers", b: "Every 15 seconds Prometheus scrapes each pod, discovered automatically in Kubernetes, and stores the values as time series.",
     set: {prom: {cls: "good"}}},
    {path: ["prom", "graf"], chip: "PromQL", code: "promql", hl: [0, 1, 2, 3, 4], k: "Query",
     t: "PromQL turns counters into rates and percentiles", b: "rate() gives per-second rates; histogram_quantile() computes p99 latency from histogram buckets. Grafana charts these queries.",
     set: {graf: {cls: "good"}}},
    {path: ["prom", "am"], chip: "p99 > 2 s for 10m", code: "alert", hl: [0, 1, 2, 3, 4], k: "Alert",
     t: "Alert rules page someone", b: "An alert fires when p99 close latency stays above two seconds for ten minutes; Alertmanager routes it to the on-call engineer.",
     set: {am: {cls: "good"}}},
    {path: ["app", "ep", "prom"], chip: "tag(jobId)?!", code: "card", hl: [0, 1, 2], k: "Cardinality",
     t: "Keep label values bounded", b: "Every distinct label value creates a new series. Tagging by job id creates millions and can crash Prometheus. Use bounded labels only.",
     key: "Never use ids as metric labels.", set: {prom: {cls: "bad", s: "out of memory"}}}
  ]
});

lesson({
  id: "obs-golden", title: "The four golden signals",
  intro: "If you can only watch four things about a service, watch these: latency, traffic, errors and saturation. A dashboard for the jobs API built around them.",
  w: 1240, h: 460,
  nodes: {
    svc: {x: 140, y: 230, w: 200, t: "jobs API", s: "user-facing"},
    lat: {x: 560, y: 80, w: 240, t: "Latency", s: "p50, p95, p99"},
    traf: {x: 560, y: 190, w: 240, t: "Traffic", s: "requests/s"},
    err: {x: 560, y: 300, w: 240, t: "Errors", s: "5xx rate"},
    sat: {x: 560, y: 410, w: 240, t: "Saturation", s: "how full"},
    dash: {x: 1000, y: 230, w: 220, t: "Dashboard", s: "one row per service"}
  },
  edges: [["svc","lat"],["svc","traf"],["svc","err"],["svc","sat"],["lat","dash"],["err","dash"]],
  code: {
    lat: {f: "Latency", l: "text", c: `Distribution, not average: p50 (typical), p95/p99 (tail).
Separate successful from failed requests: fast 500s make
latency look great while users suffer.`},
    traf: {f: "Traffic", l: "text", c: `Demand on the system: requests/s by endpoint, messages/s consumed.
Context for everything else: errors at 10 req/s vs 10,000 req/s.
A sudden DROP in traffic can be the clearest sign of an outage.`},
    err: {f: "Errors", l: "text", c: `Rate of failed requests: 5xx, plus "successful" failures
(200 with an error body, wrong results), and failed consumer messages.
Usually expressed as a percentage of traffic.`},
    sat: {f: "Saturation", l: "text", c: `How close to full the most constrained resource is:
CPU, memory, connection pool usage, thread pool queue, consumer lag,
disk. Saturation predicts problems before latency shows them.`},
    use: {f: "Related methods", l: "text", c: `RED (for services): Rate, Errors, Duration
USE (for resources): Utilisation, Saturation, Errors
Golden signals cover both views.`}
  },
  steps: [
    {path: ["svc", "lat"], chip: "p99 = 380 ms", code: "lat", hl: [0, 1, 2], k: "Latency",
     t: "Latency: how long requests take", b: "Watch percentiles, not averages, and keep failed requests separate so fast errors don't hide slow successes.",
     set: {traf: {cls: "dim"}, err: {cls: "dim"}, sat: {cls: "dim"}, dash: {cls: "dim"}, lat: {cls: "good"}}},
    {path: ["svc", "traf"], chip: "1,200 req/s", code: "traf", hl: [0, 1, 2], k: "Traffic",
     t: "Traffic: how much demand", b: "Requests per second gives context to the other signals. A sudden drop often means users can't reach you at all.",
     set: {traf: {cls: "good"}}},
    {path: ["svc", "err"], chip: "0.4% 5xx", code: "err", hl: [0, 1, 2], k: "Errors",
     t: "Errors: how many requests fail", b: "Count explicit failures and silent ones, like errors returned with status 200, as a share of traffic.",
     set: {err: {cls: "good"}}},
    {path: ["svc", "sat"], chip: "pool 9/10", code: "sat", hl: [0, 1, 2], k: "Saturation",
     t: "Saturation: how full the bottleneck is", b: "The connection pool is at 90%. Saturation warns you before latency climbs, giving time to act.",
     key: "Saturation is the leading indicator; latency and errors lag behind.", set: {sat: {cls: "bad", s: "pool 9/10"}}},
    {path: ["lat", "dash", "err", "dash"], chip: "one row per service", code: "use", hl: [0, 1, 2], k: "Dashboard",
     t: "Build every service dashboard the same way", b: "One row of the four signals per service makes any service's health readable at a glance, by anyone on call.",
     set: {dash: {cls: "good"}, sat: {cls: ""}}}
  ]
});

lesson({
  id: "obs-slo", title: "SLIs, SLOs and error budgets",
  intro: "\"The jobs API should be reliable\" isn't measurable. Define what good means, set a target, and use the room left under it, the error budget, to balance features against reliability.",
  w: 1240, h: 460,
  nodes: {
    sli: {x: 140, y: 230, w: 220, t: "SLI", s: "what we measure"},
    slo: {x: 500, y: 230, w: 220, t: "SLO", s: "target over 28 days"},
    budget: {x: 860, y: 110, w: 240, t: "Error budget", s: "allowed failures"},
    burn: {x: 860, y: 350, w: 240, t: "Burn-rate alerts", s: "spending too fast"},
    policy: {x: 1150, y: 230, w: 160, t: "Policy", s: "what we do"}
  },
  edges: [["sli","slo"],["slo","budget"],["budget","burn"],["budget","policy"]],
  code: {
    sli: {f: "SLI: a ratio of good events", l: "text", c: `Availability SLI = successful requests / valid requests
Latency SLI      = requests faster than 500 ms / valid requests
Measured where users feel it (load balancer or client), not on one pod.`},
    slo: {f: "SLO: the target", l: "text", c: `99.9% of job-API requests succeed, over a rolling 28 days
95% of close requests complete in under 500 ms
Not 100%: users can't tell 99.99% from 100%, and it costs enormously.
An SLA is a contract with penalties; SLOs are internal and stricter.`},
    budget: {f: "Error budget", l: "text", c: `99.9% over 28 days -> 0.1% may fail
At 50M requests/28 days: 50,000 failed requests allowed
(or ~40 minutes of full downtime).
Budget left = room for risky deploys, experiments, maintenance.`},
    burn: {f: "Burn-rate alerting", l: "text", c: `Burn rate = how fast budget is consumed (1 = exactly on target)
Page: burn rate 14.4 over 1 h (2% of budget in an hour)
Ticket: burn rate 3 over 6 h
Alerts on user impact, not on every blip.`},
    policy: {f: "Error budget policy", l: "text", c: `Budget healthy: ship features, take reasonable risks
Budget exhausted: freeze risky releases, prioritise reliability work
Agreed in advance between product and engineering: data ends arguments.`}
  },
  steps: [
    {path: ["sli"], chip: "good / valid", code: "sli", hl: [0, 1, 2], k: "SLI",
     t: "An SLI measures what users experience", b: "A service level indicator is a ratio of good events to all valid events, such as successful requests, or requests faster than 500 ms, measured close to the user.",
     set: {slo: {cls: "dim"}, budget: {cls: "dim"}, burn: {cls: "dim"}, policy: {cls: "dim"}, sli: {cls: "good"}}},
    {path: ["sli", "slo"], chip: "99.9% / 28 d", code: "slo", hl: [0, 1, 2, 3], k: "SLO",
     t: "An SLO sets the target", b: "99.9% success over 28 days is the objective. Aiming for 100% is impossible and wasteful; the right target is what users actually need.",
     set: {slo: {cls: "good"}}},
    {path: ["slo", "budget"], chip: "50,000 failures", code: "budget", hl: [0, 1, 2, 3], k: "Budget",
     t: "The gap is your error budget", b: "0.1% of requests may fail. That allowance can be spent on risky deploys and experiments.",
     key: "An error budget turns reliability into a resource you can spend.", set: {budget: {cls: "good"}}},
    {path: ["budget", "burn"], chip: "burn rate 14×", code: "burn", hl: [0, 1, 2, 3], k: "Burn rate",
     t: "Alert on how fast the budget burns", b: "A fast burn, like 2% of the monthly budget in an hour, pages someone. A slow burn opens a ticket. This ties alerts directly to user impact.",
     set: {burn: {cls: "bad", s: "paging"}}},
    {path: ["budget", "policy"], chip: "budget spent", code: "policy", hl: [0, 1, 2], k: "Policy",
     t: "Agree what happens when it runs out", b: "With budget left, teams ship freely. When it's gone, risky releases pause and reliability work comes first, a rule agreed before any incident.",
     set: {policy: {cls: "good"}, burn: {cls: ""}}}
  ]
});

lesson({
  id: "obs-alerting", title: "Alerting on symptoms, not causes",
  intro: "The on-call phone buzzed 60 times last week, mostly for things users never noticed. Rebuild alerting around symptoms users feel, and route the rest to dashboards and tickets.",
  w: 1240, h: 460,
  nodes: {
    causes: {x: 140, y: 120, w: 220, t: "Cause alerts", s: "CPU 85%, pod restart"},
    symptoms: {x: 140, y: 350, w: 220, t: "Symptom alerts", s: "errors, latency vs SLO"},
    page: {x: 560, y: 350, w: 220, t: "Page", s: "wake someone"},
    ticket: {x: 560, y: 120, w: 220, t: "Ticket / dashboard", s: "look tomorrow"},
    oncall: {x: 960, y: 230, w: 230, t: "On-call engineer", s: "trusts the pager"}
  },
  edges: [["causes","ticket"],["symptoms","page"],["page","oncall"],["ticket","oncall"]],
  code: {
    noise: {f: "The problem", l: "text", c: `CPU > 80% on one pod, a pod restarted, disk 70%, GC pause 400 ms...
Most of these resolve themselves or never affect users.
60 pages a week -> alert fatigue -> the real one gets ignored.`},
    symptom: {f: "Symptom-based alerts", l: "text", c: `Page on what users feel:
- error rate / latency burning the SLO error budget
- a key flow broken (synthetic check: login, close a job)
- data pipeline late beyond its promise (invoices > 30 min behind)`},
    cause: {f: "Causes have a place too", l: "text", c: `High CPU, restarts, disk filling: dashboards and tickets,
or pages only when they PREDICT imminent user impact
(disk full in < 4 hours, certificate expiring in 3 days).`},
    good: {f: "A good page", l: "text", c: `Actionable: someone must do something now
Urgent: it can't wait for working hours
Clear: what's wrong, how bad, a link to the dashboard and runbook
Every page reviewed: if nobody needed to act, fix or delete the alert.`},
    route: {f: "Routing", l: "text", c: `severity=page   -> phone, 24x7, primary then secondary
severity=ticket -> team queue, next working day
Group related alerts; silence during planned maintenance.`}
  },
  steps: [
    {path: ["causes", "page"], chip: "60 pages/week", code: "noise", hl: [0, 1, 2], k: "Noise",
     t: "Alerting on every cause creates noise", b: "High CPU and pod restarts trigger pages that rarely matter to users. Overloaded engineers start ignoring the pager.",
     set: {ticket: {cls: "dim"}, symptoms: {cls: "dim"}, oncall: {cls: "bad", s: "alert fatigue"}, causes: {cls: "bad"}}},
    {path: ["symptoms", "page", "oncall"], chip: "SLO burning", code: "symptom", hl: [0, 1, 2, 3], k: "Symptoms",
     t: "Page on symptoms users feel", b: "Error budgets burning fast, broken key flows and data that's too late are things users notice. Those wake someone up.",
     key: "Page on user pain, not on machine metrics.", set: {symptoms: {cls: "good"}, page: {cls: "good"}, causes: {cls: ""}}},
    {path: ["causes", "ticket"], chip: "dashboards, tickets", code: "cause", hl: [0, 1, 2], k: "Causes",
     t: "Causes go to dashboards and tickets", b: "Resource signals help diagnose and plan. They page only when they predict imminent impact, like a disk filling within hours.",
     set: {ticket: {cls: "good"}}},
    {path: ["page", "oncall"], chip: "actionable?", code: "good", hl: [0, 1, 2, 3], k: "Quality",
     t: "Every page must be actionable", b: "A good page needs action now, explains itself and links to a runbook. Review every page; fix or delete alerts that needed no action.",
     set: {oncall: {cls: "good", s: "trusts the pager"}}},
    {path: ["symptoms", "page", "causes", "ticket"], chip: "severity routing", code: "route", hl: [0, 1, 2], k: "Route",
     t: "Route by severity", b: "Pages go to phones around the clock; tickets go to the team queue. Group related alerts and silence planned maintenance."}
  ]
});

lesson({
  id: "obs-incident", title: "Incident response",
  intro: "11:40 on month-end: job closing fails for every depot. Follow a well-run incident from the first page to resolution, with clear roles and mitigation before root cause.",
  w: 1260, h: 460,
  nodes: {
    detect: {x: 120, y: 230, w: 170, t: "Detect", s: "alert 11:40"},
    triage: {x: 360, y: 230, w: 180, t: "Triage", s: "SEV-1 declared"},
    roles: {x: 620, y: 100, w: 210, t: "Roles", s: "IC, ops, comms"},
    mitigate: {x: 620, y: 360, w: 210, t: "Mitigate", s: "roll back 1.44"},
    resolve: {x: 900, y: 230, w: 190, t: "Resolved", s: "12:05"},
    follow: {x: 1150, y: 230, w: 170, t: "Follow-up", s: "postmortem"}
  },
  edges: [["detect","triage"],["triage","roles"],["triage","mitigate"],["mitigate","resolve"],["resolve","follow"]],
  code: {
    detect: {f: "Detect", l: "text", c: `11:40 Page: job-close error rate 35%, burning SLO budget 40x
On-call acknowledges within 5 minutes and looks at the dashboard.`},
    sev: {f: "Severity", l: "text", c: `SEV-1: core flow broken for many users (job closing, all depots)
SEV-2: degraded or partial; SEV-3: minor, no urgent user impact
Declaring a severity sets who joins and how often to update.`},
    roles: {f: "Roles", l: "text", c: `Incident commander: coordinates, decides, keeps the timeline
  (doesn't debug themselves)
Operations lead(s): investigate and execute fixes
Communications: status page, stakeholders, every 30 minutes
One channel (#inc-2026-12-20-job-close), one call.`},
    mitigate: {f: "Mitigate first", l: "text", c: `What changed? 1.44 deployed at 11:32.
Fastest safe action: roll back to 1.43 (or turn off the new flag).
Restore service FIRST; find the root cause after.`},
    comms: {f: "Communication", l: "text", c: `11:50 "Job closing failing for all depots since 11:40. Rolling back
a release. Next update 12:20."
Facts, impact, next steps, next update time. No speculation.`},
    after: {f: "After", l: "text", c: `12:05 error rate normal; monitor for 30 min; incident resolved
Keep the timeline: alerts, decisions, actions with timestamps
Schedule a blameless postmortem within a few days`}
  },
  steps: [
    {path: ["detect"], chip: "35% errors", code: "detect", hl: [0, 1], k: "Detect",
     t: "An alert fires and on-call acknowledges", b: "A symptom alert shows job closing failing heavily. The on-call engineer acknowledges quickly and checks the dashboard.",
     set: {triage: {cls: "dim"}, roles: {cls: "dim"}, mitigate: {cls: "dim"}, resolve: {cls: "dim"}, follow: {cls: "dim"}, detect: {cls: "bad"}}},
    {path: ["detect", "triage"], chip: "SEV-1", code: "sev", hl: [0, 1, 2], k: "Triage",
     t: "Declare an incident and a severity", b: "A core flow broken for everyone is SEV-1. Declaring it early brings in the right people and sets the update cadence.",
     set: {triage: {cls: "good"}}},
    {path: ["triage", "roles"], chip: "IC + ops + comms", code: "roles", hl: [0, 1, 2, 3, 4], k: "Roles",
     t: "Assign clear roles", b: "An incident commander coordinates and decides without debugging; operations engineers investigate; a communications lead keeps stakeholders informed. One channel, one call.",
     key: "The incident commander coordinates; they don't debug.", set: {roles: {cls: "good"}}},
    {path: ["triage", "mitigate"], chip: "roll back 1.44", code: "mitigate", hl: [0, 1, 2], k: "Mitigate",
     t: "Stop the bleeding before finding the cause", b: "A release went out eight minutes before the errors began. Rolling back is the fastest safe fix. Root cause analysis can wait until users are unblocked.",
     set: {mitigate: {cls: "good"}}},
    {path: ["roles"], chip: "update every 30 min", code: "comms", hl: [0, 1, 2], k: "Communicate",
     t: "Communicate regularly and factually", b: "Short updates state impact, actions and the next update time, without speculation."},
    {path: ["mitigate", "resolve", "follow"], chip: "resolved 12:05", code: "after", hl: [0, 1, 2], k: "Resolve",
     t: "Resolve, monitor, then learn", b: "Errors return to normal, the team watches for a while, and the incident closes with a complete timeline and a postmortem scheduled.",
     set: {detect: {cls: "good"}, resolve: {cls: "good"}, follow: {cls: "good"}}}
  ]
});

lesson({
  id: "obs-postmortem", title: "Blameless postmortems",
  intro: "The month-end outage is over. A blameless postmortem asks how the system allowed a reasonable person's action to cause it, and produces fixes that make it unlikely to happen again.",
  w: 1240, h: 460,
  nodes: {
    tl: {x: 140, y: 230, w: 200, t: "Timeline", s: "facts, timestamps"},
    why: {x: 480, y: 230, w: 220, t: "Contributing factors", s: "not one root cause"},
    actions: {x: 840, y: 110, w: 230, t: "Action items", s: "owners, dates"},
    share: {x: 840, y: 350, w: 230, t: "Share widely", s: "others learn too"},
    blame: {x: 1140, y: 230, w: 170, t: "Blame", s: "not allowed"}
  },
  edges: [["tl","why"],["why","actions"],["why","share"],["why","blame"]],
  code: {
    tl: {f: "Timeline", l: "text", c: `11:32 1.44 deployed (canary skipped: config flag missed)
11:40 alert: close error rate 35%
11:44 IC declared SEV-1
11:52 rollback started; 12:05 errors normal
Impact: 25 minutes, ~3,100 failed job closes across 20 depots`},
    factors: {f: "Contributing factors", l: "text", c: `1.44's new query needed an index that the migration created only in staging
The migration ran in staging manually, not via the pipeline
The canary step was skipped because a config flag was missing
Tests used tiny data, so the slow query wasn't visible`},
    blameless: {f: "Why blameless", l: "text", c: `"Ravi deployed without a canary" -> people hide mistakes next time.
"Our pipeline allowed skipping the canary silently" -> fixable.
Assume everyone acted reasonably with the information they had.
Ask "how did the system make this easy to do?"`},
    actions: {f: "Action items", l: "text", c: `1. Migrations only via pipeline; block manual DDL in staging   (owner, date)
2. Canary step mandatory; fail the pipeline if config is missing
3. Staging dataset at production scale for query performance
4. Alert on index missing for queries above N ms (EXPLAIN check in CI)
Each: an owner, a due date, tracked to completion.`},
    share: {f: "Share", l: "text", c: `Publish to all engineering; discuss in a review meeting.
Other teams find the same gaps in their pipelines.
A postmortem nobody reads changes nothing.`}
  },
  steps: [
    {path: ["tl"], chip: "11:32 → 12:05", code: "tl", hl: [0, 1, 2, 3, 4], k: "Timeline",
     t: "Start with an accurate timeline", b: "Reconstruct what happened from alerts, deploy logs and chat, with timestamps and measured impact. Facts first.",
     set: {why: {cls: "dim"}, actions: {cls: "dim"}, share: {cls: "dim"}, blame: {cls: "dim"}, tl: {cls: "good"}}},
    {path: ["tl", "why"], chip: "4 factors", code: "factors", hl: [0, 1, 2, 3], k: "Factors",
     t: "Look for contributing factors, not a single culprit", b: "A missing index, a manual staging migration, a silently skipped canary and unrealistic test data all had to line up. Each is a place to strengthen the system.",
     key: "Incidents have several causes; each is a fix opportunity.", set: {why: {cls: "good"}}},
    {path: ["why", "blame"], chip: "not \"who\"", code: "blameless", hl: [0, 1, 2, 3], k: "Blameless",
     t: "Ask how the system allowed it, not who did it", b: "Blaming a person teaches everyone to hide mistakes. Asking how the system made the mistake easy produces real fixes and honest reports.",
     set: {blame: {cls: "bad", s: "not allowed"}}},
    {path: ["why", "actions"], chip: "owner + date", code: "actions", hl: [0, 1, 2, 3, 4], k: "Actions",
     t: "Turn factors into owned, dated actions", b: "Each factor gets a concrete action with an owner and a deadline, tracked to completion. Vague items like \"be more careful\" don't count.",
     set: {actions: {cls: "good"}}},
    {path: ["why", "share"], chip: "publish", code: "share", hl: [0, 1, 2], k: "Share",
     t: "Share it so others learn", b: "Publishing postmortems lets other teams fix the same weaknesses before they cause their own incidents.",
     set: {share: {cls: "good"}}}
  ]
});

lesson({
  id: "obs-chaos", title: "Chaos engineering and game days",
  intro: "You believe the jobs service survives losing Redis. Do you know? Chaos engineering tests that belief deliberately, in a controlled way, before a real failure does.",
  w: 1240, h: 460,
  nodes: {
    hyp: {x: 140, y: 230, w: 210, t: "Hypothesis", s: "Redis down: still OK"},
    exp: {x: 500, y: 230, w: 220, t: "Experiment", s: "block Redis, 10 min"},
    obs: {x: 860, y: 110, w: 230, t: "Observe", s: "SLIs vs steady state"},
    abort: {x: 860, y: 350, w: 230, t: "Abort switch", s: "stop instantly"},
    learn: {x: 1140, y: 230, w: 170, t: "Learn + fix", s: "findings"}
  },
  edges: [["hyp","exp"],["exp","obs"],["exp","abort"],["obs","learn"]],
  code: {
    hyp: {f: "Hypothesis", l: "text", c: `Steady state: job-close success > 99.9%, p99 < 500 ms
Hypothesis: if Redis is unavailable, the service falls back to the
database; success stays > 99.9% and p99 < 1 s.`},
    exp: {f: "Experiment", l: "text", c: `Scope: staging first, then one production zone, off-peak
Fault: network policy blocking Redis from jobs pods for 10 minutes
Tools: Chaos Mesh / Litmus (Kubernetes), Toxiproxy (latency, resets),
cloud fault injection services`},
    found: {f: "What happened", l: "text", c: `Success rate dropped to 82%.
The Redis client had a 30 s default timeout: requests piled up waiting
for the cache instead of falling back. Hypothesis disproved.`},
    abort: {f: "Safety", l: "text", c: `Defined abort conditions (success < 95%) and an instant stop
Blast radius small: one zone, limited time, people watching
Announce game days; never surprise the on-call team in production`},
    fix: {f: "Fixes and follow-up", l: "text", c: `Redis client timeout 50 ms + circuit breaker -> DB fallback
Re-run the experiment: success 99.95%, p99 700 ms. Hypothesis holds.
Automate it to run regularly so regressions are caught.`},
    gameday: {f: "Game days", l: "text", c: `Scheduled sessions practising failures with the whole team:
kill a zone, fail over the DB, expire a certificate in staging.
Tests runbooks, alerts and people, not just code.`}
  },
  steps: [
    {path: ["hyp"], chip: "steady state", code: "hyp", hl: [0, 1, 2], k: "Hypothesis",
     t: "Start with a measurable hypothesis", b: "Define normal behaviour in SLI terms and predict what happens under a specific failure: losing Redis should only slow things slightly.",
     set: {exp: {cls: "dim"}, obs: {cls: "dim"}, abort: {cls: "dim"}, learn: {cls: "dim"}, hyp: {cls: "good"}}},
    {path: ["hyp", "exp"], chip: "block Redis", code: "exp", hl: [0, 1, 2, 3], k: "Experiment",
     t: "Inject one controlled failure", b: "Start in staging, then a small slice of production, off-peak, for a limited time, using tools built for fault injection.",
     set: {exp: {cls: "good"}, abort: {cls: ""}}},
    {path: ["exp", "obs"], chip: "success 82%", code: "found", hl: [0, 1, 2], k: "Observe",
     t: "Measure against the steady state", b: "Success drops to 82%. A 30-second client timeout made requests wait on Redis instead of falling back. The hypothesis was wrong, and now you know safely.",
     key: "Chaos experiments find the gaps between design and reality.", set: {obs: {cls: "bad", s: "hypothesis failed"}}},
    {path: ["exp", "abort"], chip: "abort < 95%", code: "abort", hl: [0, 1, 2], k: "Safety",
     t: "Always have an abort switch", b: "Clear abort conditions, a small blast radius and announced sessions keep experiments safe.",
     set: {abort: {cls: "good"}}},
    {path: ["obs", "learn"], chip: "50 ms timeout + breaker", code: "fix", hl: [0, 1, 2], k: "Fix",
     t: "Fix, re-run, automate", b: "A short timeout and circuit breaker make the fallback work. Re-running confirms the hypothesis; automating the experiment catches future regressions.",
     set: {obs: {cls: "good", s: "99.95% now"}, learn: {cls: "good"}}},
    {path: ["hyp", "exp", "obs"], chip: "game day", code: "gameday", hl: [0, 1, 2], k: "Game days",
     t: "Practise with people, not just code", b: "Game days rehearse big failures with the whole team, testing runbooks, alerts and decision-making."}
  ]
});

lesson({
  id: "obs-capacity", title: "Capacity planning",
  intro: "Twelve more depots join next quarter and month-end traffic keeps growing. Will the system cope? Forecast demand, measure capacity per instance, and plan headroom. Numbers are illustrative.",
  w: 1240, h: 460,
  nodes: {
    demand: {x: 140, y: 230, w: 210, t: "Demand forecast", s: "peak req/s"},
    test: {x: 500, y: 100, w: 230, t: "Load test", s: "req/s per pod"},
    bottle: {x: 500, y: 360, w: 230, t: "Shared limits", s: "DB, Kafka, quotas"},
    plan: {x: 880, y: 230, w: 230, t: "Capacity plan", s: "pods, DB tier, dates"},
    review: {x: 1150, y: 230, w: 160, t: "Review", s: "quarterly"}
  },
  edges: [["demand","test"],["demand","bottle"],["test","plan"],["bottle","plan"],["plan","review"]],
  code: {
    demand: {f: "Forecast demand", l: "text", c: `Today's month-end peak: 1,800 req/s (20 depots)
Growth: +12 depots next quarter (similar size) -> x1.6
Organic growth 5%/month -> another x1.15 over the quarter
Forecast peak ≈ 1,800 x 1.6 x 1.15 ≈ 3,300 req/s`},
    test: {f: "Capacity per instance", l: "text", c: `Load test one pod until p99 breaks the SLO: ~300 req/s per pod
at 70% CPU (keep headroom: don't plan to run at 100%).
3,300 / 300 = 11 pods, +N+1 for a zone failure -> ~15 pods`},
    shared: {f: "Shared bottlenecks", l: "text", c: `App pods scale out; shared things don't:
DB: 3,300 req/s x 2 queries = 6,600 queries/s -> current tier peaks ~5,000
Kafka partitions, connection limits, third-party API quotas,
cloud quotas (CPUs per region, IP addresses)`},
    plan: {f: "The plan", l: "text", c: `Raise HPA max 12 -> 20; request cloud quota increase now
DB: add a read replica for reports + upgrade tier before month-end
Partitions 12 -> 24 for job-events (plan key remapping)
Re-run the load test at 4,000 req/s in staging before go-live`},
    review: {f: "Keep it current", l: "text", c: `Compare forecast with actual each month; adjust
Lead times matter: quota increases and DB upgrades take weeks
Capacity issues found in advance are cheap; found at month-end, expensive`}
  },
  steps: [
    {path: ["demand"], chip: "≈ 3,300 req/s", code: "demand", hl: [0, 1, 2, 3], k: "Forecast",
     t: "Forecast peak demand", b: "Start from today's peak and multiply by known changes, new depots, and organic growth. Peak matters more than average.",
     set: {test: {cls: "dim"}, bottle: {cls: "dim"}, plan: {cls: "dim"}, review: {cls: "dim"}, demand: {cls: "good"}}},
    {path: ["demand", "test"], chip: "300 req/s per pod", code: "test", hl: [0, 1, 2], k: "Measure",
     t: "Measure what one instance can handle", b: "Load testing shows each pod handles about 300 requests a second within the SLO at a safe CPU level. That gives eleven pods, plus spare capacity to survive losing a zone.",
     set: {test: {cls: "good"}}},
    {path: ["demand", "bottle"], chip: "DB: 6,600 q/s", code: "shared", hl: [0, 1, 2, 3, 4], k: "Shared limits",
     t: "Check the things that don't scale out", b: "Pods scale easily; the database, partitions, connection limits and external quotas don't. The database would exceed its current tier.",
     key: "Capacity is set by the first shared bottleneck, not by pod count.", set: {bottle: {cls: "bad"}}},
    {path: ["test", "plan", "bottle", "plan"], chip: "actions + dates", code: "plan", hl: [0, 1, 2, 3], k: "Plan",
     t: "Turn the numbers into dated actions", b: "Raise autoscaling limits and cloud quotas, add a replica and upgrade the database tier, increase partitions, and verify with a load test before the new depots go live.",
     set: {plan: {cls: "good"}, bottle: {cls: "good"}}},
    {path: ["plan", "review"], chip: "quarterly", code: "review", hl: [0, 1, 2], k: "Review",
     t: "Review regularly; mind lead times", b: "Compare forecasts with reality and update. Quota increases and database upgrades can take weeks, so plan well ahead.",
     set: {review: {cls: "good"}}}
  ]
});

lesson({
  id: "perf-latency", title: "Latency, throughput and percentiles",
  intro: "The average response time is 120 ms and the dashboard looks green, yet users complain. Percentiles reveal the slow requests the average hides. Numbers are illustrative.",
  w: 1240, h: 460,
  nodes: {
    reqs: {x: 140, y: 230, w: 200, t: "10,000 requests", s: "one minute"},
    avg: {x: 520, y: 100, w: 230, t: "Average", s: "120 ms"},
    p50: {x: 520, y: 230, w: 230, t: "p50 (median)", s: "60 ms"},
    p99: {x: 520, y: 360, w: 230, t: "p99", s: "2,400 ms"},
    tput: {x: 930, y: 230, w: 230, t: "Throughput", s: "167 req/s"}
  },
  edges: [["reqs","avg"],["reqs","p50"],["reqs","p99"],["reqs","tput"]],
  code: {
    defs: {f: "Definitions", l: "text", c: `Latency:    time for ONE request (from whose point of view? client vs server)
Throughput: requests completed per unit time (req/s)
They're related but different: a system can have high throughput
and terrible latency (deep queues).`},
    avg: {f: "Why averages mislead", l: "text", c: `9,800 requests at ~60 ms, 200 requests at ~3 s
average ≈ 120 ms: describes nobody's actual experience
The 200 slow users (2%) are exactly the ones complaining.`},
    pct: {f: "Percentiles", l: "text", c: `p50: half of requests are faster than this
p95 / p99: 95% / 99% are faster; the tail
p99 = 2,400 ms: 1 in 100 requests takes 2.4 s or more`},
    fanout: {f: "Why the tail matters more than it looks", l: "text", c: `A page making 20 backend calls: chance at least one hits the p99
= 1 - 0.99^20 ≈ 18%. Users meet tail latency far more than 1% of the time.
Heavy users (most requests) hit it most.`},
    measure: {f: "Measuring correctly", l: "text", c: `Use histograms; you can't average percentiles across pods
(aggregate histogram buckets, then compute the quantile).
Measure at the client/LB too: server timing misses queueing.
Watch out for coordinated omission in load tests.`}
  },
  steps: [
    {path: ["reqs", "tput"], chip: "167 req/s", code: "defs", hl: [0, 1, 2, 3], k: "Definitions",
     t: "Latency and throughput are different things", b: "Latency is how long one request takes; throughput is how many complete per second. A system can have high throughput while requests wait a long time in queues.",
     set: {avg: {cls: "dim"}, p50: {cls: "dim"}, p99: {cls: "dim"}, tput: {cls: "good"}}},
    {path: ["reqs", "avg"], chip: "120 ms average", code: "avg", hl: [0, 1, 2], k: "Average",
     t: "Averages hide the slow requests", b: "Most requests take 60 ms and a few take 3 seconds. The 120 ms average describes nobody, and hides the users who are suffering.",
     set: {avg: {cls: "bad"}}},
    {path: ["reqs", "p50", "reqs", "p99"], chip: "p50 60 ms, p99 2.4 s", code: "pct", hl: [0, 1, 2], k: "Percentiles",
     t: "Percentiles show the distribution", b: "The median says the typical request is fast; p99 says one request in a hundred takes over 2.4 seconds. Both matter.",
     key: "Report latency as percentiles, never as an average.", set: {avg: {cls: "dim"}, p50: {cls: "good"}, p99: {cls: "bad"}}},
    {path: ["p99"], chip: "20 calls: 18%", code: "fanout", hl: [0, 1, 2], k: "Fan-out",
     t: "Tail latency hits users more often than 1%", b: "A screen making 20 backend calls hits at least one p99-slow call about 18% of the time. The tail shapes the experience.",
     set: {p99: {cls: "bad", s: "felt by ~18% of pages"}}},
    {path: ["reqs", "p99"], chip: "histograms", code: "measure", hl: [0, 1, 2, 3], k: "Measure",
     t: "Measure with histograms, close to the user", b: "Percentiles can't be averaged across pods; aggregate histograms instead. Measuring at the load balancer includes queueing that server timers miss.",
     set: {p99: {cls: ""}}}
  ]
});

lesson({
  id: "perf-loadtest", title: "Load testing with Gatling, k6 or JMeter",
  intro: "Before month-end, find out how the jobs API behaves at 2x expected load. Write a realistic scenario, ramp it up, and read the results honestly.",
  w: 1240, h: 460,
  nodes: {
    script: {x: 140, y: 230, w: 200, t: "Scenario", s: "realistic user mix"},
    gen: {x: 480, y: 230, w: 210, t: "Load generator", s: "k6 / Gatling"},
    sut: {x: 830, y: 230, w: 220, t: "System under test", s: "staging, prod-sized"},
    mon: {x: 830, y: 400, w: 220, t: "Server metrics", s: "CPU, pools, DB"},
    report: {x: 1140, y: 230, w: 170, t: "Results", s: "knee point"}
  },
  edges: [["script","gen"],["gen","sut"],["sut","mon"],["sut","report"]],
  code: {
    k6: {f: "k6 script", l: "js", c: `import http from 'k6/http';
import { check, sleep } from 'k6';
export const options = {
  scenarios: { ramp: { executor: 'ramping-arrival-rate', startRate: 200,
    timeUnit: '1s', preAllocatedVUs: 500,
    stages: [ { target: 1800, duration: '10m' }, { target: 3600, duration: '10m' } ] } },
  thresholds: { http_req_failed: ['rate<0.001'], http_req_duration: ['p(99)<500'] },
};
export default function () {
  const r = http.get(\`\${__ENV.BASE}/jobs?status=OPEN&depot=JHS\`);
  check(r, { 'status 200': (res) => res.status === 200 });
  sleep(1);
}`},
    realistic: {f: "Make it realistic", l: "text", c: `Mix of operations in real proportions (80% reads, 15% updates, 5% close)
Realistic data volumes and varied ids (not the same job every time,
or you only test the cache). Think time between steps.
Production-like environment, or results don't transfer.`},
    open: {f: "Open vs closed model", l: "text", c: `Closed: N virtual users wait for each response before sending more:
when the system slows, load DROPS -> hides problems (coordinated omission)
Open: requests arrive at a fixed rate regardless -> like real traffic
Prefer arrival-rate (open) executors for APIs.`},
    types: {f: "Kinds of tests", l: "text", c: `Load:   expected peak, for 30+ minutes
Stress:  keep increasing until it breaks: where and how?
Soak:    normal load for hours: leaks, pool exhaustion, slow growth
Spike:   sudden 5x jump: does autoscaling keep up?`},
    read: {f: "Reading results", l: "text", c: `Throughput rises with load until the KNEE: then latency shoots up
while throughput flattens. Note the knee (here ~2,900 req/s) and which
resource saturated first (DB connections at 10/10).
That's your capacity and your next optimisation target.`}
  },
  steps: [
    {path: ["script"], chip: "80/15/5 mix", code: "realistic", hl: [0, 1, 2, 3], k: "Scenario",
     t: "Model real traffic", b: "Use the real mix of operations, varied data and realistic pauses, against a production-sized environment. Testing one URL with one id only tests the cache.",
     set: {gen: {cls: "dim"}, sut: {cls: "dim"}, mon: {cls: "dim"}, report: {cls: "dim"}, script: {cls: "good"}}},
    {path: ["script", "gen"], chip: "ramping arrival rate", code: "k6", hl: [3, 4, 5, 6, 7, 8], k: "Script",
     t: "Script the load and the pass criteria", b: "The k6 script ramps arrival rate to twice the expected peak and fails if more than 0.1% of requests error or p99 exceeds 500 ms.",
     set: {gen: {cls: "good"}}},
    {path: ["gen", "sut"], chip: "open model", code: "open", hl: [0, 1, 2, 3], k: "Open model",
     t: "Send load at a fixed rate", b: "Closed-loop tools slow down when the system slows, hiding the problem. Arrival-rate testing keeps sending like real users do.",
     key: "Fixed arrival rate shows real queueing; fixed users hide it.", set: {sut: {cls: "good"}}},
    {path: ["sut", "mon"], chip: "watch the server too", code: "types", hl: [0, 1, 2, 3], k: "Test types",
     t: "Run different tests for different questions", b: "Load tests check the expected peak, stress tests find the breaking point, soak tests reveal leaks over hours, spike tests check autoscaling.",
     set: {mon: {cls: "good"}}},
    {path: ["sut", "report", "mon"], chip: "knee ≈ 2,900 req/s", code: "read", hl: [0, 1, 2, 3], k: "Results",
     t: "Find the knee and the first saturated resource", b: "Throughput flattens and latency jumps around 2,900 requests a second, when database connections run out. That's both your capacity and your next fix.",
     set: {report: {cls: "good"}, mon: {cls: "bad", s: "DB pool 10/10"}}}
  ]
});

lesson({
  id: "perf-profiling", title: "Profiling a Spring Boot app",
  intro: "The invoice generation endpoint uses 90% CPU and nobody knows why. A profiler shows exactly which methods burn the time. Measure before guessing.",
  w: 1240, h: 460,
  nodes: {
    symptom: {x: 140, y: 230, w: 200, t: "Symptom", s: "CPU 90%, slow"},
    jfr: {x: 480, y: 110, w: 220, t: "Java Flight Recorder", s: "low overhead"},
    asprof: {x: 480, y: 350, w: 220, t: "async-profiler", s: "CPU, alloc, locks"},
    flame: {x: 860, y: 230, w: 230, t: "Flame graph", s: "where time goes"},
    fix: {x: 1150, y: 230, w: 160, t: "Fix", s: "then re-measure"}
  },
  edges: [["symptom","jfr"],["symptom","asprof"],["jfr","flame"],["asprof","flame"],["flame","fix"]],
  code: {
    jfr: {f: "Java Flight Recorder", l: "bash", c: `# built into the JDK, safe in production (~1-2% overhead)
jcmd <pid> JFR.start duration=60s filename=/tmp/invoice.jfr settings=profile
# open in JDK Mission Control: hot methods, allocations, GC, locks, I/O`},
    asprof: {f: "async-profiler", l: "bash", c: `asprof -d 30 -e cpu   -f /tmp/cpu.html   <pid>   # CPU flame graph
asprof -d 30 -e alloc -f /tmp/alloc.html <pid>   # who allocates memory
asprof -d 30 -e wall  -f /tmp/wall.html  <pid>   # incl. waiting threads`},
    read: {f: "Reading a flame graph", l: "text", c: `x-axis: share of samples (WIDTH = time), NOT time order
y-axis: call stack depth; the top frame is what was on CPU
Look for wide plateaus near the top:
  InvoiceRenderer.format 62% -> String.format in a loop
    -> java.util.Formatter.parse 41%`},
    fix: {f: "The fix", l: "java", c: `// before: per line, per field
lines.forEach(l -> sb.append(String.format("%-30s %8.2f%n", l.name(), l.amount())));
// after: precomputed formatter / simple concatenation; numbers via NumberFormat once
// CPU for 10k invoices: 9.1 s -> 1.6 s (example)`},
    wall: {f: "CPU vs wall-clock", l: "text", c: `CPU profile: where CPU is burned
Wall-clock profile: where threads WAIT (locks, I/O, pools)
Slow but low CPU? Profile wall-clock, look at thread dumps and traces.`},
    rules: {f: "Rules of thumb", l: "text", c: `Profile under realistic load, not an idle laptop
Change one thing, re-measure; keep the before/after numbers
Most time is usually in a few hot spots; ignore the rest`}
  },
  steps: [
    {path: ["symptom"], chip: "CPU 90%", code: "rules", hl: [0, 1, 2], k: "Measure first",
     t: "Don't guess: profile", b: "Intuition about performance is often wrong. Profile under realistic load and let data point to the hot spot.",
     set: {jfr: {cls: "dim"}, asprof: {cls: "dim"}, flame: {cls: "dim"}, fix: {cls: "dim"}, symptom: {cls: "bad"}}},
    {path: ["symptom", "jfr"], chip: "JFR.start", code: "jfr", hl: [0, 1, 2], k: "JFR",
     t: "Java Flight Recorder is built in", b: "JFR records CPU samples, allocations, GC, locks and I/O with very low overhead, safe even in production, and opens in Mission Control.",
     set: {jfr: {cls: "good"}}},
    {path: ["symptom", "asprof"], chip: "-e cpu", code: "asprof", hl: [0, 1, 2], k: "async-profiler",
     t: "async-profiler makes flame graphs", b: "It samples stacks accurately, including native code, for CPU, allocations or wall-clock time.",
     set: {asprof: {cls: "good"}}},
    {path: ["jfr", "flame", "asprof", "flame"], chip: "Formatter 41%", code: "read", hl: [0, 1, 2, 3, 4, 5], k: "Flame graph",
     t: "Read width, not order", b: "In a flame graph, width is time. A wide plateau shows String.format inside the invoice renderer consuming most CPU.",
     key: "In flame graphs, look for the widest bars near the top.", set: {flame: {cls: "good"}}},
    {path: ["flame", "fix"], chip: "9.1 s → 1.6 s", code: "fix", hl: [0, 1, 2, 3, 4], k: "Fix",
     t: "Fix the hot spot and re-measure", b: "Replacing per-field String.format calls cuts CPU time dramatically. Re-profile to confirm and record before-and-after numbers.",
     set: {fix: {cls: "good"}, symptom: {cls: "good", s: "CPU 25%"}}},
    {path: ["asprof", "flame"], chip: "-e wall", code: "wall", hl: [0, 1, 2], k: "Waiting",
     t: "Slow but idle? Profile wall-clock time", b: "If CPU is low but requests are slow, threads are waiting. Wall-clock profiles, thread dumps and traces show what they wait on."}
  ]
});

lesson({
  id: "perf-slowqueries", title: "Hunting slow queries",
  intro: "The database is at 80% CPU and nobody knows which queries cause it. Find the top offenders with pg_stat_statements, fix them, and stop new ones reaching production.",
  w: 1240, h: 460,
  nodes: {
    db: {x: 140, y: 230, w: 200, t: "PostgreSQL", s: "CPU 80%"},
    stats: {x: 480, y: 110, w: 240, t: "pg_stat_statements", s: "total time by query"},
    log: {x: 480, y: 350, w: 240, t: "Slow query log", s: "> 500 ms"},
    explain: {x: 860, y: 230, w: 220, t: "EXPLAIN ANALYZE", s: "why it's slow"},
    fix: {x: 1150, y: 230, w: 160, t: "Fix", s: "index / rewrite"}
  },
  edges: [["db","stats"],["db","log"],["stats","explain"],["log","explain"],["explain","fix"]],
  code: {
    stats: {f: "Top queries by total time", l: "sql", c: `SELECT calls, round(total_exec_time) AS total_ms,
       round(mean_exec_time, 1) AS mean_ms, left(query, 80) AS query
FROM pg_stat_statements
ORDER BY total_exec_time DESC LIMIT 5;
-- a 4 ms query called 2M times/day can cost more than one 30 s report`},
    log: {f: "Slow query logging", l: "text", c: `log_min_duration_statement = 500ms   # log any statement slower than this
auto_explain.log_min_duration = 1s   # log its plan automatically
Spring side: Hibernate statistics, or datasource-proxy / p6spy in dev`},
    top: {f: "Typical findings", l: "text", c: `1. SELECT ... FROM issues WHERE job_id = $1      2.1M calls  (N+1 from a loop)
2. SELECT count(*) FROM jobs WHERE status = $1    every dashboard refresh
3. ... WHERE lower(email) = $1                  function defeats the index
4. SELECT * ... (40 columns) for a list showing 4`},
    fixes: {f: "Fixes", l: "text", c: `N+1 -> join fetch / batch loading
Repeated counts -> cache for 30 s or keep a counter table
lower(email) -> expression index: CREATE INDEX ON users (lower(email))
SELECT * -> DTO projection of the needed columns
Missing index -> composite index matching filter + sort`},
    guard: {f: "Prevent regressions", l: "text", c: `Tests with realistic data volumes; assert query COUNTS per request
(e.g. Hibernate statistics in integration tests)
Review EXPLAIN for new queries in code review
Dashboard of top queries; alert when a new one appears near the top`}
  },
  steps: [
    {path: ["db", "stats"], chip: "ORDER BY total time", code: "stats", hl: [0, 1, 2, 3, 4], k: "Find",
     t: "Rank queries by total time, not just duration", b: "pg_stat_statements aggregates every query shape. Sorting by total execution time finds what actually loads the database: often a fast query called millions of times.",
     key: "Total time = mean time × calls. Optimise the biggest product.", set: {log: {cls: "dim"}, explain: {cls: "dim"}, fix: {cls: "dim"}, stats: {cls: "good"}}},
    {path: ["db", "log"], chip: "> 500 ms", code: "log", hl: [0, 1, 2], k: "Log",
     t: "Log slow statements with their plans", b: "Logging statements above a threshold, with auto_explain capturing plans, catches the occasional very slow query.",
     set: {log: {cls: "good"}}},
    {path: ["stats", "explain"], chip: "the usual suspects", code: "top", hl: [0, 1, 2, 3, 4], k: "Findings",
     t: "The same patterns show up again and again", b: "An N+1 lookup in a loop, counts on every refresh, a function hiding an index, and fetching far more columns than needed.",
     set: {explain: {cls: "good"}, db: {cls: "bad"}}},
    {path: ["explain", "fix"], chip: "batch, cache, index", code: "fixes", hl: [0, 1, 2, 3, 4], k: "Fix",
     t: "Each pattern has a standard fix", b: "Batch-load related rows, cache repeated counts, add expression and composite indexes, and select only needed columns. Database CPU drops.",
     set: {fix: {cls: "good"}, db: {cls: "good", s: "CPU 35%"}}},
    {path: ["stats", "fix"], chip: "assert query count", code: "guard", hl: [0, 1, 2, 3, 4], k: "Prevent",
     t: "Stop regressions before production", b: "Integration tests that count queries per request, realistic data volumes and reviewed plans catch new slow queries early."}
  ]
});

lesson({
  id: "perf-littles", title: "Little's law and queueing",
  intro: "One formula, L = λ × W, explains how many requests are in flight, how big pools must be, and why latency explodes as utilisation approaches 100%.",
  w: 1240, h: 460,
  nodes: {
    arr: {x: 140, y: 230, w: 200, t: "Arrivals λ", s: "200 req/s"},
    queue: {x: 480, y: 230, w: 210, t: "Queue", s: "waiting"},
    server: {x: 830, y: 230, w: 220, t: "Workers", s: "W = 50 ms each"},
    inflight: {x: 830, y: 400, w: 220, t: "In flight L", s: "= λ × W"},
    util: {x: 480, y: 400, w: 210, t: "Utilisation", s: "ρ = λ / capacity"}
  },
  edges: [["arr","queue"],["queue","server"],["server","inflight"],["queue","util"]],
  code: {
    law: {f: "Little's law", l: "text", c: `L = λ × W
L: average number of requests in the system
λ: average arrival rate
W: average time each spends in the system
Holds for any stable system, whatever the distributions.`},
    ex1: {f: "Sizing a pool", l: "text", c: `200 req/s, each holds a DB connection for 50 ms
L = 200 × 0.05 = 10 connections busy on average
Pool of 10 is ALREADY 100% used on average: any burst queues.
Plan for peak λ and headroom: ~15-20.`},
    ex2: {f: "Working backwards", l: "text", c: `Thread pool of 200, requests take 400 ms (slow dependency)
max throughput λ = L / W = 200 / 0.4 = 500 req/s
If the dependency slows to 2 s: 200 / 2 = 100 req/s. Same pool,
5x less capacity: slow dependencies eat thread pools.`},
    curve: {f: "Utilisation vs waiting", l: "text", c: `Simple queue (M/M/1): time in system = service time / (1 - ρ)
ρ = 50% -> 2x service time
ρ = 80% -> 5x
ρ = 90% -> 10x
ρ = 95% -> 20x
Latency grows sharply long before 100%. Run hot resources at 60-70%.`},
    apply: {f: "Apply it", l: "text", c: `Sizing thread pools, connection pools, consumer counts
Estimating in-flight requests for memory
Explaining why "just 10% more traffic" doubled latency at 90% utilisation`}
  },
  steps: [
    {path: ["arr", "queue", "server"], chip: "L = λ × W", code: "law", hl: [0, 1, 2, 3, 4], k: "The law",
     t: "In-flight work = arrival rate × time in system", b: "Little's law holds for any stable system: average items inside equals arrival rate times how long each stays.",
     key: "L = λ × W connects concurrency, throughput and latency.", set: {inflight: {cls: "dim"}, util: {cls: "dim"}}},
    {path: ["server", "inflight"], chip: "200 × 0.05 = 10", code: "ex1", hl: [0, 1, 2, 3], k: "Pool sizing",
     t: "Use it to size pools", b: "200 requests a second each holding a connection for 50 ms means 10 connections busy on average. A pool of exactly 10 has no room for bursts.",
     set: {inflight: {cls: "good"}}},
    {path: ["queue", "server"], chip: "200 / 0.4 = 500", code: "ex2", hl: [0, 1, 2, 3, 4], k: "Capacity",
     t: "Rearranged, it gives maximum throughput", b: "A pool of 200 threads with 400 ms requests can serve at most 500 requests a second. If a dependency slows to 2 seconds, capacity drops to 100.",
     set: {server: {cls: "bad", s: "W = 2 s: 100 req/s max"}}},
    {path: ["queue", "util"], chip: "ρ 90% → 10×", code: "curve", hl: [0, 1, 2, 3, 4, 5, 6], k: "Queueing",
     t: "Waiting explodes near full utilisation", b: "In a simple queue, time in the system is service time divided by spare capacity. At 90% busy, requests take ten times longer; at 95%, twenty.",
     key: "Don't run bottleneck resources above ~70%.", set: {util: {cls: "bad", s: "ρ = 90%"}, queue: {cls: "bad", s: "long waits"}}},
    {path: ["arr", "queue", "server", "inflight"], chip: "apply", code: "apply", hl: [0, 1, 2], k: "Apply",
     t: "Use it everywhere", b: "Pool sizes, consumer counts and memory for in-flight requests all follow from this one law, and it explains sudden latency jumps under small load increases.",
     set: {server: {cls: "", s: "W = 50 ms each"}, util: {cls: "good", s: "ρ = 65%"}, queue: {cls: "", s: "waiting"}}}
  ]
});

lesson({
  id: "perf-tail", title: "Tail latency and timeout budgets",
  intro: "The gateway gives each request 1 second. The jobs service calls three dependencies, each with its own 1-second timeout. Do the maths, then fix it with deadline propagation and hedging.",
  w: 1240, h: 460,
  nodes: {
    gw: {x: 130, y: 230, w: 190, t: "Gateway", s: "deadline 1,000 ms"},
    jobs: {x: 450, y: 230, w: 200, t: "jobs-svc", s: "budget left?"},
    a: {x: 850, y: 100, w: 210, t: "pricing", s: "p99 120 ms"},
    b: {x: 850, y: 230, w: 210, t: "stock", s: "p99 200 ms"},
    c: {x: 850, y: 360, w: 210, t: "workforce", s: "p99 900 ms!"}
  },
  edges: [["gw","jobs"],["jobs","a"],["jobs","b"],["jobs","c"]],
  code: {
    bad: {f: "Independent timeouts", l: "text", c: `Gateway timeout 1 s. jobs-svc calls pricing, stock, workforce
sequentially, each with a 1 s timeout.
Worst case: 3 s of work for a request the gateway abandoned at 1 s.
Wasted work, and retries pile on top.`},
    budget: {f: "Timeout budget", l: "text", c: `Total budget 1,000 ms (from the gateway / SLO)
- 50 ms own processing
Sequential calls: pricing 150 + stock 250 + workforce 400 = 800 ms
Or call them in PARALLEL: budget = max(...) instead of sum.`},
    deadline: {f: "Propagate the deadline", l: "text", c: `Pass the absolute deadline downstream (gRPC does this natively;
for HTTP use a header like X-Request-Deadline).
Each hop sets its timeout = deadline - now - small margin,
and skips work entirely if the deadline has passed.`},
    hedge: {f: "Hedged requests", l: "text", c: `Tail is caused by occasional slow instances (GC, noisy neighbour).
If no reply by the p95 (e.g. 80 ms), send a duplicate to another
replica; use whichever answers first, cancel the other.
Only for idempotent reads; costs ~5% extra load, cuts p99 a lot.`},
    degrade: {f: "Degrade gracefully", l: "text", c: `workforce (p99 900 ms) is optional for this screen:
give it 150 ms; on timeout, render the page without the technician panel.
Partial answers beat timeouts.`}
  },
  steps: [
    {path: ["gw", "jobs", "a", "jobs", "b", "jobs", "c"], chip: "1 s + 1 s + 1 s", code: "bad", hl: [0, 1, 2, 3, 4], k: "Problem",
     t: "Independent timeouts don't add up", b: "Each call gets a full second, but the gateway gives up after one second total. The service can keep working for three seconds on a request nobody is waiting for.",
     set: {c: {cls: "bad"}, jobs: {cls: "bad", s: "works after the caller left"}}},
    {path: ["gw", "jobs"], chip: "budget 1,000 ms", code: "budget", hl: [0, 1, 2, 3], k: "Budget",
     t: "Split one budget across the call chain", b: "Start from the user-facing deadline and divide it. Calling independent dependencies in parallel means the budget covers the slowest, not the sum.",
     key: "Timeouts down the chain must fit inside the caller's timeout.", set: {jobs: {cls: "good", s: "budget 950 ms"}}},
    {path: ["gw", "jobs", "a", "jobs", "b"], chip: "deadline header", code: "deadline", hl: [0, 1, 2, 3], k: "Propagate",
     t: "Propagate the deadline", b: "Each hop receives the absolute deadline and uses whatever time remains. If it's already passed, it skips the work.",
     set: {a: {cls: "good"}, b: {cls: "good"}}},
    {path: ["jobs", "b"], chip: "hedge after 80 ms", code: "hedge", hl: [0, 1, 2, 3], k: "Hedge",
     t: "Hedge idempotent reads to cut the tail", b: "If a reply hasn't arrived by the usual p95, ask another replica and take the first answer. A little extra load removes most of the slow tail.",
     set: {b: {cls: "good", s: "p99 110 ms (hedged)"}}},
    {path: ["jobs", "c"], chip: "150 ms or skip", code: "degrade", hl: [0, 1, 2], k: "Degrade",
     t: "Make optional data optional", b: "The workforce panel isn't essential. Give it a small timeout and render without it if it's slow.",
     set: {c: {cls: "", s: "optional, 150 ms"}, gw: {cls: "good", s: "p99 under 400 ms"}}}
  ]
});

lesson({
  id: "perf-scaling", title: "Scaling a service from 1k to 100k requests per second",
  intro: "A parts-lookup API grows 100x. Each 10x step breaks something different. Walk through the stages and the change that unlocks each one. Numbers are illustrative.",
  w: 1260, h: 470,
  nodes: {
    s1: {x: 140, y: 380, w: 200, t: "1k req/s", s: "1 app, 1 DB"},
    s2: {x: 450, y: 290, w: 200, t: "5k req/s", s: "+ indexes, pools"},
    s3: {x: 760, y: 200, w: 200, t: "20k req/s", s: "+ cache, replicas"},
    s4: {x: 1070, y: 110, w: 220, t: "100k req/s", s: "+ CDN, sharding"},
    measure: {x: 760, y: 400, w: 240, t: "Measure at each step", s: "find the next limit"}
  },
  edges: [["s1","s2"],["s2","s3"],["s3","s4"],["s3","measure"]],
  code: {
    one: {f: "1k req/s", l: "text", c: `A few app pods + one PostgreSQL primary.
First limits appear: slow queries, tiny pools, N+1s.
Fixes: indexes, query rewrites, pool sizing, stateless pods + autoscaling.
Usually the cheapest 5x you'll ever get.`},
    five: {f: "5k req/s", l: "text", c: `Database CPU becomes the wall. Reads are 95% of traffic.
Add Redis cache-aside for part lookups (hit rate 90%+),
read replicas for the rest. DB sees ~10% of the original reads.`},
    twenty: {f: "20k req/s", l: "text", c: `Network and serialisation costs show up; tail latency matters.
Local in-process cache for the hottest keys, HTTP caching headers,
async processing for non-urgent writes, connection reuse everywhere.`},
    hundred: {f: "100k req/s", l: "text", c: `Public catalogue served from a CDN with short TTLs.
Writes (stock movements) outgrow one primary: partition by warehouse,
or shard. Multi-region for latency and resilience.
Separate read and write paths (CQRS-style read models).`},
    lessons: {f: "Lessons", l: "text", c: `Each 10x needs a different change; don't build for 100k at 1k
Measure to find the CURRENT bottleneck, fix it, repeat
Caching and read scaling buy the most; sharding is last
Keep the architecture simple until the numbers demand otherwise`}
  },
  steps: [
    {path: ["s1"], chip: "fix the basics", code: "one", hl: [0, 1, 2, 3], k: "1k",
     t: "Stage 1: fix the obvious", b: "At first, the limits are simple mistakes: missing indexes, N+1 queries, undersized pools. Fixing them and scaling stateless pods often gives a 5x improvement cheaply.",
     set: {s2: {cls: "dim"}, s3: {cls: "dim"}, s4: {cls: "dim"}, measure: {cls: "dim"}, s1: {cls: "good"}}},
    {path: ["s1", "s2"], chip: "cache + replicas", code: "five", hl: [0, 1, 2], k: "5k",
     t: "Stage 2: take reads off the database", b: "The database CPU becomes the wall. A cache absorbs most lookups and replicas take the rest, so the primary handles only a fraction of reads.",
     key: "Most systems are read-heavy: scale reads first.", set: {s2: {cls: "good"}}},
    {path: ["s2", "s3"], chip: "local cache, async", code: "twenty", hl: [0, 1, 2], k: "20k",
     t: "Stage 3: shave per-request costs", b: "Network hops and serialisation dominate. Local caches for the hottest keys, HTTP caching and asynchronous writes cut work per request.",
     set: {s3: {cls: "good"}}},
    {path: ["s3", "s4"], chip: "CDN + partition writes", code: "hundred", hl: [0, 1, 2, 3], k: "100k",
     t: "Stage 4: push reads to the edge, split writes", b: "The CDN serves the public catalogue. Write volume outgrows one primary, so data is partitioned by warehouse, and the system spans regions.",
     set: {s4: {cls: "good"}}},
    {path: ["s3", "measure"], chip: "measure → fix → repeat", code: "lessons", hl: [0, 1, 2, 3], k: "Lessons",
     t: "Grow the architecture with the numbers", b: "Each tenfold step breaks something new. Measure to find today's bottleneck, fix it, and avoid building for scale you don't have yet.",
     set: {measure: {cls: "good"}}}
  ]
});

lesson({
  id: "perf-async", title: "Async processing and batching",
  intro: "Generating 20,000 incentive PDFs inside an HTTP request times out. Move the work to a queue, process it in batches, and let the user collect the result when it's ready.",
  w: 1240, h: 460,
  nodes: {
    user: {x: 130, y: 230, w: 190, t: "Manager", s: "Generate sheets"},
    api: {x: 450, y: 230, w: 200, t: "API", s: "202 + job id"},
    q: {x: 780, y: 110, w: 210, t: "Queue", s: "1 msg per depot"},
    workers: {x: 780, y: 350, w: 210, t: "Workers", s: "batch of 500"},
    status: {x: 1110, y: 230, w: 190, t: "Job status", s: "progress, result URL"}
  },
  edges: [["user","api"],["api","q"],["q","workers"],["workers","status"],["status","user"]],
  code: {
    sync: {f: "Synchronous", l: "text", c: `POST /incentives/generate -> builds 20,000 PDFs in the request
-> 6 minutes; the load balancer times out at 60 s; user retries;
now TWO runs are going. Threads tied up the whole time.`},
    accept: {f: "Accept and return", l: "http", c: `POST /incentive-runs {"month": "2026-11"}
Idempotency-Key: run-2026-11

HTTP/1.1 202 Accepted
Location: /incentive-runs/88
{"id": 88, "status": "QUEUED"}`},
    split: {f: "Split the work", l: "text", c: `Run 88 -> one message per depot (20 messages)
Workers in parallel; each processes its depot's technicians
in batches of 500: one query to load, one bulk insert to save,
PDFs streamed to object storage.`},
    batch: {f: "Why batching helps", l: "java", c: `// one round trip per row: 20,000 x ~2 ms = 40 s of pure latency
for (Sheet s : sheets) jdbc.update("INSERT ...", ...);

// batched: a handful of round trips
jdbc.batchUpdate("INSERT INTO incentive_sheets (...) VALUES (?, ?, ?)", sheets, 500,
    (ps, s) -> { ps.setLong(1, s.techId()); ... });`},
    status: {f: "Reporting progress", l: "http", c: `GET /incentive-runs/88
{"id": 88, "status": "RUNNING", "done": 12, "total": 20}
... later
{"id": 88, "status": "DONE", "resultUrl": "https://storage.../run-88.zip"}
(or notify by email / push / SSE when finished)`},
    care: {f: "Things to get right", l: "text", c: `Idempotent workers (retries, redelivery)
Partial failure: retry failed depots, report which ones failed
Limits: workers sized to what the DB can take
Clean up old results`}
  },
  steps: [
    {path: ["user", "api"], chip: "6 minutes…", code: "sync", hl: [0, 1, 2], k: "Synchronous",
     t: "Long work inside a request fails badly", b: "Generating 20,000 PDFs in the request takes minutes. The connection times out, the user retries, and now two runs compete.",
     set: {q: {cls: "dim"}, workers: {cls: "dim"}, status: {cls: "dim"}, api: {cls: "bad"}}},
    {path: ["user", "api", "user"], chip: "202 Accepted", code: "accept", hl: [0, 1, 3, 4, 5], k: "Accept",
     t: "Accept the job and return immediately", b: "The API records the run, returns 202 with a link to check it, and an idempotency key makes a repeated click return the same run.",
     key: "Long work: accept fast, process in the background, report status.", set: {api: {cls: "good"}}},
    {path: ["api", "q", "workers"], chip: "20 depot messages", code: "split", hl: [0, 1, 2, 3], k: "Split",
     t: "Split the work into independent pieces", b: "One message per depot lets many workers run in parallel, each handling its technicians in batches.",
     set: {q: {cls: "good"}, workers: {cls: "good"}}},
    {path: ["workers"], chip: "batchUpdate 500", code: "batch", hl: [0, 1, 2, 3, 4, 5], k: "Batch",
     t: "Batch database work", b: "Inserting rows one at a time spends most of the time on round trips. Batching hundreds per statement makes the same work many times faster.",
     set: {workers: {cls: "good", s: "40 s → 2 s of DB time"}}},
    {path: ["workers", "status", "user"], chip: "12 of 20 done", code: "status", hl: [0, 1, 2, 3, 4], k: "Status",
     t: "Show progress and deliver the result", b: "The status endpoint reports progress and finally a download link; a notification can tell the manager it's done.",
     set: {status: {cls: "good"}, user: {cls: "good"}}},
    {path: ["q", "workers"], chip: "retries, limits", code: "care", hl: [0, 1, 2, 3], k: "Care",
     t: "Handle retries and partial failures", b: "Workers must be idempotent, failed depots retried individually, and concurrency limited to what the database can handle."}
  ]
});

lesson({
  id: "perf-jvm", title: "JVM tuning for containers",
  intro: "A Spring Boot pod keeps getting OOMKilled with a 1 GiB limit and a 'small' heap. Understand where JVM memory goes in a container and how to size heap, GC and CPU correctly.",
  w: 1240, h: 460,
  frames: [{x: 300, y: 36, w: 560, h: 400, label: "Container memory limit: 1 GiB"}],
  nodes: {
    pod: {x: 140, y: 230, w: 190, t: "Pod", s: "OOMKilled ×6"},
    heap: {x: 470, y: 120, w: 200, t: "Heap", s: "-Xmx"},
    meta: {x: 700, y: 120, w: 200, t: "Metaspace", s: "classes"},
    threads: {x: 470, y: 330, w: 200, t: "Thread stacks", s: "~1 MB each"},
    native: {x: 700, y: 330, w: 200, t: "Direct + native", s: "Netty, GC, JIT"},
    gc: {x: 1080, y: 230, w: 200, t: "GC choice", s: "G1 / ZGC"}
  },
  edges: [["pod","heap"],["heap","meta"],["heap","threads"],["meta","native"],["native","gc"]],
  code: {
    budget: {f: "Where the memory goes", l: "text", c: `Heap (-Xmx)               600 MiB
Metaspace (Spring apps)   120-200 MiB
Thread stacks             200 threads x ~1 MiB reserved
Code cache, GC structures, direct buffers, native libs: 100+ MiB
Total can exceed 1 GiB even with a 600 MiB heap -> OOMKilled by the kernel
(not an OutOfMemoryError: the JVM just disappears)`},
    pct: {f: "Size heap as a percentage", l: "text", c: `-XX:MaxRAMPercentage=70        # heap = 70% of the container limit
-XX:InitialRAMPercentage=70     # start at full size: no resizing pauses
The JVM reads the container's cgroup limit automatically (Java 10+).
Leave 25-30% for non-heap memory; more for many threads or Netty.`},
    nmt: {f: "Measure non-heap", l: "bash", c: `java -XX:NativeMemoryTracking=summary ...
jcmd <pid> VM.native_memory summary
# shows Java Heap, Class, Thread, Code, GC, Internal ... with committed sizes`},
    gc: {f: "Choosing a GC", l: "text", c: `G1 (default): balanced throughput and pauses; good default
ZGC (generational, Java 21+): sub-millisecond pauses, large heaps,
  a bit more CPU and memory overhead
Serial: tiny containers (< ~1 CPU, small heaps)
Measure p99 pause times from GC logs: -Xlog:gc*:stdout`},
    cpu: {f: "CPU limits", l: "text", c: `JVM sizes GC threads, JIT threads and ForkJoin pools from available CPUs.
CPU limit of 0.5 -> JVM sees 1 CPU -> few GC threads, slow startup;
hard CPU limits cause throttling and latency spikes.
Request realistic CPU; consider no CPU limit (requests only).`},
    vt: {f: "Threads and memory", l: "text", c: `200 platform threads ~ 200 MiB of reserved stack (committed less)
Virtual threads (Java 21) need far less: thousands are cheap.
spring.threads.virtual.enabled=true on Boot 3.2+`}
  },
  steps: [
    {path: ["pod", "heap"], chip: "OOMKilled", code: "budget", hl: [0, 1, 2, 3, 4, 5], k: "The problem",
     t: "The heap is only part of JVM memory", b: "Metaspace, thread stacks, the code cache, GC structures and native buffers all live outside the heap. Together they push the process over the container limit, and the kernel kills it without warning.",
     key: "Container limit must cover heap plus everything else.", set: {meta: {cls: "bad"}, threads: {cls: "bad"}, native: {cls: "bad"}, gc: {cls: "dim"}, pod: {cls: "bad"}}},
    {path: ["pod", "heap"], chip: "MaxRAMPercentage=70", code: "pct", hl: [0, 1, 2, 3], k: "Heap sizing",
     t: "Size the heap relative to the container", b: "Setting the heap to about 70% of the limit leaves room for non-heap memory, and adjusts automatically when the limit changes.",
     set: {heap: {cls: "good", s: "70% of limit"}}},
    {path: ["heap", "meta", "native"], chip: "NMT summary", code: "nmt", hl: [0, 1, 2], k: "Measure",
     t: "Measure non-heap memory instead of guessing", b: "Native memory tracking breaks down every JVM memory area, so you can size the remainder with real numbers.",
     set: {meta: {cls: "good"}, native: {cls: "good"}}},
    {path: ["heap", "threads"], chip: "virtual threads", code: "vt", hl: [0, 1, 2], k: "Threads",
     t: "Threads cost memory too", b: "Hundreds of platform threads reserve hundreds of megabytes of stack. Virtual threads make large concurrency cheap.",
     set: {threads: {cls: "good"}, pod: {cls: "good", s: "stable"}}},
    {path: ["native", "gc"], chip: "G1 or ZGC", code: "gc", hl: [0, 1, 2, 3, 4], k: "GC",
     t: "Pick the collector for your latency goals", b: "G1 is a solid default. Generational ZGC keeps pauses tiny for latency-sensitive services at some extra cost. Check pause times in GC logs.",
     set: {gc: {cls: "good"}}},
    {path: ["pod", "gc"], chip: "CPU 0.5 limit?", code: "cpu", hl: [0, 1, 2, 3, 4], k: "CPU",
     t: "Don't starve the JVM of CPU", b: "The JVM sizes its internal thread pools from available CPUs. Tiny CPU limits slow startup and cause throttling spikes; request realistic CPU."}
  ]
});
