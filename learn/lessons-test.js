// Module 15, testing.

lesson({
  id: "test-pyramid", title: "The test pyramid",
  intro: "How many tests of each kind? Many fast unit tests, fewer integration tests, a handful of end-to-end tests. See why the shape matters, and what goes wrong when it's inverted.",
  w: 1240, h: 470,
  nodes: {
    e2e: {x: 400, y: 90, w: 240, t: "End-to-end", s: "~10, minutes"},
    integ: {x: 400, y: 230, w: 380, t: "Integration", s: "~200, seconds each"},
    unit: {x: 400, y: 370, w: 560, t: "Unit", s: "~2,000, milliseconds each"},
    ice: {x: 1010, y: 230, w: 260, t: "Ice-cream cone", s: "mostly UI tests"}
  },
  edges: [["e2e","integ"],["integ","unit"]],
  code: {
    unit: {f: "Unit tests", l: "text", c: `One class or function, dependencies faked
Milliseconds each; thousands run on every save
Pinpoint failures exactly; great for business rules and edge cases
e.g. IncentiveCalculator with 40 scenarios`},
    integ: {f: "Integration tests", l: "text", c: `Real collaborators: Spring context slices, a real PostgreSQL
(Testcontainers), Kafka, HTTP with a mocked downstream (WireMock)
Catch wiring, SQL, serialization and configuration mistakes
Seconds each; hundreds run in CI`},
    e2e: {f: "End-to-end tests", l: "text", c: `The deployed system through its real UI or API: login, close a job,
check the invoice appears. Highest confidence per test, but slow,
flaky and hard to debug. Keep a few for critical journeys only.`},
    ice: {f: "The inverted pyramid", l: "text", c: `Mostly manual or UI-driven tests, few unit tests:
CI takes an hour, fails randomly, and a red build says "something
broke somewhere". Teams stop trusting and stop running tests.`},
    shape: {f: "Getting the shape right", l: "text", c: `Test each behaviour at the LOWEST level that can catch the bug.
Push edge cases down to unit tests; use integration tests for
boundaries (DB, HTTP, messaging); e2e only for key journeys.
Modern variant ("testing trophy"): more integration, fewer mocks.`}
  },
  steps: [
    {path: ["unit"], chip: "2,000 in 20 s", code: "unit", hl: [0, 1, 2, 3], k: "Unit",
     t: "A wide base of fast unit tests", b: "Unit tests check one class with dependencies faked. They're so fast that thousands run on every change, and a failure points at the exact rule that broke.",
     set: {integ: {cls: "dim"}, e2e: {cls: "dim"}, ice: {cls: "dim"}, unit: {cls: "good"}}},
    {path: ["unit", "integ"], chip: "real DB, real HTTP", code: "integ", hl: [0, 1, 2, 3], k: "Integration",
     t: "Integration tests check the seams", b: "Many bugs live between components: SQL, JSON mapping, configuration, transactions. Integration tests run real databases and brokers in containers.",
     set: {integ: {cls: "good"}}},
    {path: ["integ", "e2e"], chip: "close a job end to end", code: "e2e", hl: [0, 1, 2], k: "End-to-end",
     t: "A few end-to-end tests for critical journeys", b: "They exercise the deployed system like a user. Valuable but slow and brittle, so keep only a handful for the journeys that matter most.",
     set: {e2e: {cls: "good"}}},
    {path: ["ice"], chip: "inverted", code: "ice", hl: [0, 1, 2], k: "Anti-pattern",
     t: "An inverted pyramid erodes trust", b: "Mostly slow UI tests mean hour-long builds, random failures and vague signals. People stop trusting the suite.",
     key: "Fast, reliable feedback is the whole point of a test suite.", set: {ice: {cls: "bad"}}},
    {path: ["e2e", "integ", "unit"], chip: "lowest level that works", code: "shape", hl: [0, 1, 2, 3], k: "Shape",
     t: "Test each behaviour at the lowest level possible", b: "Edge cases belong in unit tests, boundaries in integration tests, and a few journeys end to end. Many teams favour more integration tests now that containers make them fast.",
     set: {ice: {cls: "dim"}}}
  ]
});

