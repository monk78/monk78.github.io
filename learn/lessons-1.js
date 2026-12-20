// Animated lessons, modules 1 to 6.
// Format: nodes {id:{x,y,w,h?,t,s}}, edges [[a,b]], frames/rings/notes for decoration,
// code {key:{f,l,c}}, steps [{path, chip, back?, k, t, b, key?, code, hl?, set?}].

lesson({
  id: "java-hashmap", title: "How HashMap stores and finds a key",
  intro: "Follow map.put(\"apple\", 3) from your code to a bucket, then watch a collision, a lookup and a resize. The hash values shown are the real ones Java computes.",
  w: 1200, h: 470,
  frames: [{x: 840, y: 40, w: 340, h: 400, label: "table: Node[16]"}],
  nodes: {
    caller: {x: 95, y: 240, w: 150, t: "Your code", s: "map.put(k, v)"},
    hash: {x: 275, y: 240, w: 160, t: "hashCode()", s: "String hash"},
    spread: {x: 470, y: 240, w: 180, t: "Spread bits", s: "h ^ (h >>> 16)"},
    index: {x: 670, y: 240, w: 170, t: "Bucket index", s: "(n - 1) & hash"},
    bucket: {x: 940, y: 140, w: 130, t: "table[1]", s: "bucket"},
    nodeA: {x: 940, y: 260, w: 140, t: "Node", s: "apple = 3"},
    nodeB: {x: 940, y: 370, w: 180, t: "Node", s: "cherry = 7"},
    other: {x: 1100, y: 140, w: 120, t: "table[17]", s: "after resize"}
  },
  edges: [["caller","hash"],["hash","spread"],["spread","index"],["index","bucket"],["bucket","nodeA"],["nodeA","nodeB"],["bucket","other"]],
  code: {
    put: {f: "Main.java", l: "java", c: `Map<String, Integer> map = new HashMap<>(); // 16 buckets
map.put("apple", 3);
map.put("cherry", 7);
Integer n = map.get("apple"); // 3`},
    hash: {f: "String.hashCode()", l: "java", c: `// s[0]*31^(n-1) + s[1]*31^(n-2) + ... + s[n-1]
"apple".hashCode()   // 93029210
"cherry".hashCode()  // -1361513063`},
    spread: {f: "HashMap.hash()", l: "java", c: `static final int hash(Object key) {
    int h;
    return (key == null) ? 0 : (h = key.hashCode()) ^ (h >>> 16);
}
// apple:  93029210 -> 93030097`},
    index: {f: "HashMap.putVal()", l: "java", c: `int i = (n - 1) & hash;   // n = 16, so (n - 1) = 0b1111
// 93030097 & 15 = 1  -> bucket 1
// Same as hash % 16, but faster`},
    node: {f: "HashMap.Node", l: "java", c: `static class Node<K,V> {
    final int hash;
    final K key;
    V value;
    Node<K,V> next;   // the next node in the same bucket
}`},
    get: {f: "HashMap.getNode()", l: "java", c: `Node<K,V> e = table[(n - 1) & hash];
while (e != null) {
    if (e.hash == hash && (e.key == key || key.equals(e.key)))
        return e;          // found: apple = 3
    e = e.next;
}
return null;`},
    resize: {f: "HashMap.resize()", l: "java", c: `// size > capacity * loadFactor  ->  13 > 16 * 0.75
newCap = oldCap << 1;               // 16 -> 32
// Each node checks one more bit of its hash:
(hash & oldCap) == 0 ? stays at i : moves to i + oldCap
// apple  -> 1 + 16 = 17     cherry -> stays at 1`},
    tree: {f: "HashMap constants", l: "java", c: `static final int TREEIFY_THRESHOLD = 8;
static final int UNTREEIFY_THRESHOLD = 6;
static final int MIN_TREEIFY_CAPACITY = 64;
// 8+ nodes in one bucket (and 64+ buckets): list -> red-black tree`}
  },
  steps: [
    {path: ["caller"], chip: "put(\"apple\", 3)", code: "put", hl: [0, 1], k: "Your code",
     t: "You call put", b: "A new HashMap starts with an array of 16 empty buckets. It doesn't search them one by one: it computes exactly which bucket the key belongs in.",
     key: "The whole trick of a hash map is turning a key into an array index.", set: {nodeA: {cls: "dim"}, nodeB: {cls: "dim"}, other: {cls: "dim"}}},
    {path: ["caller", "hash"], chip: "93029210", code: "hash", hl: [0, 1], k: "hashCode()",
     t: "The key's hashCode is computed", b: "String.hashCode multiplies each character by powers of 31 and adds them up. For \"apple\" that gives 93029210. Equal strings always produce the same number.",
     key: "Equal keys must have equal hash codes, or the map loses them."},
    {path: ["hash", "spread"], chip: "93030097", code: "spread", hl: [2, 4], k: "Spread bits",
     t: "High bits are mixed into low bits", b: "The bucket index only uses the lowest bits of the hash. XOR-ing the top 16 bits into the bottom 16 means keys that differ only in their high bits still spread across buckets.",
     key: "Cheap mixing protects against poor hashCode implementations."},
    {path: ["spread", "index"], chip: "index = 1", code: "index", hl: [0, 1], k: "Bucket index",
     t: "A bit mask picks the bucket", b: "With 16 buckets, (16 - 1) & hash keeps the last four bits: 93030097 & 15 = 1. This is why capacity is always a power of two: the mask replaces a slower modulo.",
     key: "Power-of-two capacity turns % into a single AND."},
    {path: ["index", "bucket", "nodeA"], chip: "apple = 3", code: "node", hl: [0, 1, 2, 3, 4], k: "Store the node",
     t: "Bucket 1 is empty, so a node goes in", b: "HashMap stores a Node holding the hash, the key, the value and a next pointer. Lookups later compare the stored hash first, which is much faster than calling equals.",
     set: {nodeA: {cls: ""}}},
    {path: ["caller", "hash", "spread", "index", "bucket", "nodeA", "nodeB"], chip: "cherry -> index 1", code: "put", hl: [2], k: "Collision",
     t: "\"cherry\" lands in the same bucket", b: "\"cherry\" has a completely different hash, but its last four bits are also 0001, so it maps to bucket 1 too. The map walks the chain, finds no equal key, and links a new node after apple.",
     key: "Different keys can share a bucket; equals decides which is which.", set: {nodeB: {cls: ""}}},
    {path: ["caller", "hash", "spread", "index", "bucket", "nodeA"], chip: "get(\"apple\")", code: "get", hl: [0, 2, 3], k: "get()",
     t: "get repeats the same path", b: "get(\"apple\") computes the same hash and index, jumps straight to bucket 1, and checks each node: same hash and equals() true means found. The answer, 3, comes back without touching the other 15 buckets.",
     key: "Average O(1): only one short chain is ever examined."},
    {path: ["nodeA", "bucket", "other"], chip: "resize to 32", back: true, code: "resize", hl: [0, 1, 3, 4], k: "Resize",
     t: "Past 75% full, the table doubles", b: "When the 13th entry arrives (16 x 0.75 = 12), HashMap allocates 32 buckets and redistributes the nodes. Each node checks one extra hash bit: apple's is 1, so it moves to bucket 17; cherry's is 0, so it stays in bucket 1.",
     key: "Resizing is O(n), so size the map up front when you know the count.", set: {other: {cls: "", s: "apple = 3"}, nodeA: {cls: "dim"}}},
    {path: ["nodeB"], chip: "8+ nodes -> tree", code: "tree", hl: [0, 2, 3], k: "Treeify",
     t: "Long chains become trees", b: "If many keys pile into one bucket (bad hashCode, or an attack), a chain of 8 or more nodes in a table of at least 64 buckets is converted into a red-black tree. Worst-case lookup drops from O(n) to O(log n).",
     key: "Java 8 added treeification to cap the damage of bad hashing.", set: {nodeB: {s: "tree when chain >= 8"}}}
  ]
});

