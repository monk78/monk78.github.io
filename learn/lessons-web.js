// Module 3, APIs and the web.

lesson({
  id: "web-http", title: "HTTP essentials: methods, status codes, headers, idempotency",
  intro: "One order resource, five HTTP methods. Watch what each request means, what comes back, and which ones are safe to retry.",
  w: 1200, h: 440,
  nodes: {
    client: {x: 130, y: 220, w: 190, t: "Client", s: "mobile app"},
    api: {x: 520, y: 220, w: 230, t: "Orders API", s: "/orders"},
    db: {x: 900, y: 220, w: 200, t: "Database", s: "orders table"},
    note: {x: 520, y: 380, w: 300, t: "Safe to retry?", s: "idempotent methods"}
  },
  edges: [["client","api"],["api","db"],["api","note"]],
  code: {
    get: {f: "GET", l: "http", c: `GET /orders/42 HTTP/1.1
Accept: application/json

HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: max-age=60
ETag: "v7"

{"id": 42, "status": "PAID"}`},
    post: {f: "POST", l: "http", c: `POST /orders HTTP/1.1
Content-Type: application/json

{"sku": "BRK-PAD-01", "qty": 2}

HTTP/1.1 201 Created
Location: /orders/43`},
    put: {f: "PUT and PATCH", l: "http", c: `PUT /orders/43        replace the whole resource
{"sku": "BRK-PAD-01", "qty": 3, "status": "NEW"}

PATCH /orders/43      change only some fields
{"qty": 3}

DELETE /orders/43  ->  204 No Content`},
    codes: {f: "Status code families", l: "text", c: `2xx success     200 OK, 201 Created, 204 No Content
3xx redirect    301 Moved, 304 Not Modified
4xx your fault  400 Bad Request, 401 Unauthenticated, 403 Forbidden,
                404 Not Found, 409 Conflict, 422 Unprocessable, 429 Too Many
5xx our fault   500 Internal Error, 502 Bad Gateway, 503 Unavailable, 504 Timeout`},
    idem: {f: "Safe and idempotent", l: "text", c: `Method   Safe   Idempotent
GET      yes    yes      reads only
PUT      no     yes      same body twice = same result
DELETE   no     yes      deleting twice leaves it deleted
POST     no     no       twice = two orders!
PATCH    no     not necessarily`},
    cond: {f: "Conditional requests", l: "http", c: `GET /orders/42
If-None-Match: "v7"
-> 304 Not Modified   (no body: the client's copy is current)

PUT /orders/42
If-Match: "v7"
-> 412 Precondition Failed if someone else changed it first`}
  },
  steps: [
    {path: ["client", "api", "db"], chip: "GET /orders/42", code: "get", hl: [0, 3, 8], k: "GET",
     t: "GET reads a resource", b: "GET asks for a representation of /orders/42. It must not change anything on the server, which is why browsers, proxies and caches may repeat or cache it freely.",
     set: {note: {cls: "dim"}}},
    {path: ["db", "api", "client"], chip: "200 + ETag", back: true, code: "get", hl: [3, 4, 5, 6], k: "Headers",
     t: "Headers carry the metadata", b: "The body is the order; headers describe it. Content-Type says it's JSON, Cache-Control says it may be reused for 60 seconds, and the ETag is a version tag for later conditional requests."},
    {path: ["client", "api", "db"], chip: "POST /orders", code: "post", hl: [0, 3, 5, 6], k: "POST",
     t: "POST creates something new", b: "POST sends a new order. The server answers 201 Created with a Location header pointing at the new resource, /orders/43.",
     set: {db: {s: "order 43 created"}}},
    {path: ["client", "api"], chip: "PUT / PATCH / DELETE", code: "put", hl: [0, 3, 6], k: "Update",
     t: "PUT replaces, PATCH modifies, DELETE removes", b: "PUT sends the complete new state of a resource. PATCH sends only the changes. DELETE removes it and usually returns 204 No Content."},
    {path: ["api", "client"], chip: "4xx or 5xx?", back: true, code: "codes", hl: [0, 1, 2, 3, 4, 5], k: "Status codes",
     t: "Status codes say who should act", b: "4xx means the client must change something: fix the input, authenticate, slow down. 5xx means the server failed, and the same request might succeed later. Using the right family tells clients whether retrying makes sense.",
     key: "4xx: fix the request. 5xx: maybe retry."},
    {path: ["client", "api", "note"], chip: "timeout, retry?", code: "idem", hl: [0, 1, 2, 3, 4, 5], k: "Idempotency",
     t: "Idempotent methods are safe to retry", b: "If the network drops after sending, the client can't know whether the request worked. Repeating GET, PUT or DELETE leaves the same end state. Repeating POST may create a second order, which is why POST needs extra protection, like an idempotency key.",
     key: "Idempotent: doing it twice has the same effect as doing it once.", set: {note: {cls: "good"}}},
    {path: ["client", "api"], chip: "If-None-Match", code: "cond", hl: [0, 1, 2, 4, 5, 6], k: "Conditional",
     t: "ETags save bandwidth and prevent lost updates", b: "Sending If-None-Match returns 304 with no body when nothing changed. Sending If-Match on an update makes it fail with 412 if someone else changed the order first, a simple form of optimistic locking.",
     set: {note: {cls: ""}}}
  ]
});

lesson({
  id: "web-versions", title: "HTTP/1.1 vs HTTP/2 vs HTTP/3",
  intro: "A page needs 6 files from the same server. See how each HTTP version moves them, and what happens when one packet is lost.",
  w: 1220, h: 470,
  frames: [{x: 30, y: 36, w: 1160, h: 120, label: "HTTP/1.1"}, {x: 30, y: 176, w: 1160, h: 120, label: "HTTP/2"}, {x: 30, y: 316, w: 1160, h: 130, label: "HTTP/3"}],
  nodes: {
    c1: {x: 160, y: 100, w: 180, t: "Browser", s: "up to 6 connections"},
    t1: {x: 600, y: 100, w: 300, t: "TCP connections", s: "one request at a time each"},
    s1: {x: 1030, y: 100, w: 180, t: "Server", s: "nginx"},
    c2: {x: 160, y: 240, w: 180, t: "Browser", s: "1 connection"},
    t2: {x: 600, y: 240, w: 300, t: "TCP + TLS stream mux", s: "many streams, one pipe"},
    s2: {x: 1030, y: 240, w: 180, t: "Server", s: "nginx"},
    c3: {x: 160, y: 385, w: 180, t: "Browser", s: "1 connection"},
    t3: {x: 600, y: 385, w: 300, t: "QUIC over UDP", s: "independent streams"},
    s3: {x: 1030, y: 385, w: 180, t: "Server", s: "nginx"}
  },
  edges: [["c1","t1"],["t1","s1"],["c2","t2"],["t2","s2"],["c3","t3"],["t3","s3"]],
  code: {
    h1: {f: "HTTP/1.1", l: "text", c: `Text protocol: "GET /app.js HTTP/1.1\\r\\nHost: ..."
One request per connection at a time; the next waits for the response
Browsers open ~6 parallel connections per host to compensate
Headers repeated in full on every request`},
    h2: {f: "HTTP/2", l: "text", c: `Binary frames, many streams multiplexed on ONE TCP connection
HPACK compresses repeated headers
No more domain sharding or file concatenation hacks
gRPC is built on HTTP/2`},
    hol: {f: "TCP head-of-line blocking", l: "text", c: `TCP delivers bytes strictly in order.
One lost packet (say, part of app.js) holds back ALL streams
on that connection until it is retransmitted, even style.css
whose bytes already arrived.`},
    h3: {f: "HTTP/3", l: "text", c: `Runs on QUIC, over UDP. QUIC handles reliability per stream:
a lost packet delays only its own stream.
TLS 1.3 is built in: 1 round trip to set up (0-RTT on resumption)
Connection IDs survive network changes (Wi-Fi -> mobile)`},
    use: {f: "In practice", l: "text", c: `Browsers and CDNs negotiate the best version automatically
(ALPN for HTTP/2; Alt-Svc header advertises HTTP/3)
Biggest wins for HTTP/3: lossy mobile networks
Inside a data centre, HTTP/1.1 keep-alive or HTTP/2 is usually fine`}
  },
  steps: [
    {path: ["c1", "t1", "s1"], chip: "GET app.js", code: "h1", hl: [0, 1, 2], k: "HTTP/1.1",
     t: "HTTP/1.1: one request at a time per connection", b: "Each connection carries one request and waits for its response before the next. To fetch files in parallel, browsers open about six connections per host, each with its own TCP and TLS handshake.",
     set: {c2: {cls: "dim"}, t2: {cls: "dim"}, s2: {cls: "dim"}, c3: {cls: "dim"}, t3: {cls: "dim"}, s3: {cls: "dim"}}},
    {path: ["s1", "t1", "c1"], chip: "waiting…", back: true, code: "h1", hl: [1, 3], k: "Cost",
     t: "Requests queue up behind slow responses", b: "A slow response blocks the requests behind it on that connection. Headers like cookies are sent in full each time, which adds up on pages with dozens of requests.",
     set: {t1: {cls: "bad"}}},
    {path: ["c2", "t2", "s2"], chip: "6 streams, 1 pipe", code: "h2", hl: [0, 1, 2], k: "HTTP/2",
     t: "HTTP/2 multiplexes streams on one connection", b: "HTTP/2 splits messages into binary frames tagged with a stream ID, so many requests and responses interleave on one connection. Headers are compressed. One handshake instead of six.",
     key: "HTTP/2: many requests in flight on one connection.",
     set: {c2: {cls: ""}, t2: {cls: "good"}, s2: {cls: ""}, t1: {cls: "dim"}, c1: {cls: "dim"}, s1: {cls: "dim"}}},
    {path: ["s2", "t2"], chip: "packet lost", back: true, code: "hol", hl: [0, 1, 2, 3], k: "Head-of-line",
     t: "But TCP still blocks on a lost packet", b: "TCP guarantees in-order bytes for the whole connection. If one packet of app.js is lost, every stream waits for its retransmission, even ones whose data already arrived. On lossy networks HTTP/2 can do worse than several HTTP/1.1 connections.",
     set: {t2: {cls: "bad", s: "all streams stalled"}}},
    {path: ["c3", "t3", "s3"], chip: "QUIC streams", code: "h3", hl: [0, 1, 2, 3], k: "HTTP/3",
     t: "HTTP/3 moves to QUIC over UDP", b: "QUIC implements reliable streams itself, on top of UDP. A lost packet only delays its own stream. TLS 1.3 is part of the handshake, so connections start faster, and they can survive a switch from Wi-Fi to mobile data.",
     key: "HTTP/3 removes TCP's head-of-line blocking.",
     set: {c3: {cls: ""}, t3: {cls: "good"}, s3: {cls: ""}, c2: {cls: "dim"}, s2: {cls: "dim"}, t2: {cls: "dim", s: "many streams, one pipe"}}},
    {path: ["c3", "t3"], chip: "Alt-Svc: h3", code: "use", hl: [0, 1, 2, 3], k: "In practice",
     t: "Clients and servers negotiate the version", b: "You rarely choose by hand: CDNs and browsers negotiate HTTP/2 during the TLS handshake and discover HTTP/3 through the Alt-Svc header. HTTP/3 helps most for mobile users on unreliable networks.",
     set: {c1: {cls: ""}, t1: {cls: ""}, s1: {cls: ""}, c2: {cls: ""}, t2: {cls: ""}, s2: {cls: ""}}}
  ]
});

