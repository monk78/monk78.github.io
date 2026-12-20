// Module 9, low-level design and design patterns.

lesson({
  id: "lld-solid", title: "SOLID principles with before-and-after code",
  intro: "One InvoiceService that does everything, refactored principle by principle. Each step shows the smell, the fix, and what it buys you.",
  w: 1240, h: 460,
  nodes: {
    god: {x: 150, y: 230, w: 230, t: "InvoiceService", s: "does everything"},
    s: {x: 560, y: 70, w: 220, t: "S: single resp.", s: "one reason to change"},
    o: {x: 560, y: 160, w: 220, t: "O: open/closed", s: "extend, don't edit"},
    l: {x: 560, y: 250, w: 220, t: "L: Liskov", s: "subtypes keep promises"},
    i: {x: 560, y: 340, w: 220, t: "I: interface seg.", s: "small interfaces"},
    d: {x: 560, y: 430, w: 220, t: "D: dependency inv.", s: "depend on abstractions"},
    clean: {x: 1010, y: 230, w: 230, t: "Clean design", s: "small, testable parts"}
  },
  edges: [["god","s"],["god","o"],["god","l"],["god","i"],["god","d"],["s","clean"],["d","clean"]],
  code: {
    before: {f: "Before", l: "java", c: `class InvoiceService {
    Invoice create(Job job) {
        double total = ...;                          // pricing rules
        if (job.depot().equals("DEL")) total *= 1.18; // tax rules, hard-coded
        String pdf = renderPdf(total);               // rendering
        new SmtpClient("smtp.acme.com").send(pdf);   // email, concrete class
        jdbc.update("INSERT INTO invoices ...");      // persistence
        return ...;
    }
}`},
    srp: {f: "S: Single responsibility", l: "java", c: `class InvoiceCalculator { Money total(Job job) { ... } }
class InvoiceRenderer   { byte[] pdf(Invoice i) { ... } }
class InvoiceRepository { void save(Invoice i) { ... } }
// Each class has one reason to change: pricing, layout, or storage`},
    ocp: {f: "O: Open/closed", l: "java", c: `interface TaxRule { Money apply(Money amount, Job job); }
class GstRule implements TaxRule { ... }
class ExportZeroRatedRule implements TaxRule { ... }
// New tax regime = new class; InvoiceCalculator isn't edited`},
    lsp: {f: "L: Liskov substitution", l: "java", c: `interface InvoiceStore { void save(Invoice i); }
class ReadOnlyArchiveStore implements InvoiceStore {
    public void save(Invoice i) { throw new UnsupportedOperationException(); } // violates LSP
}
// A subtype must honour the contract callers rely on. Split the interface instead.`},
    isp: {f: "I: Interface segregation", l: "java", c: `// Before: interface Notifier { email(); sms(); push(); fax(); }
interface EmailSender { void email(Address a, Message m); }
interface SmsSender   { void sms(Phone p, String text); }
// Clients depend only on what they use`},
    dip: {f: "D: Dependency inversion", l: "java", c: `class InvoiceService {
    private final InvoiceCalculator calc;
    private final EmailSender email;     // abstraction, injected
    private final InvoiceRepository repo;
    InvoiceService(InvoiceCalculator c, EmailSender e, InvoiceRepository r) { ... }
}
// Tests inject fakes; swapping SMTP for an API doesn't touch this class`},
    balance: {f: "Use with judgement", l: "text", c: `SOLID is a set of smells to notice, not rules to maximise.
Three tiny interfaces for one implementation is over-engineering.
Refactor when change actually hurts.`}
  },
  steps: [
    {path: ["god"], chip: "5 jobs in 1 class", code: "before", hl: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], k: "Before",
     t: "One class doing everything", b: "Pricing, tax, rendering, email and persistence all live in one method. Every change risks breaking something unrelated, and testing needs a real SMTP server and database.",
     set: {s: {cls: "dim"}, o: {cls: "dim"}, l: {cls: "dim"}, i: {cls: "dim"}, d: {cls: "dim"}, clean: {cls: "dim"}, god: {cls: "bad"}}},
    {path: ["god", "s"], chip: "split by reason", code: "srp", hl: [0, 1, 2, 3], k: "S",
     t: "Single responsibility: one reason to change", b: "Split by who asks for changes: finance changes pricing, design changes the PDF, the platform team changes storage. Each gets its own class.",
     set: {s: {cls: "good"}}},
    {path: ["god", "o"], chip: "new TaxRule", code: "ocp", hl: [0, 1, 2, 3], k: "O",
     t: "Open/closed: add behaviour without editing", b: "Tax rules become implementations of an interface. A new regime is a new class; existing, tested code stays untouched.",
     set: {o: {cls: "good"}}},
    {path: ["god", "l"], chip: "throws on save()", code: "lsp", hl: [0, 1, 2, 3, 4], k: "L",
     t: "Liskov: subtypes must keep the contract", b: "A store whose save() throws surprises every caller that trusted the interface. If something can't honour a contract, it shouldn't implement it.",
     set: {l: {cls: "bad"}}},
    {path: ["god", "i"], chip: "smaller interfaces", code: "isp", hl: [0, 1, 2, 3], k: "I",
     t: "Interface segregation: no fat interfaces", b: "Split a do-everything Notifier into focused interfaces so classes don't depend on methods they never call.",
     set: {l: {cls: "good"}, i: {cls: "good"}}},
    {path: ["god", "d", "clean"], chip: "inject abstractions", code: "dip", hl: [0, 1, 2, 3, 4, 5, 6], k: "D",
     t: "Dependency inversion: depend on abstractions", b: "InvoiceService receives its collaborators as interfaces. Tests pass fakes, and swapping the email provider changes one class.",
     key: "SOLID makes change cheap by keeping each piece small and replaceable.", set: {d: {cls: "good"}, god: {cls: "good", s: "coordinates only"}, clean: {cls: "good"}}},
    {path: ["clean"], chip: "judgement", code: "balance", hl: [0, 1, 2], k: "Balance",
     t: "Apply when change hurts", b: "SOLID principles are smells to notice, not goals to maximise. Add abstractions when there's a real reason to vary or test something."}
  ]
});

lesson({
  id: "lld-composition", title: "Composition over inheritance",
  intro: "A notification class hierarchy explodes into EmailUrgentRetryingNotifier. Replacing inheritance with small composable parts fixes the combinatorial mess.",
  w: 1240, h: 460,
  nodes: {
    base: {x: 220, y: 80, w: 200, t: "Notifier", s: "base class"},
    e: {x: 100, y: 220, w: 170, t: "EmailNotifier", s: "extends"},
    sm: {x: 340, y: 220, w: 170, t: "SmsNotifier", s: "extends"},
    combo: {x: 220, y: 370, w: 280, t: "EmailUrgentRetrying…", s: "2 × 2 × 2 = 8 classes"},
    channel: {x: 760, y: 120, w: 220, t: "Channel", s: "email, sms, push"},
    policy: {x: 760, y: 340, w: 220, t: "Policies", s: "retry, urgency"},
    notifier: {x: 1080, y: 230, w: 220, t: "Notifier", s: "has-a channel + policies"}
  },
  edges: [["base","e"],["base","sm"],["e","combo"],["channel","notifier"],["policy","notifier"]],
  code: {
    inherit: {f: "Inheritance", l: "java", c: `class Notifier { void send(Message m) { ... } }
class EmailNotifier extends Notifier { ... }
class SmsNotifier extends Notifier { ... }
class RetryingEmailNotifier extends EmailNotifier { ... }
class UrgentRetryingEmailNotifier extends RetryingEmailNotifier { ... }
// channels x retry x urgency = a class for every combination`},
    fragile: {f: "Fragile base class", l: "text", c: `Change Notifier.send() and every subclass may break,
including ones that overrode parts of it in ways you can't see.
Subclasses depend on the parent's internals, not just its API.`},
    compose: {f: "Composition", l: "java", c: `interface Channel { void deliver(Message m); }
class EmailChannel implements Channel { ... }
class SmsChannel implements Channel { ... }

class Notifier {
    private final Channel channel;
    private final RetryPolicy retry;
    Notifier(Channel channel, RetryPolicy retry) { ... }
    void send(Message m) { retry.run(() -> channel.deliver(m)); }
}`},
    wire: {f: "Combining at runtime", l: "java", c: `new Notifier(new SmsChannel(), RetryPolicy.exponential(3));
new Notifier(new EmailChannel(), RetryPolicy.none());
// 3 channels + 2 policies = 5 small classes, any combination`},
    when: {f: "When inheritance is fine", l: "text", c: `A true "is-a" relationship that won't vary independently,
designed for extension (abstract template methods), within one module.
Prefer interfaces + composition for behaviour that varies.`}
  },
  steps: [
    {path: ["base", "e"], chip: "extends", code: "inherit", hl: [0, 1, 2], k: "Inheritance",
     t: "Inheritance reuses code by extending a class", b: "EmailNotifier and SmsNotifier extend Notifier. It looks tidy at first.",
     set: {channel: {cls: "dim"}, policy: {cls: "dim"}, notifier: {cls: "dim"}}},
    {path: ["e", "combo"], chip: "+retry, +urgent", code: "inherit", hl: [3, 4, 5], k: "Explosion",
     t: "Independent variations multiply classes", b: "Add retrying and urgent variants and you need a subclass for every combination of channel, retry and urgency. Three dimensions of variation become a class explosion.",
     key: "Inheritance handles one dimension of variation; behaviour varies in many.", set: {combo: {cls: "bad"}}},
    {path: ["base", "e", "base", "sm"], chip: "change base", code: "fragile", hl: [0, 1, 2], k: "Fragile",
     t: "Base class changes ripple downward", b: "Subclasses depend on the parent's internals. A change to Notifier can break subclasses in ways its author can't see.",
     set: {base: {cls: "bad"}}},
    {path: ["channel", "notifier", "policy", "notifier"], chip: "has-a", code: "compose", hl: [0, 1, 2, 4, 5, 6, 7, 8], k: "Composition",
     t: "Compose small parts instead", b: "A Notifier has a Channel and a RetryPolicy, each a small interface with its own implementations. Each part varies independently.",
     set: {base: {cls: "dim"}, e: {cls: "dim"}, sm: {cls: "dim"}, combo: {cls: "dim"}, channel: {cls: "good"}, policy: {cls: "good"}, notifier: {cls: "good"}}},
    {path: ["notifier"], chip: "any combination", code: "wire", hl: [0, 1, 2], k: "Combine",
     t: "Combinations are assembled, not coded", b: "Any channel with any policy is just a constructor call. Five small classes replace eight, and adding a channel adds one class.",
     key: "Favour has-a over is-a for behaviour that varies."},
    {path: ["base"], chip: "true is-a", code: "when", hl: [0, 1, 2], k: "When",
     t: "Inheritance still has its place", b: "Use it for genuine is-a relationships and classes designed to be extended. Prefer composition for behaviour that changes independently.",
     set: {base: {cls: ""}}}
  ]
});

