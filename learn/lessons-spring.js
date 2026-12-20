// Module 2, Spring Boot internals.

lesson({
  id: "spring-di", title: "Inversion of control and dependency injection",
  intro: "OrderService needs a repository and a payment client. Instead of creating them itself, it asks for them, and the Spring container supplies the right ones.",
  w: 1220, h: 470,
  frames: [{x: 330, y: 36, w: 870, h: 410, label: "ApplicationContext (the IoC container)"}],
  nodes: {
    old: {x: 150, y: 240, w: 230, t: "new inside the class", s: "tight coupling"},
    svc: {x: 520, y: 240, w: 210, t: "OrderService", s: "needs 2 beans"},
    repo: {x: 840, y: 120, w: 220, t: "OrderRepository", s: "JPA proxy"},
    pay1: {x: 840, y: 280, w: 220, t: "StripeClient", s: "PaymentClient"},
    pay2: {x: 840, y: 400, w: 220, t: "RazorpayClient", s: "PaymentClient"},
    test: {x: 520, y: 400, w: 210, t: "Unit test", s: "plain new + mocks"}
  },
  edges: [["svc","repo"],["svc","pay1"],["svc","pay2"],["svc","test"]],
  code: {
    old: {f: "Without IoC", l: "java", c: `class OrderService {
    private final OrderRepository repo = new JdbcOrderRepository(dataSource());
    private final PaymentClient payments = new StripeClient("sk_live_...");
    // The class decides HOW its dependencies are built:
    // hard to test, hard to swap, config baked in
}`},
    ctor: {f: "OrderService.java", l: "java", c: `@Service
public class OrderService {
    private final OrderRepository repo;
    private final PaymentClient payments;

    public OrderService(OrderRepository repo, PaymentClient payments) {
        this.repo = repo;          // @Autowired not needed:
        this.payments = payments;  // a single constructor is used automatically
    }
}`},
    two: {f: "Two candidates", l: "text", c: `UnsatisfiedDependencyException:
  No qualifying bean of type 'PaymentClient' available:
  expected single matching bean but found 2: stripeClient, razorpayClient`},
    pick: {f: "Choosing one", l: "java", c: `@Component @Primary          // the default choice
class StripeClient implements PaymentClient { }

public OrderService(OrderRepository repo,
                    @Qualifier("razorpayClient") PaymentClient payments) { }
// or inject List<PaymentClient> / Map<String, PaymentClient> to get all`},
    test: {f: "OrderServiceTest.java", l: "java", c: `OrderRepository repo = mock(OrderRepository.class);
PaymentClient payments = mock(PaymentClient.class);
OrderService svc = new OrderService(repo, payments);   // no Spring needed
// Constructor injection keeps the class a plain, testable object`},
    why: {f: "Why constructor injection", l: "text", c: `final fields: dependencies can't change or be null after creation
Required dependencies are obvious from the signature
Too many constructor parameters = the class does too much
Field injection (@Autowired on fields) hides all of this`}
  },
  steps: [
    {path: ["old"], chip: "new StripeClient(...)", code: "old", hl: [1, 2, 3, 4], k: "Without IoC",
     t: "Classes that build their own dependencies", b: "If OrderService creates its repository and payment client with new, it's tied to one implementation and one configuration. Testing it means hitting a real database and a real payment provider.",
     set: {old: {cls: "bad"}, pay2: {cls: "dim"}, test: {cls: "dim"}}},
    {path: ["old", "svc"], chip: "ask, don't build", code: "ctor", hl: [5, 6, 7], k: "Inversion",
     t: "Invert control: ask for dependencies", b: "OrderService now just declares what it needs in its constructor. Creating and wiring objects moves to the container. That reversal of who's in charge is inversion of control.",
     key: "Your class says what it needs; the container decides how to provide it.", set: {old: {cls: "dim"}}},
    {path: ["repo", "svc"], chip: "inject repo", back: true, code: "ctor", hl: [2, 6], k: "Resolve by type",
     t: "The container matches by type", b: "Spring finds exactly one bean of type OrderRepository, the proxy Spring Data generated, and passes it to the constructor.",
     set: {repo: {cls: "good"}}},
    {path: ["pay1", "svc"], chip: "2 PaymentClients?", back: true, code: "two", hl: [0, 1, 2], k: "Ambiguity",
     t: "Two beans of the same type: startup fails", b: "Add a second PaymentClient and Spring can't choose. It fails at startup with a clear message listing both candidates, which is far better than picking one silently.",
     set: {pay2: {cls: ""}, svc: {cls: "bad"}}},
    {path: ["pay2", "svc"], chip: "@Qualifier", back: true, code: "pick", hl: [0, 3, 4, 5], k: "Choose",
     t: "@Primary or @Qualifier resolves it", b: "Mark one implementation @Primary as the default, or name the one you want with @Qualifier. Injecting a List or Map of PaymentClient gets every implementation, handy for strategy patterns.",
     set: {svc: {cls: "good"}, pay2: {cls: "good"}}},
    {path: ["svc", "test"], chip: "new OrderService(mocks)", code: "test", hl: [0, 1, 2], k: "Testing",
     t: "Testing needs no container at all", b: "Because dependencies come through the constructor, a unit test just passes mocks. The test runs in milliseconds and doesn't start Spring.",
     key: "Prefer constructor injection: final fields, obvious dependencies, easy tests.", set: {test: {cls: "good"}}},
    {path: ["svc"], chip: "8 parameters?", code: "why", hl: [0, 1, 2, 3], k: "Design signal",
     t: "Constructor injection also reveals design problems", b: "A constructor with eight dependencies is hard to ignore, and that's the point: the class probably has too many responsibilities. Field injection hides the same problem."}
  ]
});

lesson({
  id: "spring-lifecycle", title: "Bean lifecycle: creation, injection, @PostConstruct, destruction",
  intro: "From constructor call to shutdown hook: the exact order in which Spring prepares a bean, wraps it, and later tears it down.",
  w: 1260, h: 470,
  nodes: {
    inst: {x: 110, y: 130, w: 180, t: "Instantiate", s: "constructor"},
    inject: {x: 330, y: 130, w: 180, t: "Inject", s: "setters, fields"},
    aware: {x: 550, y: 130, w: 180, t: "Aware callbacks", s: "bean name, context"},
    before: {x: 790, y: 130, w: 220, t: "Post-process before", s: "@PostConstruct runs"},
    init: {x: 1060, y: 130, w: 200, t: "Init methods", s: "afterPropertiesSet"},
    after: {x: 1060, y: 330, w: 200, t: "Post-process after", s: "proxies created"},
    ready: {x: 790, y: 330, w: 220, t: "Ready", s: "in use"},
    destroy: {x: 450, y: 330, w: 220, t: "Destroy", s: "@PreDestroy"}
  },
  edges: [["inst","inject"],["inject","aware"],["aware","before"],["before","init"],["init","after"],["after","ready"],["ready","destroy"]],
  code: {
    bean: {f: "PriceCache.java", l: "java", c: `@Component
public class PriceCache {
    private final PriceClient client;
    private Map<String, BigDecimal> prices;

    public PriceCache(PriceClient client) { this.client = client; }

    @PostConstruct
    void warmUp() { prices = client.fetchAll(); }   // dependencies are ready here

    @PreDestroy
    void flush() { client.close(); }                 // runs on context shutdown
}`},
    order: {f: "The full order", l: "text", c: `1. constructor (constructor injection happens here)
2. field and setter injection
3. BeanNameAware, ApplicationContextAware, ...
4. BeanPostProcessor.postProcessBeforeInitialization  <- @PostConstruct
5. InitializingBean.afterPropertiesSet(), then @Bean(initMethod)
6. BeanPostProcessor.postProcessAfterInitialization   <- AOP proxies
7. bean is ready
8. on shutdown: @PreDestroy, DisposableBean.destroy(), destroyMethod`},
    ctorTrap: {f: "Why not do it in the constructor?", l: "java", c: `public PriceCache(PriceClient client) {
    this.client = client;
    // OK with constructor injection, but field-injected dependencies
    // are still null here, and no proxy exists yet:
    // @Transactional calls from the constructor won't be transactional
}`},
    proxy: {f: "After initialisation", l: "text", c: `If PriceCache has @Cacheable, @Transactional or @Async methods,
postProcessAfterInitialization returns a PROXY wrapping it.
Other beans receive the proxy, not the original object.`},
    ready: {f: "Run code when everything is ready", l: "java", c: `@EventListener(ApplicationReadyEvent.class)
void onReady() { scheduler.start(); }
// @PostConstruct = this bean is ready
// ApplicationReadyEvent = the whole application is ready`},
    destroy: {f: "Shutdown", l: "text", c: `context.close() (or SIGTERM with graceful shutdown):
  singletons destroyed in reverse dependency order
  @PreDestroy -> DisposableBean.destroy() -> destroyMethod
  Prototype beans: Spring does NOT call their destroy callbacks`}
  },
  steps: [
    {path: ["inst"], chip: "new PriceCache(client)", code: "bean", hl: [5], k: "Instantiate",
     t: "Spring calls the constructor", b: "Spring creates the bean, resolving constructor arguments first. With constructor injection, dependencies arrive right here.",
     set: {ready: {cls: "dim"}, destroy: {cls: "dim"}}},
    {path: ["inst", "inject"], chip: "@Autowired fields", code: "ctorTrap", hl: [2, 3, 4, 5], k: "Inject",
     t: "Then field and setter injection", b: "Any remaining dependencies are injected into fields and setters. That's why work done in a constructor can't rely on field-injected dependencies, and why no proxy exists yet."},
    {path: ["inject", "aware", "before"], chip: "@PostConstruct", code: "bean", hl: [7, 8], k: "Initialise",
     t: "@PostConstruct runs once dependencies are set", b: "Aware callbacks hand the bean its name or the context if it asked. Then post-processors run, including the one that calls @PostConstruct methods. This is the right place to warm a cache or validate configuration.",
     key: "Use @PostConstruct for setup that needs injected dependencies."},
    {path: ["before", "init"], chip: "afterPropertiesSet", code: "order", hl: [4], k: "Init methods",
     t: "Other init hooks follow", b: "InitializingBean.afterPropertiesSet and a @Bean initMethod run next. You rarely need them; @PostConstruct covers most cases."},
    {path: ["init", "after"], chip: "wrap in proxy", code: "proxy", hl: [0, 1, 2], k: "Proxy",
     t: "The bean may be replaced by a proxy", b: "The after-initialisation step is where AOP proxies are created for @Transactional, @Cacheable or @Async. From now on other beans hold the proxy.",
     key: "What other beans receive may not be your object, but a proxy around it."},
    {path: ["after", "ready"], chip: "ApplicationReadyEvent", code: "ready", hl: [0, 1, 2, 3], k: "Ready",
     t: "The bean is ready, and so is the app", b: "Once every singleton is built, the application starts. For work that should start only when everything is ready, like schedulers or consumers, listen for ApplicationReadyEvent.",
     set: {ready: {cls: "good"}}},
    {path: ["ready", "destroy"], chip: "@PreDestroy", code: "destroy", hl: [0, 1, 2, 3], k: "Destroy",
     t: "On shutdown, cleanup runs in reverse", b: "When the context closes, singletons are destroyed in reverse dependency order: @PreDestroy, then DisposableBean, then destroyMethod. Spring doesn't manage the end of prototype beans, so it never calls their destroy hooks.",
     set: {destroy: {cls: "good"}, ready: {cls: ""}}}
  ]
});