lesson({
  id: "test-junit", title: "JUnit 5 and Mockito",
  intro: "Unit-test the incentive calculator: arrange data, act, assert, with parameterised cases and a mocked attendance repository. Plus the mocking mistakes that make tests useless.",
  w: 1240, h: 450,
  nodes: {
    test: {x: 140, y: 225, w: 210, t: "IncentiveTest", s: "JUnit 5"},
    sut: {x: 520, y: 225, w: 230, t: "IncentiveCalculator", s: "class under test"},
    mock: {x: 900, y: 110, w: 230, t: "AttendanceRepo", s: "Mockito mock"},
    assert: {x: 900, y: 350, w: 230, t: "Assertions", s: "AssertJ"}
  },
  edges: [["test","sut"],["sut","mock"],["test","assert"]],
  code: {
    basic: {f: "IncentiveCalculatorTest.java", l: "java", c: `@ExtendWith(MockitoExtension.class)
class IncentiveCalculatorTest {
    @Mock AttendanceRepository attendance;
    @InjectMocks IncentiveCalculator calculator;

    @Test
    void fullAttendanceEarnsBonus() {
        // arrange
        when(attendance.daysPresent("t-18", NOV_2026)).thenReturn(26);
        // act
        Money incentive = calculator.forMonth("t-18", NOV_2026, hours(180));
        // assert
        assertThat(incentive).isEqualTo(Money.of(4_500));
    }
}`},
    param: {f: "Parameterised tests", l: "java", c: `@ParameterizedTest(name = "{0} days, {1} h -> ₹{2}")
@CsvSource({
    "26, 180, 4500",     // full attendance bonus
    "20, 180, 3000",     // below threshold: no bonus
    "26,   0,    0",     // no hours, no incentive
    "0,    0,    0"
})
void incentiveTable(int days, int hours, long expected) { ... }`},
    verify: {f: "Verifying interactions", l: "java", c: `verify(notifier).send(argThat(m -> m.techId().equals("t-18")));
verify(notifier, never()).send(any());
// Verify interactions only when the interaction IS the behaviour
// (a notification sent); otherwise assert on returned values/state.`},
    bad: {f: "Mocking mistakes", l: "text", c: `Mocking the class under test, or value objects (Money, LocalDate)
Mocking what you don't own (HTTP clients, JPA) -> use real or fakes
Tests that only re-state the implementation (verify every call)
-> refactors break tests although behaviour didn't change`},
    good: {f: "Good unit tests", l: "text", c: `Name the behaviour: fullAttendanceEarnsBonus, not testCalc1
One reason to fail; no logic (loops, ifs) in the test
Fast and deterministic: inject Clock, no sleeps, no real time
Arrange / Act / Assert visible at a glance`}
  },
  steps: [
    {path: ["test", "sut"], chip: "arrange, act, assert", code: "basic", hl: [5, 6, 7, 8, 9, 10, 11, 12, 13], k: "Structure",
     t: "Arrange, act, assert", b: "Set up the inputs, call the method once, then check the result. A descriptive name says which behaviour is tested.",
     set: {mock: {cls: "dim"}, assert: {cls: "dim"}, sut: {cls: "good"}}},
    {path: ["sut", "mock"], chip: "when(...).thenReturn(26)", code: "basic", hl: [0, 1, 2, 3, 8], k: "Mock",
     t: "Mock the dependency, not the subject", b: "Mockito replaces the attendance repository with a stub returning 26 days. The calculator itself runs for real.",
     set: {mock: {cls: "good"}}},
    {path: ["test", "assert"], chip: "isEqualTo(4,500)", code: "basic", hl: [12, 13], k: "Assert",
     t: "Assert on outcomes", b: "AssertJ's fluent assertions check the returned incentive and give readable failure messages.",
     set: {assert: {cls: "good"}}},
    {path: ["test", "sut"], chip: "4 cases, 1 test", code: "param", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Parameterised",
     t: "Cover many cases with one parameterised test", b: "A table of inputs and expected outputs tests boundaries and edge cases compactly, each reported separately.",
     key: "Edge cases are cheapest to cover in unit tests."},
    {path: ["sut", "mock"], chip: "verify(...)", code: "verify", hl: [0, 1, 2, 3], k: "Verify",
     t: "Verify interactions only when they're the point", b: "When the behaviour is \"a notification is sent\", verify it. Otherwise check results; over-verifying ties tests to implementation details."},
    {path: ["test"], chip: "over-mocking", code: "bad", hl: [0, 1, 2, 3], k: "Pitfalls",
     t: "Avoid the common mocking traps", b: "Don't mock value objects or types you don't own, and don't write tests that just mirror the code. Such tests break on every refactor and catch few bugs.",
     set: {test: {cls: "bad"}}},
    {path: ["test", "sut"], chip: "fast, named, focused", code: "good", hl: [0, 1, 2, 3], k: "Good tests",
     t: "Good unit tests are boring", b: "Clear names, one reason to fail, no logic, injected clocks, and an obvious arrange-act-assert shape.",
     set: {test: {cls: "good"}}}
  ]
});