lesson({
  id: "lld-creational", title: "Creational patterns: builder, factory, singleton",
  intro: "Three ways to control how objects get created: a builder for a JobCard with many optional fields, a factory that picks a payment gateway, and a singleton, plus why Spring makes most singletons unnecessary.",
  w: 1240, h: 460,
  nodes: {
    client: {x: 140, y: 230, w: 200, t: "Client code", s: "needs objects"},
    builder: {x: 560, y: 100, w: 240, t: "Builder", s: "step-by-step"},
    factory: {x: 560, y: 230, w: 240, t: "Factory", s: "chooses the class"},
    single: {x: 560, y: 360, w: 240, t: "Singleton", s: "one instance"},
    spring: {x: 1000, y: 360, w: 230, t: "Spring container", s: "singleton scope"}
  },
  edges: [["client","builder"],["client","factory"],["client","single"],["single","spring"]],
  code: {
    tele: {f: "The problem: telescoping constructors", l: "java", c: `new JobCard(731, "Bogie overhaul", null, null, true, 4, null, "JHS");
// Which argument is which? What's null? Easy to swap two Strings.`},
    builder: {f: "Builder", l: "java", c: `JobCard card = JobCard.builder()
    .id(731)
    .title("Bogie overhaul")
    .priority(Priority.HIGH)
    .depot("JHS")
    .build();          // validate required fields here, return an immutable object
// Lombok: @Builder; records + a static builder for complex cases`},
    factory: {f: "Factory", l: "java", c: `interface PaymentGateway { Receipt charge(Payment p); }

class PaymentGatewayFactory {
    PaymentGateway forMethod(PaymentMethod m) {
        return switch (m) {
            case UPI  -> new UpiGateway(upiConfig);
            case CARD -> new CardGateway(cardConfig);
            case NETBANKING -> new NetBankingGateway(nbConfig);
        };
    }
}
// Callers ask for "a gateway for UPI", never name the concrete class`},
    springFactory: {f: "Factory, the Spring way", l: "java", c: `@Component
class Gateways {
    private final Map<PaymentMethod, PaymentGateway> byMethod;
    Gateways(List<PaymentGateway> all) {
        byMethod = all.stream().collect(toMap(PaymentGateway::method, g -> g));
    }
    PaymentGateway forMethod(PaymentMethod m) { return byMethod.get(m); }
}`},
    singleton: {f: "Singleton", l: "java", c: `public enum IdGenerator {         // simplest thread-safe singleton
    INSTANCE;
    private final AtomicLong next = new AtomicLong();
    public long nextId() { return next.incrementAndGet(); }
}
// Problems: global state, hidden dependencies, hard to replace in tests`},
    spring: {f: "In Spring, use the container", l: "text", c: `Every @Service/@Component is a singleton by default:
one instance, created by the container, injected where needed.
You get the "one instance" benefit without static global access,
and tests can inject a different implementation.`}
  },
  steps: [
    {path: ["client", "builder"], chip: "8 positional args", code: "tele", hl: [0, 1], k: "Problem",
     t: "Many-argument constructors are error-prone", b: "A JobCard with eight constructor arguments, several optional, is unreadable and easy to call with arguments in the wrong order.",
     set: {factory: {cls: "dim"}, single: {cls: "dim"}, spring: {cls: "dim"}, builder: {cls: "bad"}}},
    {path: ["client", "builder"], chip: ".title(…).build()", code: "builder", hl: [0, 1, 2, 3, 4, 5, 6], k: "Builder",
     t: "Builder: name each part, validate at the end", b: "A builder sets fields by name, skips optional ones, and validates in build() before returning an immutable object.",
     key: "Builders make complex construction readable and safe.", set: {builder: {cls: "good"}}},
    {path: ["client", "factory"], chip: "forMethod(UPI)", code: "factory", hl: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], k: "Factory",
     t: "Factory: hide which class gets created", b: "Callers ask for a gateway for a payment method. The factory knows which implementation and configuration to use, so callers depend only on the interface.",
     set: {factory: {cls: "good"}}},
    {path: ["client", "factory"], chip: "Map<Method, Gateway>", code: "springFactory", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Spring factory",
     t: "With Spring, the container can build the map", b: "Inject every PaymentGateway bean as a list and index them by method. Adding a gateway means adding a bean; the factory never changes."},
    {path: ["client", "single"], chip: "INSTANCE", code: "singleton", hl: [0, 1, 2, 3, 4, 5], k: "Singleton",
     t: "Singleton: exactly one instance", b: "An enum singleton is thread-safe and simple. But global, static access hides dependencies and makes tests share state.",
     set: {single: {cls: "bad"}}},
    {path: ["single", "spring"], chip: "@Service", code: "spring", hl: [0, 1, 2, 3, 4], k: "Spring",
     t: "Let the container manage single instances", b: "Spring beans are singletons by default and are injected, not fetched globally. You get one instance with none of the testing pain.",
     key: "In Spring apps, the container replaces most hand-written singletons.", set: {single: {cls: ""}, spring: {cls: "good"}}}
  ]
});

lesson({
  id: "lld-structural", title: "Structural patterns: adapter, decorator, proxy, facade",
  intro: "Four ways to wrap or combine objects, each solving a different problem around the same payment client: an odd vendor API, extra behaviour, controlled access, and a simpler front.",
  w: 1240, h: 470,
  nodes: {
    app: {x: 140, y: 235, w: 200, t: "Order code", s: "uses PaymentClient"},
    adapter: {x: 560, y: 70, w: 240, t: "Adapter", s: "translate an API"},
    deco: {x: 560, y: 180, w: 240, t: "Decorator", s: "add behaviour"},
    proxy: {x: 560, y: 290, w: 240, t: "Proxy", s: "control access"},
    facade: {x: 560, y: 400, w: 240, t: "Facade", s: "simplify a subsystem"},
    vendor: {x: 1030, y: 235, w: 220, t: "Vendor SDK", s: "doPay(map)"}
  },
  edges: [["app","adapter"],["app","deco"],["app","proxy"],["app","facade"],["adapter","vendor"]],
  code: {
    adapter: {f: "Adapter", l: "java", c: `interface PaymentClient { Receipt charge(Money amount, String orderId); }

class VendorPayAdapter implements PaymentClient {       // vendor speaks maps
    private final VendorSdk sdk;
    public Receipt charge(Money amount, String orderId) {
        Map<String, Object> r = sdk.doPay(Map.of("amt_paise", amount.paise(), "ref", orderId));
        return new Receipt((String) r.get("txn"), amount);
    }
}`},
    deco: {f: "Decorator", l: "java", c: `class LoggingPaymentClient implements PaymentClient {
    private final PaymentClient inner;                 // same interface, wraps it
    public Receipt charge(Money a, String id) {
        log.info("charging {} for {}", a, id);
        Receipt r = inner.charge(a, id);
        log.info("charged {}", r.txnId());
        return r;
    }
}
// Stack them: new Logging(new Retrying(new VendorPayAdapter(sdk)))`},
    proxy: {f: "Proxy", l: "java", c: `class CachingRateClient implements RateClient {      // same interface
    private final RateClient real;
    public Rate rate(String currency) {
        return cache.computeIfAbsent(currency, real::rate);   // control access to real
    }
}
// Spring's @Transactional and @Cacheable are generated proxies`},
    facade: {f: "Facade", l: "java", c: `class CheckoutFacade {
    // hides: stock reservation, pricing, payment, invoice, email
    public OrderConfirmation checkout(Cart cart, PaymentMethod m) { ... }
}
// Callers use one method instead of coordinating five services`},
    diff: {f: "Telling them apart", l: "text", c: `Adapter    changes the interface (vendor API -> yours)
Decorator  same interface, ADDS behaviour, stackable
Proxy      same interface, CONTROLS access (lazy, cached, remote, secured)
Facade     a NEW, simpler interface over many objects`}
  },
  steps: [
    {path: ["app", "adapter", "vendor"], chip: "charge() → doPay()", code: "adapter", hl: [0, 2, 3, 4, 5, 6, 7], k: "Adapter",
     t: "Adapter: make a foreign API fit yours", b: "The vendor SDK takes a map with amounts in paise. An adapter implements your PaymentClient interface and translates, so the rest of the code never sees the vendor's quirks.",
     set: {deco: {cls: "dim"}, proxy: {cls: "dim"}, facade: {cls: "dim"}, adapter: {cls: "good"}}},
    {path: ["app", "deco", "adapter"], chip: "log, then delegate", code: "deco", hl: [0, 1, 2, 3, 4, 5, 6, 9], k: "Decorator",
     t: "Decorator: add behaviour by wrapping", b: "A decorator implements the same interface, adds logging, and delegates. Decorators stack: logging around retrying around the adapter.",
     set: {deco: {cls: "good"}}},
    {path: ["app", "proxy"], chip: "cached rate", code: "proxy", hl: [0, 1, 2, 3, 4, 5, 6], k: "Proxy",
     t: "Proxy: control access to the real object", b: "A proxy also keeps the interface but decides whether and when to call the real object: caching, lazy loading, security checks or remote access. Spring's annotation magic is built on proxies.",
     set: {proxy: {cls: "good"}}},
    {path: ["app", "facade"], chip: "checkout()", code: "facade", hl: [0, 1, 2, 3, 4], k: "Facade",
     t: "Facade: one simple entry to a complex subsystem", b: "Checkout coordinates stock, pricing, payment, invoicing and email. A facade gives callers one method and hides the choreography.",
     set: {facade: {cls: "good"}}},
    {path: ["adapter", "deco", "proxy", "facade"], chip: "compare", code: "diff", hl: [0, 1, 2, 3], k: "Compare",
     t: "Same shape, different intent", b: "Adapter changes an interface; decorator adds behaviour; proxy controls access; facade simplifies many objects. In interviews, name the intent, not just the structure.",
     key: "Structural patterns differ in why they wrap, not how."}
  ]
});