lesson({
  id: "web-rest", title: "REST API design: resources, versioning, pagination",
  intro: "Designing the API for a workshop's job cards: naming resources, nesting, filtering, paging through thousands of results, and versioning without breaking clients.",
  w: 1220, h: 450,
  nodes: {
    client: {x: 130, y: 220, w: 190, t: "Client", s: "dashboard"},
    jobs: {x: 480, y: 100, w: 220, t: "/jobs", s: "collection"},
    job: {x: 480, y: 220, w: 220, t: "/jobs/{id}", s: "one resource"},
    tasks: {x: 480, y: 340, w: 240, t: "/jobs/{id}/tasks", s: "sub-collection"},
    page: {x: 880, y: 160, w: 240, t: "Page of results", s: "limit + cursor"},
    ver: {x: 880, y: 320, w: 240, t: "Version", s: "/v1 or header"}
  },
  edges: [["client","jobs"],["client","job"],["client","tasks"],["jobs","page"],["job","ver"]],
  code: {
    nouns: {f: "Resources are nouns", l: "text", c: `GET    /jobs              list jobs
POST   /jobs              create a job
GET    /jobs/731          one job
PATCH  /jobs/731          update some fields
GET    /jobs/731/tasks    tasks belonging to job 731

Avoid verbs in paths: /getJobs, /createJob, /jobs/731/delete`},
    actions: {f: "Actions that aren't CRUD", l: "text", c: `POST /jobs/731/assignments     {"technicianId": 18}
POST /jobs/731:close             (Google-style custom method)
Model the action as a resource or a clearly named sub-path,
not as GET /closeJob?id=731`},
    filter: {f: "Filtering and sorting", l: "text", c: `GET /jobs?status=OPEN&workshop=delhi&sort=-createdAt&limit=50
- filters as query parameters
- sort with a field name, "-" for descending
- always cap limit (e.g. max 200)`},
    offset: {f: "Offset pagination", l: "text", c: `GET /jobs?offset=10000&limit=50
SELECT ... ORDER BY created_at DESC OFFSET 10000 LIMIT 50
- the database still reads and throws away 10,000 rows
- rows inserted meanwhile shift pages: duplicates or gaps`},
    cursor: {f: "Cursor (keyset) pagination", l: "http", c: `GET /jobs?limit=50
{ "data": [ ... ], "nextCursor": "eyJjIjoiMjAyNi0xMi0yMFQxMDo..." }

GET /jobs?limit=50&cursor=eyJjIjoiMjAyNi0xMi0yMFQxMDo...
SELECT ... WHERE (created_at, id) < (:c, :id)
ORDER BY created_at DESC, id DESC LIMIT 50     -- uses the index`},
    version: {f: "Versioning", l: "text", c: `URL:     /v1/jobs, /v2/jobs           simple, visible, cache-friendly
Header:  Accept: application/vnd.acme.v2+json
Rule:    additive changes (new optional fields) need NO new version;
         only breaking changes do`}
  },
  steps: [
    {path: ["client", "jobs"], chip: "GET /jobs", code: "nouns", hl: [0, 1, 2, 3, 4], k: "Resources",
     t: "Model nouns, let methods be the verbs", b: "Each resource has a URL: the collection /jobs and an item /jobs/731. HTTP methods supply the action. Plural nouns and consistent shapes make the API guessable.",
     set: {page: {cls: "dim"}, ver: {cls: "dim"}}},
    {path: ["client", "tasks"], chip: "/jobs/731/tasks", code: "nouns", hl: [4], k: "Nesting",
     t: "Nest only for true ownership", b: "Tasks belong to a job, so /jobs/731/tasks reads naturally. Keep nesting one level deep; deeper paths get brittle. A task can still have its own /tasks/{id} URL."},
    {path: ["client", "job"], chip: "POST …/assignments", code: "actions", hl: [0, 1, 2, 3], k: "Actions",
     t: "Actions become sub-resources", b: "Assigning a technician isn't plain CRUD. Model it as creating an assignment under the job. It stays RESTful, and the assignment can have its own history.",
     key: "Name things after what they are, not after what the code does."},
    {path: ["client", "jobs", "page"], chip: "?status=OPEN", code: "filter", hl: [0, 1, 2, 3], k: "Filtering",
     t: "Filter and sort with query parameters", b: "Query parameters narrow the collection. Always cap the page size so a single request can't ask for a million rows.",
     set: {page: {cls: ""}}},
    {path: ["jobs", "page"], chip: "offset=10000", code: "offset", hl: [0, 1, 2, 3], k: "Offset",
     t: "Offset pagination gets slow and shifts", b: "Offset is easy but the database must skip every earlier row, so deep pages get slower. If jobs are added while someone pages, items shift and appear twice or not at all.",
     set: {page: {cls: "bad", s: "slow page 200"}}},
    {path: ["jobs", "page", "client"], chip: "nextCursor", back: true, code: "cursor", hl: [1, 3, 4, 5], k: "Cursor",
     t: "Cursor pagination stays fast and stable", b: "The server returns an opaque cursor encoding the last item's sort key. The next query starts right after it using the index, so page 200 costs the same as page 1, and new rows don't shift results.",
     key: "Large or live collections: use cursor pagination.", set: {page: {cls: "good", s: "constant cost"}}},
    {path: ["client", "job", "ver"], chip: "/v2/jobs", code: "version", hl: [0, 1, 2, 3], k: "Versioning",
     t: "Version only for breaking changes", b: "Adding an optional field doesn't break anyone, so it needs no new version. Renaming or removing a field does. A version in the URL is the most visible choice; a media-type header keeps URLs stable.",
     set: {ver: {cls: "good"}}}
  ]
});