lesson({
  id: "test-slices", title: "Spring test slices",
  intro: "@SpringBootTest starts the whole application, which is slow. Test slices start only the part you're testing: the web layer, JPA, or JSON mapping.",
  w: 1240, h: 460,
  nodes: {
    full: {x: 150, y: 230, w: 230, t: "@SpringBootTest", s: "whole context, ~8 s"},
    web: {x: 600, y: 80, w: 250, t: "@WebMvcTest", s: "controllers only"},
    jpa: {x: 600, y: 200, w: 250, t: "@DataJpaTest", s: "repositories + DB"},
    json: {x: 600, y: 320, w: 250, t: "@JsonTest", s: "Jackson mapping"},
    client: {x: 600, y: 430, w: 250, t: "@RestClientTest", s: "HTTP clients"},
    cache: {x: 1060, y: 230, w: 220, t: "Context cache", s: "reuse between tests"}
  },
  edges: [["full","web"],["full","jpa"],["full","json"],["full","client"],["full","cache"]],
  code: {
    full: {f: "@SpringBootTest", l: "java", c: `@SpringBootTest(webEnvironment = RANDOM_PORT)
class CloseJobFlowTest { ... }
// Everything: all beans, DB, Kafka config... realistic but slow.
// Use for a few full-flow tests, not for every controller.`},
    web: {f: "@WebMvcTest", l: "java", c: `@WebMvcTest(JobController.class)
class JobControllerTest {
    @Autowired MockMvc mvc;
    @MockitoBean JobService jobs;          // Boot 3.4+ (was @MockBean)

    @Test void closeReturns404ForUnknownJob() throws Exception {
        when(jobs.close(999)).thenThrow(new JobNotFound(999));
        mvc.perform(post("/jobs/999/close"))
           .andExpect(status().isNotFound())
           .andExpect(jsonPath("$.title").value("Not Found"));
    }
}`},
    jpa: {f: "@DataJpaTest", l: "java", c: `@DataJpaTest
@AutoConfigureTestDatabase(replace = NONE)   // use the Testcontainers DB
class JobRepositoryTest {
    @Autowired JobRepository repo;
    @Test void findsOpenJobsForDepot() { ... }
}
// JPA, Flyway and repositories only; each test rolls back`},
    json: {f: "@JsonTest", l: "java", c: `@JsonTest
class JobDtoJsonTest {
    @Autowired JacksonTester<JobDto> json;
    @Test void writesDatesAsIso() throws Exception {
        assertThat(json.write(dto)).extractingJsonPathStringValue("$.closedAt")
            .isEqualTo("2026-12-20T10:15:00Z");
    }
}`},
    cache: {f: "Context caching", l: "text", c: `Spring caches application contexts across test classes with the
SAME configuration. Every distinct @MockitoBean set or property
combination creates a new context -> slow suites.
Share base test classes; keep configurations few.`}
  },
  steps: [
    {path: ["full"], chip: "~8 s startup", code: "full", hl: [0, 1, 2, 3], k: "Full context",
     t: "@SpringBootTest loads everything", b: "It starts the full application, which is realistic but slow. Use it for a few end-to-end flows inside the service.",
     set: {web: {cls: "dim"}, jpa: {cls: "dim"}, json: {cls: "dim"}, client: {cls: "dim"}, cache: {cls: "dim"}, full: {cls: "good"}}},
    {path: ["full", "web"], chip: "MockMvc", code: "web", hl: [0, 1, 2, 3, 5, 6, 7, 8, 9, 10], k: "Web slice",
     t: "@WebMvcTest tests controllers alone", b: "Only the web layer starts: controllers, advice, validation and JSON. Services are mocked. You test routing, status codes, validation and error bodies in milliseconds per test.",
     key: "Slices start only what the test needs.", set: {web: {cls: "good"}}},
    {path: ["full", "jpa"], chip: "real PostgreSQL", code: "jpa", hl: [0, 1, 2, 3, 4, 5, 6], k: "JPA slice",
     t: "@DataJpaTest tests repositories and queries", b: "Only JPA, migrations and repositories start, against a real database from Testcontainers, with each test rolled back.",
     set: {jpa: {cls: "good"}}},
    {path: ["full", "json"], chip: "JacksonTester", code: "json", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "JSON slice",
     t: "@JsonTest checks serialisation", b: "Dates, field names and null handling are part of the API contract; JSON tests pin them down.",
     set: {json: {cls: "good"}}},
    {path: ["full", "client"], chip: "MockRestServiceServer", code: "json", hl: [0], k: "Client slice",
     t: "@RestClientTest checks outgoing calls", b: "It tests your HTTP client code against a mock server: URLs, headers and error handling.",
     set: {client: {cls: "good"}}},
    {path: ["full", "cache"], chip: "reuse contexts", code: "cache", hl: [0, 1, 2, 3], k: "Speed",
     t: "Keep test configurations few", b: "Spring reuses contexts between tests with identical configuration. Each unique set of mocks or properties forces a new, slow context start.",
     set: {cache: {cls: "good"}}}
  ]
});