lesson({
  id: "lld-behavioural", title: "Behavioural patterns: strategy, observer, state, chain of responsibility",
  intro: "Four patterns about who does what and when, each applied to the job-card system: pricing strategies, reacting to events, a job's lifecycle, and a chain of approval checks.",
  w: 1240, h: 470,
  nodes: {
    job: {x: 140, y: 235, w: 200, t: "Job card", s: "731"},
    strat: {x: 560, y: 70, w: 260, t: "Strategy", s: "swap an algorithm"},
    obs: {x: 560, y: 180, w: 260, t: "Observer", s: "notify subscribers"},
    state: {x: 560, y: 290, w: 260, t: "State", s: "behaviour per state"},
    chain: {x: 560, y: 400, w: 260, t: "Chain of responsibility", s: "pass along handlers"},
    out: {x: 1050, y: 235, w: 220, t: "Behaviour", s: "varies cleanly"}
  },
  edges: [["job","strat"],["job","obs"],["job","state"],["job","chain"],["strat","out"],["chain","out"]],
  code: {
    strategy: {f: "Strategy", l: "java", c: `interface LabourPricing { Money price(Job job); }
class HourlyPricing implements LabourPricing { ... }
class FixedPricePricing implements LabourPricing { ... }
class ContractPricing implements LabourPricing { ... }

Money total = pricingFor(job.customer()).price(job);   // no if/else chain`},
    observer: {f: "Observer", l: "java", c: `// Spring application events
publisher.publishEvent(new JobClosed(job.id()));

@EventListener void onClosed(JobClosed e) { invoices.create(e.jobId()); }
@EventListener void notify(JobClosed e)   { sms.toSupervisor(e.jobId()); }
// The publisher doesn't know who listens`},
    state: {f: "State", l: "java", c: `sealed interface JobState permits Open, InProgress, Closed {
    JobState start();  JobState close();
}
record Open() implements JobState {
    public JobState start() { return new InProgress(); }
    public JobState close() { throw new IllegalStateException("start first"); }
}
// Each state decides which transitions are legal`},
    chain: {f: "Chain of responsibility", l: "java", c: `interface ApprovalStep { Decision check(PurchaseRequest r, Chain next); }
// AmountUnderLimit -> BudgetAvailable -> ManagerApproval -> DirectorApproval
// Each step approves, rejects, or passes to the next one.
// Servlet filters and Spring Security's filter chain work this way.`},
    smell: {f: "Smells they fix", l: "text", c: `Strategy  long if/else or switch choosing an algorithm
Observer  one class calling five others after an event
State     status flags + if (status == ...) checks everywhere
Chain     a giant method of sequential checks that keeps growing`}
  },
  steps: [
    {path: ["job", "strat", "out"], chip: "pricing per customer", code: "strategy", hl: [0, 1, 2, 3, 5], k: "Strategy",
     t: "Strategy: choose an algorithm at runtime", b: "Labour pricing differs by customer: hourly, fixed or contract. Each is a strategy behind one interface, picked at runtime. New pricing = new class.",
     set: {obs: {cls: "dim"}, state: {cls: "dim"}, chain: {cls: "dim"}, strat: {cls: "good"}}},
    {path: ["job", "obs"], chip: "JobClosed", code: "observer", hl: [0, 1, 3, 4], k: "Observer",
     t: "Observer: publish, and let listeners react", b: "Closing a job publishes an event. Invoicing and notifications listen. The job code doesn't know or care who's listening.",
     set: {obs: {cls: "good"}}},
    {path: ["job", "state"], chip: "close() while OPEN?", code: "state", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "State",
     t: "State: let each state define its behaviour", b: "Instead of if-checks on a status field everywhere, each state type decides which transitions are allowed. Closing an unstarted job fails in exactly one place.",
     set: {state: {cls: "good"}}},
    {path: ["job", "chain", "out"], chip: "limit → budget → mgr", code: "chain", hl: [0, 1, 2, 3], k: "Chain",
     t: "Chain of responsibility: pass along handlers", b: "A purchase request flows through approval steps; each can decide or pass it on. Adding a step means inserting a handler, not editing a giant method.",
     set: {chain: {cls: "good"}}},
    {path: ["strat", "obs", "state", "chain"], chip: "smells", code: "smell", hl: [0, 1, 2, 3], k: "Smells",
     t: "Recognise the smell, then reach for the pattern", b: "Growing switch statements, classes that call everyone, scattered status checks and ever-longer check lists each point to one of these patterns.",
     key: "Patterns are named solutions to recurring smells.", set: {out: {cls: "good"}}}
  ]
});

lesson({
  id: "lld-uml", title: "UML class and sequence diagrams",
  intro: "Just enough UML to sketch a design in an interview or a design doc: a class diagram for the parts-issue model and a sequence diagram for issuing parts to a job.",
  w: 1240, h: 470,
  frames: [{x: 30, y: 36, w: 560, h: 410, label: "Class diagram"}, {x: 620, y: 36, w: 590, h: 410, label: "Sequence diagram"}],
  nodes: {
    job: {x: 160, y: 120, w: 200, t: "Job", s: "id, status"},
    issue: {x: 160, y: 330, w: 200, t: "PartIssue", s: "qty, issuedAt"},
    part: {x: 450, y: 330, w: 200, t: "Part", s: "sku, name"},
    store: {x: 450, y: 120, w: 200, t: "«interface» Stock", s: "reserve()"},
    tech: {x: 740, y: 110, w: 160, t: ":Technician", s: "actor"},
    svc: {x: 920, y: 110, w: 160, t: ":IssueService", s: ""},
    stk: {x: 1100, y: 110, w: 170, t: ":StockService", s: ""}
  },
  edges: [["job","issue"],["issue","part"],["job","store"],["tech","svc"],["svc","stk"]],
  code: {
    cls: {f: "Class diagram notation", l: "text", c: `Box: class name / attributes / methods
  +public  -private  #protected
Job "1" ◆—— "0..*" PartIssue    composition: issues live and die with the job
PartIssue "*" ——> "1" Part      association with multiplicity
JobService - - -> Stock         dependency (uses)
StockService ——▷ Stock          realisation (implements the interface)`},
    rel: {f: "Relationships", l: "text", c: `Association   ——     knows about
Aggregation   ◇——    has, but parts can exist alone (Depot ◇—— Technician)
Composition   ◆——    owns; parts die with the whole (Job ◆—— PartIssue)
Inheritance   ——▷    is-a (solid line, hollow triangle)
Realisation   - -▷   implements (dashed line, hollow triangle)`},
    seq: {f: "Sequence diagram", l: "text", c: `Technician -> IssueService: issue(job 731, BRK-PAD-01, 4)
IssueService -> StockService: reserve(BRK-PAD-01, 4)
StockService --> IssueService: ok (on hand 6)
IssueService -> IssueService: record PartIssue
IssueService --> Technician: issued`},
    alt: {f: "Alternatives in sequences", l: "text", c: `alt [stock available]
    StockService --> IssueService: ok
else [insufficient]
    StockService --> IssueService: InsufficientStock
    IssueService --> Technician: error 409
end`},
    tips: {f: "Interview tips", l: "text", c: `Draw only what explains the design: main classes, key relationships,
multiplicities. Skip getters/setters.
Use a sequence diagram for the trickiest flow, not every flow.
Tools: PlantUML or Mermaid (text in Git), a whiteboard in interviews.`}
  },
  steps: [
    {path: ["job", "issue"], chip: "1 ◆—— 0..*", code: "cls", hl: [0, 1, 2, 3], k: "Classes",
     t: "Class diagrams show structure", b: "Boxes are classes with their key attributes and methods. A filled diamond from Job to PartIssue means composition: a job owns its part issues, which don't exist without it.",
     set: {tech: {cls: "dim"}, svc: {cls: "dim"}, stk: {cls: "dim"}, job: {cls: "good"}, issue: {cls: "good"}}},
    {path: ["issue", "part"], chip: "* ——> 1", code: "cls", hl: [4], k: "Association",
     t: "Associations carry multiplicities", b: "Many part issues refer to one Part. Multiplicities like 1, 0..* and * say how many of each side relate.",
     set: {part: {cls: "good"}}},
    {path: ["job", "store"], chip: "◇ ◆ ▷", code: "rel", hl: [0, 1, 2, 3, 4], k: "Relationships",
     t: "Five relationship arrows cover most designs", b: "Association, aggregation, composition, inheritance and realisation. Knowing the difference between hollow and filled diamonds is a common interview check.",
     key: "Filled diamond: owns and controls lifetime. Hollow: has, loosely.", set: {store: {cls: "good"}}},
    {path: ["tech", "svc", "stk", "svc", "tech"], chip: "issue → reserve → ok", code: "seq", hl: [0, 1, 2, 3, 4], k: "Sequence",
     t: "Sequence diagrams show behaviour over time", b: "Lifelines run downward; arrows are calls and dashed arrows are returns, in time order. They make the order of interactions obvious.",
     set: {job: {cls: ""}, issue: {cls: ""}, part: {cls: ""}, store: {cls: ""}, tech: {cls: "good"}, svc: {cls: "good"}, stk: {cls: "good"}}},
    {path: ["svc", "stk", "svc"], chip: "alt [insufficient]", code: "alt", hl: [0, 1, 2, 3, 4, 5], k: "Alternatives",
     t: "Fragments show branches and loops", b: "An alt box shows alternative paths: stock available or not. loop and opt boxes show repetition and optional steps."},
    {path: ["job", "tech"], chip: "just enough", code: "tips", hl: [0, 1, 2, 3], k: "Tips",
     t: "Draw just enough", b: "Show the classes and flows that explain your design. Text-based tools like PlantUML and Mermaid keep diagrams in Git next to the code."}
  ]
});