lesson({
  id: "web-openapi", title: "Error responses, ProblemDetail and OpenAPI",
  intro: "From a Spring controller to a published contract: generate an OpenAPI document, document the errors as carefully as the success path, and let clients generate their code from it.",
  w: 1220, h: 440,
  nodes: {
    code: {x: 140, y: 220, w: 220, t: "Controllers", s: "annotations"},
    gen: {x: 450, y: 220, w: 220, t: "springdoc", s: "reads them at runtime"},
    spec: {x: 760, y: 220, w: 220, t: "openapi.json", s: "the contract"},
    ui: {x: 1060, y: 100, w: 200, t: "Swagger UI", s: "try it in a browser"},
    clients: {x: 1060, y: 340, w: 200, t: "Client SDKs", s: "generated"}
  },
  edges: [["code","gen"],["gen","spec"],["spec","ui"],["spec","clients"]],
  code: {
    dep: {f: "pom.xml", l: "xml", c: `<dependency>
  <groupId>org.springdoc</groupId>
  <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
</dependency>
<!-- serves /v3/api-docs and /swagger-ui.html -->`},
    ann: {f: "JobController.java", l: "java", c: `@Operation(summary = "Get one job card")
@ApiResponse(responseCode = "200", description = "Found")
@ApiResponse(responseCode = "404", description = "No such job",
    content = @Content(mediaType = "application/problem+json",
                       schema = @Schema(implementation = ProblemDetail.class)))
@GetMapping("/jobs/{id}")
JobDto get(@PathVariable long id) { ... }`},
    spec: {f: "openapi.json (excerpt)", l: "json", c: `"/jobs/{id}": { "get": {
  "summary": "Get one job card",
  "responses": {
    "200": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/JobDto" }}}},
    "404": { "content": { "application/problem+json": { "schema": { "$ref": "#/components/schemas/ProblemDetail" }}}}
  }
}}`},
    errors: {f: "One error shape everywhere", l: "json", c: `{
  "type": "https://api.acme.com/errors/job-locked",
  "title": "Job is locked",
  "status": 409,
  "detail": "Job 731 was closed by another user",
  "instance": "/jobs/731",
  "jobId": 731                 <- extension member, documented in the schema
}`},
    gen: {f: "Generate a client", l: "bash", c: `openapi-generator-cli generate \\
  -i https://api.acme.com/v3/api-docs \\
  -g typescript-fetch -o src/api
# Front end gets typed models and calls; no hand-written fetch code`},
    ci: {f: "Contract checks in CI", l: "text", c: `Export the spec on every build and diff it against main:
  removed endpoint / field, new required field  -> breaking: fail the build
  new optional field, new endpoint              -> fine
Tools: openapi-diff, oasdiff`}
  },
  steps: [
    {path: ["code", "gen"], chip: "springdoc", code: "dep", hl: [2, 4], k: "Setup",
     t: "Generate the contract from the code", b: "springdoc inspects your controllers, DTOs and validation annotations at runtime and builds an OpenAPI 3 document. The contract can't drift from what the code actually does.",
     set: {ui: {cls: "dim"}, clients: {cls: "dim"}}},
    {path: ["code", "gen", "spec"], chip: "@ApiResponse 404", code: "ann", hl: [0, 1, 2, 3, 4], k: "Document errors",
     t: "Document errors, not just success", b: "Clients need to know which errors can occur and what they look like. Declaring the 404 with application/problem+json and the ProblemDetail schema puts that in the contract.",
     key: "Error responses are part of your API, so document them."},
    {path: ["gen", "spec"], chip: "/v3/api-docs", code: "spec", hl: [0, 3, 4], k: "Contract",
     t: "The result is a machine-readable contract", b: "openapi.json lists every path, parameter, request body, response and schema. Other teams, tools and code generators can all read it.",
     set: {spec: {cls: "good"}}},
    {path: ["spec"], chip: "problem+json", code: "errors", hl: [0, 1, 2, 3, 4, 5, 6], k: "Error shape",
     t: "Use one error format across the API", b: "Every error uses RFC 9457 problem details: a stable type URI clients can switch on, a title, the status, a human-readable detail and optional extension fields. Clients write one error handler instead of many."},
    {path: ["spec", "ui"], chip: "Try it out", code: "spec", hl: [0, 1], k: "Swagger UI",
     t: "Swagger UI makes it explorable", b: "Swagger UI renders the spec as interactive documentation where people can send real requests. Keep it off or protected in production.",
     set: {ui: {cls: "good"}}},
    {path: ["spec", "clients"], chip: "typescript-fetch", code: "gen", hl: [0, 1, 2, 3], k: "Clients",
     t: "Clients are generated, not hand-written", b: "OpenAPI Generator produces typed client code in TypeScript, Java, Kotlin and more. Front-end developers call api.getJob(731) with typed results.",
     set: {clients: {cls: "good"}}},
    {path: ["code", "gen", "spec"], chip: "oasdiff", code: "ci", hl: [0, 1, 2, 3], k: "CI",
     t: "Catch breaking changes in CI", b: "Diff the generated spec against the main branch on every pull request. Removing a field or adding a required one fails the build before any client breaks.",
     key: "The spec turns API compatibility into a test."}
  ]
});

lesson({
  id: "web-cors", title: "CORS and the preflight request",
  intro: "A React app on app.acme.com calls an API on api.acme.com. The browser, not the server, decides whether the page may read the response. Here's the conversation.",
  w: 1220, h: 450,
  nodes: {
    page: {x: 150, y: 220, w: 230, t: "app.acme.com", s: "React page"},
    browser: {x: 470, y: 220, w: 210, t: "Browser", s: "enforces CORS"},
    api: {x: 840, y: 220, w: 230, t: "api.acme.com", s: "Spring Boot"},
    evil: {x: 150, y: 380, w: 230, t: "evil.example", s: "another site"}
  },
  edges: [["page","browser"],["browser","api"],["evil","browser"]],
  code: {
    origin: {f: "Same-origin policy", l: "text", c: `Origin = scheme + host + port
https://app.acme.com  vs  https://api.acme.com   -> different origins
By default a page's JavaScript may SEND cross-origin requests
but may NOT READ the responses. CORS lets the server opt in.`},
    pre: {f: "Preflight (sent automatically)", l: "http", c: `OPTIONS /orders HTTP/1.1
Origin: https://app.acme.com
Access-Control-Request-Method: PUT
Access-Control-Request-Headers: authorization, content-type`},
    preResp: {f: "Preflight response", l: "http", c: `HTTP/1.1 204 No Content
Access-Control-Allow-Origin: https://app.acme.com
Access-Control-Allow-Methods: GET, POST, PUT, DELETE
Access-Control-Allow-Headers: authorization, content-type
Access-Control-Max-Age: 3600          <- cache this answer for an hour`},
    real: {f: "The real request", l: "http", c: `PUT /orders/42
Origin: https://app.acme.com
Authorization: Bearer eyJ...

HTTP/1.1 200 OK
Access-Control-Allow-Origin: https://app.acme.com   <- needed again`},
    spring: {f: "Spring Boot config", l: "java", c: `@Bean
WebMvcConfigurer cors() {
    return new WebMvcConfigurer() {
        public void addCorsMappings(CorsRegistry r) {
            r.addMapping("/**")
             .allowedOrigins("https://app.acme.com")
             .allowedMethods("GET", "POST", "PUT", "DELETE")
             .maxAge(3600);
        }
    };
}
// With Spring Security, also call http.cors(...) so preflights pass the filter chain`},
    simple: {f: "When there's no preflight", l: "text", c: `"Simple" requests skip the preflight:
GET/HEAD/POST with only basic headers and a Content-Type of
text/plain, multipart/form-data or application/x-www-form-urlencoded.
JSON bodies or an Authorization header -> preflight.
CORS is not security for your API: curl ignores it. Use authentication.`}
  },
  steps: [
    {path: ["page", "browser"], chip: "fetch(api…)", code: "origin", hl: [0, 1, 2, 3], k: "Origins",
     t: "Two different origins", b: "The page and the API differ in host, so they're different origins. The browser's same-origin policy stops a page from reading responses from other origins unless the server allows it.",
     set: {evil: {cls: "dim"}}},
    {path: ["page", "browser", "api"], chip: "OPTIONS /orders", code: "pre", hl: [0, 1, 2, 3], k: "Preflight",
     t: "The browser asks permission first", b: "The request is a PUT with an Authorization header, so it isn't a simple request. Before sending it, the browser sends an OPTIONS preflight describing what it wants to do.",
     key: "Your JavaScript didn't send OPTIONS; the browser did."},
    {path: ["api", "browser"], chip: "Allow-Origin", back: true, code: "preResp", hl: [1, 2, 3, 4], k: "Allowed",
     t: "The server lists what it allows", b: "The API answers with the origins, methods and headers it accepts, and how long the browser may cache that answer. app.acme.com is allowed.",
     set: {browser: {cls: "good", s: "permission cached"}}},
    {path: ["browser", "api", "browser", "page"], chip: "PUT → 200", code: "real", hl: [0, 1, 4, 5], k: "Request",
     t: "Then the real request goes through", b: "The browser sends the PUT. The response must carry Access-Control-Allow-Origin again; only then is the page's JavaScript allowed to read it.",
     set: {page: {cls: "good"}}},
    {path: ["evil", "browser", "api"], chip: "Origin: evil.example", code: "preResp", hl: [1], k: "Blocked",
     t: "Other sites are refused by the browser", b: "A script on evil.example tries the same call. The preflight response doesn't list its origin, so the browser blocks the request and the page sees a CORS error.",
     set: {evil: {cls: "bad"}, page: {cls: ""}, browser: {cls: "", s: "enforces CORS"}}},
    {path: ["api"], chip: "allowedOrigins", code: "spring", hl: [4, 5, 6, 7, 11], k: "Spring",
     t: "Configure it once, narrowly", b: "List exact origins rather than \"*\", especially when credentials are involved. With Spring Security enabled, turn on its CORS support too, or preflights get rejected by the security filters.",
     set: {evil: {cls: "dim"}}},
    {path: ["browser"], chip: "curl ignores CORS", code: "simple", hl: [0, 1, 2, 3, 4], k: "Limits",
     t: "CORS protects users, not your API", b: "Simple form-style requests skip the preflight. And CORS is only enforced by browsers: curl or another server can call your API freely. Authentication and authorization protect the API.",
     key: "CORS controls what browsers let pages read; it is not access control."}
  ]
});