lesson({
  id: "test-rest", title: "Testing REST APIs",
  intro: "Test the jobs API from the outside: the full HTTP stack against a real database, with a downstream service stubbed, checking status codes, bodies, errors and security.",
  w: 1240, h: 460,
  nodes: {
    test: {x: 140, y: 230, w: 200, t: "API test", s: "RestTestClient / MockMvc"},
    app: {x: 520, y: 230, w: 220, t: "jobs app", s: "real Spring context"},
    db: {x: 900, y: 110, w: 220, t: "PostgreSQL", s: "Testcontainers"},
    wire: {x: 900, y: 350, w: 220, t: "WireMock", s: "stub pricing-svc"}
  },
  edges: [["test","app"],["app","db"],["app","wire"]],
  code: {
    setup: {f: "Setup", l: "java", c: `@SpringBootTest(webEnvironment = RANDOM_PORT)
@Testcontainers
class JobsApiTest {
    @Container @ServiceConnection
    static PostgreSQLContainer<?> pg = new PostgreSQLContainer<>("postgres:16");

    @RegisterExtension
    static WireMockExtension pricing = WireMockExtension.newInstance().build();

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) {
        r.add("pricing.base-url", pricing::baseUrl);
    }
    @Autowired WebTestClient http;
}`},
    happy: {f: "Happy path", l: "java", c: `@Test void closeJobReturnsClosedJob() {
    long id = givenOpenJobWithTasksDone();
    http.post().uri("/jobs/{id}/close", id).headers(asSupervisor())
        .exchange()
        .expectStatus().isOk()
        .expectBody().jsonPath("$.status").isEqualTo("CLOSED");
}`},
    errors: {f: "Errors and validation", l: "java", c: `http.post().uri("/jobs/{id}/close", jobWithOpenTasks).headers(asSupervisor())
    .exchange()
    .expectStatus().isEqualTo(409)
    .expectBody().jsonPath("$.type").isEqualTo("https://api.acme.com/errors/tasks-open");`},
    stub: {f: "Stubbing a dependency", l: "java", c: `pricing.stubFor(get(urlPathMatching("/quotes/.*"))
    .willReturn(aResponse().withFixedDelay(2_000)));   // slow pricing
// assert the API still answers within its timeout, using a fallback price`},
    sec: {f: "Security tests", l: "text", c: `No token -> 401; technician closing a job -> 403;
supervisor from another depot -> 404/403 (object-level check!)
These tests catch the most damaging API bugs.`},
    data: {f: "Test data", l: "text", c: `Each test creates the data it needs (builders/fixtures),
no shared mutable dataset; clean up or use unique ids.
Tests must pass in any order and in parallel.`}
  },
  steps: [
    {path: ["test", "app", "db", "app", "wire"], chip: "real app, real DB", code: "setup", hl: [0, 1, 2, 3, 4, 6, 7, 9, 10, 11, 12, 13], k: "Setup",
     t: "Run the real app against real infrastructure", b: "The test starts the application on a random port, a PostgreSQL container wired in automatically, and WireMock standing in for the pricing service.",
     set: {app: {cls: "good"}, db: {cls: "good"}, wire: {cls: "good"}}},
    {path: ["test", "app", "db"], chip: "POST /jobs/731/close", code: "happy", hl: [0, 1, 2, 3, 4, 5], k: "Happy path",
     t: "Test the main behaviour over HTTP", b: "Create the needed data, call the endpoint as a supervisor, and check the status code and response body.",
     set: {test: {cls: "good"}}},
    {path: ["test", "app"], chip: "409 problem+json", code: "errors", hl: [0, 1, 2, 3], k: "Errors",
     t: "Test the error contract too", b: "Closing a job with open tasks must return 409 with the documented error type. Clients depend on error shapes as much as success ones.",
     key: "Error responses are part of the API: test them."},
    {path: ["app", "wire"], chip: "pricing 2 s slow", code: "stub", hl: [0, 1, 2], k: "Dependencies",
     t: "Simulate misbehaving dependencies", b: "WireMock makes pricing slow or failing on demand, proving that timeouts and fallbacks actually work.",
     set: {wire: {cls: "bad", s: "slow on purpose"}}},
    {path: ["test", "app"], chip: "401 / 403 / 404", code: "sec", hl: [0, 1, 2], k: "Security",
     t: "Test who may do what", b: "Missing tokens, wrong roles and other depots' objects must all be rejected. These tests catch the most serious API bugs.",
     set: {wire: {cls: "good", s: "stub pricing-svc"}}},
    {path: ["test", "db"], chip: "own data per test", code: "data", hl: [0, 1, 2], k: "Data",
     t: "Each test owns its data", b: "Tests create what they need and don't depend on each other, so they run in any order and in parallel."}
  ]
});