lesson({
  id: "lld-parking", title: "Design a parking lot",
  intro: "A classic LLD interview: a multi-floor lot with different spot sizes, entry tickets, and payment at exit. Clarify, model the classes, then walk a car through the system.",
  w: 1240, h: 470,
  nodes: {
    car: {x: 120, y: 235, w: 170, t: "Vehicle", s: "car KA-01-1234"},
    entry: {x: 380, y: 120, w: 200, t: "EntryGate", s: "issues ticket"},
    lot: {x: 680, y: 235, w: 220, t: "ParkingLot", s: "floors → spots"},
    strat: {x: 680, y: 400, w: 220, t: "SpotStrategy", s: "nearest first"},
    ticket: {x: 380, y: 350, w: 200, t: "Ticket", s: "spot, entry time"},
    exit: {x: 1040, y: 120, w: 200, t: "ExitGate", s: "fee + payment"},
    fee: {x: 1040, y: 350, w: 200, t: "FeePolicy", s: "hourly by size"}
  },
  edges: [["car","entry"],["entry","lot"],["lot","strat"],["entry","ticket"],["ticket","exit"],["exit","fee"]],
  code: {
    req: {f: "Clarify requirements", l: "text", c: `Floors with spots of sizes: SMALL (bike), MEDIUM (car), LARGE (truck)
A vehicle takes the smallest spot that fits; cars can't take bike spots
Entry issues a ticket; exit computes the fee and takes payment
Show free spots per floor on display boards
Out of scope: reservations, EV charging (mention as extensions)`},
    model: {f: "Core classes", l: "java", c: `enum VehicleType { BIKE, CAR, TRUCK }
enum SpotSize { SMALL, MEDIUM, LARGE }
record Vehicle(String plate, VehicleType type) { }
class Spot { final String id; final SpotSize size; volatile Vehicle parked; }
class Floor { final int number; final List<Spot> spots; }
class ParkingLot { final List<Floor> floors; final SpotStrategy strategy; }
record Ticket(String id, Vehicle vehicle, Spot spot, Instant entryAt) { }`},
    park: {f: "Finding a spot", l: "java", c: `interface SpotStrategy { Optional<Spot> find(List<Floor> floors, VehicleType t); }

class NearestFirst implements SpotStrategy {
    public Optional<Spot> find(List<Floor> floors, VehicleType t) {
        return floors.stream().flatMap(f -> f.spots().stream())
            .filter(s -> s.isFree() && s.size().fits(t))
            .findFirst();
    }
}`},
    concur: {f: "Two cars, one spot", l: "java", c: `// Two entry gates may pick the same free spot at once
boolean tryOccupy(Vehicle v) {
    return PARKED.compareAndSet(this, null, v);   // VarHandle / AtomicReference CAS
}
// Loser retries with the next spot. Or lock per floor.`},
    fee: {f: "Exit and fee", l: "java", c: `interface FeePolicy { Money fee(Ticket t, Instant exitAt); }
class HourlyBySize implements FeePolicy {
    public Money fee(Ticket t, Instant exit) {
        long hours = Math.max(1, ceilHours(Duration.between(t.entryAt(), exit)));
        return rate(t.spot().size()).times(hours);
    }
}
// exit: fee -> PaymentProcessor (UPI/card strategy) -> free the spot`},
    ext: {f: "Extensions to mention", l: "text", c: `Display boards: Observer on spot changes
Reservations: a Reserved state on Spot with expiry
Different pricing at night/weekends: another FeePolicy
Persistence + multiple lots: a service with a DB, not in-memory`}
  },
  steps: [
    {path: ["car"], chip: "clarify", code: "req", hl: [0, 1, 2, 3, 4, 5], k: "Requirements",
     t: "Start by pinning down requirements", b: "Ask about spot sizes, vehicle types, ticketing and payment, and say what's out of scope. Interviewers grade the clarification as much as the classes.",
     set: {strat: {cls: "dim"}, fee: {cls: "dim"}}},
    {path: ["entry", "lot", "ticket"], chip: "core model", code: "model", hl: [0, 1, 2, 3, 4, 5, 6], k: "Model",
     t: "Model the nouns", b: "Vehicle, Spot, Floor, ParkingLot and Ticket, with enums for types and sizes. Keep classes small and immutable where possible.",
     set: {lot: {cls: "good"}}},
    {path: ["car", "entry", "lot", "strat"], chip: "find spot", code: "park", hl: [0, 2, 3, 4, 5, 6, 7], k: "Park",
     t: "Spot selection is a strategy", b: "Finding a spot is behind a SpotStrategy interface, so nearest-first, fill-lowest-floor or EV-aware strategies can be swapped without touching the lot.",
     key: "Put the parts most likely to change behind interfaces.", set: {strat: {cls: "good"}}},
    {path: ["entry", "lot"], chip: "CAS on spot", code: "concur", hl: [0, 1, 2, 3, 4], k: "Concurrency",
     t: "Handle two gates racing for one spot", b: "Two entry gates can pick the same free spot. An atomic compare-and-set on the spot lets exactly one win; the other tries the next spot.",
     set: {lot: {cls: "good", s: "spot F2-14 taken"}}},
    {path: ["entry", "ticket", "exit", "fee"], chip: "₹60 for 2 h", code: "fee", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Exit",
     t: "Exit: compute the fee, pay, free the spot", b: "A FeePolicy computes the charge from the ticket's entry time and spot size. Payment uses a strategy per method. Then the spot is released.",
     set: {fee: {cls: "good"}, exit: {cls: "good"}}},
    {path: ["lot"], chip: "extensions", code: "ext", hl: [0, 1, 2, 3], k: "Extend",
     t: "Show how the design grows", b: "Display boards as observers, reservations as a spot state, new pricing as policies. Showing easy extension proves the design is sound."}
  ]
});