lesson({
  id: "web-clients", title: "Calling other services: RestClient, WebClient, Feign, timeouts",
  intro: "The order service calls the pricing service on every request. Pick a client, then make it safe: timeouts, connection pools, and what happens when pricing is slow.",
  w: 1220, h: 450,
  nodes: {
    order: {x: 150, y: 220, w: 220, t: "Order service", s: "200 threads"},
    client: {x: 490, y: 220, w: 220, t: "HTTP client", s: "RestClient"},
    pool: {x: 490, y: 380, w: 220, t: "Connection pool", s: "reuse TCP + TLS"},
    pricing: {x: 870, y: 220, w: 220, t: "Pricing service", s: "p99 = 120 ms"}
  },
  edges: [["order","client"],["client","pricing"],["client","pool"]],
  code: {
    rest: {f: "RestClient (Spring 6.1+)", l: "java", c: `RestClient pricing = RestClient.builder()
    .baseUrl("http://pricing")
    .requestFactory(factory)            // timeouts configured here
    .build();

Quote q = pricing.get().uri("/quotes/{sku}", sku)
    .retrieve()
    .onStatus(HttpStatusCode::is4xxClientError, (req, res) -> { throw new BadSku(sku); })
    .body(Quote.class);`},
    feign: {f: "Feign / HTTP interface clients", l: "java", c: `@HttpExchange("/quotes")
interface PricingClient {
    @GetExchange("/{sku}") Quote quote(@PathVariable String sku);
}
// Spring generates the implementation (like OpenFeign, built in since 6.0)`},
    web: {f: "WebClient", l: "java", c: `Mono<Quote> q = webClient.get().uri("/quotes/{sku}", sku)
    .retrieve().bodyToMono(Quote.class)
    .timeout(Duration.ofMillis(300));
// Non-blocking: use it in WebFlux apps or to fan out many calls at once`},
    timeouts: {f: "Timeouts", l: "java", c: `var factory = new JdkClientHttpRequestFactory(
    HttpClient.newBuilder().connectTimeout(Duration.ofMillis(200)).build());
factory.setReadTimeout(Duration.ofMillis(500));
// connect timeout: how long to wait to open a connection
// read timeout:    how long to wait for the response
// Without them some clients wait forever.`},
    slow: {f: "When pricing gets slow", l: "text", c: `pricing p99: 120 ms -> 30 s (it's struggling)
no timeout: every order thread waits 30 s
200 threads / 30 s = ~7 orders per second, then the queue fills
order service goes down too: a cascading failure`},
    pool: {f: "Connection pooling", l: "text", c: `Opening TCP + TLS for every call costs extra round trips.
A pooled client keeps connections alive and reuses them.
Size the pool for concurrency, and set a timeout for
waiting to borrow a connection too.`}
  },
  steps: [
    {path: ["order", "client", "pricing"], chip: "GET /quotes/BRK", code: "rest", hl: [0, 1, 2, 3, 5, 6, 7, 8], k: "RestClient",
     t: "RestClient for blocking calls", b: "RestClient is Spring's modern synchronous client, with a fluent API like WebClient's. It's the default choice for Spring MVC services, and with virtual threads blocking is cheap.",
     set: {pool: {cls: "dim"}}},
    {path: ["order", "client"], chip: "@HttpExchange", code: "feign", hl: [0, 1, 2, 3, 4], k: "Declarative",
     t: "Declarative clients are just interfaces", b: "Describe the remote API as a Java interface and Spring generates the implementation, the same idea as OpenFeign. Calls look like local method calls, which keeps code tidy."},
    {path: ["order", "client", "pricing"], chip: "Mono<Quote>", code: "web", hl: [0, 1, 2, 3], k: "WebClient",
     t: "WebClient for non-blocking work", b: "WebClient returns Mono or Flux. Use it inside WebFlux apps, or to call many services in parallel without tying up a thread per call."},
    {path: ["client", "pool"], chip: "keep-alive", code: "pool", hl: [0, 1, 2, 3], k: "Pooling",
     t: "Reuse connections", b: "A new TCP and TLS handshake per call adds latency. The client's connection pool keeps connections open and reuses them across requests.",
     set: {pool: {cls: "good"}}},
    {path: ["client", "pricing"], chip: "30 s…", code: "slow", hl: [0, 1, 2, 3], k: "Slow dependency",
     t: "A slow dependency without timeouts spreads", b: "Pricing slows to 30 seconds. With no timeout, every order thread waits on it, the thread pool runs out, and the order service stops answering anything, even requests that don't need pricing.",
     key: "A missing timeout turns someone else's outage into yours.",
     set: {pricing: {cls: "bad", s: "p99 = 30 s"}, order: {cls: "bad", s: "threads exhausted"}}},
    {path: ["order", "client", "pricing"], chip: "read timeout 500 ms", code: "timeouts", hl: [0, 1, 2, 3, 4, 5], k: "Timeouts",
     t: "Always set connect and read timeouts", b: "A connect timeout bounds opening the connection; a read timeout bounds waiting for the answer. Choose them from the dependency's real latency, slightly above its p99. Now a slow pricing call fails fast and the order service can fall back.",
     set: {order: {cls: "good", s: "fails fast"}, client: {cls: "good"}}},
    {path: ["client", "order"], chip: "fallback price", back: true, code: "timeouts", hl: [3, 4], k: "Next",
     t: "Then add retries and circuit breakers carefully", b: "With timeouts in place you can retry idempotent calls with backoff and wrap the client in a circuit breaker, covered in the microservices module."}
  ]
});