lesson({
  id: "spring-startup", title: "What happens when a Spring Boot app starts",
  intro: "From SpringApplication.run() to \"Started in 2.1 seconds\": the stages Spring Boot goes through before your first request can arrive.",
  w: 1240, h: 470,
  frames: [{x: 230, y: 40, w: 990, h: 400, label: "ApplicationContext"}],
  nodes: {
    main: {x: 115, y: 240, w: 170, t: "main()", s: "SpringApplication.run"},
    env: {x: 330, y: 140, w: 160, t: "Environment", s: "properties, profiles"},
    scan: {x: 330, y: 340, w: 184, t: "Component scan", s: "@Component, @Service"},
    auto: {x: 540, y: 140, w: 180, t: "Auto-configuration", s: "@Conditional checks"},
    defs: {x: 540, y: 340, w: 180, t: "Bean definitions", s: "the blueprint"},
    create: {x: 770, y: 240, w: 180, t: "Create beans", s: "inject dependencies"},
    proxy: {x: 770, y: 380, w: 180, t: "Post-processors", s: "proxies, @Transactional"},
    tomcat: {x: 990, y: 140, w: 170, t: "Embedded Tomcat", s: "port 8080"},
    ready: {x: 990, y: 340, w: 170, t: "Ready", s: "runners, events"}
  },
  edges: [["main","env"],["env","auto"],["main","scan"],["scan","defs"],["auto","defs"],["defs","create"],["create","proxy"],["create","tomcat"],["tomcat","ready"]],
  code: {
    main: {f: "Application.java", l: "java", c: `@SpringBootApplication   // = @Configuration + @EnableAutoConfiguration + @ComponentScan
public class Application {
    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }
}`},
    env: {f: "application.yml", l: "yaml", c: `spring:
  profiles:
    active: prod
  datasource:
    url: jdbc:postgresql://db:5432/app
# Also read: env variables, command-line args, application-prod.yml`},
    scan: {f: "Found by component scanning", l: "java", c: `@RestController class UserController { ... }
@Service        class UserService    { ... }
@Repository     interface UserRepository extends JpaRepository<User, Long> {}
// Only packages under Application's package are scanned`},
    auto: {f: "An auto-configuration (simplified)", l: "java", c: `@AutoConfiguration
@ConditionalOnClass(DataSource.class)        // is the JDBC driver on the classpath?
@ConditionalOnMissingBean(DataSource.class)  // did you define your own?
public class DataSourceAutoConfiguration {
    @Bean DataSource dataSource(DataSourceProperties p) { ... }  // HikariCP
}`},
    defs: {f: "What a bean definition records", l: "text", c: `class        UserService
scope        singleton
dependencies UserRepository
lazy         false
// Nothing is created yet: these are blueprints`},
    create: {f: "Constructor injection", l: "java", c: `@Service
public class UserService {
    private final UserRepository repo;
    public UserService(UserRepository repo) {   // Spring passes the bean in
        this.repo = repo;
    }
}`},
    proxy: {f: "BeanPostProcessor at work", l: "java", c: `@Transactional
public UserDto findById(Long id) { ... }
// The container injects a proxy, not your object:
// proxy -> begin transaction -> your method -> commit`},
    ready: {f: "Console", l: "text", c: `Tomcat started on port 8080 (http) with context path '/'
Started Application in 2.1 seconds (process running for 2.4)
// Then: CommandLineRunner / ApplicationRunner beans run,
// ApplicationReadyEvent fires, readiness probe turns green`}
  },
  steps: [
    {path: ["main"], chip: "run()", code: "main", hl: [0, 3], k: "main()",
     t: "One annotation, three jobs", b: "@SpringBootApplication combines @Configuration, @EnableAutoConfiguration and @ComponentScan. SpringApplication.run() decides the application type (servlet web app here) and creates the ApplicationContext that will hold every bean.",
     key: "The ApplicationContext is the container; everything else lives inside it."},
    {path: ["main", "env"], chip: "profile: prod", code: "env", hl: [2, 5], k: "Environment",
     t: "Configuration is loaded first", b: "Spring builds the Environment from many sources in a fixed priority order: command-line arguments beat environment variables, which beat application-prod.yml, which beats application.yml. Active profiles are decided here.",
     key: "Know the order: it explains why a value \"doesn't take effect\"."},
    {path: ["main", "scan"], chip: "@Service found", code: "scan", hl: [0, 1, 2, 3], k: "Component scan",
     t: "Your classes are discovered", b: "Spring scans the package of your main class and everything below it for @Component and its specialisations: @Service, @Repository, @Controller, @Configuration.",
     key: "A class outside the main package is silently ignored."},
    {path: ["env", "auto"], chip: "DataSource? yes", code: "auto", hl: [1, 2, 4], k: "Auto-configuration",
     t: "Auto-configuration fills the gaps", b: "Boot evaluates hundreds of auto-configuration classes. Each is guarded by conditions: is this library on the classpath, is this property set, has the user already defined this bean? Only the matching ones contribute beans.",
     key: "Your own @Bean always wins over auto-configuration."},
    {path: ["auto", "defs"], chip: "bean definitions", code: "defs", hl: [0, 1, 2, 4], k: "Bean definitions",
     t: "Blueprints before objects", b: "Scanned classes and auto-configured beans become bean definitions: recipes saying which class, which scope and which dependencies. BeanFactoryPostProcessors can still change them, for example to resolve ${...} placeholders.",
     set: {scan: {cls: "past"}}},
    {path: ["defs", "create"], chip: "new UserService(repo)", code: "create", hl: [3, 4], k: "Create beans",
     t: "Singletons are created and wired", b: "Spring creates singleton beans in dependency order. To build UserService it first needs UserRepository, so it builds that first and passes it to the constructor. A missing dependency fails startup here, which is what you want.",
     key: "Fail fast: wiring errors appear at startup, not at the first request."},
    {path: ["create", "proxy"], chip: "proxy(UserService)", code: "proxy", hl: [0, 2, 3], k: "Post-processors",
     t: "Beans may be wrapped in proxies", b: "BeanPostProcessors run after each bean is created. For @Transactional, @Cacheable or @Async, they return a proxy that wraps your object, so other beans receive the proxy and get the extra behaviour.",
     key: "This is why calling a @Transactional method from the same class skips it."},
    {path: ["create", "tomcat"], chip: ":8080", code: "ready", hl: [0], k: "Embedded Tomcat",
     t: "The web server starts", b: "For a servlet app, Boot creates an embedded Tomcat, registers the DispatcherServlet and starts listening on server.port. No external server or WAR deployment is needed.", set: {proxy: {cls: "past"}}},
    {path: ["tomcat", "ready"], chip: "ApplicationReadyEvent", code: "ready", hl: [1, 2, 3], k: "Ready",
     t: "Runners run and the app reports ready", b: "CommandLineRunner and ApplicationRunner beans run, ApplicationReadyEvent is published, and Actuator's readiness state flips to accepting traffic. In Kubernetes, that is the signal to start sending requests.",
     key: "Slow startup usually means slow bean creation: measure it with Actuator's startup endpoint."}
  ]
});