lesson({
  id: "lld-elevator", title: "Design an elevator system",
  intro: "Three elevators, twelve floors, people pressing buttons everywhere. Model requests, elevator states and a dispatcher that decides which car answers each call.",
  w: 1240, h: 470,
  nodes: {
    hall: {x: 130, y: 120, w: 200, t: "Hall call", s: "floor 7, UP"},
    cabin: {x: 130, y: 350, w: 200, t: "Cabin request", s: "car B → floor 2"},
    disp: {x: 480, y: 235, w: 220, t: "Dispatcher", s: "picks a car"},
    a: {x: 870, y: 100, w: 230, t: "Elevator A", s: "floor 3, UP, idle?"},
    b: {x: 870, y: 235, w: 230, t: "Elevator B", s: "floor 9, DOWN"},
    c: {x: 870, y: 370, w: 230, t: "Elevator C", s: "floor 1, IDLE"}
  },
  edges: [["hall","disp"],["cabin","b"],["disp","a"],["disp","b"],["disp","c"]],
  code: {
    req: {f: "Clarify", l: "text", c: `N elevators, M floors. Hall buttons (up/down) on each floor,
floor buttons inside each car. Capacity limit, door open/close,
emergency stop. Goal: minimise waiting time; no starvation.`},
    model: {f: "Model", l: "java", c: `enum Direction { UP, DOWN, IDLE }
record HallCall(int floor, Direction dir) { }
class Elevator {
    int floor; Direction dir; DoorState door;
    final NavigableSet<Integer> upStops = new TreeSet<>();
    final NavigableSet<Integer> downStops = new TreeSet<>(Comparator.reverseOrder());
}`},
    scan: {f: "Movement: SCAN / LOOK", l: "text", c: `Keep going in the current direction while there are stops ahead
(upStops.higher(floor)), serving them in order.
When none remain, reverse if there are stops the other way, else IDLE.
Like a disk-head scheduler: no request waits forever.`},
    pick: {f: "Dispatch: which car answers floor 7 UP?", l: "java", c: `int cost(Elevator e, HallCall c) {
    if (e.dir == IDLE) return Math.abs(e.floor - c.floor());
    boolean onTheWay = e.dir == c.dir() &&
        (e.dir == UP ? e.floor <= c.floor() : e.floor >= c.floor());
    return onTheWay ? Math.abs(e.floor - c.floor())
                    : Math.abs(e.floor - c.floor()) + 2 * TOP_FLOOR;   // penalty
}
// A (floor 3, UP) costs 4; B (9, DOWN) is going away; C idle at 1 costs 6 -> A`},
    state: {f: "State per elevator", l: "text", c: `IDLE -> MOVING_UP / MOVING_DOWN -> DOORS_OPEN -> ...
Each car runs its own loop (thread or event-driven tick).
Dispatcher assigns hall calls; cabin requests go straight to that car.
Use the State pattern for door/motion rules (no moving with doors open).`},
    ext: {f: "Extensions", l: "text", c: `Destination dispatch: people enter their floor in the hall
Peak modes: morning up-peak, park idle cars at the lobby
Capacity: skip hall calls when full
Thread safety: stops sets guarded per elevator`}
  },
  steps: [
    {path: ["hall", "disp"], chip: "clarify", code: "req", hl: [0, 1, 2], k: "Requirements",
     t: "Clarify the problem", b: "Agree on the number of cars and floors, the button types, and the goal: low waiting time without starving any floor.",
     set: {cabin: {cls: "dim"}}},
    {path: ["disp", "a", "disp", "b", "disp", "c"], chip: "model", code: "model", hl: [0, 1, 2, 3, 4, 5, 6], k: "Model",
     t: "Model calls, directions and stops", b: "Each elevator tracks its floor, direction, door state and two ordered sets of stops: those above it and those below.",
     set: {a: {cls: "good"}, b: {cls: "good"}, c: {cls: "good"}}},
    {path: ["a"], chip: "SCAN", code: "scan", hl: [0, 1, 2, 3], k: "Movement",
     t: "Cars sweep in one direction, then reverse", b: "A car keeps moving in its direction while stops remain ahead, serving them in order, then reverses. Like a disk scheduler, it guarantees every request is eventually served.",
     key: "SCAN-style movement prevents starvation."},
    {path: ["hall", "disp", "a"], chip: "floor 7 UP → A", code: "pick", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Dispatch",
     t: "The dispatcher picks the cheapest car", b: "A cost function prefers idle cars and cars already heading the right way past the floor. A at floor 3 going up wins; B is heading away.",
     set: {a: {cls: "good", s: "+ stop 7"}, b: {cls: "dim"}, c: {cls: ""}}},
    {path: ["cabin", "b"], chip: "car B: floor 2", code: "state", hl: [0, 1, 2, 3], k: "State",
     t: "Cabin requests go straight to their car", b: "Buttons inside a car add stops to that car. Each car runs its own state machine, which also enforces rules like never moving with doors open.",
     set: {cabin: {cls: ""}, b: {cls: "good", s: "+ stop 2"}}},
    {path: ["disp"], chip: "extensions", code: "ext", hl: [0, 1, 2, 3], k: "Extend",
     t: "Discuss extensions", b: "Destination dispatch, peak-hour modes, capacity limits and thread safety show depth. The cost function is the natural place to plug in smarter strategies."}
  ]
});

lesson({
  id: "lld-ratelimiter", title: "Design a rate limiter class",
  intro: "Write a thread-safe, in-process rate limiter for an API client: 10 requests per second per key, bursts of 20. Token bucket, lazy refill, and an interface ready for other algorithms.",
  w: 1240, h: 460,
  nodes: {
    caller: {x: 140, y: 230, w: 200, t: "Callers", s: "many threads"},
    iface: {x: 480, y: 230, w: 220, t: "RateLimiter", s: "tryAcquire(key)"},
    map: {x: 850, y: 110, w: 240, t: "Buckets by key", s: "ConcurrentHashMap"},
    bucket: {x: 850, y: 350, w: 240, t: "TokenBucket", s: "tokens, lastRefill"}
  },
  edges: [["caller","iface"],["iface","map"],["map","bucket"]],
  code: {
    api: {f: "Interface", l: "java", c: `public interface RateLimiter {
    boolean tryAcquire(String key);          // non-blocking: allow or reject
}
// Implementations: TokenBucketLimiter, SlidingWindowLimiter, ...
// Callers don't care which.`},
    bucket: {f: "TokenBucket", l: "java", c: `final class TokenBucket {
    private final double capacity, refillPerNano;
    private double tokens;
    private long last;
    TokenBucket(double capacity, double perSecond, long now) {
        this.capacity = capacity; this.refillPerNano = perSecond / 1e9;
        this.tokens = capacity; this.last = now;
    }
    synchronized boolean tryTake(long now) {
        tokens = Math.min(capacity, tokens + (now - last) * refillPerNano);  // lazy refill
        last = now;
        if (tokens < 1) return false;
        tokens -= 1;
        return true;
    }
}`},
    limiter: {f: "Limiter", l: "java", c: `public final class TokenBucketLimiter implements RateLimiter {
    private final ConcurrentHashMap<String, TokenBucket> buckets = new ConcurrentHashMap<>();
    private final double capacity, perSecond;
    private final LongSupplier clock;                 // injectable for tests

    public boolean tryAcquire(String key) {
        long now = clock.getAsLong();
        return buckets.computeIfAbsent(key, k -> new TokenBucket(capacity, perSecond, now))
                      .tryTake(now);
    }
}`},
    thread: {f: "Thread safety", l: "text", c: `computeIfAbsent: exactly one bucket per key, even under races
synchronized per bucket: keys don't contend with each other
Lazy refill: no background timer thread needed
Clock: System.nanoTime() (monotonic), injected for deterministic tests`},
    test: {f: "Testing with a fake clock", l: "java", c: `var clock = new AtomicLong();
var rl = new TokenBucketLimiter(20, 10, clock::get);
for (int i = 0; i < 20; i++) assertTrue(rl.tryAcquire("k"));   // burst
assertFalse(rl.tryAcquire("k"));                                // empty
clock.addAndGet(100_000_000);                                   // +100 ms
assertTrue(rl.tryAcquire("k"));                                 // 1 token refilled`},
    ext: {f: "Follow-ups", l: "text", c: `Memory: evict idle keys (Caffeine with expireAfterAccess)
Distributed: same algorithm in Redis with a Lua script
Blocking variant: acquire() waits until a token is available
Per-tier limits: a strategy for capacity/rate per key`}
  },
  steps: [
    {path: ["caller", "iface"], chip: "tryAcquire(key)", code: "api", hl: [0, 1, 2, 3, 4], k: "Interface",
     t: "Start with a small interface", b: "One method, tryAcquire, returns allow or reject. Algorithms become interchangeable implementations.",
     set: {map: {cls: "dim"}, bucket: {cls: "dim"}}},
    {path: ["iface", "map", "bucket"], chip: "20 burst, 10/s", code: "bucket", hl: [0, 1, 2, 3, 8, 9, 10, 11, 12, 13], k: "Token bucket",
     t: "A token bucket per key, refilled lazily", b: "Each bucket stores its tokens and when it was last refilled. On each call it adds the tokens earned since then, capped at capacity. No timer thread needed.",
     key: "Lazy refill: compute tokens on demand from elapsed time.", set: {bucket: {cls: "good"}}},
    {path: ["iface", "map"], chip: "computeIfAbsent", code: "limiter", hl: [0, 1, 4, 5, 6, 7, 8], k: "Per key",
     t: "One bucket per key, created safely", b: "ConcurrentHashMap.computeIfAbsent creates exactly one bucket per key even if many threads arrive at once. The clock is injected.",
     set: {map: {cls: "good"}}},
    {path: ["caller", "iface", "map", "bucket"], chip: "100 threads", code: "thread", hl: [0, 1, 2, 3], k: "Threads",
     t: "Lock per bucket, not globally", b: "Synchronising on each bucket means different keys never block each other. A monotonic clock avoids surprises when wall time jumps."},
    {path: ["bucket"], chip: "fake clock", code: "test", hl: [0, 1, 2, 3, 4, 5], k: "Test",
     t: "A fake clock makes it testable", b: "Injecting the clock lets tests drain the bucket, advance time by 100 ms and assert that exactly one token came back, with no sleeps.",
     set: {bucket: {cls: "good", s: "deterministic tests"}}},
    {path: ["map"], chip: "evict idle keys", code: "ext", hl: [0, 1, 2, 3], k: "Follow-ups",
     t: "Expect follow-up questions", b: "Unbounded maps leak memory, so evict idle keys. For multiple instances, move the same logic into Redis. Add a blocking variant if callers should wait."}
  ]
});