lesson({
  id: "web-grpc", title: "gRPC and Protocol Buffers vs REST",
  intro: "The same call, get an inventory item, done as REST with JSON and as gRPC with Protocol Buffers. Compare the contract, the bytes on the wire, and the trade-offs.",
  w: 1220, h: 450,
  frames: [{x: 30, y: 36, w: 1160, h: 170, label: "REST + JSON over HTTP/1.1 or 2"}, {x: 30, y: 226, w: 1160, h: 200, label: "gRPC + Protobuf over HTTP/2"}],
  nodes: {
    rc: {x: 170, y: 120, w: 200, t: "Client", s: "hand-written DTOs"},
    rj: {x: 600, y: 120, w: 260, t: "JSON text", s: "≈ 90 bytes, field names"},
    rs: {x: 1020, y: 120, w: 200, t: "Server", s: "@RestController"},
    proto: {x: 600, y: 270, w: 260, t: "inventory.proto", s: "the contract"},
    gc: {x: 170, y: 370, w: 200, t: "Client stub", s: "generated"},
    gb: {x: 600, y: 370, w: 260, t: "Protobuf binary", s: "≈ 20 bytes, field numbers"},
    gs: {x: 1020, y: 370, w: 200, t: "Server impl", s: "generated base"}
  },
  edges: [["rc","rj"],["rj","rs"],["proto","gc"],["proto","gs"],["gc","gb"],["gb","gs"]],
  code: {
    rest: {f: "REST", l: "http", c: `GET /items/BRK-PAD-01
-> 200 {"sku":"BRK-PAD-01","name":"Brake pad","quantity":42,"warehouse":"DEL"}`},
    proto: {f: "inventory.proto", l: "protobuf", c: `syntax = "proto3";
service Inventory {
  rpc GetItem (GetItemRequest) returns (Item);
  rpc WatchStock (WatchRequest) returns (stream StockEvent);  // server streaming
}
message Item {
  string sku = 1;
  string name = 2;
  int32 quantity = 3;
  string warehouse = 4;
}`},
    call: {f: "Calling it (Java)", l: "java", c: `InventoryGrpc.InventoryBlockingStub stub = InventoryGrpc.newBlockingStub(channel)
    .withDeadlineAfter(300, TimeUnit.MILLISECONDS);
Item item = stub.getItem(GetItemRequest.newBuilder().setSku("BRK-PAD-01").build());`},
    wire: {f: "On the wire", l: "text", c: `Protobuf encodes field NUMBERS and compact varints, not names:
  0a 0a "BRK-PAD-01"  12 09 "Brake pad"  18 2a  22 03 "DEL"
Smaller payloads and much faster parsing than JSON.
Not human-readable: you need the .proto (or grpcurl) to inspect it.`},
    evolve: {f: "Evolving the schema", l: "text", c: `Add a field with a NEW number: old clients ignore it
Never reuse or renumber a field; mark removed ones as reserved
  reserved 5;  reserved "location";`},
    choose: {f: "When to use which", l: "text", c: `gRPC: internal service-to-service calls, high throughput,
      streaming, polyglot teams sharing one contract, deadlines built in
REST: public APIs, browsers (gRPC needs gRPC-Web or a proxy),
      easy debugging with curl, HTTP caching`}
  },
  steps: [
    {path: ["rc", "rj", "rs"], chip: "GET /items/BRK", code: "rest", hl: [0, 1], k: "REST",
     t: "REST: readable text, loose contract", b: "A REST call sends JSON text with field names repeated in every message. It's easy to read and debug, but the contract lives in docs or an OpenAPI file, and clients often write their own DTOs.",
     set: {proto: {cls: "dim"}, gc: {cls: "dim"}, gb: {cls: "dim"}, gs: {cls: "dim"}}},
    {path: ["proto"], chip: ".proto", code: "proto", hl: [1, 2, 3, 5, 6, 7, 8, 9], k: "Contract",
     t: "gRPC starts from a .proto contract", b: "A .proto file defines the service's methods and messages. Each field gets a number. It is the single source of truth for every language.",
     key: "In gRPC the contract comes first and the code is generated from it.",
     set: {proto: {cls: "good"}, rc: {cls: "dim"}, rj: {cls: "dim"}, rs: {cls: "dim"}}},
    {path: ["proto", "gc"], chip: "protoc", code: "call", hl: [0, 1, 2], k: "Generated",
     t: "Client stubs and server bases are generated", b: "The protoc compiler generates a typed client stub and a server base class in Java, Go, Python and others. Calling a remote method looks like a local call, with a deadline attached.",
     set: {gc: {cls: ""}, gs: {cls: ""}}},
    {path: ["gc", "gb", "gs"], chip: "GetItem()", code: "wire", hl: [0, 1, 2, 3], k: "Binary",
     t: "Compact binary over HTTP/2", b: "Protobuf writes field numbers and packed values instead of names, so messages are several times smaller than JSON and faster to parse. HTTP/2 multiplexes many calls on one connection.",
     set: {gb: {cls: "good"}}},
    {path: ["gs", "gb", "gc"], chip: "stream StockEvent", back: true, code: "proto", hl: [3], k: "Streaming",
     t: "Streaming is built in", b: "A method can stream responses, requests or both. WatchStock pushes a stock event whenever quantity changes, without polling."},
    {path: ["proto"], chip: "reserved 5", code: "evolve", hl: [0, 1, 2], k: "Evolution",
     t: "Field numbers make evolution safe", b: "New fields get new numbers and old clients skip them. Never reuse a number for a different meaning; reserve removed ones."},
    {path: ["rc", "rj", "rs"], chip: "which one?", code: "choose", hl: [0, 1, 2, 3, 4], k: "Choose",
     t: "gRPC inside, REST at the edge", b: "Many systems use gRPC between internal services and REST or GraphQL for browsers and public clients. gRPC in the browser needs gRPC-Web and a proxy.",
     set: {rc: {cls: ""}, rj: {cls: ""}, rs: {cls: ""}, gb: {cls: ""}, proto: {cls: ""}}}
  ]
});

lesson({
  id: "web-graphql", title: "GraphQL: strengths, the N+1 problem, when not to use it",
  intro: "A mobile screen needs jobs, each job's technician and the technician's skills, in one round trip. GraphQL makes that easy, and makes a classic performance bug easy too.",
  w: 1220, h: 460,
  nodes: {
    app: {x: 130, y: 230, w: 190, t: "Mobile app", s: "one query"},
    gql: {x: 450, y: 230, w: 220, t: "GraphQL server", s: "schema + resolvers"},
    jobs: {x: 820, y: 90, w: 230, t: "jobs resolver", s: "1 query → 50 jobs"},
    tech: {x: 820, y: 230, w: 230, t: "technician resolver", s: "called per job"},
    loader: {x: 820, y: 380, w: 230, t: "DataLoader", s: "batches the keys"}
  },
  edges: [["app","gql"],["gql","jobs"],["gql","tech"],["tech","loader"]],
  code: {
    query: {f: "Query", l: "graphql", c: `query OpenJobs {
  jobs(status: OPEN, first: 50) {
    id
    title
    technician { name skills }
  }
}`},
    schema: {f: "schema.graphqls", l: "graphql", c: `type Query { jobs(status: Status, first: Int): [Job!]! }
type Job { id: ID! title: String! technician: Technician }
type Technician { id: ID! name: String! skills: [String!]! }`},
    resolvers: {f: "JobGraphController.java (Spring for GraphQL)", l: "java", c: `@QueryMapping
List<Job> jobs(@Argument Status status, @Argument int first) { return jobRepo.find(status, first); }

@SchemaMapping(typeName = "Job")
Technician technician(Job job) {
    return techRepo.findById(job.technicianId());   // runs once PER JOB
}`},
    n1: {f: "The N+1 problem", l: "sql", c: `SELECT * FROM jobs WHERE status = 'OPEN' LIMIT 50;   -- 1 query
SELECT * FROM technicians WHERE id = 18;              -- then 50 more,
SELECT * FROM technicians WHERE id = 7;               -- one per job
...`},
    batch: {f: "Batch it", l: "java", c: `@BatchMapping(typeName = "Job")
Map<Job, Technician> technician(List<Job> jobs) {
    var ids = jobs.stream().map(Job::technicianId).collect(toSet());
    var techs = techRepo.findAllById(ids);       // ONE query: WHERE id IN (...)
    ...
}`},
    when: {f: "When not to use GraphQL", l: "text", c: `Good fit:   many client types with different data needs, aggregating
            several backends, fast-moving front ends
Poor fit:   simple CRUD, file transfer, server-to-server calls,
            heavy reliance on HTTP caching (everything is POST /graphql)
Must add:   query depth/complexity limits, per-field authorization`}
  },
  steps: [
    {path: ["app", "gql"], chip: "query OpenJobs", code: "query", hl: [0, 1, 2, 3, 4], k: "One query",
     t: "The client asks for exactly what it needs", b: "One request names the fields the screen needs: job id and title, the technician's name and skills. No over-fetching of unused fields, no three round trips.",
     set: {loader: {cls: "dim"}}},
    {path: ["gql"], chip: "schema", code: "schema", hl: [0, 1, 2], k: "Schema",
     t: "A typed schema defines what can be asked", b: "The schema is the contract: types, fields and their relationships. Clients can introspect it, and tools generate typed client code from it."},
    {path: ["gql", "jobs"], chip: "jobs()", code: "resolvers", hl: [0, 1], k: "Resolvers",
     t: "Resolvers fetch each field", b: "The server walks the query. The jobs resolver runs one database query and returns 50 jobs.",
     set: {jobs: {cls: "good"}}},
    {path: ["gql", "tech"], chip: "×50 calls", code: "n1", hl: [0, 1, 2, 3], k: "N+1",
     t: "Then the technician resolver runs 50 times", b: "For each job, the technician field's resolver runs separately, each issuing its own query. One query for the list plus N for the children: the N+1 problem, now triggered by whatever the client asks for.",
     key: "Nested fields resolve one parent at a time unless you batch.", set: {tech: {cls: "bad", s: "51 queries total"}}},
    {path: ["tech", "loader"], chip: "ids [18, 7, …]", code: "batch", hl: [0, 1, 2, 3], k: "Batch",
     t: "Batch the lookups", b: "A batch mapping, built on the DataLoader pattern, collects all technician ids requested in this pass and loads them in one IN query. 51 queries become 2.",
     set: {tech: {cls: "good", s: "batched"}, loader: {cls: "good"}}},
    {path: ["gql", "app"], chip: "exact JSON shape", back: true, code: "query", hl: [2, 3, 4], k: "Response",
     t: "The response mirrors the query", b: "The JSON response has exactly the shape of the query, which makes front-end code straightforward."},
    {path: ["app", "gql"], chip: "depth limits", code: "when", hl: [0, 1, 2, 3, 4], k: "Trade-offs",
     t: "Powerful, but not free", b: "Because clients choose queries, you need limits on depth and complexity, and authorization on fields. HTTP caching is harder. For simple CRUD or service-to-service calls, REST or gRPC is usually simpler.",
     set: {loader: {cls: ""}, jobs: {cls: ""}, tech: {cls: ""}}}
  ]
});