lesson({
  id: "spring-scopes", title: "Bean scopes: singleton, prototype, request, session",
  intro: "How many instances of a bean exist, who shares them, and the classic bug where a prototype inside a singleton silently becomes a singleton too.",
  w: 1220, h: 470,
  nodes: {
    single: {x: 160, y: 130, w: 230, t: "Singleton", s: "1 per context"},
    proto: {x: 160, y: 340, w: 230, t: "Prototype", s: "new per injection"},
    t1: {x: 520, y: 90, w: 180, t: "Request A", s: "thread 1"},
    t2: {x: 520, y: 220, w: 180, t: "Request B", s: "thread 2"},
    holder: {x: 520, y: 380, w: 200, t: "ReportService", s: "singleton"},
    req: {x: 900, y: 130, w: 230, t: "Request scope", s: "1 per HTTP request"},
    proxy: {x: 900, y: 340, w: 230, t: "Scoped proxy", s: "finds the current one"}
  },
  edges: [["single","t1"],["single","t2"],["proto","holder"],["t1","req"],["t2","req"],["holder","proxy"]],
  code: {
    single: {f: "Singleton (the default)", l: "java", c: `@Service
public class PricingService { ... }
// One instance, shared by every thread and every request`},
    state: {f: "Shared state in a singleton", l: "java", c: `@Service
public class PricingService {
    private BigDecimal lastTotal;        // shared by ALL requests: a race
    BigDecimal total(Order o) { lastTotal = ...; return lastTotal; }
}
// Keep singletons stateless, or use thread-safe structures`},
    proto: {f: "Prototype", l: "java", c: `@Component @Scope("prototype")
public class ReportBuilder { private final List<Row> rows = new ArrayList<>(); }
// A new instance every time one is injected or requested`},
    trap: {f: "The prototype-in-singleton trap", l: "java", c: `@Service
public class ReportService {
    private final ReportBuilder builder;   // injected ONCE, when ReportService is created
    // every call reuses the same builder: rows pile up across requests
}`},
    fix: {f: "Get a fresh prototype each time", l: "java", c: `private final ObjectProvider<ReportBuilder> builders;

Report build() {
    ReportBuilder b = builders.getObject();   // new instance per call
    ...
}`},
    req: {f: "Request scope", l: "java", c: `@Component
@RequestScope   // = @Scope(value = "request", proxyMode = TARGET_CLASS)
public class RequestContext { String tenantId; String correlationId; }
// Injected into singletons as a proxy that looks up the current request's instance`}
  },
  steps: [
    {path: ["single", "t1"], chip: "same instance", code: "single", hl: [0, 1, 2], k: "Singleton",
     t: "Singleton: one shared instance", b: "By default every bean is a singleton within the application context. Request A and Request B, on different threads, use the very same PricingService object.",
     set: {proto: {cls: "dim"}, holder: {cls: "dim"}, req: {cls: "dim"}, proxy: {cls: "dim"}}},
    {path: ["single", "t2"], chip: "lastTotal = ?", code: "state", hl: [2, 3], k: "Shared state",
     t: "So singletons must be stateless", b: "A field that holds per-request data is shared by every concurrent request. Two threads overwrite each other's values. Keep singleton beans stateless, or use thread-safe structures for genuinely shared data.",
     key: "Singleton beans are shared across threads: no per-request fields.", set: {single: {cls: "bad"}}},
    {path: ["proto", "holder"], chip: "new ReportBuilder", code: "proto", hl: [0, 1, 2], k: "Prototype",
     t: "Prototype: a new instance each time", b: "A prototype bean is created fresh whenever it's injected or requested. Useful for stateful helpers like a builder that collects rows.",
     set: {single: {cls: ""}, proto: {cls: ""}, holder: {cls: ""}}},
    {path: ["holder"], chip: "injected once", code: "trap", hl: [2, 3], k: "The trap",
     t: "Injected into a singleton, it's created only once", b: "ReportService is a singleton, so it's built once and receives one ReportBuilder at that moment. Every later call reuses that same builder, and rows from different requests pile up together.",
     set: {holder: {cls: "bad", s: "one builder forever"}}},
    {path: ["holder", "proxy"], chip: "ObjectProvider", code: "fix", hl: [0, 3], k: "Fix",
     t: "Ask for a new instance when you need one", b: "Inject an ObjectProvider<ReportBuilder> instead and call getObject() each time. Every call gets a fresh builder. @Lookup methods or a scoped proxy do the same job.",
     key: "Scope mismatches need a provider or a proxy.", set: {holder: {cls: "good", s: "fresh builder per call"}, proxy: {cls: ""}}},
    {path: ["t1", "req"], chip: "tenantId = acme", code: "req", hl: [0, 1, 2, 3], k: "Request scope",
     t: "Request scope: one per HTTP request", b: "A @RequestScope bean lives for exactly one HTTP request. Request A and Request B each see their own instance, ideal for a tenant ID or correlation ID.",
     set: {req: {cls: ""}}},
    {path: ["t2", "req", "proxy"], chip: "current request", code: "req", hl: [1, 3], k: "Scoped proxy",
     t: "Singletons reach it through a proxy", b: "A singleton can still inject RequestContext: it gets a proxy, and each method call is routed to the instance belonging to the current request. Session scope works the same way, per user session.",
     set: {req: {cls: "good"}, proxy: {cls: "good"}}}
  ]
});

lesson({
  id: "spring-autoconfig", title: "Auto-configuration, starters and @Conditional",
  intro: "You add one dependency, spring-boot-starter-data-jpa, and a DataSource, a connection pool and Hibernate appear. Here's the machinery that decides that.",
  w: 1240, h: 470,
  nodes: {
    pom: {x: 120, y: 240, w: 210, t: "Starter dependency", s: "data-jpa"},
    cp: {x: 390, y: 120, w: 210, t: "Classpath", s: "Hibernate, HikariCP"},
    imports: {x: 390, y: 360, w: 230, t: "AutoConfiguration", s: ".imports file"},
    cond: {x: 690, y: 240, w: 220, t: "@Conditional checks", s: "class? bean? property?"},
    yes: {x: 1000, y: 120, w: 220, t: "DataSource bean", s: "HikariCP pool"},
    no: {x: 1000, y: 360, w: 220, t: "Skipped", s: "you defined your own"}
  },
  edges: [["pom","cp"],["pom","imports"],["cp","cond"],["imports","cond"],["cond","yes"],["cond","no"]],
  code: {
    pom: {f: "pom.xml", l: "xml", c: `<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-data-jpa</artifactId>
</dependency>
<!-- brings in: spring-data-jpa, hibernate-core, HikariCP, spring-jdbc -->`},
    imports: {f: "META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports", l: "text", c: `org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration
org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration
org.springframework.boot.autoconfigure.data.jpa.JpaRepositoriesAutoConfiguration
... (over a hundred candidates, each guarded by conditions)`},
    cond: {f: "A typical auto-configuration", l: "java", c: `@AutoConfiguration
@ConditionalOnClass({ DataSource.class, EmbeddedDatabaseType.class })
@EnableConfigurationProperties(DataSourceProperties.class)
public class DataSourceAutoConfiguration {
    @Bean
    @ConditionalOnMissingBean(DataSource.class)     // back off if you define one
    @ConditionalOnProperty(prefix = "spring.datasource", name = "url")
    DataSource dataSource(DataSourceProperties props) { ... }
}   // simplified`},
    own: {f: "Your bean wins", l: "java", c: `@Bean
DataSource dataSource() {
    return new HikariDataSource(customConfig());
}
// @ConditionalOnMissingBean sees it, and Boot's DataSource is skipped`},
    report: {f: "See every decision: debug=true", l: "text", c: `CONDITIONS EVALUATION REPORT
Positive matches:
   DataSourceAutoConfiguration matched:
      - @ConditionalOnClass found required classes 'javax.sql.DataSource' ...
Negative matches:
   MongoAutoConfiguration:
      Did not match: @ConditionalOnClass did not find required class ...`},
    exclude: {f: "Switching one off", l: "java", c: `@SpringBootApplication(exclude = DataSourceAutoConfiguration.class)
// or: spring.autoconfigure.exclude=...DataSourceAutoConfiguration`}
  },
  steps: [
    {path: ["pom"], chip: "starter-data-jpa", code: "pom", hl: [2, 4], k: "Starter",
     t: "A starter is a curated set of dependencies", b: "spring-boot-starter-data-jpa contains almost no code. It's a bundle of compatible libraries: Spring Data JPA, Hibernate, the HikariCP connection pool and JDBC support.",
     set: {no: {cls: "dim"}}},
    {path: ["pom", "cp"], chip: "jars on classpath", code: "pom", hl: [4], k: "Classpath",
     t: "Those libraries land on the classpath", b: "Now classes like javax.sql.DataSource and HikariDataSource are available at runtime. Auto-configuration uses the presence of classes as its first signal."},
    {path: ["pom", "imports"], chip: "candidates", code: "imports", hl: [0, 1, 2, 3], k: "Candidates",
     t: "Boot reads the list of candidates", b: "Every auto-configuration class is registered in an AutoConfiguration.imports file inside spring-boot-autoconfigure. Boot loads this list at startup: over a hundred candidates covering web, data, security and more."},
    {path: ["imports", "cond"], chip: "@ConditionalOnClass", code: "cond", hl: [1, 5, 6], k: "Conditions",
     t: "Conditions decide which ones apply", b: "Each candidate is guarded by conditions: is a class on the classpath, is a bean missing, is a property set? Only candidates whose conditions all pass contribute beans.",
     key: "Auto-configuration is just @Configuration classes with conditions."},
    {path: ["cond", "yes"], chip: "DataSource created", code: "cond", hl: [4, 5, 6, 7], k: "Match",
     t: "A DataSource bean appears", b: "The JDBC classes are present, no DataSource exists yet and spring.datasource.url is set, so Boot creates a HikariCP DataSource from your properties.",
     set: {yes: {cls: "good"}}},
    {path: ["cond", "no"], chip: "@ConditionalOnMissingBean", code: "own", hl: [0, 1, 2, 3, 4], k: "Back off",
     t: "If you define your own bean, Boot backs off", b: "Declare your own DataSource and @ConditionalOnMissingBean fails, so Boot's version is skipped. That's the core rule: auto-configuration only fills gaps you left.",
     key: "Your explicit configuration always wins.", set: {no: {cls: "good"}, yes: {cls: "dim"}}},
    {path: ["cond"], chip: "debug=true", code: "report", hl: [0, 1, 2, 3, 4, 5, 6], k: "Debug",
     t: "When in doubt, read the conditions report", b: "Start with debug=true, or open the Actuator conditions endpoint, to see every auto-configuration that matched or didn't, and why. To turn one off entirely, exclude it.",
     set: {yes: {cls: ""}, no: {cls: ""}}}
  ]
});