lesson({
  id: "test-contract", title: "Contract testing between services",
  intro: "The billing team renames a field in its API and the jobs service breaks in production, though both teams' tests passed. Consumer-driven contracts catch this before deployment.",
  w: 1240, h: 460,
  nodes: {
    consumer: {x: 140, y: 230, w: 210, t: "jobs-svc", s: "consumer"},
    contract: {x: 520, y: 230, w: 220, t: "Contract", s: "expected requests"},
    broker: {x: 520, y: 400, w: 220, t: "Pact Broker", s: "shared contracts"},
    provider: {x: 900, y: 230, w: 220, t: "billing-svc", s: "provider"},
    ci: {x: 900, y: 400, w: 220, t: "can-i-deploy", s: "CI gate"}
  },
  edges: [["consumer","contract"],["contract","broker"],["broker","provider"],["provider","ci"]],
  code: {
    gap: {f: "The gap", l: "text", c: `jobs-svc tests: mock billing returning {"invoiceId": 88, "total": 1499}
billing-svc tests: return {"invoiceId": 88, "amount": 1499}  (renamed)
Both green. Production: jobs reads null total -> broken invoices.
Mocks encode assumptions that nobody checks against reality.`},
    pact: {f: "Consumer test writes the contract (Pact)", l: "java", c: `@Pact(consumer = "jobs-svc", provider = "billing-svc")
V4Pact invoiceForJob(PactDslWithProvider b) {
    return b.given("job 731 is closed")
        .uponReceiving("create invoice for job 731")
        .path("/invoices").method("POST").body(new PactDslJsonBody().integerType("jobId", 731))
        .willRespondWith().status(201)
        .body(new PactDslJsonBody().integerType("invoiceId").decimalType("total"))
        .toPact(V4Pact.class);
}`},
    verify: {f: "Provider verifies it", l: "java", c: `@Provider("billing-svc") @PactBroker
class BillingContractVerificationTest {
    @State("job 731 is closed") void jobClosed() { /* set up data */ }
    @TestTemplate @ExtendWith(PactVerificationInvocationContextProvider.class)
    void verify(PactVerificationContext ctx) { ctx.verifyInteraction(); }
}
// Replays the consumer's requests against the REAL provider`},
    fail: {f: "The rename is caught", l: "text", c: `Verification fails: body missing field "total"
-> billing-svc's build goes red BEFORE deployment
-> they keep "total" (or coordinate a migration with jobs-svc)`},
    gate: {f: "Deploy gate", l: "bash", c: `pact-broker can-i-deploy --pacticipant billing-svc --version 3.8.0 --to-environment production
# yes only if 3.8.0 satisfies every contract of consumers in production`},
    when: {f: "When to use", l: "text", c: `Many services owned by different teams, deployed independently
Cheaper and faster than end-to-end environments for compatibility
For events: message pacts (contract on the event payload)
Alternative: Spring Cloud Contract (provider-driven, Java-centric)`}
  },
  steps: [
    {path: ["consumer", "provider"], chip: "both green, prod red", code: "gap", hl: [0, 1, 2, 3], k: "The gap",
     t: "Mocks hide integration breakage", b: "Each team tests against its own assumptions. Billing renamed a field; the jobs service's mock still returns the old one. Both test suites pass and production breaks.",
     set: {contract: {cls: "dim"}, broker: {cls: "dim"}, ci: {cls: "dim"}, provider: {cls: "bad"}}},
    {path: ["consumer", "contract"], chip: "Pact", code: "pact", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Consumer",
     t: "The consumer records what it needs", b: "The jobs service's test describes the request it sends and the response fields it relies on. Running it produces a contract file.",
     key: "Consumers define the contract: only what they actually use.", set: {provider: {cls: ""}, contract: {cls: "good"}}},
    {path: ["contract", "broker"], chip: "publish", code: "pact", hl: [0], k: "Share",
     t: "Contracts are shared through a broker", b: "Contracts are published with the consumer's version, so providers know exactly what each consumer expects.",
     set: {broker: {cls: "good"}}},
    {path: ["broker", "provider"], chip: "replay requests", code: "verify", hl: [0, 1, 2, 3, 4, 5, 6], k: "Provider",
     t: "The provider verifies every contract", b: "The billing service's build replays each consumer's requests against its real code, with provider states setting up data.",
     set: {provider: {cls: "good"}}},
    {path: ["broker", "provider"], chip: "missing \"total\"", code: "fail", hl: [0, 1, 2], k: "Caught",
     t: "The breaking rename fails billing's build", b: "Verification reports the missing field before anything ships. The teams fix it in a pull request instead of an incident.",
     set: {provider: {cls: "bad", s: "build red: caught"}}},
    {path: ["provider", "ci"], chip: "can-i-deploy", code: "gate", hl: [0, 1], k: "Gate",
     t: "Deployment checks compatibility", b: "Before deploying, can-i-deploy confirms the new version satisfies every consumer currently in production.",
     set: {ci: {cls: "good"}, provider: {cls: "good", s: "provider"}}},
    {path: ["consumer", "contract", "provider"], chip: "when", code: "when", hl: [0, 1, 2, 3], k: "When",
     t: "Most useful with many independent teams", b: "Contract tests give fast compatibility checks without shared end-to-end environments, for HTTP and for events."}
  ]
});