lesson({
  id: "rest-flow", title: "How a REST API request travels through Spring Boot",
  intro: "Follow one call, GET /api/users/42, from the client through every layer of the application to the database, and back out as JSON.",
  w: 1320, h: 470,
  frames: [{x: 176, y: 34, w: 968, h: 420, label: "Spring Boot application (one JVM process)"}],
  nodes: {
    client: {x: 85, y: 240, w: 144, t: "Client", s: "Browser · Postman"},
    tomcat: {x: 270, y: 240, w: 160, t: "Embedded Tomcat", s: "port 8080"},
    filters: {x: 425, y: 240, w: 130, t: "Filter chain", s: "CORS · Security"},
    ds: {x: 580, y: 240, w: 164, t: "DispatcherServlet", s: "front controller"},
    hm: {x: 580, y: 118, w: 164, t: "HandlerMapping", s: "URL → method"},
    ctrl: {x: 750, y: 240, w: 156, t: "UserController", s: "@RestController"},
    svc: {x: 905, y: 240, w: 136, t: "UserService", s: "@Service"},
    repo: {x: 1055, y: 240, w: 150, t: "UserRepository", s: "Spring Data JPA"},
    conv: {x: 750, y: 380, w: 190, t: "Jackson", s: "HttpMessageConverter"},
    db: {x: 1235, y: 240, w: 136, t: "PostgreSQL", s: "database"}
  },
  edges: [["client","tomcat"],["tomcat","filters"],["filters","ds"],["ds","hm"],["ds","ctrl"],["ctrl","svc"],["svc","repo"],["repo","db"],["ctrl","conv"],["conv","ds"]],
  code: {
    req: {f: "HTTP request", l: "http", c: `GET /api/users/42 HTTP/1.1
Host: localhost:8080
Accept: application/json`},
    props: {f: "application.properties", l: "properties", c: `server.port=8080
server.tomcat.threads.max=200`},
    filters: {f: "Filter chain (in order)", l: "text", c: `CharacterEncodingFilter
CorsFilter
SecurityFilterChain   // only if Spring Security is added
...your own filters
→ DispatcherServlet`},
    ds: {f: "What Spring Boot sets up for you", l: "text", c: `One DispatcherServlet, mapped to "/"
Every request goes through it.
It delegates to:
  HandlerMapping   → which method?
  HandlerAdapter   → call it, with arguments
  MessageConverter → write the response`},
    ctrl: {f: "UserController.java", l: "java", c: `@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService service;

    @GetMapping("/{id}")
    public UserDto getUser(@PathVariable Long id) {
        return service.findById(id);
    }
}`},
    svc: {f: "UserService.java", l: "java", c: `@Service
public class UserService {

    private final UserRepository repo;

    @Transactional(readOnly = true)
    public UserDto findById(Long id) {
        User user = repo.findById(id)
            .orElseThrow(() -> new UserNotFoundException(id));
        return new UserDto(user.getId(), user.getName(), user.getEmail());
    }
}`},
    repo: {f: "UserRepository.java", l: "java", c: `public interface UserRepository
        extends JpaRepository<User, Long> {
}

// Hibernate generates this SQL for findById(42):
// select u.id, u.name, u.email
//   from users u where u.id = ?`},
    row: {f: "Query result", l: "sql", c: ` id | name       | email
----+------------+-------------------
 42 | Asha Verma | asha@example.com`},
    res: {f: "HTTP response", l: "http", c: `HTTP/1.1 200 OK
Content-Type: application/json

{"id":42,"name":"Asha Verma","email":"asha@example.com"}`}
  },
  steps: [
    {path: ["client"], chip: "GET /api/users/42", code: "req", hl: [0, 2], k: "Client",
     t: "The request leaves the client", b: "A browser, a mobile app or Postman sends an HTTP request. It names a method (GET), a path (/api/users/42) and headers, such as Accept: application/json, which says what format the client wants back.",
     key: "Everything that follows happens because of these few lines of text."},
    {path: ["client", "tomcat"], chip: "GET /api/users/42", code: "props", hl: [0, 1], k: "Embedded Tomcat",
     t: "Embedded Tomcat accepts the connection", b: "Spring Boot starts a Tomcat web server inside your application, listening on port 8080. Tomcat takes a worker thread from its pool (up to 200 by default), parses the raw HTTP text and wraps it in an HttpServletRequest object.",
     key: "One thread now carries this request all the way through and back."},
    {path: ["tomcat", "filters"], chip: "HttpServletRequest", code: "filters", hl: [0, 1, 2], k: "Filter chain",
     t: "Servlet filters run first", b: "Before Spring MVC sees the request, it passes through a chain of filters: character encoding, CORS and, if you've added it, Spring Security. Each filter can inspect the request, change it, or stop it, for example with a 401 Unauthorized.",
     key: "This is where authentication happens, before any controller code runs."},
    {path: ["filters", "ds"], chip: "HttpServletRequest", code: "ds", hl: [0, 1], k: "DispatcherServlet",
     t: "DispatcherServlet takes charge", b: "Spring MVC has a single entry point, the DispatcherServlet, also called the front controller. It doesn't handle requests itself. It asks specialised helpers what to do, one after another.",
     key: "Every request to a Spring MVC app goes through this one servlet."},
    {path: ["ds", "hm"], chip: "GET /api/users/{id}", code: "ctrl", hl: [1, 6], k: "HandlerMapping",
     t: "HandlerMapping finds the right method", b: "At startup, Spring scanned your @RestController classes and built a table of routes. Now RequestMappingHandlerMapping looks up GET + /api/users/{id} and finds UserController.getUser().",
     key: "@RequestMapping on the class plus @GetMapping on the method make the full route."},
    {path: ["hm", "ds", "ctrl"], chip: "id = 42", code: "ctrl", hl: [7, 8], k: "UserController",
     t: "Arguments are resolved and the controller runs", b: "A HandlerAdapter prepares the call. Argument resolvers take \"42\" from the URL, convert it to a Long because of @PathVariable Long id, and invoke getUser(42). The controller stays thin: it just hands the work to the service.",
     key: "Type conversion and validation happen before your method's first line."},
    {path: ["ctrl", "svc"], chip: "findById(42)", code: "svc", hl: [5, 6, 7, 8], k: "UserService",
     t: "The service applies business logic", b: "UserService is where the real rules live. @Transactional(readOnly = true) makes Spring open a transaction around the method through a proxy, so every database call inside it shares one connection.",
     key: "Controllers handle HTTP; services handle business rules."},
    {path: ["svc", "repo"], chip: "findById(42)", code: "repo", hl: [0, 1, 4, 5, 6], k: "UserRepository",
     t: "Spring Data writes the query for you", b: "UserRepository is only an interface. Spring Data JPA creates its implementation at startup, and Hibernate turns findById(42) into an SQL select with a parameter, which protects you from SQL injection.",
     key: "You declare what you want; Spring and Hibernate write the SQL."},
    {path: ["repo", "db"], chip: "SELECT … WHERE id = ?", code: "row", hl: [2], k: "PostgreSQL",
     t: "The database answers", b: "The query goes over a pooled connection (HikariCP by default) to PostgreSQL, which finds row 42 using the primary key index and sends it back.",
     key: "Connections are borrowed from a pool, not opened per request."},
    {path: ["db", "repo", "svc"], chip: "User #42", back: true, code: "svc", hl: [7, 8, 9], k: "Back to the service",
     t: "Rows become objects", b: "Hibernate maps the row to a User entity. The service then copies just the fields the API should expose into a UserDto, so internal fields such as password hashes never leak into the response. If user 42 didn't exist, the exception here would become a 404 through a @RestControllerAdvice.",
     key: "Entities stay inside; DTOs go out."},
    {path: ["svc", "ctrl", "conv"], chip: "UserDto", back: true, code: "res", hl: [3], k: "Jackson",
     t: "The return value becomes JSON", b: "Because the class is a @RestController, the method's return value is the response body, not a page name. Spring sees Accept: application/json, picks the Jackson HttpMessageConverter, and serialises UserDto into JSON.",
     key: "Content negotiation: the Accept header decides the format."},
    {path: ["conv", "ds", "filters", "tomcat", "client"], chip: "200 OK · JSON", back: true, code: "res", hl: [0, 1, 3], k: "Response",
     t: "The response travels back to the client", b: "DispatcherServlet finishes, the filters get a last look on the way out, and Tomcat writes HTTP 200 OK with the JSON body to the socket. The worker thread returns to the pool, ready for the next request.",
     key: "One request, about ten layers, usually a few milliseconds."}
  ]
});