lesson({
  id: "spring-config", title: "Configuration: profiles, @ConfigurationProperties, environment variables",
  intro: "The same jar runs on a laptop, in staging and in production. Follow how payments.timeout gets its value in each place, and how it reaches your code safely typed.",
  w: 1240, h: 470,
  nodes: {
    yml: {x: 130, y: 100, w: 220, t: "application.yml", s: "defaults in the jar"},
    prof: {x: 130, y: 240, w: 220, t: "application-prod.yml", s: "profile: prod"},
    env: {x: 130, y: 380, w: 220, t: "Environment variable", s: "PAYMENTS_TIMEOUT"},
    envobj: {x: 520, y: 240, w: 230, t: "Environment", s: "ordered sources"},
    props: {x: 880, y: 240, w: 240, t: "@ConfigurationProperties", s: "PaymentsProperties"},
    bean: {x: 880, y: 400, w: 220, t: "PaymentClient", s: "uses the values"}
  },
  edges: [["yml","envobj"],["prof","envobj"],["env","envobj"],["envobj","props"],["props","bean"]],
  code: {
    yml: {f: "application.yml", l: "yaml", c: `payments:
  base-url: https://sandbox.pay.example.com
  timeout: 5s
  retries: 2`},
    prof: {f: "application-prod.yml", l: "yaml", c: `payments:
  base-url: https://api.pay.example.com
  timeout: 2s
# active when spring.profiles.active=prod`},
    env: {f: "Kubernetes deployment", l: "yaml", c: `env:
  - name: SPRING_PROFILES_ACTIVE
    value: prod
  - name: PAYMENTS_TIMEOUT          # relaxed binding: payments.timeout
    value: 1500ms
  - name: PAYMENTS_API_KEY
    valueFrom: { secretKeyRef: { name: payments, key: api-key } }`},
    order: {f: "Who wins (highest first, simplified)", l: "text", c: `1. Command-line arguments        --payments.timeout=1s
2. OS environment variables      PAYMENTS_TIMEOUT=1500ms
3. application-{profile}.yml     timeout: 2s
4. application.yml               timeout: 5s
Files outside the jar beat files inside it`},
    props: {f: "PaymentsProperties.java", l: "java", c: `@ConfigurationProperties(prefix = "payments")
@Validated
public record PaymentsProperties(
        @NotNull URI baseUrl,
        @NotNull Duration timeout,      // "1500ms", "2s" parsed for you
        @Min(0) int retries,
        String apiKey) { }

@EnableConfigurationProperties(PaymentsProperties.class)  // on a @Configuration`},
    use: {f: "PaymentClient.java", l: "java", c: `public PaymentClient(PaymentsProperties props, RestClient.Builder http) {
    this.http = http.baseUrl(props.baseUrl().toString()).build();
    this.timeout = props.timeout();   // a Duration, already validated
}
// vs @Value("\${payments.timeout}") strings scattered across classes`}
  },
  steps: [
    {path: ["yml", "envobj"], chip: "timeout: 5s", code: "yml", hl: [0, 2], k: "Defaults",
     t: "Defaults live in application.yml", b: "Sensible defaults for local development ship inside the jar: the sandbox URL, a 5-second timeout and 2 retries."},
    {path: ["prof", "envobj"], chip: "timeout: 2s", code: "prof", hl: [0, 1, 2, 3], k: "Profile",
     t: "A profile overrides some values", b: "With the prod profile active, application-prod.yml is layered on top. It overrides the URL and timeout; retries keeps its default.",
     set: {envobj: {s: "timeout = 2s"}}},
    {path: ["env", "envobj"], chip: "PAYMENTS_TIMEOUT", code: "env", hl: [3, 4, 5, 6, 7], k: "Environment",
     t: "Environment variables override files", b: "In Kubernetes, PAYMENTS_TIMEOUT=1500ms overrides both files. Relaxed binding maps the upper-case, underscore name to payments.timeout. Secrets like the API key come from a Kubernetes Secret, never from a file in Git.",
     key: "Same jar everywhere; only the environment changes.", set: {envobj: {s: "timeout = 1500ms"}}},
    {path: ["envobj"], chip: "precedence", code: "order", hl: [0, 1, 2, 3, 4], k: "Precedence",
     t: "A fixed order decides who wins", b: "Spring merges all sources in a defined order: command-line arguments, then environment variables, then profile files, then defaults. When a value isn't what you expect, a higher source is usually overriding it.",
     set: {envobj: {cls: "good"}}},
    {path: ["envobj", "props"], chip: "Duration 1.5 s", code: "props", hl: [0, 1, 2, 3, 4, 5, 6], k: "Typed binding",
     t: "@ConfigurationProperties binds and validates", b: "A record annotated with @ConfigurationProperties receives the payments.* values, converted to proper types: a URI, a Duration, an int. @Validated makes startup fail on a missing or invalid value instead of failing at the first payment.",
     key: "Typed, validated configuration beats scattered @Value strings.", set: {props: {cls: "good"}}},
    {path: ["props", "bean"], chip: "props.timeout()", code: "use", hl: [0, 1, 2], k: "Use",
     t: "Beans receive one tidy object", b: "PaymentClient takes PaymentsProperties in its constructor. All payment settings live in one documented, testable place.",
     set: {bean: {cls: "good"}}}
  ]
});

lesson({
  id: "spring-validation", title: "Validation with Bean Validation",
  intro: "A client posts an order with an empty email and a negative quantity. Watch Bean Validation reject it before your controller method runs.",
  w: 1220, h: 470,
  nodes: {
    client: {x: 110, y: 240, w: 170, t: "Client", s: "POST /orders"},
    conv: {x: 360, y: 240, w: 200, t: "Jackson", s: "JSON → DTO"},
    val: {x: 630, y: 240, w: 210, t: "Validator", s: "Hibernate Validator"},
    ctrl: {x: 920, y: 120, w: 210, t: "OrderController", s: "only valid input"},
    err: {x: 920, y: 380, w: 210, t: "400 Bad Request", s: "field errors"}
  },
  edges: [["client","conv"],["conv","val"],["val","ctrl"],["val","err"]],
  code: {
    req: {f: "POST /orders", l: "json", c: `{
  "email": "",
  "quantity": -2,
  "sku": "BRK-PAD-01"
}`},
    dto: {f: "CreateOrderRequest.java", l: "java", c: `public record CreateOrderRequest(
        @NotBlank @Email String email,
        @Positive @Max(100) int quantity,
        @Pattern(regexp = "[A-Z]{3}-[A-Z]{3}-\\\\d{2}") String sku) { }`},
    ctrl: {f: "OrderController.java", l: "java", c: `@PostMapping("/orders")
public OrderDto create(@Valid @RequestBody CreateOrderRequest req) {
    return orders.create(req);   // never runs with invalid input
}`},
    resp: {f: "Response", l: "json", c: `HTTP/1.1 400 Bad Request
{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "errors": [
    {"field": "email", "message": "must not be blank"},
    {"field": "quantity", "message": "must be greater than 0"}
  ]
}`},
    custom: {f: "A custom constraint", l: "java", c: `@Constraint(validatedBy = KnownSkuValidator.class)
@Target(FIELD) @Retention(RUNTIME)
public @interface KnownSku { String message() default "unknown SKU"; ... }

class KnownSkuValidator implements ConstraintValidator<KnownSku, String> {
    public boolean isValid(String sku, ConstraintValidatorContext c) {
        return catalog.exists(sku);
    }
}`},
    layers: {f: "Where each check belongs", l: "text", c: `Request DTO   shape and format: required, size, pattern  (Bean Validation)
Service       business rules: stock available, customer active
Database      last line of defence: NOT NULL, UNIQUE, FK constraints
Path/query params: @Positive @PathVariable long id  (Spring 6.1+ validates
                   these and throws HandlerMethodValidationException)`}
  },
  steps: [
    {path: ["client", "conv"], chip: "{email: \"\", qty: -2}", code: "req", hl: [1, 2], k: "Request",
     t: "Bad input arrives", b: "The JSON is well formed, so Jackson happily turns it into a CreateOrderRequest. But the email is empty and the quantity is negative.",
     set: {ctrl: {cls: "dim"}, err: {cls: "dim"}}},
    {path: ["conv", "val"], chip: "@Valid", code: "dto", hl: [1, 2, 3], k: "Constraints",
     t: "Constraints are declared on the DTO", b: "Annotations like @NotBlank, @Email, @Positive and @Pattern describe what valid input looks like, right next to the fields. Because the controller parameter has @Valid, Spring runs the validator before calling the method.",
     key: "Declare the rules on the data; let the framework enforce them."},
    {path: ["val"], chip: "2 violations", code: "ctrl", hl: [1, 2], k: "Validate",
     t: "Every field is checked", b: "Hibernate Validator, the reference implementation, checks all constraints and collects every violation, not just the first: email is blank, quantity isn't positive.",
     set: {val: {cls: "bad"}}},
    {path: ["val", "err", "client"], chip: "400 + field errors", back: true, code: "resp", hl: [0, 4, 5, 6, 7], k: "Reject",
     t: "The request is rejected with details", b: "Spring throws MethodArgumentNotValidException, which becomes a 400 response. Mapping it in a @RestControllerAdvice gives clients a ProblemDetail listing each invalid field, so a form can highlight both at once.",
     set: {err: {cls: "good"}}},
    {path: ["client", "conv", "val", "ctrl"], chip: "valid order", code: "ctrl", hl: [1, 2], k: "Valid",
     t: "Valid input reaches the controller", b: "With a real email and a quantity of 2, validation passes and the controller runs. Its code can trust the input's shape without repeating checks.",
     set: {val: {cls: "good"}, ctrl: {cls: "good"}, err: {cls: "dim"}}},
    {path: ["val"], chip: "@KnownSku", code: "custom", hl: [0, 3, 5, 6, 7], k: "Custom",
     t: "Write your own constraints", b: "When a built-in annotation doesn't fit, a custom constraint pairs an annotation with a ConstraintValidator. It can even use injected beans, like a catalogue lookup."},
    {path: ["ctrl"], chip: "layers", code: "layers", hl: [0, 1, 2, 3, 4], k: "Layers",
     t: "Validation happens at several layers", b: "Bean Validation checks shape and format at the edge. Business rules belong in the service, and database constraints are the final safety net. Path and query parameters can be validated too.",
     key: "Validate at the boundary, enforce rules in the service, constrain in the database."}
  ]
});