lesson({
  id: "web-realtime", title: "Polling vs long polling vs SSE vs WebSockets",
  intro: "A technician's dashboard must show new job assignments as soon as they happen. Four ways for the server to tell the browser, from simplest to most capable.",
  w: 1240, h: 480,
  frames: [{x: 30, y: 36, w: 590, h: 200, label: "Polling"}, {x: 640, y: 36, w: 580, h: 200, label: "Long polling"}, {x: 30, y: 256, w: 590, h: 200, label: "Server-Sent Events"}, {x: 640, y: 256, w: 580, h: 200, label: "WebSocket"}],
  nodes: {
    p1: {x: 150, y: 140, w: 170, t: "Browser", s: "every 5 s"},
    p2: {x: 480, y: 140, w: 180, t: "Server", s: "\"nothing new\""},
    l1: {x: 760, y: 140, w: 170, t: "Browser", s: "asks and waits"},
    l2: {x: 1090, y: 140, w: 180, t: "Server", s: "holds request"},
    s1: {x: 150, y: 360, w: 170, t: "Browser", s: "EventSource"},
    s2: {x: 480, y: 360, w: 180, t: "Server", s: "streams events"},
    w1: {x: 760, y: 360, w: 170, t: "Browser", s: "new WebSocket"},
    w2: {x: 1090, y: 360, w: 180, t: "Server", s: "both directions"}
  },
  edges: [["p1","p2"],["l1","l2"],["s1","s2"],["w1","w2"]],
  code: {
    poll: {f: "Polling", l: "js", c: `setInterval(async () => {
  const r = await fetch("/assignments?since=" + lastId);
  render(await r.json());          // usually an empty list
}, 5000);
// Simple, works everywhere. Up to 5 s late; many wasted requests.`},
    long: {f: "Long polling", l: "java", c: `@GetMapping("/assignments/wait")
DeferredResult<List<Assignment>> await(@RequestParam long since) {
    var result = new DeferredResult<List<Assignment>>(30_000L, List.of());
    waiters.add(since, result);    // completed when an assignment arrives
    return result;                 // request thread is released meanwhile
}`},
    sse: {f: "Server-Sent Events", l: "java", c: `@GetMapping(path = "/assignments/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
SseEmitter stream() { var e = new SseEmitter(0L); emitters.add(e); return e; }
// on new assignment: emitter.send(SseEmitter.event().id("731").data(dto));

// browser
const es = new EventSource("/assignments/stream");
es.onmessage = e => render(JSON.parse(e.data));   // auto-reconnects`},
    ws: {f: "WebSocket", l: "js", c: `const ws = new WebSocket("wss://api.acme.com/ws");
ws.onmessage = e => render(JSON.parse(e.data));
ws.send(JSON.stringify({type: "accept", jobId: 731}));   // client -> server too
// Spring: @EnableWebSocketMessageBroker with STOMP topics`},
    scale: {f: "Scaling persistent connections", l: "text", c: `SSE and WebSockets hold a connection per user:
- each server knows only its own connections, so publish events
  through Redis pub/sub or Kafka to every instance
- load balancers need long idle timeouts (and sticky routing for WS)
- send heartbeats so dead connections are noticed`},
    choose: {f: "Choosing", l: "text", c: `Polling       rare updates, simplest infrastructure
Long polling  fallback where streaming is blocked
SSE           server -> client only: notifications, feeds, progress
WebSocket     two-way, high frequency: chat, collaboration, games`}
  },
  steps: [
    {path: ["p1", "p2", "p1"], chip: "GET every 5 s", code: "poll", hl: [0, 1, 2, 3, 4], k: "Polling",
     t: "Polling: ask on a timer", b: "The browser asks every 5 seconds. It's trivial to build and works through any proxy, but updates arrive up to 5 seconds late and most responses say nothing changed.",
     set: {l1: {cls: "dim"}, l2: {cls: "dim"}, s1: {cls: "dim"}, s2: {cls: "dim"}, w1: {cls: "dim"}, w2: {cls: "dim"}}},
    {path: ["l1", "l2"], chip: "wait up to 30 s", code: "long", hl: [0, 1, 2, 3, 4, 5], k: "Long polling",
     t: "Long polling: ask, and the server waits", b: "The server holds the request open until there's news or 30 seconds pass. The answer arrives almost immediately when an assignment is created, then the browser asks again.",
     set: {l1: {cls: ""}, l2: {cls: ""}, p1: {cls: "dim"}, p2: {cls: "dim"}}},
    {path: ["l2", "l1"], chip: "job 731 assigned", back: true, code: "long", hl: [3, 4], k: "Answer",
     t: "Near real time, over plain HTTP", b: "Long polling gives low latency without new protocols, at the cost of a new request after every message and open connections on the server.",
     set: {l2: {cls: "good"}}},
    {path: ["s1", "s2", "s1"], chip: "event: assignment", code: "sse", hl: [0, 1, 2, 5, 6], k: "SSE",
     t: "SSE: one long response that keeps streaming", b: "Server-Sent Events open one HTTP response that never ends; the server writes events into it as they happen. The browser's EventSource reconnects automatically and resumes from the last event id. It's one-way: server to client.",
     key: "Server-to-client updates only? SSE is usually enough.",
     set: {s1: {cls: ""}, s2: {cls: "good"}, l1: {cls: "dim"}, l2: {cls: "dim"}}},
    {path: ["w1", "w2", "w1"], chip: "accept job 731", code: "ws", hl: [0, 1, 2, 3], k: "WebSocket",
     t: "WebSocket: a two-way channel", b: "A WebSocket upgrades an HTTP connection into a persistent, full-duplex channel. Both sides send messages at any time, ideal for chat, live collaboration or the technician accepting a job instantly.",
     set: {w1: {cls: ""}, w2: {cls: "good"}, s1: {cls: "dim"}, s2: {cls: "dim"}}},
    {path: ["w2"], chip: "Redis pub/sub", code: "scale", hl: [0, 1, 2, 3, 4], k: "Scaling",
     t: "Persistent connections need a fan-out layer", b: "With several server instances, the assignment may be created on a different instance from the one holding the technician's connection. Publish events through Redis or Kafka so every instance can deliver to its own clients."},
    {path: ["p1", "p2"], chip: "choose", code: "choose", hl: [0, 1, 2, 3], k: "Choose",
     t: "Pick the simplest that meets the need", b: "Polling for rare updates, SSE for one-way live updates, WebSockets for true two-way interaction.",
     set: {p1: {cls: ""}, p2: {cls: ""}, l1: {cls: ""}, l2: {cls: ""}, s1: {cls: ""}, s2: {cls: ""}, w1: {cls: ""}, w2: {cls: ""}}}
  ]
});

lesson({
  id: "web-idempotency", title: "Idempotency keys for safe retries",
  intro: "A customer taps Pay. The request succeeds, but the response is lost and the app retries. Without protection the card is charged twice. An idempotency key fixes it.",
  w: 1220, h: 450,
  nodes: {
    app: {x: 130, y: 220, w: 190, t: "Mobile app", s: "retries on timeout"},
    api: {x: 480, y: 220, w: 220, t: "Payments API", s: "POST /payments"},
    keys: {x: 480, y: 380, w: 240, t: "Idempotency store", s: "key → result"},
    psp: {x: 880, y: 220, w: 220, t: "Card processor", s: "charges cards"}
  },
  edges: [["app","api"],["api","psp"],["api","keys"]],
  code: {
    req: {f: "Request", l: "http", c: `POST /payments
Idempotency-Key: 7c9e6679-7425-40de-944b-e07fc1f90ae7
{"orderId": 42, "amount": 1499, "currency": "INR"}`},
    lost: {f: "What went wrong", l: "text", c: `1. app -> API: charge ₹1,499            OK, card charged
2. API -> app: 201 Created                lost (tunnel, timeout)
3. app retries the same POST              charged AGAIN`},
    table: {f: "idempotency_keys table", l: "sql", c: `CREATE TABLE idempotency_keys (
  key           text PRIMARY KEY,
  request_hash  text NOT NULL,       -- detect the same key reused for a different body
  status        text NOT NULL,       -- IN_PROGRESS | DONE
  response      jsonb,
  created_at    timestamptz NOT NULL DEFAULT now()
);`},
    flow: {f: "Handling a request", l: "java", c: `var rec = keys.insertIfAbsent(key, hash(body));   // INSERT ... ON CONFLICT DO NOTHING
if (!rec.inserted()) {
    if (!rec.hash().equals(hash(body))) return 422;  // same key, different request
    if (rec.status() == IN_PROGRESS)  return 409;     // first attempt still running
    return rec.response();                            // replay the stored result
}
var result = processor.charge(body, key);  // pass the key downstream too
keys.complete(key, result);
return result;`},
    replay: {f: "The retry", l: "http", c: `POST /payments
Idempotency-Key: 7c9e6679-...      (same key)

HTTP/1.1 201 Created               (stored response, no second charge)`},
    rules: {f: "Rules", l: "text", c: `The CLIENT generates the key (a UUID) once per user action
and reuses it for every retry of that action.
Keep keys for a while (e.g. 24 hours), then expire them.
Payment providers like Stripe accept the same header.`}
  },
  steps: [
    {path: ["app", "api", "psp"], chip: "charge ₹1,499", code: "lost", hl: [0], k: "Charge",
     t: "The first request succeeds", b: "The payment goes through and the card is charged.",
     set: {keys: {cls: "dim"}, psp: {s: "charged once"}}},
    {path: ["api", "app"], chip: "201 lost", back: true, code: "lost", hl: [1], k: "Lost",
     t: "But the response never arrives", b: "The phone loses signal and the request times out. The app can't tell whether the payment failed or the answer was lost.",
     set: {app: {cls: "bad", s: "timed out"}}},
    {path: ["app", "api", "psp"], chip: "retry POST", code: "lost", hl: [2], k: "Duplicate",
     t: "A naive retry charges twice", b: "POST isn't idempotent. Retrying creates a second payment, and the customer pays twice.",
     key: "Retries are only safe when the operation is idempotent.", set: {psp: {cls: "bad", s: "charged TWICE"}}},
    {path: ["app", "api", "keys"], chip: "Idempotency-Key", code: "req", hl: [1], k: "The key",
     t: "Fix: the client sends a unique key per action", b: "When the user taps Pay, the app generates a UUID and sends it in an Idempotency-Key header on the first attempt and every retry of that same action.",
     set: {app: {cls: "", s: "retries on timeout"}, psp: {cls: "", s: "charges cards"}, keys: {cls: ""}}},
    {path: ["api", "keys", "api", "psp"], chip: "new key: process", code: "flow", hl: [0, 6, 7], k: "First time",
     t: "First time: record the key, then process", b: "The API inserts the key with status IN_PROGRESS, using the primary key so only one request can claim it. It charges the card and stores the result against the key.",
     set: {keys: {cls: "good", s: "key → 201 stored"}, psp: {s: "charged once"}}},
    {path: ["app", "api", "keys", "api", "app"], chip: "seen: replay 201", code: "replay", hl: [0, 1, 3], k: "Retry",
     t: "Retry: return the stored result", b: "The retry carries the same key. The insert finds it already DONE, so the API returns the saved response without contacting the card processor again. One charge, and the app finally gets its answer.",
     set: {app: {cls: "good", s: "got 201"}, psp: {cls: "good"}}},
    {path: ["api", "keys"], chip: "409 / 422", code: "flow", hl: [1, 2, 3, 4], k: "Edge cases",
     t: "Handle the edge cases", b: "If the first attempt is still running, answer 409 so the client waits and retries. If the same key arrives with a different body, reject it. Expire keys after a day or so.",
     key: "Client-generated key + unique constraint + stored response = safe retries."},
    {path: ["app"], chip: "UUID per tap", code: "rules", hl: [0, 1, 2, 3], k: "Rules",
     t: "The key belongs to the user's action", b: "Generate it once per action, not per HTTP attempt. Pass it on to downstream providers too, so the whole chain is protected."}
  ]
});