lesson({
  id: "web-url", title: "What happens when you type a URL",
  intro: "You type api.example.com/users and press Enter. Here is everything that happens before the first byte of the page arrives.",
  w: 1240, h: 470,
  nodes: {
    browser: {x: 100, y: 240, w: 160, t: "Browser", s: "cache, then network"},
    resolver: {x: 330, y: 110, w: 180, t: "DNS resolver", s: "ISP or 8.8.8.8"},
    root: {x: 560, y: 60, w: 150, t: "Root server", s: "knows .com"},
    tld: {x: 760, y: 60, w: 150, t: ".com server", s: "knows example.com"},
    auth: {x: 960, y: 110, w: 190, t: "Authoritative DNS", s: "api → 203.0.113.10"},
    lb: {x: 700, y: 330, w: 170, t: "Load balancer", s: "203.0.113.10:443"},
    app: {x: 1000, y: 330, w: 170, t: "App server", s: "your service"}
  },
  edges: [["browser","resolver"],["resolver","root"],["resolver","tld"],["resolver","auth"],["browser","lb"],["lb","app"]],
  notes: [{x: 400, y: 440, t: "203.0.113.10 is a documentation example address"}],
  code: {
    url: {f: "The URL, parsed", l: "text", c: `https://api.example.com/users
scheme  https     -> port 443, TLS required
host    api.example.com
path    /users`},
    dns: {f: "dig api.example.com", l: "text", c: `;; QUESTION
api.example.com.        IN  A
;; ANSWER
api.example.com.  300   IN  A  203.0.113.10
                  ^ TTL: cache this answer for 300 seconds`},
    tcp: {f: "TCP three-way handshake", l: "text", c: `client -> server   SYN
server -> client   SYN-ACK
client -> server   ACK
// 1 round trip before any data can be sent`},
    tls: {f: "TLS 1.3 handshake", l: "text", c: `ClientHello  (supported ciphers, key share, SNI: api.example.com)
ServerHello  (chosen cipher, key share) + certificate + Finished
Client verifies the certificate chain -> Finished
// 1 round trip; both sides now share session keys`},
    http: {f: "HTTP request over TLS", l: "http", c: `GET /users HTTP/2
Host: api.example.com
Accept: application/json
Authorization: Bearer eyJhbGciOi...`},
    res: {f: "HTTP response", l: "http", c: `HTTP/2 200
content-type: application/json
cache-control: max-age=60

[{"id":42,"name":"Asha Verma"}, ...]`}
  },
  steps: [
    {path: ["browser"], chip: "api.example.com", code: "url", hl: [0, 1, 2], k: "Browser",
     t: "The browser parses the URL", b: "https means port 443 and an encrypted connection. Before anything can be sent, the browser needs the server's IP address. It checks its own DNS cache, then the operating system's cache.",
     key: "Caches at every level are why the second visit is so much faster."},
    {path: ["browser", "resolver"], chip: "A? api.example.com", code: "dns", hl: [0, 1], k: "DNS resolver",
     t: "Ask a recursive resolver", b: "On a cache miss the question goes to a recursive resolver, usually run by your ISP or a public service. If it has the answer cached, it replies at once. If not, it goes looking.",
     set: {root: {cls: "dim"}, tld: {cls: "dim"}, auth: {cls: "dim"}, lb: {cls: "dim"}, app: {cls: "dim"}}},
    {path: ["resolver", "root"], chip: "who has .com?", code: "dns", hl: [0, 1], k: "Root server",
     t: "The root points to .com", b: "The resolver starts at a root server, which doesn't know the address but knows which servers are responsible for .com.", set: {root: {cls: ""}}},
    {path: ["root", "tld"], chip: "who has example.com?", code: "dns", hl: [0, 1], k: ".com server",
     t: "The .com server points to example.com", b: "The .com top-level domain server replies with the name servers that are authoritative for example.com.", set: {tld: {cls: ""}}},
    {path: ["tld", "auth"], chip: "203.0.113.10", back: true, code: "dns", hl: [2, 3, 4], k: "Authoritative DNS",
     t: "The authoritative server answers", b: "example.com's own DNS server returns the A record: 203.0.113.10, valid for 300 seconds. The resolver caches it and passes it back to the browser.",
     key: "The TTL decides how fast a DNS change reaches users.", set: {auth: {cls: ""}}},
    {path: ["auth", "resolver", "browser"], chip: "203.0.113.10", back: true, code: "dns", hl: [3], k: "Answer cached",
     t: "The address comes back", b: "The browser now has an IP address. A cold lookup like this can take tens of milliseconds; a cached one takes almost none."},
    {path: ["browser", "lb"], chip: "SYN · SYN-ACK · ACK", code: "tcp", hl: [0, 1, 2, 3], k: "TCP handshake",
     t: "A TCP connection is opened", b: "The browser and the load balancer exchange three packets to agree on sequence numbers. That costs one full round trip, which is why keeping connections open and reusing them matters.",
     set: {lb: {cls: ""}}},
    {path: ["lb"], chip: "TLS 1.3", code: "tls", hl: [0, 1, 2, 3], k: "TLS handshake",
     t: "TLS secures the connection", b: "In TLS 1.3 the client and server agree on keys in one round trip. The server proves its identity with a certificate for api.example.com, signed by an authority the browser trusts.",
     key: "TLS usually ends at the load balancer; traffic inside may be re-encrypted."},
    {path: ["browser", "lb", "app"], chip: "GET /users", code: "http", hl: [0, 1, 2, 3], k: "HTTP request",
     t: "The HTTP request is sent and routed", b: "The encrypted request reaches the load balancer, which picks a healthy app server and forwards it. Only now does your application code run.",
     set: {app: {cls: ""}}},
    {path: ["app", "lb", "browser"], chip: "200 · JSON", back: true, code: "res", hl: [0, 1, 2, 4], k: "Response",
     t: "The response comes back", b: "The server's JSON response travels back over the same connection. Cache-Control: max-age=60 tells the browser it may reuse this response for a minute without asking again.",
     key: "DNS + TCP + TLS cost about three round trips before your API does anything."}
  ]
});