lesson({
  id: "spring-errors", title: "Exception handling with @RestControllerAdvice and ProblemDetail",
  intro: "A service throws OrderNotFoundException. Follow it out of the controller, through Spring's exception resolvers, to a consistent JSON error.",
  w: 1240, h: 470,
  nodes: {
    svc: {x: 120, y: 240, w: 200, t: "OrderService", s: "throws"},
    ctrl: {x: 370, y: 240, w: 200, t: "OrderController", s: "no try/catch"},
    ds: {x: 630, y: 240, w: 210, t: "DispatcherServlet", s: "catches it"},
    res: {x: 630, y: 400, w: 240, t: "Exception resolvers", s: "tried in order"},
    adv: {x: 950, y: 400, w: 240, t: "@RestControllerAdvice", s: "@ExceptionHandler"},
    client: {x: 1100, y: 120, w: 180, t: "Client", s: "404 + JSON"}
  },
  edges: [["svc","ctrl"],["ctrl","ds"],["ds","res"],["res","adv"],["ds","client"],["adv","client"]],
  code: {
    ex: {f: "OrderService.java", l: "java", c: `public Order get(long id) {
    return repo.findById(id)
        .orElseThrow(() -> new OrderNotFoundException(id));
}`},
    chain: {f: "HandlerExceptionResolver chain", l: "text", c: `1. ExceptionHandlerExceptionResolver    @ExceptionHandler methods
                                         (in the controller, then advices)
2. ResponseStatusExceptionResolver      @ResponseStatus on the exception
3. DefaultHandlerExceptionResolver      Spring's own exceptions -> 4xx`},
    adv: {f: "ApiErrors.java", l: "java", c: `@RestControllerAdvice
public class ApiErrors extends ResponseEntityExceptionHandler {

    @ExceptionHandler(OrderNotFoundException.class)
    ProblemDetail notFound(OrderNotFoundException e) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.NOT_FOUND, "Order " + e.id() + " does not exist");
        pd.setType(URI.create("https://api.example.com/errors/order-not-found"));
        return pd;
    }
}`},
    body: {f: "Response (RFC 9457 problem details)", l: "json", c: `HTTP/1.1 404 Not Found
Content-Type: application/problem+json

{
  "type": "https://api.example.com/errors/order-not-found",
  "title": "Not Found",
  "status": 404,
  "detail": "Order 42 does not exist",
  "instance": "/api/orders/42"
}`},
    fallback: {f: "A catch-all, carefully", l: "java", c: `@ExceptionHandler(Exception.class)
ProblemDetail unexpected(Exception e) {
    log.error("Unhandled error", e);    // full stack trace in the logs
    return ProblemDetail.forStatus(HttpStatus.INTERNAL_SERVER_ERROR);
    // never put e.getMessage() or a stack trace in the response
}`},
    filter: {f: "What advice can't catch", l: "text", c: `Exceptions thrown in servlet filters (including Spring Security)
happen BEFORE the DispatcherServlet, so @RestControllerAdvice never sees them.
Security errors go through AuthenticationEntryPoint / AccessDeniedHandler.`}
  },
  steps: [
    {path: ["svc"], chip: "OrderNotFoundException", code: "ex", hl: [1, 2], k: "Throw",
     t: "The service throws a domain exception", b: "Order 42 doesn't exist, so the service throws OrderNotFoundException. It says what went wrong in business terms and knows nothing about HTTP.",
     set: {svc: {cls: "bad"}, res: {cls: "dim"}, adv: {cls: "dim"}}},
    {path: ["svc", "ctrl", "ds"], chip: "propagates", code: "ex", hl: [2], k: "Propagate",
     t: "It passes straight through the controller", b: "The controller has no try/catch. The exception leaves the handler method and is caught by the DispatcherServlet, which owns error handling for every controller.",
     key: "Controllers stay clean; errors are handled in one place."},
    {path: ["ds", "res"], chip: "resolve()", code: "chain", hl: [0, 1, 2, 3], k: "Resolvers",
     t: "Exception resolvers are tried in order", b: "The DispatcherServlet asks a chain of HandlerExceptionResolvers to deal with it. The first one looks for a matching @ExceptionHandler method.",
     set: {res: {cls: ""}}},
    {path: ["res", "adv"], chip: "@ExceptionHandler", code: "adv", hl: [0, 3, 4, 5, 6, 7], k: "Advice",
     t: "The advice maps it to a response", b: "A @RestControllerAdvice applies to all controllers. Its handler for OrderNotFoundException builds a ProblemDetail: a 404 with a human-readable detail and a stable error type URI clients can rely on.",
     set: {adv: {cls: "good"}}},
    {path: ["adv", "client"], chip: "404 problem+json", back: true, code: "body", hl: [0, 1, 4, 5, 6, 7, 8], k: "Response",
     t: "Clients get a standard error format", b: "ProblemDetail follows RFC 9457, a standard JSON shape for HTTP API errors. Every error from the API now looks the same, so clients can handle them consistently.",
     key: "One error format for the whole API.", set: {client: {cls: "good"}}},
    {path: ["ds", "res", "adv"], chip: "Exception.class", code: "fallback", hl: [0, 2, 3, 4], k: "Catch-all",
     t: "A safe catch-all for the unexpected", b: "A final handler for Exception logs the full stack trace and returns a plain 500. Never put exception messages or stack traces in the response: they can leak internals.",
     set: {svc: {cls: ""}}},
    {path: ["ctrl"], chip: "filters?", code: "filter", hl: [0, 1, 2], k: "Limits",
     t: "Errors from filters bypass the advice", b: "Exceptions in servlet filters, including Spring Security's, happen before the DispatcherServlet, so the advice never sees them. Security errors are shaped with an AuthenticationEntryPoint and an AccessDeniedHandler instead."}
  ]
});