lesson({
  id: "test-async", title: "Testing async and event-driven flows",
  intro: "Closing a job publishes JobClosed, and billing creates an invoice a moment later. How do you test something that happens 'eventually' without sleeps and flaky failures?",
  w: 1240, h: 460,
  nodes: {
    test: {x: 140, y: 230, w: 200, t: "Test", s: "close job 731"},
    jobs: {x: 470, y: 110, w: 210, t: "jobs-svc", s: "publishes event"},
    kafka: {x: 470, y: 350, w: 210, t: "Kafka", s: "Testcontainers"},
    billing: {x: 840, y: 230, w: 220, t: "billing listener", s: "creates invoice"},
    check: {x: 1140, y: 230, w: 170, t: "Awaitility", s: "poll until true"}
  },
  edges: [["test","jobs"],["jobs","kafka"],["kafka","billing"],["billing","check"],["test","check"]],
  code: {
    sleep: {f: "The flaky way", l: "java", c: `jobs.close(731);
Thread.sleep(2000);                         // hope 2 s is enough
assertThat(invoices.findByJob(731)).isPresent();
// Too short on a slow CI runner -> random failures
// Too long everywhere -> a slow suite`},
    await: {f: "Awaitility", l: "java", c: `jobs.close(731);
await().atMost(Duration.ofSeconds(10))
       .pollInterval(Duration.ofMillis(100))
       .untilAsserted(() -> assertThat(invoices.findByJob(731)).isPresent());
// Passes as soon as the condition holds (usually ~200 ms),
// fails only after 10 s: fast AND reliable`},
    unit: {f: "Test handlers directly", l: "java", c: `// Most logic doesn't need Kafka at all:
@Test void createsInvoiceForClosedJob() {
    listener.on(new JobClosed(731, CLOSED_AT));     // call the handler
    assertThat(invoices.findByJob(731)).isPresent();
}
@Test void duplicateEventCreatesOneInvoice() {
    listener.on(event); listener.on(event);
    assertThat(invoices.countByJob(731)).isEqualTo(1);   // idempotency!
}`},
    integ: {f: "Integration with real Kafka", l: "java", c: `@SpringBootTest @Testcontainers
class JobClosedFlowIT {
    @Container @ServiceConnection
    static KafkaContainer kafka = new KafkaContainer("apache/kafka-native:3.8.0");
    // close via the API, then await the invoice: proves serialisation,
    // topic names, consumer config and error handling together
}`},
    edge: {f: "Edge cases worth testing", l: "text", c: `Duplicate delivery -> one invoice
Out-of-order events -> older ones ignored
Poison message -> ends up in the DLT, partition keeps flowing
Consumer restart mid-batch -> no lost or doubled effects`}
  },
  steps: [
    {path: ["test", "jobs", "kafka", "billing"], chip: "sleep(2000)", code: "sleep", hl: [0, 1, 2, 3, 4], k: "Flaky",
     t: "Fixed sleeps make async tests flaky and slow", b: "Waiting a fixed time either isn't enough on a slow machine or wastes time everywhere.",
     set: {check: {cls: "dim"}, test: {cls: "bad"}}},
    {path: ["test", "check", "billing"], chip: "until present", code: "await", hl: [0, 1, 2, 3, 4, 5], k: "Await",
     t: "Poll until the condition holds", b: "Awaitility rechecks every 100 ms and passes as soon as the invoice exists, failing only after a generous timeout. Fast in the normal case, robust on slow runners.",
     key: "Wait for a condition, never for a duration.", set: {test: {cls: "good"}, check: {cls: "good"}}},
    {path: ["test", "billing"], chip: "call handler directly", code: "unit", hl: [0, 1, 2, 3, 4, 5, 6, 7, 8], k: "Unit",
     t: "Test handler logic without a broker", b: "Most behaviour, including idempotency, can be tested by calling the listener method directly. Fast and deterministic.",
     set: {billing: {cls: "good"}}},
    {path: ["test", "jobs", "kafka", "billing", "check"], chip: "real Kafka", code: "integ", hl: [0, 1, 2, 3, 4, 5, 6], k: "Integration",
     t: "A few end-to-end flows with a real broker", b: "One integration test through a Kafka container proves serialisation, topic names and consumer configuration fit together.",
     set: {kafka: {cls: "good"}, jobs: {cls: "good"}}},
    {path: ["kafka", "billing"], chip: "dupes, order, poison", code: "edge", hl: [0, 1, 2, 3], k: "Edge cases",
     t: "Test the failure modes of messaging", b: "Duplicates, reordering, poison messages and restarts are normal in production, so they deserve explicit tests."}
  ]
});

lesson({
  id: "test-mutation", title: "Mutation testing",
  intro: "Coverage says 92% of the incentive code is tested. Mutation testing changes the code on purpose and checks whether any test notices. Often, many don't.",
  w: 1240, h: 450,
  nodes: {
    code: {x: 140, y: 225, w: 210, t: "Production code", s: "92% line coverage"},
    pit: {x: 480, y: 225, w: 210, t: "PIT", s: "creates mutants"},
    killed: {x: 860, y: 110, w: 220, t: "Killed", s: "a test failed: good"},
    survived: {x: 860, y: 340, w: 220, t: "Survived", s: "no test noticed"},
    fix: {x: 1150, y: 225, w: 160, t: "Better tests", s: "kill them"}
  },
  edges: [["code","pit"],["pit","killed"],["pit","survived"],["survived","fix"]],
  code: {
    cov: {f: "Coverage isn't enough", l: "java", c: `Money forMonth(...) {
    if (daysPresent >= 24) return base.plus(BONUS);    // covered...
    return base;
}
@Test void runsCalculation() { calculator.forMonth("t-18", NOV, hours(180)); }
// executes every line, asserts NOTHING -> 100% coverage, 0% checking`},
    mutants: {f: "Mutants", l: "text", c: `PIT changes the code slightly and reruns the tests:
  >= 24   ->  > 24          (boundary)
  plus    ->  minus
  return base.plus(BONUS) -> return null
If some test fails, the mutant is KILLED. If all pass, it SURVIVED:
that behaviour isn't really tested.`},
    run: {f: "Running PIT", l: "xml", c: `<plugin>
  <groupId>org.pitest</groupId>
  <artifactId>pitest-maven</artifactId>
  <configuration>
    <targetClasses><param>com.acme.incentive.*</param></targetClasses>
    <mutationThreshold>80</mutationThreshold>
  </configuration>
</plugin>
<!-- mvn test-compile org.pitest:pitest-maven:mutationCoverage -->`},
    report: {f: "A surviving mutant", l: "text", c: `IncentiveCalculator.java:42
  changed conditional boundary (>= to >)  SURVIVED
-> no test checks exactly 24 days. Add one:
   assertThat(calc(24 days)).isEqualTo(base + bonus)`},
    use: {f: "Using it well", l: "text", c: `Slow (runs tests many times): target critical modules
(pricing, incentives, permissions), run incrementally or nightly.
Some mutants are equivalent (no behaviour change): ignore those.`}
  },
  steps: [
    {path: ["code"], chip: "92% covered", code: "cov", hl: [0, 1, 2, 3, 4, 5], k: "Coverage",
     t: "Coverage measures execution, not checking", b: "A test can run every line and assert nothing. Coverage stays high while bugs slip through.",
     set: {pit: {cls: "dim"}, killed: {cls: "dim"}, survived: {cls: "dim"}, fix: {cls: "dim"}, code: {cls: "bad"}}},
    {path: ["code", "pit"], chip: ">= → >", code: "mutants", hl: [0, 1, 2, 3, 4, 5], k: "Mutants",
     t: "Mutation testing plants small bugs", b: "The tool makes small changes, like flipping a boundary or replacing a return value, and reruns the tests for each one.",
     key: "A good test suite fails when the code is wrong.", set: {pit: {cls: "good"}}},
    {path: ["pit", "killed"], chip: "test failed", code: "mutants", hl: [4], k: "Killed",
     t: "Killed mutants show tests that really check", b: "If a test fails, the mutation was detected: that behaviour is genuinely tested.",
     set: {killed: {cls: "good"}}},
    {path: ["pit", "survived"], chip: "all tests pass", code: "report", hl: [0, 1, 2, 3], k: "Survived",
     t: "Surviving mutants reveal weak spots", b: "Changing 'at least 24 days' to 'more than 24' broke nothing, so no test checks the boundary. Precisely the bug that ships.",
     set: {survived: {cls: "bad"}}},
    {path: ["survived", "fix"], chip: "test 24 days exactly", code: "run", hl: [0, 1, 2, 3, 4, 5, 6, 7, 8], k: "Improve",
     t: "Add targeted tests and set a threshold", b: "A boundary test kills the mutant. A mutation score threshold in the build keeps critical modules well tested.",
     set: {fix: {cls: "good"}, survived: {cls: "good", s: "now killed"}, code: {cls: "good", s: "really tested"}}},
    {path: ["pit"], chip: "critical modules", code: "use", hl: [0, 1, 2], k: "Use well",
     t: "Use it where bugs are expensive", b: "Mutation testing is slow, so aim it at pricing, incentives and permissions, and run it incrementally or nightly."}
  ]
});