lesson({
  id: "db-btree", title: "How a B-tree index finds a row",
  intro: "SELECT * FROM users WHERE email = 'asha@example.com' on a table with 10 million rows. With an index, PostgreSQL reads about four pages instead of all of them.",
  w: 1240, h: 470,
  nodes: {
    query: {x: 105, y: 80, w: 170, t: "Query", s: "WHERE email = ?"},
    planner: {x: 105, y: 240, w: 170, t: "Planner", s: "Index Scan chosen"},
    root: {x: 470, y: 80, w: 220, t: "Root page", s: "< g | g..p | > p"},
    inner1: {x: 330, y: 220, w: 190, t: "Inner page", s: "a..c | d..f"},
    inner2: {x: 610, y: 220, w: 190, t: "Inner page", s: "g..m | n..p"},
    leaf: {x: 330, y: 370, w: 210, t: "Leaf page", s: "asha@… → (812, 4)"},
    leaf2: {x: 610, y: 370, w: 210, t: "Leaf page", s: "linked to next leaf"},
    heap: {x: 1000, y: 370, w: 220, t: "Table heap", s: "page 812, tuple 4"},
    seq: {x: 1000, y: 150, w: 220, t: "Without an index", s: "read every page"}
  },
  edges: [["query","planner"],["planner","root"],["root","inner1"],["root","inner2"],["inner1","leaf"],["inner2","leaf2"],["leaf","leaf2"],["leaf","heap"]],
  code: {
    idx: {f: "Create the index", l: "sql", c: `CREATE INDEX idx_users_email ON users (email);

SELECT * FROM users WHERE email = 'asha@example.com';`},
    plan: {f: "EXPLAIN ANALYZE", l: "text", c: `Index Scan using idx_users_email on users
  Index Cond: (email = 'asha@example.com')
  Buffers: shared hit=4
  Execution Time: 0.05 ms`},
    tree: {f: "Why it's shallow", l: "text", c: `One 8 KB page holds a few hundred keys.
Levels needed for 10 million rows:
  root -> inner -> leaf  (3 levels)
Each level divides the search space by hundreds.`},
    leaf: {f: "A leaf entry", l: "text", c: `key:  asha@example.com
ctid: (812, 4)    -- heap page 812, item 4
// Leaves are linked, so range scans walk sideways`},
    seq: {f: "EXPLAIN ANALYZE without the index", l: "text", c: `Seq Scan on users
  Filter: (email = 'asha@example.com')
  Rows Removed by Filter: 9999999
// Every page of the table is read`},
    cover: {f: "Composite and covering indexes", l: "sql", c: `-- Column order matters: this serves WHERE tenant_id = ? AND email = ?
CREATE INDEX ON users (tenant_id, email);

-- INCLUDE lets an Index Only Scan skip the heap entirely
CREATE INDEX ON users (email) INCLUDE (name);`}
  },
  steps: [
    {path: ["query"], chip: "email = 'asha@…'", code: "idx", hl: [0, 2], k: "Query",
     t: "A lookup by email", b: "Without an index, PostgreSQL has only one option: read every page of the table and test every row. With 10 million rows that is a lot of disk and memory traffic for a single user.",
     set: {seq: {cls: "dim"}}},
    {path: ["query", "planner"], chip: "Index Scan", code: "plan", hl: [0, 1], k: "Planner",
     t: "The planner picks the index", b: "The query planner estimates costs using table statistics. An equality match on an indexed, selective column is cheap through the B-tree, so it chooses an Index Scan.",
     key: "EXPLAIN shows the plan; EXPLAIN ANALYZE also runs it and shows real timings."},
    {path: ["planner", "root"], chip: "'asha' < 'g'", code: "tree", hl: [0, 2], k: "Root page",
     t: "Start at the root", b: "The root page holds separator keys. 'asha@example.com' sorts before 'g', so the search follows the leftmost child pointer. One page read has already ruled out most of the table.",
     key: "A B-tree keeps keys sorted, so every comparison halves the work, or better."},
    {path: ["root", "inner1"], chip: "range a..c", code: "tree", hl: [1, 2, 3], k: "Inner page",
     t: "Narrow down through an inner page", b: "The inner page splits the range again; 'asha' falls in a..c. Each page has hundreds of children, so even 10 million rows need only about three levels.",
     set: {inner2: {cls: "dim"}, leaf2: {cls: "dim"}}},
    {path: ["inner1", "leaf"], chip: "found key", code: "leaf", hl: [0, 1], k: "Leaf page",
     t: "The leaf holds the key and a pointer", b: "Leaf pages store the indexed value plus a ctid: the physical location of the row in the table, here page 812, item 4. The index doesn't contain the other columns.",
     key: "An index entry is a key and an address, not the row itself."},
    {path: ["leaf", "heap"], chip: "ctid (812, 4)", code: "plan", hl: [2, 3], k: "Table heap",
     t: "Fetch the row from the table", b: "PostgreSQL reads heap page 812 and returns the row, after checking it is visible to this transaction. In total about four pages were touched instead of the whole table.",
     set: {heap: {cls: "good"}}},
    {path: ["seq"], chip: "Seq Scan", code: "seq", hl: [0, 2], k: "Without an index",
     t: "Compare: the sequential scan", b: "Without idx_users_email, the same query reads every page and throws away 9,999,999 rows. It's fine for tiny tables, and sometimes faster when a query needs most of the rows anyway.",
     set: {seq: {cls: "bad"}}},
    {path: ["leaf", "leaf2"], chip: "range scan →", code: "cover", hl: [0, 1, 3, 4], k: "Beyond equality",
     t: "Ranges, column order and covering indexes", b: "Linked leaves make ranges and ORDER BY cheap. In a composite index, column order matters: (tenant_id, email) helps queries that filter by tenant_id first. INCLUDE columns let an Index Only Scan skip the heap.",
     key: "Indexes speed up reads but slow every insert and update: add them for real queries.", set: {leaf2: {cls: ""}, seq: {cls: "dim"}}}
  ]
});