lesson({
  id: "spring-actuator", title: "Spring Boot Actuator: health, metrics, info",
  intro: "Actuator adds production endpoints to your app: is it healthy, is it ready for traffic, how is it performing? Here's who calls them and what they return.",
  w: 1240, h: 470,
  frames: [{x: 330, y: 36, w: 560, h: 410, label: "Your Spring Boot app"}],
  nodes: {
    k8s: {x: 140, y: 120, w: 210, t: "Kubernetes", s: "probes"},
    prom: {x: 140, y: 360, w: 210, t: "Prometheus", s: "scrapes every 15 s"},
    health: {x: 480, y: 120, w: 230, t: "/actuator/health", s: "liveness, readiness"},
    checks: {x: 760, y: 120, w: 200, t: "Health indicators", s: "db, disk, kafka"},
    metrics: {x: 480, y: 360, w: 240, t: "/actuator/prometheus", s: "Micrometer"},
    graf: {x: 1100, y: 360, w: 200, t: "Grafana", s: "dashboards, alerts"}
  },
  edges: [["k8s","health"],["health","checks"],["prom","metrics"],["prom","graf"]],
  code: {
    dep: {f: "Setup", l: "yaml", c: `# dependencies: spring-boot-starter-actuator, micrometer-registry-prometheus
management:
  endpoints:
    web:
      exposure:
        include: health, info, prometheus   # only health is exposed by default
  endpoint:
    health:
      probes:
        enabled: true      # /health/liveness and /health/readiness`},
    probes: {f: "deployment.yaml", l: "yaml", c: `livenessProbe:
  httpGet: { path: /actuator/health/liveness, port: 8080 }
readinessProbe:
  httpGet: { path: /actuator/health/readiness, port: 8080 }
# liveness fails  -> Kubernetes restarts the container
# readiness fails -> Kubernetes stops sending it traffic`},
    health: {f: "GET /actuator/health (details shown)", l: "json", c: `{
  "status": "UP",
  "components": {
    "db":        { "status": "UP", "details": { "database": "PostgreSQL" } },
    "diskSpace": { "status": "UP" },
    "kafka":     { "status": "UP" }
  }
}`},
    custom: {f: "A custom health indicator", l: "java", c: `@Component
class PaymentProviderHealth implements HealthIndicator {
    public Health health() {
        return client.ping() ? Health.up().build()
                             : Health.down().withDetail("provider", "unreachable").build();
    }
}`},
    metrics: {f: "GET /actuator/prometheus (excerpt)", l: "text", c: `http_server_requests_seconds_count{method="GET",uri="/api/orders/{id}",status="200"} 18233
http_server_requests_seconds_sum{method="GET",uri="/api/orders/{id}",status="200"} 402.7
hikaricp_connections_active{pool="HikariPool-1"} 7
jvm_memory_used_bytes{area="heap",id="G1 Old Gen"} 3.1e8`},
    secure: {f: "Securing it", l: "yaml", c: `management:
  server:
    port: 8081        # internal port, not exposed through the ingress
  endpoint:
    health:
      show-details: when-authorized
# Endpoints like /env and /heapdump reveal secrets: never expose them publicly`}
  },
  steps: [
    {path: ["health"], chip: "starter-actuator", code: "dep", hl: [0, 2, 3, 4, 5, 6, 7, 8, 9], k: "Setup",
     t: "Add Actuator and choose what to expose", b: "One dependency adds a set of management endpoints. Over HTTP only /health is exposed by default; you opt in to others such as info and prometheus.",
     set: {checks: {cls: "dim"}, graf: {cls: "dim"}}},
    {path: ["k8s", "health"], chip: "liveness / readiness", code: "probes", hl: [0, 1, 2, 3, 4, 5], k: "Probes",
     t: "Kubernetes asks two different questions", b: "Liveness asks \"is this process stuck?\": if it fails, the container is restarted. Readiness asks \"can it take traffic right now?\": if it fails, the pod is taken out of the load balancer but left running.",
     key: "Liveness restarts; readiness only stops traffic."},
    {path: ["health", "checks"], chip: "db? disk? kafka?", code: "health", hl: [1, 2, 3, 4, 5], k: "Indicators",
     t: "Health aggregates indicators", b: "Boot adds health indicators for what it auto-configured: database, disk space, Kafka, Redis. The overall status is DOWN if any included indicator is down.",
     set: {checks: {cls: "good"}}},
    {path: ["checks"], chip: "custom", code: "custom", hl: [0, 1, 2, 3, 4], k: "Custom",
     t: "Add your own checks, carefully", b: "A custom HealthIndicator can report on a payment provider. But don't add external dependencies to liveness: if the provider goes down, Kubernetes would restart every pod for no benefit.",
     set: {checks: {cls: "bad", s: "provider down"}}},
    {path: ["prom", "metrics"], chip: "scrape", code: "metrics", hl: [0, 1, 2, 3], k: "Metrics",
     t: "Metrics for Prometheus", b: "Micrometer records request counts and timings per endpoint, connection pool usage, JVM memory, GC and more. Prometheus scrapes the /actuator/prometheus endpoint on a schedule.",
     set: {checks: {cls: "good", s: "db, disk, kafka"}, metrics: {cls: "good"}}},
    {path: ["prom", "graf"], chip: "p99, error rate", code: "metrics", hl: [0, 1, 2], k: "Dashboards",
     t: "Dashboards and alerts are built on top", b: "Grafana turns those series into latency percentiles, error rates and pool saturation charts, and alert rules page someone when they cross a threshold.",
     set: {graf: {cls: "good"}}},
    {path: ["health"], chip: "port 8081", code: "secure", hl: [1, 2, 4, 5, 6], k: "Security",
     t: "Keep management endpoints private", b: "Run Actuator on a separate internal port and hide health details from anonymous callers. Endpoints such as env and heapdump can expose secrets and must never be public.",
     key: "Actuator is for your platform, not for the internet."}
  ]
});

lesson({
  id: "spring-aop", title: "Proxies and AOP: how @Transactional, @Cacheable and @Async work",
  intro: "You annotate a method and it suddenly runs in a transaction. No magic: Spring hands other beans a proxy that runs extra code around your method.",
  w: 1240, h: 470,
  nodes: {
    caller: {x: 120, y: 240, w: 200, t: "OrderController", s: "calls the service"},
    proxy: {x: 420, y: 240, w: 210, t: "Proxy", s: "OrderService$$Spring…"},
    tx: {x: 720, y: 110, w: 230, t: "TransactionInterceptor", s: "begin / commit"},
    cache: {x: 720, y: 240, w: 230, t: "CacheInterceptor", s: "check cache first"},
    asyncI: {x: 720, y: 370, w: 230, t: "AsyncInterceptor", s: "hand to executor"},
    target: {x: 1060, y: 240, w: 210, t: "OrderService", s: "your real object"}
  },
  edges: [["caller","proxy"],["proxy","tx"],["proxy","cache"],["proxy","asyncI"],["tx","target"],["cache","target"],["asyncI","target"]],
  code: {
    svc: {f: "OrderService.java", l: "java", c: `@Service
public class OrderService {
    @Transactional
    public void place(Order o) { repo.save(o); stock.reserve(o); }

    @Cacheable("orders")
    public OrderDto get(long id) { ... }

    @Async
    public void sendConfirmation(Order o) { ... }
}`},
    proxy: {f: "What other beans receive", l: "text", c: `orderService.getClass()
  -> OrderService$$SpringCGLIB$$0   (a generated subclass)
Spring Boot uses CGLIB class proxies by default.
JDK dynamic proxies are used only for interfaces when configured.`},
    tx: {f: "TransactionInterceptor (conceptually)", l: "java", c: `Object invoke(MethodInvocation call) {
    TransactionStatus tx = txManager.getTransaction(definition);  // begin
    try {
        Object result = call.proceed();      // your method
        txManager.commit(tx);
        return result;
    } catch (RuntimeException e) {
        txManager.rollback(tx);
        throw e;
    }
}`},
    cache: {f: "CacheInterceptor (conceptually)", l: "java", c: `Object cached = cache.get(key);
if (cached != null) return cached;    // your method never runs
Object result = call.proceed();
cache.put(key, result);
return result;`},
    async: {f: "@Async", l: "java", c: `@EnableAsync   // on a @Configuration class
// The proxy submits the call to a TaskExecutor and returns at once.
// Return void or CompletableFuture<T>; exceptions on void methods go
// to an AsyncUncaughtExceptionHandler, not to the caller.`},
    limits: {f: "When the proxy can't help", l: "text", c: `private methods           not intercepted
final methods/classes     CGLIB can't override them
calls via this.method()   bypass the proxy (self-invocation)
objects you create with new  aren't Spring beans, so no proxy`}
  },
  steps: [
    {path: ["caller", "proxy"], chip: "orderService.place()", code: "proxy", hl: [0, 1, 2, 3], k: "A proxy",
     t: "The controller holds a proxy, not your class", b: "Because OrderService has annotated methods, Spring created a subclass at startup and injected that instead. Every call from other beans goes through it first.",
     key: "Spring adds behaviour by wrapping beans, not by changing your code.", set: {cache: {cls: "dim"}, asyncI: {cls: "dim"}}},
    {path: ["proxy", "tx"], chip: "begin", code: "tx", hl: [1, 2], k: "@Transactional",
     t: "@Transactional: begin before the call", b: "For place(), the proxy's transaction interceptor gets a connection and starts a transaction, then calls through to your method.",
     set: {tx: {cls: "good"}}},
    {path: ["tx", "target", "tx"], chip: "commit / rollback", code: "tx", hl: [3, 4, 5, 6, 7, 8], k: "Commit",
     t: "Commit on success, roll back on failure", b: "If your method returns normally, the interceptor commits. If it throws a runtime exception, it rolls back and rethrows. Your method contains none of this code.",
     set: {target: {cls: "good"}}},
    {path: ["caller", "proxy", "cache"], chip: "get(42): hit", code: "cache", hl: [0, 1], k: "@Cacheable",
     t: "@Cacheable: maybe don't call at all", b: "For get(), the cache interceptor looks up the key first. On a hit it returns the cached value and your method never runs. On a miss it calls through and stores the result.",
     set: {cache: {cls: "good"}, tx: {cls: ""}, target: {cls: ""}}},
    {path: ["caller", "proxy", "asyncI"], chip: "returns immediately", code: "async", hl: [0, 1, 2, 3, 4], k: "@Async",
     t: "@Async: run it on another thread", b: "For sendConfirmation(), the async interceptor hands the call to a TaskExecutor and returns immediately. The caller isn't blocked; exceptions from void async methods won't reach it.",
     set: {asyncI: {cls: "good"}, cache: {cls: ""}}},
    {path: ["asyncI", "target"], chip: "executor thread", code: "svc", hl: [8, 9], k: "Run",
     t: "Your method runs later, elsewhere", b: "A worker thread eventually calls the real method. Note: it runs outside the caller's transaction and thread-local context."},
    {path: ["proxy"], chip: "this.place()?", code: "limits", hl: [0, 1, 2, 3], k: "Limits",
     t: "The proxy only sees calls that go through it", b: "Private and final methods can't be intercepted, objects created with new have no proxy, and calls from inside the same class use this, skipping the proxy entirely. That last one is the most common Spring surprise.",
     key: "No call through the proxy, no annotation behaviour.", set: {proxy: {cls: "bad"}, asyncI: {cls: ""}}}
  ]
});