lesson({
  id: "test-flaky", title: "Flaky tests",
  intro: "The build fails one run in ten, nobody knows why, and people just press rerun. Flaky tests destroy trust in the whole suite. Find the usual causes and fix them.",
  w: 1240, h: 460,
  nodes: {
    ci: {x: 140, y: 230, w: 200, t: "CI build", s: "red 1 run in 10"},
    time: {x: 540, y: 80, w: 250, t: "Time and timing", s: "sleeps, now(), timezones"},
    order: {x: 540, y: 190, w: 250, t: "Shared state", s: "order-dependent tests"},
    async: {x: 540, y: 300, w: 250, t: "Async + concurrency", s: "races"},
    env: {x: 540, y: 410, w: 250, t: "Environment", s: "ports, network, data"},
    fix: {x: 1010, y: 230, w: 220, t: "Quarantine + fix", s: "own it"}
  },
  edges: [["ci","time"],["ci","order"],["ci","async"],["ci","env"],["time","fix"],["env","fix"]],
  code: {
    cost: {f: "Why it matters", l: "text", c: `"Just rerun it" -> real failures get rerun too and slip through
Developers stop trusting red builds; CI time doubles
A suite people don't trust protects nothing.`},
    time: {f: "Time", l: "java", c: `// flaky: depends on when it runs (month boundary, midnight UTC vs IST)
assertThat(report.month()).isEqualTo(YearMonth.now());
// fixed: inject a Clock
var clock = Clock.fixed(Instant.parse("2026-11-30T20:00:00Z"), ZoneId.of("Asia/Kolkata"));
assertThat(new ReportService(clock).currentMonth()).isEqualTo(YearMonth.of(2026, 12));`},
    order: {f: "Shared state", l: "text", c: `Test A leaves job 731 CLOSED in the shared DB; test B assumes it's OPEN.
Passes in one order, fails in another (JUnit order isn't guaranteed).
Fix: each test creates its own data; reset static state; avoid
shared mutable fixtures. Detect: run tests in random order.`},
    async: {f: "Async and concurrency", l: "text", c: `sleep(500) before asserting -> race on slow runners -> use Awaitility
Unawaited CompletableFutures, background threads still running
Tests depending on HashMap/Set iteration order -> sort or compare as sets`},
    env: {f: "Environment", l: "text", c: `Fixed ports already in use -> random ports
Real external services in tests -> stub them (WireMock)
Containers not ready -> wait strategies / @ServiceConnection
Resource limits on CI (CPU, memory) differ from laptops`},
    process: {f: "Process", l: "text", c: `Track flakiness (CI reports, test retries recorded, not hidden)
Quarantine a flaky test immediately (separate job), with an owner
and a deadline; fix the cause, don't add retries forever.`}
  },
  steps: [
    {path: ["ci"], chip: "rerun…", code: "cost", hl: [0, 1, 2], k: "Cost",
     t: "Flaky tests erode trust in every test", b: "When failures are random, people rerun instead of reading them, and real failures slip through with the noise.",
     set: {time: {cls: "dim"}, order: {cls: "dim"}, async: {cls: "dim"}, env: {cls: "dim"}, fix: {cls: "dim"}, ci: {cls: "bad"}}},
    {path: ["ci", "time"], chip: "YearMonth.now()", code: "time", hl: [0, 1, 2, 3, 4, 5], k: "Time",
     t: "Time-dependent code needs an injected clock", b: "A test using the real clock fails near month boundaries or when CI runs in a different time zone. A fixed Clock makes it deterministic.",
     set: {time: {cls: "good"}}},
    {path: ["ci", "order"], chip: "test A breaks test B", code: "order", hl: [0, 1, 2, 3, 4], k: "Shared state",
     t: "Tests sharing state depend on order", b: "One test's leftover data breaks another, only in certain orders. Each test should create its own data; random ordering exposes hidden dependencies.",
     set: {order: {cls: "good"}}},
    {path: ["ci", "async"], chip: "race", code: "async", hl: [0, 1, 2], k: "Async",
     t: "Races in async code", b: "Fixed sleeps, unawaited futures and reliance on unordered collections cause intermittent failures. Await conditions and compare unordered data as sets.",
     set: {async: {cls: "good"}}},
    {path: ["ci", "env"], chip: "port 8080 busy", code: "env", hl: [0, 1, 2, 3], k: "Environment",
     t: "Environment differences", b: "Fixed ports, real external services and containers that aren't ready yet all fail unpredictably on shared CI machines.",
     set: {env: {cls: "good"}}},
    {path: ["time", "fix", "env", "fix"], chip: "quarantine, owner", code: "process", hl: [0, 1, 2], k: "Process",
     t: "Quarantine fast, fix for real", b: "Move a flaky test out of the main build with an owner and deadline, find the cause, and avoid hiding problems behind automatic retries.",
     key: "Treat a flaky test as a bug, because it is one.", set: {fix: {cls: "good"}, ci: {cls: "good", s: "green and trusted"}}}
  ]
});