lesson({
  id: "lld-splitwise", title: "Design Splitwise",
  intro: "An expense-splitting app: friends add expenses split equally, exactly or by percentage, and the app tracks who owes whom and simplifies the debts.",
  w: 1240, h: 460,
  nodes: {
    add: {x: 140, y: 230, w: 200, t: "addExpense()", s: "₹1,200 dinner"},
    split: {x: 480, y: 110, w: 230, t: "SplitStrategy", s: "equal / exact / %"},
    ledger: {x: 480, y: 350, w: 230, t: "Balance ledger", s: "net per pair"},
    simp: {x: 880, y: 230, w: 240, t: "Simplify debts", s: "min transfers"},
    show: {x: 1140, y: 380, w: 150, t: "Balances", s: "per user"}
  },
  edges: [["add","split"],["split","ledger"],["ledger","simp"],["ledger","show"]],
  code: {
    model: {f: "Model", l: "java", c: `record User(String id, String name) { }
record Expense(String id, User paidBy, Money amount, List<Share> shares, String note) { }
record Share(User user, Money amount) { }
// Money in paise (long) to avoid floating-point errors`},
    strat: {f: "Split strategies", l: "java", c: `interface SplitStrategy { List<Share> split(Money amount, List<User> users, List<Double> params); }

class EqualSplit implements SplitStrategy {
    public List<Share> split(Money amount, List<User> users, List<Double> ignored) {
        long each = amount.paise() / users.size();
        long remainder = amount.paise() % users.size();    // ₹1,000 / 3: someone pays 1 paisa more
        ...
    }
}
// ExactSplit validates the shares sum to the total; PercentSplit sums to 100`},
    ledger: {f: "Balances", l: "text", c: `Asha paid ₹1,200 for Asha, Ben, Chetan (₹400 each)
  Ben owes Asha 400, Chetan owes Asha 400
Store NET balances per pair: balance[Ben][Asha] += 400
If Asha later owes Ben 150, net becomes Ben owes Asha 250.`},
    simp: {f: "Simplifying debts", l: "text", c: `Net position per person: Asha +800, Ben -250, Chetan -400, Dev -150
Repeatedly match the largest creditor with the largest debtor:
  Chetan pays Asha 400; Ben pays Asha 250; Dev pays Asha 150
At most (n - 1) transfers. (Finding the true minimum is NP-hard;
the greedy approach is the usual interview answer.)`},
    concur: {f: "Persistence and concurrency", l: "text", c: `Expenses are an append-only log; balances are derived (or cached).
Edits = reversal + new expense, keeping history auditable.
Group-level lock or DB transaction when updating balances.`},
    ext: {f: "Extensions", l: "text", c: `Groups, multiple currencies (store currency per expense),
settle-up payments as a special expense, activity feed (Observer),
notifications when someone adds an expense.`}
  },
  steps: [
    {path: ["add"], chip: "model", code: "model", hl: [0, 1, 2, 3], k: "Model",
     t: "Model users, expenses and shares", b: "An expense records who paid, the total and each person's share. Store money as integer paise so totals always add up exactly.",
     key: "Never use double for money.", set: {ledger: {cls: "dim"}, simp: {cls: "dim"}, show: {cls: "dim"}}},
    {path: ["add", "split"], chip: "₹1,200 ÷ 3", code: "strat", hl: [0, 2, 3, 4, 5, 6, 7, 8, 9], k: "Split",
     t: "Splitting is a strategy", b: "Equal, exact and percentage splits implement one interface. Equal split must handle remainders, so the shares still sum to the total. Exact and percentage splits validate their inputs.",
     set: {split: {cls: "good"}}},
    {path: ["split", "ledger"], chip: "Ben → Asha 400", code: "ledger", hl: [0, 1, 2, 3], k: "Ledger",
     t: "Keep net balances between pairs", b: "Each expense adjusts how much each person owes the payer. Storing net amounts per pair means opposite debts cancel out automatically.",
     set: {ledger: {cls: "good"}}},
    {path: ["ledger", "simp"], chip: "greedy match", code: "simp", hl: [0, 1, 2, 3, 4, 5], k: "Simplify",
     t: "Simplify debts with net positions", b: "Compute each person's net position, then repeatedly settle the biggest debtor against the biggest creditor. Everyone ends at zero in at most n−1 transfers.",
     set: {simp: {cls: "good", s: "3 transfers"}}},
    {path: ["ledger", "show"], chip: "audit trail", code: "concur", hl: [0, 1, 2], k: "Persistence",
     t: "Keep expenses as an auditable log", b: "Treat expenses as append-only and derive balances. Edits become reversals plus new entries, and balance updates happen in a transaction.",
     set: {show: {cls: "good"}}},
    {path: ["add"], chip: "extensions", code: "ext", hl: [0, 1, 2], k: "Extend",
     t: "Discuss extensions", b: "Groups, currencies, settle-ups and notifications fit naturally into this model."}
  ]
});

lesson({
  id: "lld-booking", title: "Design BookMyShow seat booking",
  intro: "Two people click the same seat for the same show at the same moment. Design the model and the hold-then-confirm flow so exactly one of them gets it, and abandoned holds free up.",
  w: 1240, h: 470,
  nodes: {
    u1: {x: 130, y: 120, w: 180, t: "User A", s: "selects F7"},
    u2: {x: 130, y: 350, w: 180, t: "User B", s: "selects F7"},
    svc: {x: 470, y: 235, w: 210, t: "BookingService", s: "hold → pay → confirm"},
    seat: {x: 860, y: 120, w: 230, t: "ShowSeat F7", s: "AVAILABLE"},
    pay: {x: 860, y: 350, w: 230, t: "Payment", s: "10-minute window"},
    expiry: {x: 1140, y: 235, w: 160, t: "Hold expiry", s: "frees seats"}
  },
  edges: [["u1","svc"],["u2","svc"],["svc","seat"],["svc","pay"],["seat","expiry"]],
  code: {
    model: {f: "Model", l: "java", c: `class Movie, Theatre, Screen, Seat(row, number, type)
class Show(movie, screen, startsAt)
class ShowSeat(show, seat, status, heldBy, heldUntil, version)   // per show!
enum SeatStatus { AVAILABLE, HELD, BOOKED }
class Booking(user, show, List<ShowSeat>, amount, status)`},
    hold: {f: "Hold atomically", l: "sql", c: `UPDATE show_seats
   SET status = 'HELD', held_by = :user, held_until = now() + interval '10 minutes'
 WHERE show_id = :show AND seat_id IN (:seats)
   AND (status = 'AVAILABLE' OR (status = 'HELD' AND held_until < now()));
-- rows updated == seats requested ? held : roll back and report taken seats`},
    race: {f: "The race", l: "text", c: `A and B run the UPDATE at the same moment.
The row lock serialises them: A's update matches, B's finds
status = HELD and updates 0 rows -> "seat just taken, pick another".`},
    confirm: {f: "Pay and confirm", l: "sql", c: `-- after payment success, with an idempotency key
UPDATE show_seats SET status = 'BOOKED'
 WHERE show_id = :show AND seat_id IN (:seats)
   AND status = 'HELD' AND held_by = :user AND held_until > now();
-- 0 rows? The hold expired: refund automatically`},
    expire: {f: "Expiring holds", l: "text", c: `Holds simply stop counting once held_until passes (the hold query
treats expired holds as available). A periodic job resets them for
clean seat maps. Redis TTL keys are an alternative hold store.`},
    scale: {f: "At scale", l: "text", c: `Hot shows: a virtual waiting room in front of booking
Seat map reads from a cache; writes go to the DB row per seat
Partition by show_id; one show's seats on one shard`}
  },
  steps: [
    {path: ["svc", "seat"], chip: "model", code: "model", hl: [0, 1, 2, 3, 4], k: "Model",
     t: "Seats need a status per show", b: "A physical seat appears in many shows, so the bookable thing is a ShowSeat: one row per seat per show, with a status, holder and hold expiry.",
     key: "Model availability where the contention is: per seat, per show.", set: {pay: {cls: "dim"}, expiry: {cls: "dim"}}},
    {path: ["u1", "svc", "seat"], chip: "HOLD F7", code: "hold", hl: [0, 1, 2, 3, 4], k: "Hold",
     t: "Holding is one conditional UPDATE", b: "The service sets the seat to HELD only if it's available or its hold has expired. The condition and the change happen in one atomic statement.",
     set: {seat: {cls: "good", s: "HELD by A, 10 min"}}},
    {path: ["u2", "svc", "seat", "svc", "u2"], chip: "0 rows updated", code: "race", hl: [0, 1, 2], k: "Race",
     t: "The second request loses cleanly", b: "B's identical update runs just after A's, finds the seat held and changes nothing. B is told the seat was just taken. No double booking, no explicit lock code.",
     set: {u2: {cls: "bad", s: "pick another seat"}}},
    {path: ["u1", "svc", "pay", "svc", "seat"], chip: "paid → BOOKED", code: "confirm", hl: [0, 1, 2, 3, 4], k: "Confirm",
     t: "Payment converts the hold into a booking", b: "After payment succeeds, the seat becomes BOOKED only if A's hold is still valid. If it expired meanwhile, the payment is refunded automatically.",
     set: {pay: {cls: "good"}, seat: {cls: "good", s: "BOOKED by A"}, u2: {cls: ""}}},
    {path: ["seat", "expiry"], chip: "abandoned cart", code: "expire", hl: [0, 1, 2], k: "Expiry",
     t: "Abandoned holds free themselves", b: "Because the hold query treats expired holds as available, seats return automatically when someone abandons checkout. A cleanup job keeps the seat map tidy.",
     set: {expiry: {cls: "good"}}},
    {path: ["u1", "u2", "svc"], chip: "big release", code: "scale", hl: [0, 1, 2], k: "Scale",
     t: "Prepare for blockbuster releases", b: "A virtual queue throttles demand, cached seat maps absorb reads, and partitioning by show keeps each show's contention local."}
  ]
});