lesson({
  id: "db-nplus1", title: "The N+1 query problem and how to fix it",
  intro: "An endpoint lists 3 orders with their customers. It looks like one query in the code, but Hibernate sends four. Here is why, and three fixes.",
  w: 1200, h: 470,
  nodes: {
    svc: {x: 110, y: 240, w: 170, t: "OrderService", s: "findAll()"},
    hib: {x: 400, y: 240, w: 180, t: "Hibernate", s: "persistence context"},
    q1: {x: 760, y: 70, w: 300, t: "Query 1", s: "select * from orders"},
    q2: {x: 760, y: 160, w: 300, t: "Query 2", s: "customer where id = 7"},
    q3: {x: 760, y: 250, w: 300, t: "Query 3", s: "customer where id = 9"},
    q4: {x: 760, y: 340, w: 300, t: "Query 4", s: "customer where id = 12"},
    db: {x: 1110, y: 240, w: 140, t: "PostgreSQL", s: "database"}
  },
  edges: [["svc","hib"],["hib","q1"],["hib","q2"],["hib","q3"],["hib","q4"],["q1","db"],["q2","db"],["q3","db"],["q4","db"]],
  code: {
    entity: {f: "Order.java", l: "java", c: `@Entity
public class Order {
    @Id Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    Customer customer;
}`},
    loop: {f: "OrderService.java", l: "java", c: `List<Order> orders = orderRepo.findAll();      // 1 query
for (Order o : orders) {
    names.add(o.getCustomer().getName());         // +1 query per order
}`},
    sql: {f: "SQL log (spring.jpa.show-sql=true)", l: "sql", c: `select * from orders;
select * from customer where id = 7;
select * from customer where id = 9;
select * from customer where id = 12;
-- 1 + N queries: with 500 orders, 501 round trips`},
    fix1: {f: "Fix 1: fetch join", l: "java", c: `@Query("select o from Order o join fetch o.customer")
List<Order> findAllWithCustomer();
// select o.*, c.* from orders o join customer c on ...  -> 1 query`},
    fix2: {f: "Fix 2: entity graph", l: "java", c: `@EntityGraph(attributePaths = "customer")
List<Order> findAll();
// Same single join, declared on the repository method`},
    fix3: {f: "Fix 3: batch fetching", l: "properties", c: `spring.jpa.properties.hibernate.default_batch_fetch_size=50
# select * from customer where id in (7, 9, 12)  -> 2 queries total
# Good when a join would multiply rows (collections)`}
  },
  steps: [
    {path: ["svc"], chip: "findAll()", code: "loop", hl: [0], k: "The code",
     t: "Innocent-looking code", b: "The service loads all orders and reads each order's customer name. Nothing here mentions SQL, which is exactly why the problem hides so well.",
     set: {q1: {cls: "dim"}, q2: {cls: "dim"}, q3: {cls: "dim"}, q4: {cls: "dim"}}},
    {path: ["svc", "hib", "q1", "db"], chip: "1 query", code: "entity", hl: [3, 4], k: "Query 1",
     t: "One query loads the orders", b: "Hibernate selects the orders. Because customer is LAZY, it doesn't load customers; it puts a placeholder proxy in each order's customer field instead.",
     key: "LAZY is the right default; the problem is how the data is then used.", set: {q1: {cls: ""}}},
    {path: ["db", "q1", "hib", "svc"], chip: "3 orders", back: true, code: "loop", hl: [1, 2], k: "Loop starts",
     t: "The loop touches each customer", b: "Calling getName() on a proxy forces Hibernate to load that customer right now, inside the loop."},
    {path: ["svc", "hib", "q2", "db"], chip: "+1", code: "sql", hl: [1], k: "Query 2",
     t: "One extra query for the first order", b: "Order 1 belongs to customer 7, so Hibernate runs a select for customer 7.", set: {q2: {cls: "bad"}}},
    {path: ["hib", "q3", "db"], chip: "+1", code: "sql", hl: [2], k: "Query 3",
     t: "And another", b: "Order 2, customer 9: another round trip to the database.", set: {q3: {cls: "bad"}}},
    {path: ["hib", "q4", "db"], chip: "+1", code: "sql", hl: [3, 4], k: "Query 4",
     t: "N orders means N extra queries", b: "With 3 orders it's 4 queries. With 500 orders on a page it's 501 queries, each with network latency. Response times grow with the data, and the database spends its time on round trips.",
     key: "Turn on SQL logging in development and count queries per request.", set: {q4: {cls: "bad"}}},
    {path: ["svc", "hib", "q1", "db"], chip: "join fetch", code: "fix1", hl: [0, 2], k: "Fix: fetch join",
     t: "Fix it with one join", b: "A JPQL join fetch, or an @EntityGraph, tells Hibernate to load orders and customers in a single SQL join. Use batch fetching instead when the related side is a collection, where a join would multiply rows.",
     key: "Choose fetching per use case, not globally with EAGER.",
     set: {q1: {cls: "good", s: "orders join customer"}, q2: {cls: "dim"}, q3: {cls: "dim"}, q4: {cls: "dim"}}}
  ]
});