lesson({
  id: "test-prod", title: "Testing in production",
  intro: "No staging environment fully matches production. Safe ways to verify behaviour with real traffic and data: synthetic checks, canaries, shadow traffic and feature flags.",
  w: 1240, h: 460,
  nodes: {
    synth: {x: 150, y: 100, w: 230, t: "Synthetic checks", s: "every minute"},
    shadow: {x: 150, y: 230, w: 230, t: "Shadow traffic", s: "copy, compare"},
    canary: {x: 150, y: 360, w: 230, t: "Canary + flags", s: "1% real users"},
    prod: {x: 620, y: 230, w: 240, t: "Production", s: "real traffic, real data"},
    obs: {x: 1030, y: 230, w: 220, t: "Observability", s: "the test oracle"}
  },
  edges: [["synth","prod"],["shadow","prod"],["canary","prod"],["prod","obs"]],
  code: {
    why: {f: "Why test in production at all", l: "text", c: `Real data shapes, real traffic mix, real integrations and config.
Staging differs in a thousand small ways.
Not instead of pre-production testing: in addition, carefully.`},
    synth: {f: "Synthetic monitoring", l: "text", c: `A robot user logs in, opens a test job, closes it, checks the invoice,
every minute, from several regions, using a dedicated test depot.
Alerts when the journey breaks, even at 3 a.m. with no real users.`},
    shadow: {f: "Shadow (dark) traffic", l: "text", c: `Copy real read requests to the new version; discard its responses,
compare them with the current version's.
Great for rewrites (new search service, migrated pricing).
Careful with writes: shadows must not cause side effects.`},
    canary: {f: "Canaries and flags", l: "text", c: `Release to 1% of users or one pilot depot; compare error rates and
latency with the rest; expand or roll back automatically.
Flags let you enable a feature only for internal users first.`},
    safety: {f: "Safety rules", l: "text", c: `Test data clearly marked and excluded from billing/analytics
No side effects to real customers (emails, payments) from tests
Small blast radius, instant rollback, monitoring in place first`}
  },
  steps: [
    {path: ["prod"], chip: "staging ≠ prod", code: "why", hl: [0, 1, 2], k: "Why",
     t: "Production is the only fully realistic environment", b: "Real data, traffic and integrations differ from any staging setup. Careful production testing complements, not replaces, earlier testing.",
     set: {synth: {cls: "dim"}, shadow: {cls: "dim"}, canary: {cls: "dim"}, obs: {cls: "dim"}, prod: {cls: "good"}}},
    {path: ["synth", "prod", "obs"], chip: "robot closes a job", code: "synth", hl: [0, 1, 2], k: "Synthetic",
     t: "Synthetic checks run key journeys constantly", b: "A scripted user exercises login and job closing every minute against a test depot, alerting when the journey breaks even if no real user is active.",
     set: {synth: {cls: "good"}, obs: {cls: "good"}}},
    {path: ["shadow", "prod"], chip: "compare responses", code: "shadow", hl: [0, 1, 2, 3], k: "Shadow",
     t: "Shadow traffic tests rewrites safely", b: "Real read requests are copied to the new version and its answers compared, without users ever seeing them. Writes need special care to avoid side effects.",
     set: {shadow: {cls: "good"}}},
    {path: ["canary", "prod", "obs"], chip: "1% → 100%", code: "canary", hl: [0, 1, 2], k: "Canary",
     t: "Canaries and flags limit exposure", b: "A small group gets the change first; observability compares them with everyone else. Problems affect few people and roll back fast.",
     key: "In production, observability is your test assertion.", set: {canary: {cls: "good"}}},
    {path: ["synth", "shadow", "canary"], chip: "safety rules", code: "safety", hl: [0, 1, 2], k: "Safety",
     t: "Make it safe first", b: "Mark test data, prevent real-world side effects, keep the blast radius small and have monitoring and rollback ready before you start."}
  ]
});