lesson({
  id: "lld-vending", title: "Design a vending machine",
  intro: "A state machine problem: select a product, insert money, dispense, return change. The State pattern keeps each step's rules in its own class.",
  w: 1240, h: 460,
  nodes: {
    idle: {x: 160, y: 230, w: 190, t: "Idle", s: "waiting"},
    sel: {x: 450, y: 110, w: 210, t: "ProductSelected", s: "B3: ₹35"},
    pay: {x: 780, y: 110, w: 210, t: "CollectingMoney", s: "₹20 of ₹35"},
    disp: {x: 780, y: 350, w: 210, t: "Dispensing", s: "motor on"},
    change: {x: 450, y: 350, w: 210, t: "ReturningChange", s: "₹15"},
    inv: {x: 1100, y: 230, w: 190, t: "Inventory", s: "slots + coins"}
  },
  edges: [["idle","sel"],["sel","pay"],["pay","disp"],["disp","change"],["change","idle"],["pay","inv"]],
  code: {
    states: {f: "States and events", l: "text", c: `Events: selectProduct, insertCoin/Note, cancel, dispenseDone
Idle -> ProductSelected -> CollectingMoney -> Dispensing -> ReturningChange -> Idle
Invalid events in a state are rejected (insert money while Dispensing?)`},
    pattern: {f: "State pattern", l: "java", c: `interface MachineState {
    MachineState select(Machine m, String slot);
    MachineState insert(Machine m, Money money);
    MachineState cancel(Machine m);
}
class CollectingMoney implements MachineState {
    public MachineState insert(Machine m, Money money) {
        m.addCredit(money);
        return m.credit().gte(m.selected().price()) ? new Dispensing() : this;
    }
    public MachineState cancel(Machine m) { m.refund(m.credit()); return new Idle(); }
    public MachineState select(Machine m, String slot) { throw new IllegalStateException(); }
}`},
    change: {f: "Making change", l: "java", c: `// greedy with the coins the machine actually has
List<Coin> change(long amount, Map<Coin, Integer> available) {
    // try largest denomination first; if exact change impossible,
    // reject the purchase BEFORE dispensing ("exact change only")
}`},
    stock: {f: "Inventory checks", l: "text", c: `On select: slot empty -> stay Idle, show "sold out"
Before dispensing: can we make change? If not, refund and cancel.
After dispensing: decrement slot count, add coins to the cash box.`},
    fail: {f: "Failure handling", l: "text", c: `Product stuck (no drop sensor signal): refund, mark slot faulty
Power loss mid-transaction: persist credit, resume or refund on boot
Concurrency: one user at a time; serialise events on the machine`}
  },
  steps: [
    {path: ["idle", "sel", "pay", "disp", "change", "idle"], chip: "lifecycle", code: "states", hl: [0, 1, 2], k: "States",
     t: "List states and events first", b: "A vending machine is a state machine. Writing down the states and which events are valid in each is most of the design.",
     key: "If behaviour depends on \"where we are\", model states explicitly.", set: {inv: {cls: "dim"}}},
    {path: ["idle", "sel"], chip: "select B3", code: "stock", hl: [0], k: "Select",
     t: "Selecting checks stock", b: "Choosing slot B3 checks it isn't empty, then moves to ProductSelected with a price of ₹35.",
     set: {sel: {cls: "good"}, inv: {cls: ""}}},
    {path: ["sel", "pay"], chip: "₹20 inserted", code: "pattern", hl: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], k: "State pattern",
     t: "Each state class handles events its own way", b: "CollectingMoney adds credit and moves to Dispensing once there's enough. Selecting another product here is invalid and rejected in one place, with no if-chains on a status flag.",
     set: {pay: {cls: "good", s: "₹40 of ₹35"}}},
    {path: ["pay", "inv"], chip: "change for ₹5?", code: "change", hl: [0, 1, 2, 3, 4], k: "Change",
     t: "Check change before dispensing", b: "The machine checks it can return ₹5 with the coins it has. If not, it refunds rather than keeping the customer's money.",
     set: {inv: {cls: "good"}}},
    {path: ["pay", "disp", "change", "idle"], chip: "dispense + ₹5", code: "stock", hl: [1, 2], k: "Dispense",
     t: "Dispense, return change, reset", b: "After dispensing, stock and cash are updated and change is returned. The machine goes back to Idle.",
     set: {disp: {cls: "good"}, change: {cls: "good"}}},
    {path: ["disp"], chip: "stuck product", code: "fail", hl: [0, 1, 2], k: "Failures",
     t: "Design for failures", b: "Stuck products, power cuts and invalid inputs each need a defined outcome. Interviewers like candidates who raise these unprompted.",
     set: {disp: {cls: "bad", s: "stuck: refund"}}}
  ]
});

lesson({
  id: "lld-logging", title: "Design a logging framework",
  intro: "Design a small SLF4J-like logger: levels, multiple outputs, formatting, and asynchronous writing that never slows the application down.",
  w: 1240, h: 460,
  nodes: {
    app: {x: 130, y: 230, w: 180, t: "Application", s: "log.info(…)"},
    logger: {x: 420, y: 230, w: 200, t: "Logger", s: "level check"},
    queue: {x: 720, y: 230, w: 200, t: "Ring buffer", s: "async"},
    console: {x: 1060, y: 100, w: 200, t: "ConsoleAppender", s: "JSON layout"},
    file: {x: 1060, y: 230, w: 200, t: "FileAppender", s: "rolling"},
    remote: {x: 1060, y: 360, w: 200, t: "RemoteAppender", s: "batched"}
  },
  edges: [["app","logger"],["logger","queue"],["queue","console"],["queue","file"],["queue","remote"]],
  code: {
    api: {f: "API", l: "java", c: `Logger log = LoggerFactory.getLogger(JobService.class);
log.info("job {} closed by {}", jobId, techId);   // parameterised: no string
log.debug("payload {}", hugeObject);               // built unless enabled`},
    level: {f: "Levels", l: "java", c: `enum Level { TRACE, DEBUG, INFO, WARN, ERROR }
void log(Level lvl, String fmt, Object... args) {
    if (lvl.ordinal() < effectiveLevel.ordinal()) return;   // cheap early exit
    LogEvent e = new LogEvent(Instant.now(), lvl, name, fmt, args, Thread.currentThread().getName());
    dispatcher.publish(e);
}
// Levels per logger name, inherited: com.acme = INFO, com.acme.jobs = DEBUG`},
    appenders: {f: "Appenders and layouts", l: "java", c: `interface Appender { void append(LogEvent e); }
interface Layout   { String format(LogEvent e); }      // pattern or JSON
class FileAppender implements Appender {
    // rolls over at 100 MB or daily; keeps 7 files
}
// Strategy for layouts, Observer-like fan-out to appenders`},
    async: {f: "Async writing", l: "text", c: `Application threads put events on a bounded ring buffer and return.
A background thread drains it to the appenders.
Buffer full? Policy: block (never lose), or drop DEBUG/INFO (never slow down).
Flush on shutdown so the last lines aren't lost.`},
    mdc: {f: "Context (MDC)", l: "java", c: `MDC.put("traceId", traceId);  MDC.put("jobId", "731");
// copied into every LogEvent on this thread; rendered as JSON fields
// Must be cleared after the request (thread pools reuse threads!)`},
    safety: {f: "Safety", l: "text", c: `Never let logging throw into business code
Mask secrets (passwords, tokens, card numbers) in layouts
Parameterised messages: no string building when the level is off`}
  },
  steps: [
    {path: ["app", "logger"], chip: "log.info(…)", code: "api", hl: [0, 1, 2], k: "API",
     t: "A tiny API with parameterised messages", b: "Callers get a logger per class and log with placeholders. The message is only formatted if the level is enabled.",
     set: {queue: {cls: "dim"}, console: {cls: "dim"}, file: {cls: "dim"}, remote: {cls: "dim"}}},
    {path: ["logger"], chip: "DEBUG < INFO: skip", code: "level", hl: [0, 1, 2, 3, 4, 5, 6], k: "Levels",
     t: "Level checks come first and are cheap", b: "If the event's level is below the logger's effective level, return immediately. Levels are configured per package and inherited by sub-packages.",
     key: "Disabled log statements should cost almost nothing.", set: {logger: {cls: "good"}}},
    {path: ["logger", "queue"], chip: "enqueue", code: "async", hl: [0, 1, 2, 3], k: "Async",
     t: "Hand events to a background writer", b: "The calling thread puts the event on a bounded buffer and returns. A writer thread does the slow I/O. When the buffer is full, choose deliberately between blocking and dropping low-priority logs.",
     set: {queue: {cls: "good"}}},
    {path: ["queue", "console", "queue", "file", "queue", "remote"], chip: "fan out", code: "appenders", hl: [0, 1, 2, 3, 4, 5], k: "Appenders",
     t: "Appenders write; layouts format", b: "Each appender sends events to one destination, using a pluggable layout: a readable pattern for files, JSON for log collectors. Files roll over by size or date.",
     set: {console: {cls: "good"}, file: {cls: "good"}, remote: {cls: "good"}}},
    {path: ["app", "logger"], chip: "traceId=4bf9…", code: "mdc", hl: [0, 1, 2], k: "Context",
     t: "Attach request context automatically", b: "A per-thread context map adds fields like trace id and job id to every line. It must be cleared after each request, because pooled threads are reused."},
    {path: ["logger", "queue"], chip: "mask secrets", code: "safety", hl: [0, 1, 2], k: "Safety",
     t: "Logging must never hurt the app", b: "Logging failures are swallowed, secrets are masked, and nothing is formatted unnecessarily."}
  ]
});