lesson({
  id: "spring-selfcall", title: "The self-invocation trap with @Transactional",
  intro: "importAll() calls this.importOne() for each row, and importOne() is marked @Transactional(REQUIRES_NEW). Yet one bad row rolls back the whole batch. Here's why.",
  w: 1240, h: 470,
  frames: [{x: 560, y: 36, w: 680, h: 220, label: "Inside the real ImportService object"}],
  nodes: {
    caller: {x: 130, y: 240, w: 200, t: "ImportJob", s: "importAll(rows)"},
    proxy: {x: 400, y: 240, w: 200, t: "Proxy", s: "transactions here"},
    all: {x: 720, y: 140, w: 220, t: "importAll()", s: "one transaction"},
    one: {x: 1040, y: 140, w: 220, t: "importOne()", s: "REQUIRES_NEW?"},
    fix: {x: 880, y: 360, w: 260, t: "RowImporter bean", s: "its own proxy"}
  },
  edges: [["caller","proxy"],["proxy","all"],["all","one"],["proxy","fix"],["all","fix"]],
  code: {
    bug: {f: "ImportService.java (broken)", l: "java", c: `@Service
public class ImportService {
    @Transactional
    public void importAll(List<Row> rows) {
        for (Row r : rows) {
            try { importOne(r); }                 // = this.importOne(r)
            catch (BadRowException e) { log.warn("skipped", e); }
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void importOne(Row r) { ... }          // annotation ignored here
}`},
    why: {f: "Why", l: "text", c: `ImportJob -> proxy.importAll()   intercepted: transaction starts
importAll -> this.importOne()    plain Java call on the real object:
                                 the proxy is never involved,
                                 so REQUIRES_NEW does nothing`},
    effect: {f: "The effect", l: "text", c: `All rows share importAll's single transaction.
A failure inside importOne can mark that transaction rollback-only,
so the final commit fails with UnexpectedRollbackException
and every row, good or bad, is lost.`},
    fix: {f: "Fix: move it to another bean", l: "java", c: `@Service
class RowImporter {
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void importOne(Row r) { ... }
}

@Service
class ImportService {
    private final RowImporter rows;              // injected proxy
    public void importAll(List<Row> list) {
        for (Row r : list) {
            try { rows.importOne(r); }           // goes through the proxy
            catch (BadRowException e) { log.warn("skipped", e); }
        }
    }
}`},
    alt: {f: "Other options", l: "java", c: `// Programmatic transactions: explicit and visible
transactionTemplate.setPropagationBehavior(PROPAGATION_REQUIRES_NEW);
transactionTemplate.executeWithoutResult(status -> importOne(r));
// Also possible: inject the bean into itself with @Lazy,
// or AspectJ weaving (no proxy at all). Prefer a separate bean.`}
  },
  steps: [
    {path: ["caller", "proxy", "all"], chip: "importAll(rows)", code: "bug", hl: [2, 3], k: "Outer call",
     t: "The outer call goes through the proxy", b: "ImportJob calls importAll on the injected proxy, so a transaction starts as expected.",
     set: {fix: {cls: "dim"}}},
    {path: ["all", "one"], chip: "this.importOne(r)", code: "bug", hl: [5, 10, 11], k: "Inner call",
     t: "The inner call doesn't", b: "Inside importAll, calling importOne(r) means this.importOne(r): a direct method call on the real object. The proxy, which holds all the transaction logic, isn't in the path, so REQUIRES_NEW is silently ignored.",
     key: "Annotations only work when the call passes through the proxy.", set: {one: {cls: "bad", s: "no new transaction"}}},
    {path: ["one", "all"], chip: "BadRowException", back: true, code: "why", hl: [0, 1, 2, 3], k: "Why",
     t: "Every row shares one transaction", b: "All rows are written inside importAll's single transaction. You catch the exception for the bad row, but the transaction may already be marked rollback-only."},
    {path: ["all", "proxy", "caller"], chip: "UnexpectedRollbackException", back: true, code: "effect", hl: [0, 1, 2, 3], k: "Rollback",
     t: "The whole batch is lost", b: "When importAll finishes, the proxy tries to commit and fails, rolling back every row, including all the good ones. The code reads as if each row had its own transaction; it never did.",
     set: {all: {cls: "bad", s: "rolled back"}, caller: {cls: "bad"}}},
    {path: ["caller", "proxy", "all", "fix"], chip: "rows.importOne(r)", code: "fix", hl: [0, 1, 2, 3, 8, 11], k: "Fix",
     t: "Move the method to another bean", b: "Put importOne in its own RowImporter bean and inject it. Now each call goes through RowImporter's proxy, so every row really runs in its own new transaction, and a bad row rolls back only itself.",
     key: "The clean fix: separate beans for separate transaction boundaries.",
     set: {fix: {cls: "good", s: "1 transaction per row"}, one: {cls: "dim"}, all: {cls: "", s: "loops over rows"}, caller: {cls: ""}}},
    {path: ["fix"], chip: "TransactionTemplate", code: "alt", hl: [0, 1, 2, 3, 4], k: "Alternatives",
     t: "Or make the transaction explicit", b: "TransactionTemplate runs a block in a transaction programmatically, with no proxy involved. Self-injection with @Lazy and AspectJ weaving also work, but a separate bean is the clearest design."}
  ]
});

lesson({
  id: "spring-circular", title: "Circular dependencies and how to break them",
  intro: "OrderService needs PaymentService, and PaymentService needs OrderService. Spring can't build either one first. Here's what happens and how to redesign it.",
  w: 1220, h: 470,
  nodes: {
    order: {x: 300, y: 150, w: 230, t: "OrderService", s: "needs PaymentService"},
    pay: {x: 900, y: 150, w: 230, t: "PaymentService", s: "needs OrderService"},
    ctx: {x: 600, y: 360, w: 240, t: "Container", s: "creating beans"},
    ledger: {x: 600, y: 150, w: 210, t: "OrderLedger", s: "the shared part"}
  },
  edges: [["order","ctx"],["pay","ctx"],["order","ledger"],["pay","ledger"]],
  code: {
    cyc: {f: "The cycle", l: "java", c: `@Service class OrderService {
    OrderService(PaymentService payments) { ... }   // needs B
}
@Service class PaymentService {
    PaymentService(OrderService orders) { ... }     // needs A
}`},
    err: {f: "Startup failure", l: "text", c: `The dependencies of some of the beans in the application context form a cycle:
┌─────┐
|  orderService defined in file [OrderService.class]
↑     ↓
|  paymentService defined in file [PaymentService.class]
└─────┘
Action: Relying upon circular references is discouraged and they are
prohibited by default.`},
    boot: {f: "Since Spring Boot 2.6", l: "text", c: `spring.main.allow-circular-references=false   (the default)
Even field or setter injection cycles now fail at startup.
Turning it back on hides a design problem; don't.`},
    extract: {f: "Fix 1: extract the shared logic", l: "java", c: `@Service class OrderLedger { void markPaid(long orderId) { ... } }

@Service class OrderService   { OrderService(PaymentService p, OrderLedger l) { } }
@Service class PaymentService { PaymentService(OrderLedger ledger) { } }
// Both depend on OrderLedger; nothing depends back`},
    events: {f: "Fix 2: publish an event instead of calling back", l: "java", c: `// PaymentService
events.publishEvent(new PaymentCompleted(orderId));

// OrderService
@EventListener
void on(PaymentCompleted e) { markPaid(e.orderId()); }
// PaymentService no longer knows OrderService exists`},
    lazy: {f: "Last resort", l: "java", c: `PaymentService(@Lazy OrderService orders) { ... }
// Injects a proxy that resolves later: it starts, but the cycle remains`}
  },
  steps: [
    {path: ["order", "pay"], chip: "needs", code: "cyc", hl: [0, 1, 3, 4], k: "The cycle",
     t: "Two beans that need each other", b: "OrderService asks for PaymentService in its constructor, and PaymentService asks for OrderService. With constructor injection, neither can be created first.",
     set: {ledger: {cls: "dim"}}},
    {path: ["order", "ctx", "pay"], chip: "create A → needs B", code: "err", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Fails",
     t: "Spring detects the cycle and refuses to start", b: "To build OrderService the container starts building PaymentService, which needs OrderService, which is still under construction. Spring stops and prints the cycle.",
     set: {ctx: {cls: "bad", s: "BeanCurrentlyInCreation"}, order: {cls: "bad"}, pay: {cls: "bad"}}},
    {path: ["ctx"], chip: "prohibited by default", code: "boot", hl: [0, 1, 2], k: "Boot's stance",
     t: "Boot treats cycles as a design error", b: "Since Spring Boot 2.6, circular references fail even with field injection. You could switch that off, but the cycle usually means two classes are tangled: responsibilities are split in the wrong place.",
     key: "A dependency cycle is a design smell, not a configuration problem."},
    {path: ["order", "ledger"], chip: "extract", code: "extract", hl: [0, 2, 3, 4], k: "Extract",
     t: "Fix 1: extract what both need", b: "Usually PaymentService only needs a small part of OrderService, like marking an order paid. Move that into its own OrderLedger bean. Both services depend on it, and the cycle is gone.",
     set: {ledger: {cls: "good"}, ctx: {cls: "good", s: "starts fine"}, order: {cls: ""}, pay: {cls: ""}}},
    {path: ["pay", "ctx", "order"], chip: "PaymentCompleted", code: "events", hl: [1, 4, 5, 6], k: "Events",
     t: "Fix 2: notify instead of calling back", b: "PaymentService publishes a PaymentCompleted event and OrderService listens for it. The dependency now points one way only, and payments don't need to know orders exist.",
     set: {ledger: {cls: "dim"}}},
    {path: ["pay"], chip: "@Lazy", code: "lazy", hl: [0, 1], k: "Last resort",
     t: "@Lazy makes it start, but doesn't fix it", b: "Marking one side @Lazy injects a proxy that resolves the bean on first use. The app starts, but the tangled design remains. Use it only as a temporary step while refactoring."}
  ]
});