lesson({
  id: "web-compat", title: "API backward compatibility and deprecation",
  intro: "Mobile apps can't be forced to update, so an old app version may call your API for years. Learn which changes are safe, which break clients, and how to retire an endpoint cleanly.",
  w: 1220, h: 450,
  nodes: {
    old: {x: 140, y: 120, w: 210, t: "App v3.2", s: "released 2024"},
    new: {x: 140, y: 320, w: 210, t: "App v5.0", s: "released 2026"},
    api: {x: 520, y: 220, w: 230, t: "Jobs API", s: "one deployment"},
    v1: {x: 900, y: 120, w: 220, t: "/v1/jobs", s: "still served"},
    v2: {x: 900, y: 320, w: 220, t: "/v2/jobs", s: "new shape"}
  },
  edges: [["old","api"],["new","api"],["api","v1"],["api","v2"]],
  code: {
    safe: {f: "Safe (additive) changes", l: "text", c: `+ new endpoint
+ new OPTIONAL request field (with a default)
+ new response field            (clients must ignore unknown fields)
+ new enum value                 only if clients handle unknown values!`},
    breaking: {f: "Breaking changes", l: "text", c: `- remove or rename a field          "techName" -> "technician.name"
- change a type                      "id": 731 -> "id": "731"
- make an optional field required
- change meaning or units            amount in rupees -> paise
- change status codes or error shapes clients depend on`},
    tolerant: {f: "Tolerant readers", l: "java", c: `// Jackson: don't fail on new fields
spring.jackson.deserialization.fail-on-unknown-properties=false   // Boot's default
@JsonIgnoreProperties(ignoreUnknown = true)
record JobDto(long id, String title) { }`},
    expand: {f: "Expand and contract", l: "text", c: `1. Expand:   return BOTH "techName" and "technician": {...}
2. Migrate:  new app versions read "technician"
3. Measure:  watch usage of "techName" by client version
4. Contract: remove "techName" when usage is ~0 (or in /v2)`},
    deprecate: {f: "Announcing deprecation", l: "http", c: `HTTP/1.1 200 OK
Deprecation: @1767225600            (RFC 9745: deprecated since a date)
Sunset: Thu, 01 Jul 2027 00:00:00 GMT   (RFC 8594: removal date)
Link: <https://api.acme.com/docs/migrate-v2>; rel="deprecation"`},
    measure: {f: "Retire with data", l: "text", c: `Log client name + version on every call (User-Agent or a header)
Dashboard: requests to /v1/jobs by app version
Email/notify remaining consumers; force-update very old app versions
Only remove when traffic is effectively zero`}
  },
  steps: [
    {path: ["old", "api"], chip: "v3.2 still alive", code: "safe", hl: [0, 1, 2, 3], k: "The constraint",
     t: "Old clients never fully go away", b: "Some users never update. Their app expects today's response shape for years. Additive changes are safe: new endpoints, optional fields and new response fields.",
     set: {v1: {cls: "dim"}, v2: {cls: "dim"}}},
    {path: ["api", "old"], chip: "\"techName\" missing", back: true, code: "breaking", hl: [0, 1, 2, 3, 4, 5], k: "Breaking",
     t: "Renaming a field breaks them", b: "Rename techName to technician.name and v3.2 shows an empty name or crashes. Removing fields, changing types or units, and tightening validation are all breaking.",
     key: "Changing anything a client depends on is breaking, even a \"small\" rename.", set: {old: {cls: "bad"}}},
    {path: ["new", "api"], chip: "ignore unknown fields", code: "tolerant", hl: [1, 2, 3], k: "Tolerant readers",
     t: "Clients should tolerate additions", b: "Clients that ignore unknown fields let you add data freely. Spring Boot's Jackson setup already does this; make sure mobile and front-end clients do too.",
     set: {old: {cls: ""}}},
    {path: ["api", "old"], chip: "both fields", back: true, code: "expand", hl: [0, 1, 2, 3, 4], k: "Expand & contract",
     t: "Change in steps: expand, migrate, contract", b: "Return both old and new fields. New app versions switch to the new one. Watch usage of the old field and remove it only when nobody reads it.",
     set: {old: {cls: "good"}, new: {cls: "good"}}},
    {path: ["api", "v1"], chip: "Sunset: 2027-07-01", code: "deprecate", hl: [1, 2, 3], k: "Deprecate",
     t: "Announce removals in the protocol", b: "The Deprecation and Sunset headers tell clients, in a machine-readable way, that an endpoint is deprecated and when it will be removed. A Link header points to the migration guide.",
     set: {v1: {cls: "bad", s: "deprecated"}, v2: {cls: ""}}},
    {path: ["api", "v2"], chip: "traffic by version", code: "measure", hl: [0, 1, 2, 3], k: "Retire",
     t: "Remove only when the data says so", b: "Log the client and version on each call. When /v1 traffic is effectively zero, or the remaining versions are force-updated, delete it.",
     key: "Deprecation is a process with measurements, not a date on a wiki page.", set: {v2: {cls: "good"}}}
  ]
});