lesson({
  id: "lld-kvstore", title: "Design a thread-safe key-value store with TTL",
  intro: "An in-memory cache with get, put with expiry, and delete, safe under many threads, that removes expired entries without scanning everything.",
  w: 1240, h: 460,
  nodes: {
    threads: {x: 130, y: 230, w: 190, t: "Threads", s: "get / put / delete"},
    map: {x: 500, y: 110, w: 250, t: "ConcurrentHashMap", s: "key → (value, expiresAt)"},
    heap: {x: 500, y: 350, w: 250, t: "Expiry queue", s: "DelayQueue / heap"},
    sweeper: {x: 920, y: 350, w: 220, t: "Sweeper thread", s: "removes expired"},
    lazy: {x: 920, y: 110, w: 220, t: "Lazy check", s: "on every get"}
  },
  edges: [["threads","map"],["map","heap"],["heap","sweeper"],["sweeper","map"],["map","lazy"]],
  code: {
    api: {f: "API", l: "java", c: `interface KvStore<K, V> {
    Optional<V> get(K key);
    void put(K key, V value, Duration ttl);
    void delete(K key);
}`},
    entry: {f: "Entries", l: "java", c: `record Entry<V>(V value, long expiresAtNanos) {
    boolean expired(long now) { return now - expiresAtNanos >= 0; }
}
private final ConcurrentHashMap<K, Entry<V>> map = new ConcurrentHashMap<>();`},
    get: {f: "get with lazy expiry", l: "java", c: `public Optional<V> get(K key) {
    Entry<V> e = map.get(key);
    if (e == null) return Optional.empty();
    if (e.expired(clock.nanos())) {
        map.remove(key, e);           // remove only if it's still THIS entry
        return Optional.empty();
    }
    return Optional.of(e.value());
}`},
    sweep: {f: "Active expiry", l: "java", c: `record Expiry<K>(K key, long at) implements Delayed { ... }
private final DelayQueue<Expiry<K>> expiries = new DelayQueue<>();

// background thread
while (running) {
    Expiry<K> x = expiries.take();                 // blocks until the earliest expires
    map.computeIfPresent(x.key(), (k, e) -> e.expired(clock.nanos()) ? null : e);
}
// put() adds an Expiry; a later put with a new TTL leaves a stale Expiry: harmless`},
    why: {f: "Why both", l: "text", c: `Lazy expiry alone: keys never read again stay in memory forever.
Sweeper alone: a get between expiry and sweep returns stale data.
Together: correct reads AND bounded memory. (Redis does the same:
lazy deletion plus periodic sampling.)`},
    ext: {f: "Extensions", l: "text", c: `Max size with LRU eviction (LinkedHashMap access order under a lock,
or use Caffeine). Persistence: append-only log + snapshots.
Stats: hit/miss counters with LongAdder.`}
  },
  steps: [
    {path: ["threads", "map"], chip: "API", code: "api", hl: [0, 1, 2, 3, 4], k: "API",
     t: "Define the operations", b: "get, put with a TTL, and delete. Clarify whether TTL is optional and what happens on put of an existing key: it replaces the value and the TTL.",
     set: {heap: {cls: "dim"}, sweeper: {cls: "dim"}, lazy: {cls: "dim"}}},
    {path: ["threads", "map"], chip: "(value, expiresAt)", code: "entry", hl: [0, 1, 2, 3], k: "Storage",
     t: "Store the expiry with each value", b: "A ConcurrentHashMap gives thread-safe access with fine-grained locking. Each entry carries its expiry time from a monotonic clock.",
     set: {map: {cls: "good"}}},
    {path: ["threads", "map", "lazy"], chip: "expired? remove", code: "get", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Lazy",
     t: "Lazy expiry on read", b: "get checks the entry's expiry. Expired entries are removed and treated as missing. remove(key, entry) avoids deleting a fresher value another thread just put.",
     key: "Conditional remove prevents deleting someone else's newer write.", set: {lazy: {cls: "good"}}},
    {path: ["map", "heap", "sweeper", "map"], chip: "earliest expiry", code: "sweep", hl: [0, 1, 3, 4, 5, 6, 7, 8], k: "Active",
     t: "A sweeper removes keys nobody reads", b: "A DelayQueue orders pending expiries by time. A background thread wakes exactly when the next one is due and removes the key if it's really expired, with no full scans.",
     set: {heap: {cls: "good"}, sweeper: {cls: "good"}}},
    {path: ["lazy", "sweeper"], chip: "lazy + active", code: "why", hl: [0, 1, 2, 3], k: "Why both",
     t: "Both mechanisms are needed", b: "Lazy checks keep reads correct; the sweeper keeps memory bounded. Redis combines the same two ideas."},
    {path: ["map"], chip: "LRU, stats", code: "ext", hl: [0, 1, 2], k: "Extensions",
     t: "Size limits and metrics come next", b: "Adding a maximum size needs an eviction policy like LRU. In production, Caffeine already implements all of this very well."}
  ]
});

lesson({
  id: "lld-notify", title: "Design a notification service",
  intro: "Send job updates by SMS, email and push, respecting each user's preferences and quiet hours, with templates, retries and no duplicates.",
  w: 1240, h: 470,
  nodes: {
    src: {x: 130, y: 235, w: 190, t: "Event", s: "JobAssigned 731"},
    svc: {x: 420, y: 235, w: 210, t: "NotificationService", s: "who, how, what"},
    prefs: {x: 420, y: 400, w: 210, t: "Preferences", s: "channels, quiet hours"},
    tmpl: {x: 420, y: 80, w: 210, t: "Templates", s: "per channel, locale"},
    sms: {x: 930, y: 100, w: 200, t: "SmsChannel", s: "provider A → B"},
    email: {x: 930, y: 235, w: 200, t: "EmailChannel", s: "SMTP / API"},
    push: {x: 930, y: 370, w: 200, t: "PushChannel", s: "FCM / APNs"}
  },
  edges: [["src","svc"],["svc","prefs"],["svc","tmpl"],["svc","sms"],["svc","email"],["svc","push"]],
  code: {
    model: {f: "Model", l: "java", c: `record Notification(String id, String userId, String type,
                    Map<String, Object> data, Priority priority) { }
interface Channel { ChannelType type(); DeliveryResult send(Recipient r, Rendered msg); }
// Sms, Email, Push implementations; new channel = new class (Strategy)`},
    prefs: {f: "Preferences", l: "text", c: `user 18: JobAssigned -> push + SMS; Marketing -> email only
quiet hours 22:00-07:00 IST: defer non-urgent, send URGENT anyway
unsubscribed from email -> never email (legal requirement)`},
    tmpl: {f: "Templates", l: "text", c: `job_assigned.sms.en:  "Job {{jobId}} assigned to you at {{depot}}. Start by {{due}}."
job_assigned.sms.hi:  Hindi version
job_assigned.email.en: subject + HTML body
Rendered per channel and locale; data comes from the event.`},
    send: {f: "Sending reliably", l: "java", c: `// one queue (or topic) per channel, workers per channel
void process(Delivery d) {
    if (!dedup.firstTime(d.notificationId() + ":" + d.channel())) return;
    try { channel(d).send(d.recipient(), d.message()); markSent(d); }
    catch (TransientException e) { retryLater(d, backoff(d.attempt())); }
    catch (PermanentException e) { markFailed(d); }     // invalid number, etc.
}`},
    failover: {f: "Provider failover", l: "text", c: `SMS provider A returns errors -> circuit breaker opens ->
route to provider B. Per-channel rate limits (providers cap throughput).
Delivery receipts (webhooks) update status: SENT -> DELIVERED / FAILED.`},
    ext: {f: "Extensions", l: "text", c: `Digests: batch low-priority notifications into one email
Priority queues so OTPs never wait behind marketing
In-app inbox with read/unread
Analytics: delivery and open rates per template`}
  },
  steps: [
    {path: ["src", "svc"], chip: "JobAssigned", code: "model", hl: [0, 1, 2, 3], k: "Model",
     t: "Events in, notifications out", b: "Other services publish events; the notification service decides who to tell, how and what to say. Channels implement one interface, so adding WhatsApp later is one class.",
     set: {sms: {cls: "dim"}, email: {cls: "dim"}, push: {cls: "dim"}}},
    {path: ["svc", "prefs"], chip: "user 18 prefs", code: "prefs", hl: [0, 1, 2], k: "Preferences",
     t: "Respect preferences and quiet hours", b: "Each user chooses channels per notification type. Non-urgent messages wait out quiet hours; unsubscribes are always honoured.",
     key: "Preferences are both a product feature and a legal requirement.", set: {prefs: {cls: "good"}}},
    {path: ["svc", "tmpl"], chip: "render en / hi", code: "tmpl", hl: [0, 1, 2, 3], k: "Templates",
     t: "Render per channel and language", b: "Templates live outside code, per channel and locale. An SMS needs a short text; an email needs a subject and HTML.",
     set: {tmpl: {cls: "good"}}},
    {path: ["svc", "push", "svc", "sms"], chip: "queue per channel", code: "send", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Send",
     t: "Send through queues, idempotently", b: "Deliveries go to per-channel queues. Workers dedupe by notification and channel, retry transient failures with backoff, and record permanent ones.",
     set: {push: {cls: "good"}, sms: {cls: "good"}}},
    {path: ["svc", "sms"], chip: "provider A down", code: "failover", hl: [0, 1, 2, 3], k: "Failover",
     t: "Fail over between providers", b: "When an SMS provider fails, a circuit breaker routes traffic to a backup. Delivery receipts from providers update the final status.",
     set: {sms: {cls: "good", s: "via provider B"}}},
    {path: ["svc", "email"], chip: "extensions", code: "ext", hl: [0, 1, 2, 3], k: "Extend",
     t: "Prioritise and batch", b: "Priority queues keep OTPs fast, digests reduce noise, and an in-app inbox and analytics round out the system.",
     set: {email: {cls: "good"}}}
  ]
});