lesson({
  id: "spring-starter", title: "Writing your own starter and auto-configuration",
  intro: "Five services all copy the same audit-logging setup. Package it once as acme-audit-spring-boot-starter, and each service gets it by adding one dependency.",
  w: 1240, h: 470,
  nodes: {
    copy: {x: 130, y: 100, w: 220, t: "Copy-pasted config", s: "in 5 services"},
    auto: {x: 430, y: 240, w: 240, t: "audit-autoconfigure", s: "@AutoConfiguration"},
    props: {x: 430, y: 400, w: 240, t: "AuditProperties", s: "acme.audit.*"},
    starter: {x: 760, y: 240, w: 260, t: "acme-audit-…-starter", s: "pom only"},
    app: {x: 1080, y: 240, w: 210, t: "Order service", s: "adds 1 dependency"},
    test: {x: 760, y: 400, w: 260, t: "ApplicationContextRunner", s: "tests conditions"}
  },
  edges: [["copy","auto"],["auto","props"],["auto","starter"],["starter","app"],["auto","test"]],
  code: {
    auto: {f: "AuditAutoConfiguration.java", l: "java", c: `@AutoConfiguration
@ConditionalOnClass(AuditClient.class)
@ConditionalOnProperty(prefix = "acme.audit", name = "enabled", matchIfMissing = true)
@EnableConfigurationProperties(AuditProperties.class)
public class AuditAutoConfiguration {
    @Bean
    @ConditionalOnMissingBean
    AuditClient auditClient(AuditProperties props) {
        return new AuditClient(props.endpoint(), props.batchSize());
    }
}`},
    props: {f: "AuditProperties.java", l: "java", c: `@ConfigurationProperties("acme.audit")
public record AuditProperties(
        boolean enabled,
        URI endpoint,
        @DefaultValue("100") int batchSize) { }`},
    reg: {f: "src/main/resources/META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports", l: "text", c: `com.acme.audit.autoconfigure.AuditAutoConfiguration`},
    pom: {f: "Modules", l: "text", c: `acme-audit-spring-boot-autoconfigure   the code above
acme-audit-spring-boot-starter         just a pom: autoconfigure + audit-client
Naming: spring-boot-starter-* is reserved for Spring's own starters;
yours go as <name>-spring-boot-starter`},
    use: {f: "In each service", l: "yaml", c: `<!-- pom.xml -->
<artifactId>acme-audit-spring-boot-starter</artifactId>

# application.yml
acme:
  audit:
    endpoint: https://audit.internal.acme.com`},
    test: {f: "AuditAutoConfigurationTest.java", l: "java", c: `new ApplicationContextRunner()
    .withConfiguration(AutoConfigurations.of(AuditAutoConfiguration.class))
    .withPropertyValues("acme.audit.endpoint=http://localhost")
    .run(ctx -> assertThat(ctx).hasSingleBean(AuditClient.class));

// and: .withPropertyValues("acme.audit.enabled=false")
//      .run(ctx -> assertThat(ctx).doesNotHaveBean(AuditClient.class));`}
  },
  steps: [
    {path: ["copy"], chip: "5 copies", code: "pom", hl: [0, 1], k: "The problem",
     t: "The same setup, copied five times", b: "Every service has its own copy of the audit client configuration, and they've drifted apart. A fix has to be made five times.",
     set: {copy: {cls: "bad"}, test: {cls: "dim"}}},
    {path: ["copy", "auto"], chip: "@AutoConfiguration", code: "auto", hl: [0, 1, 2, 3, 6, 7, 8], k: "Auto-config",
     t: "Write it once as an auto-configuration", b: "The setup becomes an @AutoConfiguration class with conditions: only when the audit client library is present, only when not disabled, and only if the service hasn't defined its own AuditClient.",
     key: "Always back off with @ConditionalOnMissingBean so users can override.", set: {copy: {cls: "dim"}, auto: {cls: "good"}}},
    {path: ["auto", "props"], chip: "acme.audit.*", code: "props", hl: [0, 1, 2, 3, 4], k: "Properties",
     t: "Expose typed settings", b: "AuditProperties defines the knobs services can turn, with defaults. Adding the spring-boot-configuration-processor gives IDEs auto-completion for them."},
    {path: ["auto"], chip: "register", code: "reg", hl: [0], k: "Register",
     t: "Register it so Boot can find it", b: "Boot discovers auto-configurations from the AutoConfiguration.imports file inside the jar. One line with the class name is enough."},
    {path: ["auto", "starter"], chip: "pom", code: "pom", hl: [0, 1, 2, 3], k: "Starter",
     t: "Wrap it in a starter", b: "The starter is a small pom that pulls in the auto-configure module and the audit client library. Follow the naming convention: your-name-spring-boot-starter.",
     set: {starter: {cls: "good"}}},
    {path: ["starter", "app"], chip: "1 dependency", code: "use", hl: [1, 4, 5, 6, 7], k: "Use",
     t: "Each service adds one dependency", b: "A service adds the starter and sets the endpoint. The AuditClient bean appears, configured consistently, and upgrades happen by bumping one version.",
     set: {app: {cls: "good"}}},
    {path: ["auto", "test"], chip: "hasSingleBean", code: "test", hl: [0, 1, 2, 3, 5, 6], k: "Test",
     t: "Test the conditions directly", b: "ApplicationContextRunner starts tiny contexts in milliseconds to check each condition: the bean exists with the property set, and disappears when disabled or when the user provides their own.",
     key: "A starter is a public API: test its conditions like one.", set: {test: {cls: "good"}}}
  ]
});

lesson({
  id: "spring-webflux", title: "WebFlux and reactive streams vs MVC with virtual threads",
  intro: "Two ways to handle thousands of concurrent slow requests: a few event-loop threads that never block, or one cheap virtual thread per request that blocks freely.",
  w: 1240, h: 470,
  frames: [{x: 30, y: 36, w: 580, h: 410, label: "WebFlux on Netty"}, {x: 640, y: 36, w: 580, h: 410, label: "Spring MVC on virtual threads"}],
  nodes: {
    loop: {x: 200, y: 160, w: 220, t: "Event loop", s: "about 1 per core"},
    mono: {x: 470, y: 160, w: 200, t: "Mono / Flux", s: "callbacks later"},
    block: {x: 320, y: 360, w: 240, t: "Blocking call", s: "JDBC, Thread.sleep"},
    vt: {x: 820, y: 160, w: 220, t: "Virtual thread", s: "1 per request"},
    db: {x: 1080, y: 160, w: 200, t: "JDBC query", s: "blocks: fine"},
    carrier: {x: 930, y: 360, w: 240, t: "Carrier threads", s: "freed while waiting"}
  },
  edges: [["loop","mono"],["loop","block"],["vt","db"],["vt","carrier"]],
  code: {
    flux: {f: "OrderHandler.java (WebFlux)", l: "java", c: `@GetMapping("/orders/{id}")
Mono<OrderDto> get(@PathVariable long id) {
    return orders.findById(id)                 // R2DBC: non-blocking
        .flatMap(o -> pricing.quote(o)          // WebClient: non-blocking
            .map(q -> OrderDto.of(o, q)));
}   // returns immediately; the result arrives on the event loop later`},
    bad: {f: "The cardinal sin", l: "java", c: `Mono.fromCallable(() -> jdbcTemplate.queryForObject(...))   // blocks
// on an event-loop thread: that core stops serving EVERY other request.
// If you must block: .subscribeOn(Schedulers.boundedElastic())
// BlockHound can detect blocking calls in tests`},
    bp: {f: "Backpressure", l: "java", c: `Flux<Event> events = kafkaReceiver.receive();
events.limitRate(100)          // ask upstream for 100 at a time
      .flatMap(this::handle, 8)   // at most 8 in flight
// The consumer controls the pace; nothing floods memory`},
    mvc: {f: "OrderController.java (MVC + virtual threads)", l: "java", c: `// application.yml: spring.threads.virtual.enabled: true  (Boot 3.2+)
@GetMapping("/orders/{id}")
OrderDto get(@PathVariable long id) {
    Order o = orders.findById(id).orElseThrow();   // JDBC: blocks, cheaply
    Quote q = pricing.quote(o);                    // RestClient: blocks, cheaply
    return OrderDto.of(o, q);
}`},
    choose: {f: "Choosing", l: "text", c: `MVC + virtual threads   most CRUD and business services; plain code,
                        normal stack traces, JDBC and JPA still work
WebFlux                 streaming (SSE, WebSockets), gateways, huge numbers
                        of long-lived connections, end-to-end reactive stack
Both                    still limited by the database: pool your connections`}
  },
  steps: [
    {path: ["loop"], chip: "few threads", code: "flux", hl: [0, 1, 2, 3, 4, 5, 6], k: "Event loop",
     t: "WebFlux: a few threads that never wait", b: "WebFlux runs on Netty with roughly one event-loop thread per CPU core. A handler doesn't return the data: it returns a Mono or Flux describing how to produce it, and the thread moves on to other requests.",
     set: {block: {cls: "dim"}, carrier: {cls: "dim"}}},
    {path: ["loop", "mono"], chip: "Mono<OrderDto>", code: "flux", hl: [2, 3, 4, 6], k: "Non-blocking",
     t: "Results arrive as callbacks", b: "R2DBC and WebClient are non-blocking: they register a callback and return. When the database answers, the event loop continues the chain. One thread juggles thousands of requests.",
     key: "Reactive code never waits; it reacts when data arrives."},
    {path: ["loop", "block"], chip: "JDBC on event loop", code: "bad", hl: [0, 1, 2, 3, 4], k: "Blocking",
     t: "One blocking call stalls everyone", b: "Call blocking JDBC from a reactive chain and that event-loop thread stops. With only a few of them, all other requests on that core freeze. Every library in the path must be non-blocking.",
     set: {block: {cls: "bad"}, loop: {cls: "bad", s: "stuck"}}},
    {path: ["mono"], chip: "limitRate(100)", code: "bp", hl: [0, 1, 2, 3], k: "Backpressure",
     t: "Backpressure is the reactive superpower", b: "Reactive streams let a consumer tell its producer how much it can handle. For streaming data, this prevents a fast source from overwhelming a slow consumer.",
     set: {block: {cls: "dim"}, loop: {cls: ""}}},
    {path: ["vt", "db"], chip: "findById() blocks", code: "mvc", hl: [0, 3, 4, 5], k: "Virtual threads",
     t: "MVC with virtual threads: block freely", b: "With virtual threads enabled, each request gets its own cheap thread and can call JDBC and RestClient in plain, blocking style. Stack traces, debuggers and JPA all work as usual.",
     set: {vt: {cls: "good"}, db: {cls: "good"}}},
    {path: ["db", "carrier"], chip: "unmounted", back: true, code: "mvc", hl: [3, 4], k: "Cheap waiting",
     t: "Blocking costs almost nothing now", b: "While a virtual thread waits for the database, it unmounts and its carrier serves other requests. You get much of WebFlux's scalability with ordinary code.",
     set: {carrier: {cls: "good"}}},
    {path: ["loop", "vt"], chip: "which one?", code: "choose", hl: [0, 1, 2, 3, 4], k: "Choose",
     t: "Pick by workload, not fashion", b: "For most request-response services, MVC on virtual threads is simpler and fast enough. WebFlux shines for streaming, gateways and very many long-lived connections. Either way, the database connection pool is still the real limit.",
     key: "Simple blocking code is a feature: switch to reactive only for a reason."}
  ]
});