lesson({
  id: "cache-aside", title: "Cache-aside: reads, writes and invalidation",
  intro: "The most common caching pattern in Spring services: check Redis first, fall back to the database, and delete the cache entry when the data changes.",
  w: 1200, h: 470,
  nodes: {
    client: {x: 100, y: 240, w: 150, t: "Client", s: "GET /products/7"},
    svc: {x: 380, y: 240, w: 190, t: "ProductService", s: "@Cacheable"},
    redis: {x: 720, y: 110, w: 180, t: "Redis", s: "product::7 (empty)"},
    db: {x: 720, y: 370, w: 180, t: "PostgreSQL", s: "source of truth"},
    writer: {x: 1060, y: 240, w: 170, t: "Admin update", s: "PUT /products/7"}
  },
  edges: [["client","svc"],["svc","redis"],["svc","db"],["writer","svc"]],
  code: {
    svc: {f: "ProductService.java", l: "java", c: `@Cacheable(value = "product", key = "#id")
public ProductDto get(Long id) {
    return repo.findById(id).map(ProductDto::from).orElseThrow();
}

@CacheEvict(value = "product", key = "#id")
public void update(Long id, ProductUpdate u) { ... }`},
    redis: {f: "Redis", l: "text", c: `> GET product::7
(nil)                         -- cache miss
> SET product::7 "{...}" EX 600
OK                            -- cached for 10 minutes`},
    hit: {f: "Redis", l: "text", c: `> GET product::7
"{\\"id\\":7,\\"name\\":\\"Brake pad\\",\\"stock\\":40}"
-- cache hit: no database query, sub-millisecond`},
    cfg: {f: "application.yml", l: "yaml", c: `spring:
  cache:
    type: redis
    redis:
      time-to-live: 10m   # TTL: a safety net if an eviction is missed`},
    evict: {f: "Order of operations on a write", l: "text", c: `1. UPDATE products SET stock = 38 WHERE id = 7   -- commit first
2. DEL product::7                                 -- then evict
-- The next read misses and reloads fresh data`}
  },
  steps: [
    {path: ["client", "svc"], chip: "get(7)", code: "svc", hl: [0, 1], k: "Request",
     t: "A read arrives", b: "ProductService.get is annotated with @Cacheable, so a Spring proxy intercepts the call before your method body runs and checks the cache using the key product::7."},
    {path: ["svc", "redis"], chip: "GET product::7", code: "redis", hl: [0, 1], k: "Cache miss",
     t: "First read: the cache is empty", b: "Redis has nothing for this key. This is a cache miss, so the proxy lets the real method run.", set: {redis: {cls: "bad"}}},
    {path: ["redis", "svc", "db"], chip: "SELECT id = 7", code: "svc", hl: [2], k: "Database",
     t: "Load from the database", b: "The method queries PostgreSQL, the source of truth. This is the slow path: a network hop and a query, typically a few milliseconds or more."},
    {path: ["db", "svc", "redis"], chip: "SET … EX 600", back: true, code: "redis", hl: [2, 3], k: "Populate",
     t: "Store the result in Redis", b: "On the way out, the proxy writes the result to Redis with a time-to-live of 10 minutes, then returns it to the client.",
     key: "Cache-aside: the application, not the cache, decides what gets loaded.", set: {redis: {cls: "good", s: "product::7 cached"}}},
    {path: ["client", "svc", "redis"], chip: "hit", code: "hit", hl: [0, 1, 2], k: "Cache hit",
     t: "The next reads are fast", b: "The next request for product 7 finds the entry in Redis. The method body never runs and the database is never touched.",
     key: "Cache hit ratio is the metric that tells you if a cache is earning its keep."},
    {path: ["writer", "svc", "db"], chip: "UPDATE stock = 38", code: "evict", hl: [0], k: "Write",
     t: "The data changes", b: "An admin updates the product. The update method writes to PostgreSQL and the transaction commits. Redis still holds the old stock of 40, so it is now stale."},
    {path: ["svc", "redis"], chip: "DEL product::7", code: "svc", hl: [5, 6], k: "Evict",
     t: "Evict instead of updating", b: "@CacheEvict deletes the key after the update. Deleting is safer than writing the new value into the cache, because two concurrent writers can't leave an older value behind. The next read simply misses and reloads.",
     key: "Commit first, then evict, and keep a TTL as a safety net.", set: {redis: {cls: "", s: "product::7 (empty)"}}},
    {path: ["client", "svc", "redis", "svc", "db"], chip: "fresh read", code: "cfg", hl: [3, 4], k: "Fresh again",
     t: "The next read repopulates the cache", b: "The cycle repeats: miss, load, cache. The TTL guarantees that even if an eviction is lost, stale data disappears within 10 minutes.",
     set: {redis: {cls: "good", s: "product::7 cached"}}}
  ]
});

lesson({
  id: "msg-kafka", title: "How Kafka moves a message from producer to consumer",
  intro: "An order service publishes OrderPlaced events. Follow one event through partitioning, replication and a consumer group.",
  w: 1240, h: 470,
  frames: [{x: 330, y: 40, w: 520, h: 400, label: "Topic: orders (3 partitions)"}],
  nodes: {
    prod: {x: 145, y: 240, w: 190, t: "Order service", s: "KafkaTemplate"},
    p0: {x: 470, y: 130, w: 170, t: "Partition 0", s: "offset 1041"},
    p1: {x: 470, y: 250, w: 170, t: "Partition 1", s: "offset 987"},
    p2: {x: 470, y: 370, w: 170, t: "Partition 2", s: "offset 1102"},
    rep: {x: 720, y: 250, w: 170, t: "Follower replicas", s: "in-sync copies"},
    c1: {x: 1060, y: 130, w: 200, t: "Consumer A", s: "group: billing"},
    c2: {x: 1060, y: 330, w: 200, t: "Consumer B", s: "group: billing"}
  },
  edges: [["prod","p0"],["prod","p1"],["prod","p2"],["p1","rep"],["p0","c1"],["p1","c1"],["p2","c2"]],
  code: {
    send: {f: "OrderEvents.java", l: "java", c: `kafkaTemplate.send("orders", order.customerId(), event);
//                  topic     key               value`},
    part: {f: "How the partition is chosen", l: "text", c: `partition = murmur2(key) % numPartitions
// Same key -> same partition -> events for one customer stay in order`},
    acks: {f: "Producer config", l: "properties", c: `spring.kafka.producer.acks=all
spring.kafka.producer.properties.enable.idempotence=true
# acks=all: the leader waits until in-sync replicas have the record`},
    log: {f: "Partition 1 (an append-only log)", l: "text", c: `offset 985  OrderPlaced{id=811}
offset 986  OrderPlaced{id=812}
offset 987  OrderPlaced{id=813}   <- new record appended
// Records are not deleted when read; retention decides`},
    consume: {f: "BillingListener.java", l: "java", c: `@KafkaListener(topics = "orders", groupId = "billing")
public void on(OrderPlaced e) {
    billing.charge(e);
}   // offset committed after the method returns`},
    group: {f: "Consumer group assignment", l: "text", c: `group billing, 3 partitions, 2 consumers:
  Consumer A -> partitions 0, 1
  Consumer B -> partition 2
// Max useful consumers in a group = number of partitions`}
  },
  steps: [
    {path: ["prod"], chip: "OrderPlaced #813", code: "send", hl: [0, 1], k: "Produce",
     t: "The producer sends an event with a key", b: "The order service sends OrderPlaced to the orders topic, using the customer ID as the key. The key isn't just metadata: it decides where the event goes.",
     set: {rep: {cls: "dim"}}},
    {path: ["prod", "p1"], chip: "key → partition 1", code: "part", hl: [0, 1], k: "Partition",
     t: "The key picks the partition", b: "The producer hashes the key and takes it modulo the number of partitions: partition 1. Every event for this customer goes to the same partition, so they stay in order.",
     key: "Kafka guarantees order within a partition, never across a topic."},
    {path: ["p1"], chip: "offset 987", code: "log", hl: [2, 3], k: "Append",
     t: "The record is appended to the log", b: "Partition 1 is an append-only log on the leader broker. The event gets the next offset, 987. Reading never removes it; records stay until the retention period passes.",
     set: {p1: {s: "offset 987 ← new"}}},
    {path: ["p1", "rep"], chip: "replicate", code: "acks", hl: [0, 2], k: "Replicate",
     t: "Followers copy it before the ack", b: "With acks=all, the leader confirms the write only after all in-sync replicas have the record. If the leader's broker dies, a follower with the data takes over, so nothing acknowledged is lost.",
     key: "acks=all plus idempotence is the safe default for business events.", set: {rep: {cls: ""}}},
    {path: ["rep", "p1", "prod"], chip: "ack", back: true, code: "acks", hl: [0, 1], k: "Acknowledged",
     t: "The producer gets its acknowledgement", b: "The send future completes. With idempotence enabled, a retried send after a timeout can't create a duplicate, because the broker de-duplicates by producer ID and sequence number."},
    {path: ["p1", "c1"], chip: "poll()", code: "group", hl: [1, 2, 3], k: "Consumer group",
     t: "One consumer in the group owns the partition", b: "The billing group has two consumers sharing three partitions. Partition 1 is assigned to Consumer A, so only A receives this event. Another group, such as analytics, would get its own copy.",
     key: "Each group gets every message once; within a group, each partition has one owner."},
    {path: ["c1"], chip: "charge()", code: "consume", hl: [0, 1, 2, 3], k: "Process",
     t: "The listener processes and commits", b: "Consumer A runs the listener, then commits its position (offset 988, the next one to read) so the group knows 987 is done. If A crashes before committing, the event is delivered again after a rebalance, so the handler must be idempotent.",
     key: "Default delivery is at-least-once: design consumers to handle duplicates.", set: {c1: {cls: "good"}}},
    {path: ["c2"], chip: "rebalance", code: "group", hl: [4], k: "Rebalance",
     t: "If a consumer leaves, partitions move", b: "If Consumer A stops sending heartbeats, the group coordinator reassigns partitions 0 and 1 to Consumer B, which resumes from the last committed offsets. Adding consumers beyond the partition count leaves the extras idle.",
     set: {c1: {cls: "dim"}, c2: {s: "now partitions 0, 1, 2"}}}
  ]
});