lesson({
  id: "web-webhooks", title: "Webhooks: delivery, retries, signing",
  intro: "When a job is closed, your platform notifies a partner's system by calling their URL. Make that delivery reliable, verifiable and safe for the receiver to process twice.",
  w: 1240, h: 460,
  nodes: {
    svc: {x: 130, y: 230, w: 200, t: "Jobs service", s: "job 731 closed"},
    outbox: {x: 420, y: 230, w: 220, t: "Webhook queue", s: "stored first"},
    worker: {x: 720, y: 230, w: 220, t: "Delivery worker", s: "signs and sends"},
    partner: {x: 1060, y: 230, w: 230, t: "Partner endpoint", s: "POST /hooks/acme"},
    dlq: {x: 720, y: 400, w: 220, t: "Failed deliveries", s: "after 24 h"}
  },
  edges: [["svc","outbox"],["outbox","worker"],["worker","partner"],["worker","dlq"]],
  code: {
    event: {f: "Payload", l: "json", c: `{
  "id": "evt_01JFX3K7Q2",          <- unique event id
  "type": "job.closed",
  "createdAt": "2026-12-20T10:15:00Z",
  "data": { "jobId": 731, "closedBy": 18 }
}`},
    sign: {f: "Signing (HMAC-SHA256)", l: "java", c: `String ts = String.valueOf(Instant.now().getEpochSecond());
Mac mac = Mac.getInstance("HmacSHA256");
mac.init(new SecretKeySpec(partnerSecret, "HmacSHA256"));
String sig = HexFormat.of().formatHex(mac.doFinal((ts + "." + body).getBytes(UTF_8)));
// headers: Acme-Timestamp: ts,  Acme-Signature: v1=sig`},
    verify: {f: "Receiver verifies", l: "java", c: `if (Math.abs(now - ts) > 300) reject();           // stops replay of old messages
String expected = hmac(secret, ts + "." + rawBody);
if (!MessageDigest.isEqual(expected.getBytes(), sigHeader.getBytes())) reject();
// MessageDigest.isEqual compares in constant time`},
    retry: {f: "Retry schedule", l: "text", c: `attempt 1  now            503 Service Unavailable
attempt 2  +1 min         timeout
attempt 3  +5 min         timeout
attempt 4  +30 min        200 OK   done
Exponential backoff with jitter; give up after ~24 h -> failed list`},
    recv: {f: "Receiver best practice", l: "java", c: `@PostMapping("/hooks/acme")
ResponseEntity<Void> hook(@RequestBody String body, @RequestHeader Map<String, String> h) {
    verify(body, h);
    if (!seen.add(eventId(body))) return ResponseEntity.ok().build();   // duplicate
    queue.enqueue(body);              // do the slow work later
    return ResponseEntity.ok().build();   // answer within a few seconds
}`},
    ops: {f: "Operating webhooks", l: "text", c: `Delivery log per event: attempts, status codes, latency
"Resend" button and an API to list failed events
Disable endpoints that fail for days, and notify the partner
Never send secrets in the payload; send ids and let them fetch details`}
  },
  steps: [
    {path: ["svc", "outbox"], chip: "job.closed", code: "event", hl: [0, 1, 2, 3, 4, 5], k: "Record",
     t: "Store the event before sending it", b: "When the job closes, write the webhook event to a queue or outbox table in the same transaction. If the process crashes, the event isn't lost. Each event has a unique id.",
     set: {dlq: {cls: "dim"}}},
    {path: ["outbox", "worker"], chip: "sign", code: "sign", hl: [0, 1, 2, 3, 4], k: "Sign",
     t: "Sign every delivery", b: "A background worker computes an HMAC of the timestamp and raw body with a secret shared with the partner, and sends it in a header. The receiver can prove the request came from you and wasn't altered.",
     key: "Unsigned webhooks can be forged by anyone who knows the URL."},
    {path: ["worker", "partner"], chip: "POST", code: "retry", hl: [0], k: "Deliver",
     t: "The partner is down", b: "The first attempt gets a 503. Webhook receivers are other people's systems; they will be down, slow or misconfigured sometimes.",
     set: {partner: {cls: "bad", s: "503"}}},
    {path: ["worker", "partner"], chip: "retry +30 min", code: "retry", hl: [1, 2, 3, 4], k: "Retry",
     t: "Retry with backoff", b: "The worker retries with growing, jittered delays. The fourth attempt succeeds. After about a day of failures, the event moves to a failed list for manual resend.",
     set: {partner: {cls: "good", s: "200 OK"}}},
    {path: ["partner"], chip: "verify HMAC", code: "verify", hl: [0, 1, 2, 3], k: "Verify",
     t: "The receiver verifies first", b: "It rejects requests with a stale timestamp, recomputes the HMAC over the raw body and compares it in constant time. Only then does it trust the payload."},
    {path: ["worker", "partner"], chip: "same evt id again", code: "recv", hl: [3, 4, 5, 6], k: "At least once",
     t: "Deliveries are at least once, so dedupe", b: "A retry can arrive after a success that timed out, so the same event can come twice. The receiver records event ids and ignores repeats, and acknowledges quickly, doing heavy work asynchronously.",
     key: "Webhooks are at-least-once: receivers must be idempotent."},
    {path: ["worker", "dlq"], chip: "after 24 h", code: "ops", hl: [0, 1, 2, 3], k: "Operate",
     t: "Give partners visibility", b: "A delivery log, a resend button and alerts when an endpoint keeps failing turn webhooks from a support burden into a reliable integration.",
     set: {dlq: {cls: ""}}}
  ]
});

lesson({
  id: "web-gateway", title: "API gateway responsibilities",
  intro: "Every request from the outside world enters through one front door. Follow a request through the gateway and see which concerns belong there, and which don't.",
  w: 1260, h: 460,
  frames: [{x: 300, y: 36, w: 560, h: 400, label: "API gateway"}],
  nodes: {
    client: {x: 140, y: 230, w: 180, t: "Client", s: "app or partner"},
    tls: {x: 440, y: 100, w: 200, t: "TLS termination", s: "HTTPS ends here"},
    auth: {x: 720, y: 100, w: 200, t: "Authenticate", s: "validate JWT"},
    rate: {x: 720, y: 230, w: 200, t: "Rate limit", s: "100 req/min/key"},
    route: {x: 440, y: 360, w: 200, t: "Route", s: "path → service"},
    obs: {x: 720, y: 360, w: 200, t: "Observe", s: "logs, trace id"},
    jobs: {x: 1100, y: 160, w: 200, t: "Jobs service", s: "/jobs/**"},
    inv: {x: 1100, y: 320, w: 200, t: "Inventory service", s: "/items/**"}
  },
  edges: [["client","tls"],["tls","auth"],["auth","rate"],["rate","route"],["route","obs"],["obs","jobs"],["obs","inv"]],
  code: {
    tls: {f: "Edge", l: "text", c: `Client connects with HTTPS to api.acme.com
The gateway holds the certificate and terminates TLS
(internal hop may use mTLS in a service mesh)`},
    auth: {f: "Authentication", l: "yaml", c: `# Spring Cloud Gateway
spring.security.oauth2.resourceserver.jwt.issuer-uri: https://auth.acme.com
# Invalid or expired token -> 401 at the edge, services never see it
# Pass identity on: X-User-Id / the validated JWT`},
    rate: {f: "Rate limiting", l: "yaml", c: `filters:
  - name: RequestRateLimiter
    args:
      redis-rate-limiter.replenishRate: 100   # tokens per second
      redis-rate-limiter.burstCapacity: 200
      key-resolver: "#{@apiKeyResolver}"
# Over the limit -> 429 Too Many Requests`},
    route: {f: "Routing", l: "yaml", c: `spring:
  cloud:
    gateway:
      routes:
        - id: jobs
          uri: lb://jobs-service          # load-balanced via discovery
          predicates: [ Path=/jobs/** ]
        - id: inventory
          uri: lb://inventory-service
          predicates: [ Path=/items/** ]`},
    obs: {f: "Cross-cutting extras", l: "text", c: `Assign or forward a trace id (traceparent header)
Access logs and per-route metrics: rate, errors, latency
Request size limits, CORS, response compression
Canary routing: send 5% of /jobs to the new version`},
    not: {f: "What doesn't belong in the gateway", l: "text", c: `Business rules ("only managers can close jobs")
Data aggregation with domain logic
Anything that makes every team's release wait for a gateway change
Keep it thin: a smart gateway becomes a bottleneck and a monolith.`}
  },
  steps: [
    {path: ["client", "tls"], chip: "HTTPS", code: "tls", hl: [0, 1, 2], k: "Entry",
     t: "One public entry point", b: "Clients see a single host. The gateway terminates TLS, so certificates are managed in one place and internal services don't each need public endpoints.",
     set: {inv: {cls: "dim"}}},
    {path: ["tls", "auth"], chip: "Bearer eyJ…", code: "auth", hl: [1, 2, 3, 4], k: "Authenticate",
     t: "Authenticate at the edge", b: "The gateway validates the token's signature and expiry. Bad tokens are rejected with 401 before reaching any service. Services still do authorization: deciding what this user may do.",
     key: "Gateway: who are you? Service: what may you do?"},
    {path: ["auth", "rate"], chip: "token bucket", code: "rate", hl: [0, 1, 3, 4, 5, 6], k: "Rate limit",
     t: "Limit abusive or runaway clients", b: "A token bucket per API key, shared across gateway instances through Redis, caps request rates. A misbehaving client gets 429s instead of overloading the services.",
     set: {rate: {cls: "good"}}},
    {path: ["rate", "route", "obs", "jobs"], chip: "/jobs/731 → jobs", code: "route", hl: [4, 5, 6, 7], k: "Route",
     t: "Route by path to the right service", b: "Path predicates map /jobs/** to the jobs service and /items/** to inventory, using service discovery and load balancing. Clients don't know or care how many services exist.",
     set: {jobs: {cls: "good"}}},
    {path: ["route", "obs"], chip: "traceparent", code: "obs", hl: [0, 1, 2, 3], k: "Observe",
     t: "Cross-cutting concerns, once", b: "The gateway starts or forwards a trace id, logs every request, records per-route metrics and can split traffic for canary releases.",
     set: {obs: {cls: "good"}, inv: {cls: ""}}},
    {path: ["route"], chip: "keep it thin", code: "not", hl: [0, 1, 2, 3], k: "Boundaries",
     t: "Keep business logic out", b: "Once business rules move into the gateway, every feature needs a gateway change and one team becomes everyone's bottleneck. Keep it to infrastructure concerns.",
     key: "A gateway should be boring: routing, security, limits, telemetry.", set: {route: {cls: "bad", s: "no business rules"}}}
  ]
});