lesson({
  id: "spring-startup-perf", title: "Startup time and memory: lazy init, native images, CDS",
  intro: "A service takes 9 seconds to start, which slows deploys and autoscaling. Measure where the time goes, then compare the options for cutting it. Timings here are illustrative.",
  w: 1240, h: 510,
  nodes: {
    base: {x: 130, y: 240, w: 220, t: "Plain JVM start", s: "≈ 9 s (example)"},
    measure: {x: 430, y: 240, w: 220, t: "Measure", s: "startup steps"},
    lazy: {x: 760, y: 80, w: 230, t: "Lazy initialisation", s: "defer bean creation"},
    cds: {x: 760, y: 200, w: 230, t: "CDS / AOT cache", s: "reuse class data"},
    crac: {x: 760, y: 320, w: 230, t: "CRaC", s: "restore a snapshot"},
    native: {x: 760, y: 440, w: 230, t: "Native image", s: "GraalVM AOT"},
    pick: {x: 1090, y: 240, w: 200, t: "Trade-offs", s: "pick per service"}
  },
  edges: [["base","measure"],["measure","lazy"],["measure","cds"],["measure","crac"],["measure","native"],["lazy","pick"],["cds","pick"],["crac","pick"],["native","pick"]],
  code: {
    measure: {f: "Find the slow beans", l: "java", c: `SpringApplication app = new SpringApplication(Application.class);
app.setApplicationStartup(new BufferingApplicationStartup(2048));
app.run(args);
// GET /actuator/startup lists each step with its duration:
// e.g. which @PostConstruct or auto-configuration took longest`},
    lazy: {f: "Lazy initialisation", l: "yaml", c: `spring:
  main:
    lazy-initialization: true
# Beans are created on first use instead of at startup.
# Faster start, but the first request is slower and
# wiring errors show up later instead of at boot.`},
    cds: {f: "Class Data Sharing (Spring Boot 3.3+)", l: "bash", c: `java -Djarmode=tools -jar app.jar extract --destination app
java -XX:ArchiveClassesAtExit=app.jsa -Dspring.context.exit=onRefresh -jar app/app.jar
java -XX:SharedArchiveFile=app.jsa -jar app/app.jar   # later starts reuse parsed classes
# Same JVM, same code: often a noticeably faster start`},
    crac: {f: "CRaC: Coordinated Restore at Checkpoint", l: "text", c: `Start and warm the app, then checkpoint the whole process to disk.
Later, restore from that snapshot in a fraction of the time, already warm.
Needs a CRaC-enabled JDK; Spring Framework 6.1+ supports it.
Secrets and open connections must be refreshed on restore.`},
    native: {f: "GraalVM native image", l: "bash", c: `./mvnw -Pnative native:compile
./target/app      # starts in well under a second, uses less memory
# Costs: build takes minutes, no JIT (lower peak throughput for some loads),
# reflection and proxies must be known at build time (Boot's AOT handles most)`},
    pick: {f: "Rough guide", l: "text", c: `Lazy init     dev loops, rarely-used beans        risk: late failures
CDS           any service, low effort             gain: moderate
CRaC          long warm-up, fast scale-out        effort: lifecycle hooks
Native image  serverless, CLIs, scale to zero     effort: build + library support`}
  },
  steps: [
    {path: ["base"], chip: "9 s", code: "measure", hl: [0, 2], k: "The problem",
     t: "Slow startup costs more than patience", b: "Every rolling deploy, autoscaling event and crash restart waits for startup. A service that starts slowly scales out slowly exactly when traffic spikes.",
     set: {lazy: {cls: "dim"}, cds: {cls: "dim"}, crac: {cls: "dim"}, native: {cls: "dim"}, pick: {cls: "dim"}}},
    {path: ["base", "measure"], chip: "/actuator/startup", code: "measure", hl: [1, 3, 4], k: "Measure",
     t: "Measure before optimising", b: "BufferingApplicationStartup records every startup step. The Actuator startup endpoint then shows which beans and auto-configurations are slow. Often one eager cache warm-up or remote call dominates.",
     key: "Fix the slowest bean before reaching for exotic tools.", set: {measure: {cls: "good"}}},
    {path: ["measure", "lazy"], chip: "lazy", code: "lazy", hl: [0, 1, 2, 3, 4, 5], k: "Lazy init",
     t: "Lazy initialisation defers the work", b: "Beans are created when first needed rather than at boot. Startup drops, but the first request pays the cost, and configuration errors surface later. Great for local development; use with care in production.",
     set: {lazy: {cls: ""}}},
    {path: ["measure", "cds"], chip: "app.jsa", code: "cds", hl: [0, 1, 2, 3], k: "CDS",
     t: "CDS reuses class loading work", b: "Class Data Sharing records parsed classes from a training run into an archive that later starts reuse. It needs no code changes, which makes it the cheapest win for most services.",
     set: {cds: {cls: "good"}}},
    {path: ["measure", "crac"], chip: "checkpoint", code: "crac", hl: [0, 1, 2, 3], k: "CRaC",
     t: "CRaC restores an already-warm JVM", b: "Coordinated Restore at Checkpoint snapshots a started, warmed-up process and restores it later, skipping startup and warm-up. It needs a supporting JDK and care with connections and secrets.",
     set: {crac: {cls: ""}}},
    {path: ["measure", "native"], chip: "native:compile", code: "native", hl: [0, 1, 2, 3], k: "Native image",
     t: "Native images start almost instantly", b: "GraalVM compiles the app ahead of time into a standalone executable with very fast startup and low memory. In exchange, builds are slow, there's no JIT, and every reflective use must be known at build time.",
     set: {native: {cls: ""}}},
    {path: ["lazy", "pick"], chip: "trade-offs", code: "pick", hl: [0, 1, 2, 3], k: "Choose",
     t: "Each option buys speed with something else", b: "CDS is low effort with a solid gain. Native images suit serverless and scale-to-zero. CRaC suits apps with long warm-up. Measure your own numbers before and after.",
     set: {pick: {cls: "good"}}}
  ]
});

lesson({
  id: "spring-shutdown", title: "Graceful shutdown in Kubernetes",
  intro: "A rolling deploy terminates an old pod while it's still serving requests. Done badly, users get errors. Done well, in-flight requests finish and nobody notices.",
  w: 1260, h: 470,
  nodes: {
    k8s: {x: 120, y: 240, w: 190, t: "Kubernetes", s: "delete pod"},
    lb: {x: 400, y: 110, w: 220, t: "Endpoints / LB", s: "routing traffic"},
    prestop: {x: 400, y: 370, w: 220, t: "preStop hook", s: "sleep 10"},
    app: {x: 720, y: 240, w: 230, t: "Spring Boot", s: "SIGTERM received"},
    inflight: {x: 1050, y: 110, w: 230, t: "In-flight requests", s: "3 still running"},
    close: {x: 1050, y: 370, w: 230, t: "Context closes", s: "@PreDestroy, pools"}
  },
  edges: [["k8s","lb"],["k8s","prestop"],["prestop","app"],["app","inflight"],["app","close"]],
  code: {
    race: {f: "What Kubernetes does, in parallel", l: "text", c: `Pod marked Terminating:
  a) remove the pod from Service endpoints  (load balancers update... eventually)
  b) run the preStop hook, then send SIGTERM to the container
Without care, SIGTERM can arrive before the LB stops sending traffic`},
    pre: {f: "deployment.yaml", l: "yaml", c: `spec:
  terminationGracePeriodSeconds: 45
  containers:
    - lifecycle:
        preStop:
          exec: { command: ["sh", "-c", "sleep 10"] }
# Gives load balancers time to stop routing to this pod`},
    boot: {f: "application.yml", l: "yaml", c: `server:
  shutdown: graceful      # the default since Spring Boot 3.4
spring:
  lifecycle:
    timeout-per-shutdown-phase: 30s`},
    drain: {f: "On SIGTERM", l: "text", c: `1. Readiness state -> REFUSING_TRAFFIC
2. Web server stops accepting new requests
3. In-flight requests get up to 30 s to finish
4. Then the application context closes`},
    close: {f: "Then the context closes", l: "text", c: `@KafkaListener containers stop and commit offsets
@Scheduled tasks stop being triggered
@PreDestroy methods run, HikariCP pool closes
JVM exits with code 0`},
    budget: {f: "The time budget", l: "text", c: `preStop sleep (10 s) + graceful drain (up to 30 s) < terminationGracePeriod (45 s)
If the total runs over, Kubernetes sends SIGKILL:
requests are cut off, offsets uncommitted, connections dropped`}
  },
  steps: [
    {path: ["k8s"], chip: "rolling update", code: "race", hl: [0, 1, 2, 3], k: "Terminate",
     t: "Kubernetes decides to stop a pod", b: "During a rolling deploy the old pod is marked Terminating. Two things start at once: the pod is removed from the service's endpoints, and the container is told to stop.",
     set: {inflight: {cls: "dim"}, close: {cls: "dim"}}},
    {path: ["k8s", "lb"], chip: "remove endpoint", code: "race", hl: [1, 3], k: "The race",
     t: "Load balancers update with a delay", b: "Ingress controllers and kube-proxy learn about the removal a few seconds later. Until then, they keep sending new requests to a pod that may already be shutting down.",
     key: "Endpoint removal and SIGTERM race each other.", set: {lb: {cls: "bad", s: "still routing here"}}},
    {path: ["k8s", "prestop"], chip: "sleep 10", code: "pre", hl: [1, 4, 5, 6], k: "preStop",
     t: "A preStop pause lets the network catch up", b: "A short preStop sleep delays SIGTERM so load balancers have time to stop routing to this pod. Meanwhile the app keeps serving normally.",
     set: {lb: {cls: "good", s: "routing stopped"}, prestop: {cls: "good"}}},
    {path: ["prestop", "app"], chip: "SIGTERM", code: "boot", hl: [0, 1, 3, 4], k: "SIGTERM",
     t: "Spring Boot begins a graceful shutdown", b: "With graceful shutdown on, Boot flips readiness to refusing traffic and the web server stops accepting new requests, but doesn't kill the ones already running.",
     set: {app: {cls: ""}}},
    {path: ["app", "inflight"], chip: "finish 3 requests", code: "drain", hl: [0, 1, 2, 3], k: "Drain",
     t: "In-flight requests are allowed to finish", b: "Requests already in progress get up to the shutdown phase timeout, 30 seconds here, to complete. Users of those requests get normal responses.",
     key: "Graceful = stop taking new work, finish current work.", set: {inflight: {cls: "good", s: "all completed"}}},
    {path: ["app", "close"], chip: "close context", code: "close", hl: [0, 1, 2, 3], k: "Close",
     t: "Then everything closes in order", b: "Kafka listeners stop and commit their offsets, scheduled jobs stop, @PreDestroy methods run, and the connection pool closes. The JVM exits cleanly.",
     set: {close: {cls: "good"}}},
    {path: ["k8s"], chip: "10 + 30 < 45", code: "budget", hl: [0, 1, 2], k: "Budget",
     t: "Make the timeouts add up", b: "preStop plus the drain timeout must fit inside terminationGracePeriodSeconds. Otherwise Kubernetes sends SIGKILL and cuts everything off mid-flight, which is exactly what this was meant to prevent."}
  ]
});