lesson({
  id: "msg-outbox", title: "The transactional outbox pattern",
  intro: "Saving an order and publishing an event are two systems. If one succeeds and the other fails, they disagree. The outbox pattern makes them agree.",
  w: 1200, h: 470,
  frames: [{x: 300, y: 40, w: 420, h: 400, label: "One database transaction"}],
  nodes: {
    svc: {x: 140, y: 240, w: 190, t: "OrderService", s: "placeOrder()"},
    orders: {x: 510, y: 140, w: 200, t: "orders table", s: "INSERT order 813"},
    outbox: {x: 510, y: 340, w: 200, t: "outbox table", s: "INSERT event"},
    relay: {x: 880, y: 340, w: 200, t: "Relay / Debezium", s: "reads the outbox"},
    kafka: {x: 1070, y: 140, w: 170, t: "Kafka", s: "topic: orders"}
  },
  edges: [["svc","orders"],["svc","outbox"],["outbox","relay"],["relay","kafka"]],
  code: {
    bad: {f: "The dual-write bug", l: "java", c: `@Transactional
public void placeOrder(Order o) {
    orderRepo.save(o);
    kafka.send("orders", event(o));   // sent before commit...
}   // ...and if the commit fails, consumers saw an order that doesn't exist`},
    good: {f: "OrderService.java", l: "java", c: `@Transactional
public void placeOrder(Order o) {
    orderRepo.save(o);
    outboxRepo.save(new OutboxEvent("orders", o.getId(), toJson(event(o))));
}   // both rows commit together, or neither does`},
    table: {f: "outbox table", l: "sql", c: `CREATE TABLE outbox (
  id          UUID PRIMARY KEY,
  topic       TEXT NOT NULL,
  aggregate_id BIGINT NOT NULL,
  payload     JSONB NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT now()
);`},
    relay: {f: "Two ways to relay", l: "text", c: `Polling:  SELECT * FROM outbox ORDER BY created_at LIMIT 100
          -> publish -> DELETE (or mark sent)
CDC:      Debezium tails the database's write-ahead log
          -> publishes each new outbox row to Kafka`},
    dup: {f: "Consumers must be idempotent", l: "java", c: `if (processed.existsById(event.id())) return;   // seen it already
handle(event);
processed.save(new ProcessedEvent(event.id()));`}
  },
  steps: [
    {path: ["svc"], chip: "placeOrder()", code: "bad", hl: [2, 3, 4], k: "The problem",
     t: "Two writes, two systems", b: "Saving to PostgreSQL and sending to Kafka can't share one transaction. Send first and the commit may fail; commit first and the app may crash before sending. Either way the database and the event stream disagree.",
     key: "This is the dual-write problem.", set: {relay: {cls: "dim"}, kafka: {cls: "dim"}}},
    {path: ["svc", "orders"], chip: "INSERT order", code: "good", hl: [2], k: "Write the order",
     t: "Save the order as usual", b: "Inside the transaction, the order row is inserted."},
    {path: ["svc", "outbox"], chip: "INSERT event", code: "table", hl: [0, 4], k: "Write the event",
     t: "Save the event in the same transaction", b: "Instead of calling Kafka, the service inserts the event into an outbox table in the same database. Both rows commit atomically: there is never an order without its event, or an event without its order.",
     key: "Turn a distributed problem into a local transaction."},
    {path: ["outbox"], chip: "COMMIT", code: "good", hl: [0, 4], k: "Commit",
     t: "One commit covers both", b: "The transaction commits. The HTTP request can return now; publishing happens separately.", set: {orders: {cls: "good"}, outbox: {cls: "good"}}},
    {path: ["outbox", "relay"], chip: "new outbox row", code: "relay", hl: [0, 1, 2, 3, 4], k: "Relay",
     t: "A relay picks up new events", b: "A separate process reads new outbox rows, either by polling the table or with change data capture (Debezium reading the write-ahead log). CDC adds no query load and keeps commit order.",
     set: {relay: {cls: ""}}},
    {path: ["relay", "kafka"], chip: "OrderPlaced #813", code: "relay", hl: [1, 3, 4], k: "Publish",
     t: "The event is published to Kafka", b: "The relay publishes the event and then marks or deletes the outbox row. If it crashes between the two, it publishes again on restart.",
     set: {kafka: {cls: ""}}},
    {path: ["kafka"], chip: "at-least-once", code: "dup", hl: [0, 1, 2], k: "Duplicates",
     t: "So consumers must handle duplicates", b: "The outbox guarantees every committed event is published at least once, not exactly once. Consumers keep a record of processed event IDs and skip repeats.",
     key: "Outbox on the producer side, idempotency on the consumer side."}
  ]
});
