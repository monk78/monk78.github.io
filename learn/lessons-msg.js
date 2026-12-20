// Module 6, messaging and event-driven systems.

lesson({
  id: "msg-why", title: "Why queues: decoupling, buffering, async work",
  intro: "Closing a job triggers an invoice, a stock update, an email and an analytics event. Doing all four inside the HTTP request makes it slow and fragile. A queue changes that.",
  w: 1240, h: 460,
  nodes: {
    user: {x: 120, y: 230, w: 170, t: "Supervisor", s: "clicks Close"},
    jobs: {x: 400, y: 230, w: 200, t: "Jobs service", s: "POST /close"},
    q: {x: 700, y: 230, w: 200, t: "Queue / topic", s: "job.closed"},
    inv: {x: 1060, y: 80, w: 200, t: "Invoicing", s: "consumer"},
    stock: {x: 1060, y: 190, w: 200, t: "Inventory", s: "consumer"},
    mail: {x: 1060, y: 300, w: 200, t: "Email", s: "consumer"},
    ana: {x: 1060, y: 410, w: 200, t: "Analytics", s: "consumer"}
  },
  edges: [["user","jobs"],["jobs","q"],["q","inv"],["q","stock"],["q","mail"],["q","ana"]],
  code: {
    sync: {f: "All in the request", l: "java", c: `@Transactional
public void close(long id) {
    jobs.markClosed(id);
    invoicing.create(id);      // 300 ms
    inventory.release(id);     // 200 ms
    email.send(id);            // 1.5 s, sometimes times out
    analytics.track(id);       // down for maintenance -> whole close FAILS
}`},
    async: {f: "Publish an event instead", l: "java", c: `@Transactional
public void close(long id) {
    jobs.markClosed(id);
    events.publish(new JobClosed(id, Instant.now()));   // a few ms
}   // respond 200 immediately; consumers do the rest`},
    decouple: {f: "Decoupling", l: "text", c: `Jobs service no longer knows who cares about a closed job.
Adding a new consumer (e.g. warranty tracking) = subscribe,
no change to the jobs service.`},
    buffer: {f: "Buffering", l: "text", c: `Month-end: 20,000 jobs closed in an hour.
The queue absorbs the spike; invoicing works through it at its
own steady pace instead of being overwhelmed.`},
    fail: {f: "Isolation from failures", l: "text", c: `Analytics is down for 2 hours. Its messages wait in the queue.
Closing jobs keeps working; analytics catches up afterwards.`},
    cost: {f: "What you pay", l: "text", c: `Eventual consistency: the invoice appears seconds later, not instantly
Duplicates and ordering need handling (at-least-once delivery)
Harder debugging: tracing across async hops
Another system to run: the broker`}
  },
  steps: [
    {path: ["user", "jobs"], chip: "POST /close", code: "sync", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Synchronous",
     t: "Doing everything in the request", b: "If the jobs service calls invoicing, inventory, email and analytics directly, the supervisor waits for all of them, and any one failing fails the whole close.",
     set: {q: {cls: "dim"}, inv: {cls: "dim"}, stock: {cls: "dim"}, mail: {cls: "dim"}, ana: {cls: "bad", s: "down"}, jobs: {cls: "bad", s: "2 s, then 500"}}},
    {path: ["user", "jobs", "q"], chip: "JobClosed", code: "async", hl: [0, 1, 2, 3, 4], k: "Publish",
     t: "Publish an event and return", b: "The jobs service records the close and publishes a JobClosed event. The supervisor gets a response in milliseconds.",
     key: "Do the essential work now; hand the rest to a queue.", set: {jobs: {cls: "good", s: "responds in 20 ms"}, q: {cls: "good"}, ana: {cls: "dim", s: "consumer"}}},
    {path: ["q", "inv", "q", "stock", "q", "mail"], chip: "fan out", code: "decouple", hl: [0, 1, 2], k: "Decouple",
     t: "Consumers react independently", b: "Each interested service subscribes. The jobs service doesn't know or care who they are, so new consumers can be added without touching it.",
     set: {inv: {cls: "good"}, stock: {cls: "good"}, mail: {cls: "good"}}},
    {path: ["jobs", "q"], chip: "20k in an hour", code: "buffer", hl: [0, 1, 2], k: "Buffer",
     t: "Queues absorb spikes", b: "At month-end, closes arrive far faster than invoicing can process them. The queue holds the backlog and consumers drain it at a steady rate.",
     set: {q: {cls: "good", s: "backlog: 18,000"}}},
    {path: ["q", "ana"], chip: "waiting…", code: "fail", hl: [0, 1], k: "Isolation",
     t: "A failing consumer doesn't stop the producer", b: "Analytics is down, so its messages simply wait. Closing jobs is unaffected, and analytics catches up when it returns.",
     set: {ana: {cls: "bad", s: "down: messages wait"}}},
    {path: ["q"], chip: "trade-offs", code: "cost", hl: [0, 1, 2, 3], k: "Cost",
     t: "Asynchrony has costs", b: "Results appear a little later, consumers must cope with duplicates and ordering, and debugging spans several services. Use queues where those trade-offs are acceptable.",
     key: "Queues trade immediacy for resilience and scale.", set: {ana: {cls: "good", s: "caught up"}, q: {cls: "", s: "job.closed"}}}
  ]
});

lesson({
  id: "msg-compare", title: "Queue vs pub/sub; Kafka vs RabbitMQ vs SQS vs Pub/Sub",
  intro: "Two messaging models and four popular systems. See how a work queue differs from a log you can replay, and which tool fits which job.",
  w: 1240, h: 470,
  frames: [{x: 30, y: 36, w: 590, h: 200, label: "Work queue: each message to ONE consumer"}, {x: 640, y: 36, w: 570, h: 200, label: "Pub/sub: each message to EVERY subscriber"}],
  nodes: {
    qp: {x: 130, y: 135, w: 150, t: "Producer", s: "tasks"},
    qq: {x: 330, y: 135, w: 150, t: "Queue", s: "deleted on ack"},
    qc: {x: 525, y: 135, w: 150, t: "Workers ×3", s: "share the work"},
    tp: {x: 740, y: 135, w: 150, t: "Producer", s: "events"},
    tt: {x: 930, y: 135, w: 150, t: "Topic", s: "retained"},
    ts: {x: 1110, y: 135, w: 150, t: "Subscribers", s: "each gets all"},
    kafka: {x: 220, y: 360, w: 240, t: "Kafka", s: "partitioned log"},
    rabbit: {x: 500, y: 360, w: 240, t: "RabbitMQ", s: "smart broker, routing"},
    sqs: {x: 780, y: 360, w: 240, t: "AWS SQS / SNS", s: "managed queues"},
    gps: {x: 1060, y: 360, w: 240, t: "GCP Pub/Sub", s: "managed pub/sub"}
  },
  edges: [["qp","qq"],["qq","qc"],["tp","tt"],["tt","ts"]],
  code: {
    queue: {f: "Work queue", l: "text", c: `Each message is processed by exactly one of the competing workers.
Acknowledged messages are removed.
Use for: tasks (generate this PDF, send this email).`},
    pubsub: {f: "Publish/subscribe", l: "text", c: `Every subscription gets its own copy of each message.
Use for: events many services react to (job.closed).
Within one subscription, consumers can still share the work.`},
    kafka: {f: "Kafka", l: "text", c: `An append-only, partitioned, replicated LOG.
Messages are retained (days or forever), not deleted on read.
Consumers track their own offset: replay history, add new consumers later.
Ordering per partition; very high throughput.
Both models: consumer groups = queue, multiple groups = pub/sub.`},
    rabbit: {f: "RabbitMQ", l: "text", c: `Broker routes messages via exchanges (direct, topic, fanout) to queues.
Messages deleted once acknowledged. Per-message acks, priorities, TTLs,
flexible routing. Great for task queues and RPC-style work.
(Streams add Kafka-like replayable logs.)`},
    cloud: {f: "Managed cloud services", l: "text", c: `SQS: simple queue, no servers to run; FIFO queues for ordering.
SNS: fan-out to many SQS queues / endpoints.
GCP Pub/Sub: global topics + subscriptions, push or pull, ordering keys,
dead-letter topics, retention and seek/replay.
Pay per use; fewer knobs; less operational work.`},
    pick: {f: "Picking", l: "text", c: `Event streaming, replay, high volume, stream processing  -> Kafka
Task queues with rich routing                            -> RabbitMQ
On AWS/GCP, want zero ops                                -> SQS/SNS, Pub/Sub
The patterns in this module apply to all of them.`}
  },
  steps: [
    {path: ["qp", "qq", "qc"], chip: "task", code: "queue", hl: [0, 1, 2], k: "Queue",
     t: "A work queue spreads tasks across workers", b: "Each message goes to one worker. Adding workers increases throughput. Once processed and acknowledged, the message is gone.",
     set: {tp: {cls: "dim"}, tt: {cls: "dim"}, ts: {cls: "dim"}, kafka: {cls: "dim"}, rabbit: {cls: "dim"}, sqs: {cls: "dim"}, gps: {cls: "dim"}}},
    {path: ["tp", "tt", "ts"], chip: "event", code: "pubsub", hl: [0, 1, 2], k: "Pub/sub",
     t: "Pub/sub broadcasts events to every subscriber", b: "Each subscription receives every event, so invoicing and analytics both see each job.closed. Inside one subscription, instances can still share the load.",
     key: "Queue: tasks to one worker. Pub/sub: events to every interested service.",
     set: {tp: {cls: ""}, tt: {cls: "good"}, ts: {cls: ""}, qp: {cls: "dim"}, qq: {cls: "dim"}, qc: {cls: "dim"}}},
    {path: ["kafka"], chip: "replayable log", code: "kafka", hl: [0, 1, 2, 3, 4], k: "Kafka",
     t: "Kafka: a log that keeps messages", b: "Kafka appends messages to partitioned logs and keeps them for a retention period. Consumers move their own offset, so a new service can read last week's events. Consumer groups give queue behaviour; several groups give pub/sub.",
     set: {kafka: {cls: "good"}, tt: {cls: ""}}},
    {path: ["rabbit"], chip: "exchanges", code: "rabbit", hl: [0, 1, 2, 3], k: "RabbitMQ",
     t: "RabbitMQ: a smart router of messages", b: "Producers publish to exchanges, which route to queues by rules. Messages are removed once acknowledged. It shines at task queues, priorities and flexible routing.",
     set: {rabbit: {cls: "good"}, kafka: {cls: ""}}},
    {path: ["sqs", "gps"], chip: "managed", code: "cloud", hl: [0, 1, 2, 3, 4], k: "Cloud",
     t: "Cloud services trade knobs for zero operations", b: "SQS, SNS and GCP Pub/Sub need no brokers to run. Pub/Sub offers ordering keys, dead-letter topics and replay by seeking. You give up some control and throughput tuning.",
     set: {sqs: {cls: "good"}, gps: {cls: "good"}, rabbit: {cls: ""}}},
    {path: ["kafka", "rabbit", "sqs", "gps"], chip: "pick", code: "pick", hl: [0, 1, 2, 3], k: "Choose",
     t: "Choose by the job, not the hype", b: "Kafka for high-volume event streams and replay, RabbitMQ for task routing, managed services when you'd rather not run brokers. The patterns that follow apply to all of them.",
     set: {qp: {cls: ""}, qq: {cls: ""}, qc: {cls: ""}, sqs: {cls: ""}, gps: {cls: ""}}}
  ]
});

lesson({
  id: "msg-producer", title: "Producers: partition keys, batching, acks",
  intro: "The inventory service publishes stock movements to Kafka. The record key picks the partition, batching trades latency for throughput, and acks decide when a write counts as safe.",
  w: 1240, h: 470,
  frames: [{x: 680, y: 36, w: 530, h: 410, label: "Topic stock-movements (3 partitions)"}],
  nodes: {
    prod: {x: 150, y: 230, w: 220, t: "Producer", s: "key = sku"},
    batch: {x: 470, y: 230, w: 200, t: "Batch buffer", s: "linger 10 ms"},
    p0: {x: 830, y: 110, w: 200, t: "Partition 0", s: "leader: broker 1"},
    p1: {x: 830, y: 230, w: 200, t: "Partition 1", s: "leader: broker 2"},
    p2: {x: 830, y: 350, w: 200, t: "Partition 2", s: "leader: broker 3"},
    rep: {x: 1100, y: 110, w: 170, t: "Followers", s: "replicas ×2"}
  },
  edges: [["prod","batch"],["batch","p0"],["batch","p1"],["batch","p2"],["p0","rep"]],
  code: {
    send: {f: "Sending", l: "java", c: `kafka.send(new ProducerRecord<>("stock-movements",
        "BRK-PAD-01",                       // key
        new StockMoved("BRK-PAD-01", "DEL", -4)));`},
    key: {f: "Key -> partition", l: "text", c: `partition = murmur2(keyBytes) % numPartitions
Same key -> same partition -> ORDER preserved for that SKU
No key -> spread across partitions (sticky batches)
Changing the partition count remaps keys: plan partitions up front`},
    batch: {f: "Batching", l: "properties", c: `linger.ms=10            # wait up to 10 ms to fill a batch
batch.size=65536        # bytes per partition batch
compression.type=lz4    # whole batches are compressed
# Fewer, bigger requests: much higher throughput, a few ms more latency`},
    acks: {f: "acks", l: "properties", c: `acks=0     fire and forget: fastest, may lose data
acks=1     leader wrote it: lost if leader dies before followers copy it
acks=all   all in-sync replicas have it (default since Kafka 3.0)
min.insync.replicas=2   # on the topic: with acks=all, need >= 2 copies`},
    idem: {f: "Idempotent producer", l: "properties", c: `enable.idempotence=true   # default since Kafka 3.0
# Broker de-duplicates retries using producer id + sequence numbers,
# so a retried send after a timeout isn't written twice,
# and order is kept with up to 5 in-flight requests.`},
    hot: {f: "Hot partitions", l: "text", c: `Key = depot, and one depot does 70% of movements
-> one partition (and one consumer) does 70% of the work
Choose keys with many values and even load; key on what needs ordering.`}
  },
  steps: [
    {path: ["prod", "batch"], chip: "key BRK-PAD-01", code: "send", hl: [0, 1, 2], k: "Send",
     t: "Each record has a key and a value", b: "The producer sends a stock movement with the SKU as its key. The key isn't just metadata: it decides where the record goes.",
     set: {p0: {cls: "dim"}, p2: {cls: "dim"}, rep: {cls: "dim"}}},
    {path: ["batch", "p1"], chip: "hash(sku) % 3 = 1", code: "key", hl: [0, 1, 2, 3], k: "Partition",
     t: "The key's hash picks the partition", b: "Every movement for BRK-PAD-01 lands in partition 1, in order. Kafka only guarantees ordering within a partition, so key by whatever must stay ordered.",
     key: "Same key, same partition, same order.", set: {p1: {cls: "good", s: "all BRK-PAD-01"}}},
    {path: ["prod", "batch"], chip: "linger 10 ms", code: "batch", hl: [0, 1, 2, 3], k: "Batch",
     t: "Records are batched per partition", b: "The producer collects records for a few milliseconds and sends compressed batches. Throughput rises dramatically for a small latency cost.",
     set: {batch: {cls: "good", s: "512 records, lz4"}}},
    {path: ["batch", "p0", "rep"], chip: "acks=all", code: "acks", hl: [0, 1, 2, 3], k: "acks",
     t: "acks decides when a write is durable", b: "With acks=all, the leader replies only after the in-sync followers have the batch. Combined with min.insync.replicas=2, a single broker failure can't lose acknowledged data.",
     set: {p0: {cls: "good"}, rep: {cls: "good"}}},
    {path: ["batch", "p1", "batch", "p1"], chip: "retry after timeout", code: "idem", hl: [0, 1, 2, 3], k: "Idempotence",
     t: "Retries don't duplicate", b: "If the acknowledgement is lost and the producer retries, the broker recognises the sequence number and keeps one copy. Idempotence is on by default in modern clients.",
     set: {p1: {cls: "good", s: "one copy"}}},
    {path: ["prod", "batch", "p2"], chip: "key = depot?", code: "hot", hl: [0, 1, 2], k: "Hot partition",
     t: "Bad keys create hot partitions", b: "Keying by depot sends most traffic to one partition when one depot dominates. That partition, and the single consumer reading it, becomes the bottleneck.",
     set: {p2: {cls: "bad", s: "70% of traffic"}}}
  ]
});

lesson({
  id: "msg-groups", title: "Consumer groups and rebalancing",
  intro: "Three instances of the invoicing service share a 6-partition topic. Watch partitions get assigned, a new instance join, and the pause a rebalance causes.",
  w: 1240, h: 470,
  frames: [{x: 30, y: 36, w: 400, h: 410, label: "Topic job-events (6 partitions)"}],
  nodes: {
    p01: {x: 230, y: 110, w: 260, t: "P0  P1", s: ""},
    p23: {x: 230, y: 230, w: 260, t: "P2  P3", s: ""},
    p45: {x: 230, y: 350, w: 260, t: "P4  P5", s: ""},
    c1: {x: 720, y: 110, w: 220, t: "invoicing-1", s: "P0, P1"},
    c2: {x: 720, y: 230, w: 220, t: "invoicing-2", s: "P2, P3"},
    c3: {x: 720, y: 350, w: 220, t: "invoicing-3", s: "P4, P5"},
    coord: {x: 1080, y: 230, w: 220, t: "Group coordinator", s: "a broker"}
  },
  edges: [["p01","c1"],["p23","c2"],["p45","c3"],["c1","coord"],["c2","coord"],["c3","coord"]],
  code: {
    group: {f: "A consumer group", l: "properties", c: `group.id=invoicing
# Every partition is read by exactly ONE consumer in the group.
# Different groups (analytics, inventory) read the same partitions independently.`},
    assign: {f: "Assignment", l: "text", c: `6 partitions, 3 consumers -> 2 each
6 partitions, 6 consumers -> 1 each
6 partitions, 8 consumers -> 2 consumers sit idle!
Partition count = the maximum parallelism of a group.`},
    offset: {f: "Committed offsets", l: "text", c: `Each consumer commits "I've processed P2 up to offset 18,331"
to the __consumer_offsets topic.
After a restart or reassignment, reading resumes from there.`},
    join: {f: "A new instance joins", l: "text", c: `invoicing-4 starts -> coordinator triggers a rebalance
Eager protocol: everyone stops, gives up all partitions, gets new ones
Cooperative (cooperative-sticky): only the moved partitions pause
Kafka 4.0's new consumer protocol (KIP-848) moves assignment to the broker.`},
    dead: {f: "When a consumer is declared dead", l: "properties", c: `session.timeout.ms=45000        # no heartbeat for 45 s -> removed
max.poll.interval.ms=300000     # no poll() for 5 min -> removed
# Slow processing of a batch can exceed max.poll.interval.ms:
# the consumer is kicked out, its partitions move, work is redone.
max.poll.records=100            # smaller batches if processing is slow`},
    tips: {f: "Fewer rebalances", l: "text", c: `Use cooperative-sticky assignment (or the new protocol)
Static membership: group.instance.id per pod, so restarts don't rebalance
Commit offsets before partitions are revoked (Spring Kafka does this)`}
  },
  steps: [
    {path: ["p01", "c1", "p23", "c2", "p45", "c3"], chip: "group.id=invoicing", code: "group", hl: [0, 1, 2], k: "Group",
     t: "A group shares the partitions", b: "All three instances use the same group id. Kafka assigns each partition to exactly one of them, so every event is processed once by the group, and partitions are processed in parallel.",
     set: {coord: {cls: "dim"}}},
    {path: ["p23", "c2"], chip: "2 each", code: "assign", hl: [0, 1, 2, 3], k: "Parallelism",
     t: "Partitions cap the parallelism", b: "Six partitions can keep at most six consumers busy. An eighth consumer would get nothing to do.",
     key: "More consumers than partitions = idle consumers."},
    {path: ["c2", "coord"], chip: "commit offset 18,331", code: "offset", hl: [0, 1, 2], k: "Offsets",
     t: "Consumers commit their progress", b: "Each consumer records how far it has processed each partition. If it restarts or the partition moves, the next owner resumes from the committed offset.",
     set: {coord: {cls: "good"}}},
    {path: ["coord", "c1", "coord", "c2", "coord", "c3"], chip: "rebalance", code: "join", hl: [0, 1, 2, 3], k: "Rebalance",
     t: "A new member triggers a rebalance", b: "invoicing-4 joins and the coordinator redistributes partitions. With the old eager protocol, every consumer stops briefly. Cooperative rebalancing moves only the partitions that change owner.",
     set: {c1: {cls: "bad", s: "paused"}, c2: {cls: "bad", s: "paused"}, c3: {cls: "bad", s: "paused"}}},
    {path: ["c3", "coord"], chip: "no poll for 5 min", code: "dead", hl: [0, 1, 2, 3, 4, 5], k: "Eviction",
     t: "Slow processing can get a consumer evicted", b: "If processing one batch takes longer than max.poll.interval.ms, the consumer is removed, its partitions move, and the batch is processed again elsewhere: duplicates and repeated rebalances.",
     set: {c1: {cls: ""}, c2: {cls: ""}, c3: {cls: "bad", s: "evicted"}}},
    {path: ["c1", "coord"], chip: "static membership", code: "tips", hl: [0, 1, 2], k: "Stability",
     t: "Make rebalances rare and cheap", b: "Cooperative assignment, static membership for pods, smaller poll batches and committing before revocation keep a group stable through deploys.",
     key: "Rebalances pause consumption: minimise them.", set: {c3: {cls: "good", s: "P4, P5"}, c1: {cls: "good"}, c2: {cls: "good"}}}
  ]
});

lesson({
  id: "msg-spring", title: "Spring Kafka: listeners, error handlers, retry topics",
  intro: "A @KafkaListener processes job events. Follow a good message, a temporarily failing one and a broken one through Spring Kafka's error handling.",
  w: 1240, h: 470,
  nodes: {
    topic: {x: 130, y: 230, w: 200, t: "job-events", s: "topic"},
    cont: {x: 440, y: 230, w: 220, t: "Listener container", s: "polls, commits"},
    listener: {x: 780, y: 110, w: 220, t: "@KafkaListener", s: "your method"},
    handler: {x: 780, y: 350, w: 220, t: "DefaultErrorHandler", s: "retry, then recover"},
    retry: {x: 1100, y: 230, w: 220, t: "Retry topics", s: "-retry-0, -retry-1"},
    dlt: {x: 1100, y: 400, w: 220, t: "Dead-letter topic", s: "job-events-dlt"}
  },
  edges: [["topic","cont"],["cont","listener"],["cont","handler"],["handler","retry"],["handler","dlt"]],
  code: {
    listener: {f: "InvoiceListener.java", l: "java", c: `@KafkaListener(topics = "job-events", groupId = "invoicing", concurrency = "3")
public void on(JobClosed event) {
    invoices.createFor(event.jobId());
}
// container: polls, deserialises, calls you, commits the offset after success`},
    cfg: {f: "application.yml", l: "yaml", c: `spring:
  kafka:
    consumer:
      key-deserializer: org.apache.kafka.common.serialization.StringDeserializer
      value-deserializer: org.springframework.kafka.support.serializer.JsonDeserializer
      properties:
        spring.json.trusted.packages: com.acme.events
    listener:
      ack-mode: record    # or batch (default)`},
    err: {f: "Blocking retries + DLT", l: "java", c: `@Bean
DefaultErrorHandler errorHandler(KafkaTemplate<Object, Object> t) {
    var recoverer = new DeadLetterPublishingRecoverer(t);   // -> job-events-dlt
    var h = new DefaultErrorHandler(recoverer, new ExponentialBackOff(1000, 2.0));
    h.addNotRetryableExceptions(ValidationException.class);   // straight to DLT
    return h;
}
// Retries happen in place: the partition waits while it retries`},
    rt: {f: "Non-blocking retry topics", l: "java", c: `@RetryableTopic(attempts = "4", backoff = @Backoff(delay = 10_000, multiplier = 3))
@KafkaListener(topics = "job-events", groupId = "invoicing")
public void on(JobClosed e) { invoices.createFor(e.jobId()); }

@DltHandler
public void dlt(JobClosed e) { alerts.notify("invoice failed", e); }
// failed records move to job-events-retry-* topics; the main partition keeps flowing`},
    poison: {f: "Deserialisation failures", l: "yaml", c: `value-deserializer: org.springframework.kafka.support.serializer.ErrorHandlingDeserializer
properties:
  spring.deserializer.value.delegate.class: org.springframework.kafka.support.serializer.JsonDeserializer
# Unparseable bytes become an exception the error handler can send to the DLT,
# instead of failing the poll loop forever.`},
    ordering: {f: "Trade-off", l: "text", c: `Blocking retries keep order but stall the partition.
Retry topics keep the partition flowing but break ordering
for the retried record. Choose per use case.`}
  },
  steps: [
    {path: ["topic", "cont", "listener"], chip: "JobClosed 731", code: "listener", hl: [0, 1, 2, 3, 4], k: "Listener",
     t: "The container calls your listener", b: "Spring's listener container polls Kafka, deserialises the JSON into a JobClosed object and calls your method. After it returns, the offset is committed. concurrency=3 runs three consumers.",
     set: {handler: {cls: "dim"}, retry: {cls: "dim"}, dlt: {cls: "dim"}, listener: {cls: "good"}}},
    {path: ["topic", "cont"], chip: "JsonDeserializer", code: "cfg", hl: [3, 4, 5, 6, 7, 8], k: "Config",
     t: "Configuration lives in properties", b: "Deserialisers, trusted packages for JSON types and acknowledgement mode are set in application.yml; Boot builds the factory."},
    {path: ["cont", "listener", "cont", "handler"], chip: "timeout from DB", code: "err", hl: [0, 1, 2, 3, 4, 5, 6], k: "Retry",
     t: "Transient failure: retry with backoff", b: "The invoice database times out. The DefaultErrorHandler re-seeks the record and retries with exponential backoff. The second attempt works. Meanwhile that partition waits.",
     set: {listener: {cls: "bad", s: "attempt 1 failed"}, handler: {cls: "good"}}},
    {path: ["cont", "handler", "dlt"], chip: "invalid event", code: "err", hl: [2, 4], k: "Dead letter",
     t: "Permanent failure: send to the dead-letter topic", b: "An event with a missing job id will never succeed. Marked as not retryable, it goes straight to job-events-dlt with the error in its headers, and the partition moves on.",
     key: "Never let one bad message block a partition forever.", set: {dlt: {cls: "good"}, listener: {cls: "", s: "your method"}}},
    {path: ["handler", "retry", "cont"], chip: "retry in 10 s", code: "rt", hl: [0, 1, 2, 4, 5], k: "Retry topics",
     t: "Non-blocking retries move the record aside", b: "@RetryableTopic sends failing records to delayed retry topics and keeps processing the main partition. After the last attempt, the record lands in the DLT and the @DltHandler runs.",
     set: {retry: {cls: "good"}}},
    {path: ["topic", "cont", "handler", "dlt"], chip: "bad bytes", code: "poison", hl: [0, 1, 2, 3, 4], k: "Poison",
     t: "Wrap the deserialiser", b: "Without ErrorHandlingDeserializer, unparseable bytes fail before your code runs, and the consumer can loop on the same record forever. Wrapped, it's routed to the DLT like any other failure."},
    {path: ["cont"], chip: "order vs flow", code: "ordering", hl: [0, 1, 2], k: "Trade-off",
     t: "Choose blocking or non-blocking per use case", b: "If order matters, blocking retries are safer. If throughput matters more, retry topics. Either way, alert on the DLT.",
     set: {retry: {cls: ""}, dlt: {cls: ""}}}
  ]
});

lesson({
  id: "msg-dlq", title: "Dead letter queues and poison messages",
  intro: "One malformed message makes the consumer crash, restart and crash again, and nothing behind it gets processed. Detect it, park it in a dead letter queue, and replay it after a fix.",
  w: 1240, h: 460,
  nodes: {
    q: {x: 140, y: 230, w: 210, t: "Main queue", s: "orders"},
    c: {x: 480, y: 230, w: 210, t: "Consumer", s: "processes orders"},
    dlq: {x: 830, y: 110, w: 220, t: "Dead letter queue", s: "orders.dlq"},
    ops: {x: 830, y: 360, w: 220, t: "Engineer", s: "inspect, fix, replay"},
    alert: {x: 1120, y: 110, w: 170, t: "Alert", s: "DLQ depth > 0"}
  },
  edges: [["q","c"],["c","dlq"],["dlq","ops"],["ops","q"],["dlq","alert"]],
  code: {
    poison: {f: "A poison message", l: "json", c: `{"orderId": 9912, "qty": "four", "sku": null}
consumer: NumberFormatException -> crash -> not acked
broker redelivers -> crash -> redelivers -> ...
every message behind it waits: the queue is stuck`},
    count: {f: "Count the attempts", l: "text", c: `RabbitMQ: x-delivery-limit on quorum queues, or a dead-letter-exchange
SQS: redrive policy, maxReceiveCount = 5 -> DLQ
GCP Pub/Sub: dead-letter topic, max_delivery_attempts = 5
Kafka: no built-in DLQ; the consumer publishes to a -dlt topic`},
    meta: {f: "Keep context with the message", l: "text", c: `original topic/queue, partition and offset
exception class and message, stack trace summary
attempt count, first and last failure time
the original payload, untouched`},
    alert: {f: "Monitor it", l: "text", c: `Alert when DLQ depth > 0 (or grows)
A DLQ nobody watches is just a slower way of losing data.`},
    replay: {f: "Fix and replay", l: "text", c: `1. Inspect: bad data from a producer, or a consumer bug?
2. Fix the bug (or the producer), deploy
3. Replay: move messages from the DLQ back to the main queue
   (consumers must be idempotent: some may have partly run)
4. Truly invalid data: record it and discard deliberately`},
    types: {f: "Transient vs permanent", l: "text", c: `Transient (timeout, DB down)     -> retry with backoff, don't DLQ quickly
Permanent (invalid data, bug)    -> DLQ after few or no retries
Classifying errors correctly keeps the DLQ meaningful.`}
  },
  steps: [
    {path: ["q", "c"], chip: "qty: \"four\"", code: "poison", hl: [0, 1, 2, 3], k: "Poison",
     t: "One bad message blocks the line", b: "The consumer can't parse the message, crashes without acknowledging it, and the broker redelivers it. Forever. All orders behind it are stuck.",
     key: "A poison message fails every time, so retrying alone never helps.", set: {c: {cls: "bad", s: "crash loop"}, dlq: {cls: "dim"}, ops: {cls: "dim"}, alert: {cls: "dim"}}},
    {path: ["q", "c", "q", "c"], chip: "attempt 5", code: "count", hl: [0, 1, 2, 3], k: "Limit",
     t: "Count delivery attempts", b: "Brokers and cloud queues can count deliveries and move a message aside after a limit, like SQS's maxReceiveCount or Pub/Sub's max delivery attempts. With Kafka, the consumer publishes to a dead-letter topic itself."},
    {path: ["c", "dlq"], chip: "move aside", code: "meta", hl: [0, 1, 2, 3], k: "Dead letter",
     t: "Park it in a dead letter queue, with context", b: "The message goes to the DLQ with its origin, error and attempt count. The main queue flows again.",
     set: {c: {cls: "good", s: "processing again"}, dlq: {cls: "good"}}},
    {path: ["dlq", "alert"], chip: "depth = 1", code: "alert", hl: [0, 1], k: "Alert",
     t: "Alert on anything in the DLQ", b: "Every message there is a business event that didn't happen: an order not fulfilled. Someone needs to know.",
     set: {alert: {cls: "bad", s: "paging on-call"}}},
    {path: ["dlq", "ops", "q"], chip: "fix + replay", code: "replay", hl: [0, 1, 2, 3, 4], k: "Replay",
     t: "Fix the cause, then replay", b: "Find whether the producer sent bad data or the consumer has a bug, fix it, and move the messages back to the main queue. Consumers must tolerate a message that was partly processed before.",
     set: {ops: {cls: "good"}, alert: {cls: "", s: "DLQ depth > 0"}}},
    {path: ["c"], chip: "classify errors", code: "types", hl: [0, 1, 2], k: "Classify",
     t: "Retry transient errors, dead-letter permanent ones", b: "A database outage shouldn't flood the DLQ; retry with backoff. Invalid data should go there quickly. Classifying exceptions keeps the DLQ small and meaningful.",
     key: "Retry what can recover; quarantine what can't; watch the quarantine."}
  ]
});

lesson({
  id: "msg-delivery", title: "Delivery guarantees: at-most-once, at-least-once, exactly-once",
  intro: "A consumer reads an event, does its work and commits the offset. The order of those steps, and where a crash lands, decides whether events can be lost or duplicated.",
  w: 1240, h: 460,
  nodes: {
    topic: {x: 140, y: 230, w: 200, t: "Topic", s: "offset 41"},
    cons: {x: 470, y: 230, w: 210, t: "Consumer", s: "reads 41"},
    work: {x: 820, y: 110, w: 220, t: "Side effect", s: "write invoice"},
    commit: {x: 820, y: 360, w: 220, t: "Commit offset", s: "→ 42"},
    out: {x: 1120, y: 230, w: 180, t: "Output topic", s: "invoices"}
  },
  edges: [["topic","cons"],["cons","work"],["cons","commit"],["work","out"]],
  code: {
    amo: {f: "At-most-once", l: "text", c: `1. commit offset 42
2. process event 41        <- crash here
Restart from 42: event 41 is never processed. LOST.
Acceptable for: metrics samples, non-critical logs.`},
    alo: {f: "At-least-once", l: "text", c: `1. process event 41 (invoice written)
2. commit offset 42        <- crash before this
Restart from 41: event processed AGAIN. DUPLICATE.
The common default: never lose, sometimes repeat.`},
    idem: {f: "Make duplicates harmless", l: "sql", c: `INSERT INTO invoices (job_id, amount) VALUES (731, 1499)
ON CONFLICT (job_id) DO NOTHING;
-- at-least-once delivery + idempotent processing
-- = effectively-once results`},
    eos: {f: "Kafka exactly-once (Kafka to Kafka)", l: "java", c: `producer.initTransactions();
producer.beginTransaction();
producer.send(new ProducerRecord<>("invoices", key, invoice));
producer.sendOffsetsToTransaction(offsets, consumer.groupMetadata());
producer.commitTransaction();     // output + offset commit are atomic
// downstream consumers: isolation.level=read_committed`},
    limits: {f: "What exactly-once doesn't cover", l: "text", c: `Kafka transactions cover Kafka writes and Kafka offsets only.
Sending an email or calling a payment API can still happen twice.
For external side effects: idempotency keys, dedup tables, outbox.`},
    summary: {f: "Summary", l: "text", c: `At-most-once   commit first        may lose
At-least-once  process first      may duplicate   <- usual choice
Exactly-once   atomic or idempotent   costs throughput / design effort`}
  },
  steps: [
    {path: ["topic", "cons"], chip: "event 41", code: "summary", hl: [0, 1, 2], k: "Two steps",
     t: "Processing and committing are separate steps", b: "A consumer does work and records progress. Whichever it does first decides what a crash between them means.",
     set: {out: {cls: "dim"}}},
    {path: ["cons", "commit", "cons", "work"], chip: "commit, then crash", code: "amo", hl: [0, 1, 2, 3], k: "At-most-once",
     t: "Commit first: events can be lost", b: "If the consumer commits offset 42 and crashes before writing the invoice, it restarts after event 41. The invoice never happens.",
     set: {commit: {cls: "good"}, work: {cls: "bad", s: "never written"}}},
    {path: ["cons", "work", "cons", "commit"], chip: "work, then crash", code: "alo", hl: [0, 1, 2, 3], k: "At-least-once",
     t: "Process first: events can repeat", b: "If it writes the invoice and crashes before committing, it reprocesses event 41 after restarting. Nothing is lost, but the invoice may be written twice.",
     key: "At-least-once is the sensible default; then handle duplicates.", set: {work: {cls: "bad", s: "written twice"}, commit: {cls: "dim"}}},
    {path: ["cons", "work"], chip: "ON CONFLICT", code: "idem", hl: [0, 1, 2, 3, 4], k: "Idempotent",
     t: "Idempotent processing absorbs duplicates", b: "A unique constraint on job_id turns the second insert into a no-op. Delivery is at-least-once, but the result happens exactly once.",
     set: {work: {cls: "good", s: "one invoice"}, commit: {cls: ""}}},
    {path: ["cons", "out", "commit"], chip: "transaction", code: "eos", hl: [0, 1, 2, 3, 4, 5], k: "Exactly-once",
     t: "Kafka transactions: output and offsets together", b: "When reading from Kafka and writing to Kafka, a transactional producer commits the output records and the consumer offsets atomically. Downstream consumers reading committed data see each result once.",
     set: {out: {cls: "good"}, commit: {cls: "good"}}},
    {path: ["cons", "work"], chip: "email sent twice?", code: "limits", hl: [0, 1, 2], k: "Limits",
     t: "External side effects need their own protection", b: "Kafka's exactly-once covers Kafka only. Emails, payments and calls to other APIs need idempotency keys or dedup tables.",
     key: "\"Exactly-once\" usually means at-least-once delivery plus idempotent effects.", set: {work: {cls: "bad", s: "external effect"}}}
  ]
});

lesson({
  id: "msg-ordering", title: "Message ordering and what breaks it",
  intro: "Job 731 gets Created, Assigned and Closed events. If a consumer sees Closed before Assigned, the dashboard shows nonsense. See where order is guaranteed and the four things that break it.",
  w: 1240, h: 460,
  nodes: {
    prod: {x: 140, y: 230, w: 210, t: "Jobs service", s: "731: C, A, X"},
    p1: {x: 500, y: 120, w: 220, t: "Partition 1", s: "key = job id"},
    p2: {x: 500, y: 340, w: 220, t: "Partition 2", s: "other jobs"},
    cons: {x: 880, y: 230, w: 230, t: "Consumer", s: "applies in order"},
    pool: {x: 1150, y: 380, w: 170, t: "Thread pool", s: "parallel work"}
  },
  edges: [["prod","p1"],["prod","p2"],["p1","cons"],["p2","cons"],["cons","pool"]],
  code: {
    guarantee: {f: "The guarantee", l: "text", c: `Kafka: order is guaranteed WITHIN a partition only.
Key every event for a job by its job id -> all its events in one
partition, read in order by one consumer.
(Pub/Sub: ordering keys. SQS: FIFO queues with a message group id.)`},
    nokey: {f: "Breaker 1: no key / wrong key", l: "text", c: `Created -> partition 0   Assigned -> partition 2   Closed -> partition 1
Different partitions are consumed at different speeds:
the consumer may see Closed first.`},
    retry: {f: "Breaker 2: retries", l: "text", c: `Producer: send A (fails, retried), send X (succeeds first)
Old clients with max.in.flight > 1 and no idempotence could reorder.
Idempotent producer (default now) keeps order with up to 5 in flight.
Consumer side: a retry topic moves a failed event AFTER newer ones.`},
    parallel: {f: "Breaker 3: parallel processing", l: "java", c: `@KafkaListener(...)
void on(JobEvent e) { executor.submit(() -> handle(e)); }   // order lost!
// Parallelise across keys, never within one key:
// e.g. hash(jobId) % N worker queues, or a key-ordered parallel consumer`},
    repart: {f: "Breaker 4: changing partition count", l: "text", c: `Adding partitions changes hash(key) % N:
new events for job 731 may go to a different partition while
old ones are still unread in the first.`},
    defend: {f: "Defend in the consumer anyway", l: "sql", c: `-- events carry a per-job version
UPDATE job_view SET status = :status, version = :v
WHERE job_id = :id AND version < :v;
-- older or duplicate events change nothing`}
  },
  steps: [
    {path: ["prod", "p1", "cons"], chip: "key = 731", code: "guarantee", hl: [0, 1, 2, 3], k: "Guarantee",
     t: "Order holds within a partition", b: "Keying every event for job 731 by its id puts them all in one partition. One consumer reads that partition in order: Created, Assigned, Closed.",
     key: "Need order for an entity? Key by that entity.", set: {p1: {cls: "good"}, p2: {cls: "dim"}, pool: {cls: "dim"}}},
    {path: ["prod", "p2", "cons"], chip: "no key", code: "nokey", hl: [0, 1, 2], k: "No key",
     t: "Without a consistent key, order is lost", b: "Events without a key spread across partitions. Each partition is consumed at its own pace, so Closed can overtake Assigned.",
     set: {p2: {cls: "bad", s: "Closed arrives first"}, cons: {cls: "bad", s: "status wrong"}}},
    {path: ["prod", "p1"], chip: "retry reorders?", code: "retry", hl: [0, 1, 2, 3], k: "Retries",
     t: "Retries can reorder", b: "On the producer side, the idempotent producer keeps order across retries. On the consumer side, sending a failed event to a retry topic means newer events for that job are processed first.",
     set: {p2: {cls: "dim", s: "other jobs"}, cons: {cls: "", s: "applies in order"}}},
    {path: ["cons", "pool"], chip: "executor.submit", code: "parallel", hl: [0, 1, 2, 3, 4], k: "Parallelism",
     t: "Parallel processing inside the consumer", b: "Handing each event to a thread pool lets two events for the same job run concurrently, in any order. Parallelise across keys, never within one.",
     set: {pool: {cls: "bad", s: "order lost"}}},
    {path: ["prod", "p1", "p2"], chip: "3 → 6 partitions", code: "repart", hl: [0, 1, 2], k: "Repartition",
     t: "Adding partitions remaps keys", b: "Changing the partition count changes which partition a key hashes to. For a while, a job's old and new events live in different partitions.",
     set: {pool: {cls: "dim"}, p2: {cls: "bad", s: "new home for 731"}}},
    {path: ["p1", "cons"], chip: "version < 7", code: "defend", hl: [0, 1, 2, 3, 4], k: "Defend",
     t: "Make consumers tolerate disorder", b: "Give events a per-entity version and ignore any older than what's stored. Late or duplicate events then can't corrupt state, whatever went wrong upstream.",
     key: "Guarantee order where you can; tolerate disorder where you must.", set: {cons: {cls: "good", s: "ignores stale events"}, p2: {cls: "dim", s: "other jobs"}}}
  ]
});

lesson({
  id: "msg-idempotent", title: "Idempotent consumers and deduplication",
  intro: "The stock consumer receives the same 'issue 4 brake pads' event twice. Without care, stock drops by 8. Three ways to make the second delivery harmless.",
  w: 1240, h: 460,
  nodes: {
    topic: {x: 140, y: 230, w: 200, t: "stock-movements", s: "event e-81 twice"},
    cons: {x: 470, y: 230, w: 210, t: "Stock consumer", s: "applies movements"},
    dedup: {x: 830, y: 110, w: 230, t: "processed_events", s: "event ids seen"},
    stock: {x: 830, y: 360, w: 230, t: "stock table", s: "on_hand"}
  },
  edges: [["topic","cons"],["cons","dedup"],["cons","stock"]],
  code: {
    naive: {f: "Not idempotent", l: "sql", c: `UPDATE stock SET on_hand = on_hand - 4 WHERE sku = 'BRK-PAD-01';
-- delivered twice -> subtracted twice: 10 -> 6 -> 2`},
    why: {f: "Why duplicates happen", l: "text", c: `At-least-once delivery: crash after processing, before committing
Producer retries (if not idempotent end-to-end)
Rebalances: another consumer re-reads uncommitted messages
Replays from a DLQ or an offset reset
Duplicates are normal, not exceptional.`},
    table: {f: "Dedup table, same transaction", l: "java", c: `@Transactional
public void on(StockMoved e) {
    int inserted = jdbc.update(
        "INSERT INTO processed_events (event_id) VALUES (?) ON CONFLICT DO NOTHING",
        e.eventId());
    if (inserted == 0) return;          // seen before: skip
    stock.apply(e.sku(), e.delta());    // committed together with the event id
}`},
    natural: {f: "Naturally idempotent writes", l: "sql", c: `-- Set absolute state instead of applying a delta
UPDATE stock SET on_hand = 6, last_event = 'e-81'
WHERE sku = 'BRK-PAD-01' AND last_event_seq < 81;
-- or upsert by business key
INSERT INTO invoices (job_id, ...) ON CONFLICT (job_id) DO NOTHING;`},
    ids: {f: "Where event ids come from", l: "text", c: `Producer assigns a unique id when the event is CREATED (UUIDv7, outbox row id)
not when it's sent: retries must carry the same id.
Kafka offset + partition also works within one topic.`},
    cleanup: {f: "Housekeeping", l: "text", c: `Keep dedup rows longer than any possible redelivery window
(e.g. 7 days, longer than topic retention for replays)
Partition or TTL the table so it doesn't grow forever.`}
  },
  steps: [
    {path: ["topic", "cons", "stock"], chip: "−4", code: "naive", hl: [0, 1], k: "Delta",
     t: "Applying a delta twice double-counts", b: "The event says subtract 4. Applied once, stock goes from 10 to 6. Delivered again, it goes to 2.",
     set: {dedup: {cls: "dim"}}},
    {path: ["topic", "cons", "stock"], chip: "−4 again", code: "why", hl: [0, 1, 2, 3, 4], k: "Duplicates",
     t: "Duplicates are part of normal operation", b: "Crashes, rebalances, retries and replays all redeliver messages. Every consumer that changes state must expect them.",
     key: "Assume every message can arrive more than once.", set: {stock: {cls: "bad", s: "on_hand 2 (wrong)"}}},
    {path: ["cons", "dedup", "cons", "stock"], chip: "INSERT e-81", code: "table", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Dedup table",
     t: "Record the event id in the same transaction", b: "Insert the event id into a processed table and apply the change in one transaction. If the id is already there, skip. Because both commit together, there's no window where one happens without the other.",
     set: {dedup: {cls: "good"}, stock: {cls: "good", s: "on_hand 6"}}},
    {path: ["topic", "cons", "dedup", "cons"], chip: "e-81 seen: skip", code: "table", hl: [5], k: "Second delivery",
     t: "The duplicate is ignored", b: "The second delivery's insert does nothing, so the consumer returns without touching stock.",
     set: {cons: {cls: "good", s: "skipped duplicate"}}},
    {path: ["cons", "stock"], chip: "absolute state", code: "natural", hl: [0, 1, 2, 3, 4, 5], k: "Natural",
     t: "Or design writes that are idempotent by nature", b: "Setting absolute values guarded by a sequence number, or upserting by a business key, makes repeats harmless without a separate table.",
     set: {dedup: {cls: "dim"}}},
    {path: ["topic", "cons"], chip: "id at creation", code: "ids", hl: [0, 1, 2], k: "Ids",
     t: "Ids must be assigned when the event is created", b: "If the producer generated a new id on every retry, duplicates would look unique. Create the id with the event and keep it through retries.",
     set: {dedup: {cls: ""}, cons: {cls: ""}}},
    {path: ["dedup"], chip: "keep 7 days", code: "cleanup", hl: [0, 1, 2], k: "Housekeeping",
     t: "Keep ids longer than any redelivery", b: "Dedup records must outlive retries and replays, then be cleaned up so the table stays small."}
  ]
});

lesson({
  id: "msg-lag", title: "Consumer lag, backpressure and scaling consumers",
  intro: "Month-end: 2,000 events a second arrive but consumers handle 800. Lag climbs. Measure it, find the bottleneck, and scale the right thing.",
  w: 1240, h: 460,
  nodes: {
    prod: {x: 130, y: 230, w: 200, t: "Producers", s: "2,000 /s"},
    topic: {x: 460, y: 230, w: 220, t: "Topic", s: "12 partitions"},
    cons: {x: 820, y: 230, w: 220, t: "Consumers", s: "3 pods, 800 /s"},
    db: {x: 1130, y: 230, w: 170, t: "Database", s: "writes"},
    lag: {x: 460, y: 400, w: 240, t: "Lag", s: "end offset − committed"}
  },
  edges: [["prod","topic"],["topic","cons"],["cons","db"],["topic","lag"]],
  code: {
    lag: {f: "What lag is", l: "text", c: `lag(partition) = log end offset - committed offset of the group
Total lag 1,200,000 at 1,200 msgs/s net growth
Time lag (how old the oldest unprocessed message is) matters more to users.
Tools: kafka-consumer-groups.sh --describe, Burrow, exporter -> Prometheus`},
    find: {f: "Find the bottleneck first", l: "text", c: `Consumers CPU-bound?           -> more consumers (up to partitions)
Waiting on the DB / an API?    -> more consumers just make that worse
Per-message DB round trips?    -> batch writes
One partition lagging?         -> hot key, not capacity`},
    scale: {f: "Scale consumers", l: "text", c: `3 pods -> 12 pods (one per partition): ~4x throughput if CPU-bound
More than 12 pods: idle. Need more partitions first.
Autoscale on lag (KEDA's Kafka scaler) rather than CPU.`},
    batch: {f: "Batch processing", l: "java", c: `@KafkaListener(topics = "stock-movements", batch = "true")
void on(List<StockMoved> events) {
    stockRepo.applyAll(events);    // one multi-row upsert instead of 500 round trips
}`},
    bp: {f: "Backpressure", l: "text", c: `Kafka is pull-based: consumers only fetch what they can handle,
so lag is the buffer. Nothing is pushed onto a slow consumer.
Protect downstream: limit concurrency to what the DB can take,
pause() partitions when a dependency is unhealthy.`},
    alert: {f: "Alerting", l: "text", c: `Alert on time lag vs. your SLO (e.g. invoices within 5 minutes),
and on lag that keeps growing, not on raw message counts.
Size retention so lag can never outrun it (or data is lost).`}
  },
  steps: [
    {path: ["prod", "topic"], chip: "2,000 /s", code: "lag", hl: [0], k: "Spike",
     t: "Producers outpace consumers", b: "At month-end producers write 2,000 events per second, but consumers process 800.",
     set: {lag: {cls: "dim"}, prod: {cls: "bad"}}},
    {path: ["topic", "lag"], chip: "lag 1.2M", code: "lag", hl: [0, 1, 2, 3], k: "Lag",
     t: "Lag measures how far behind consumers are", b: "Lag is the difference between the newest offset and what the group has committed. More useful still is time lag: invoices are now 25 minutes behind.",
     key: "Watch how old the oldest unprocessed message is.", set: {lag: {cls: "bad", s: "25 min behind"}}},
    {path: ["cons", "db"], chip: "where's the time?", code: "find", hl: [0, 1, 2, 3], k: "Diagnose",
     t: "Find the real bottleneck", b: "If consumers are CPU-bound, add more. If they wait on a database or API, more consumers just overload that. If one partition lags, it's a hot key.",
     set: {prod: {cls: ""}, db: {cls: "bad", s: "500 round trips/batch"}}},
    {path: ["cons", "db"], chip: "batch upsert", code: "batch", hl: [0, 1, 2, 3], k: "Batch",
     t: "Batch writes downstream", b: "Processing a batch of records with one multi-row write removes hundreds of round trips. Throughput often rises several times before adding any pods.",
     set: {db: {cls: "good", s: "1 write per batch"}, cons: {cls: "good", s: "3 pods, 2,400 /s"}}},
    {path: ["topic", "cons"], chip: "scale to 12 pods", code: "scale", hl: [0, 1, 2], k: "Scale out",
     t: "Scale consumers up to the partition count", b: "More pods share the partitions, up to one per partition. Autoscaling on lag, for example with KEDA, adds pods when lag grows.",
     set: {cons: {cls: "good", s: "6 pods"}, lag: {cls: "good", s: "draining"}}},
    {path: ["topic", "cons"], chip: "pull, don't push", code: "bp", hl: [0, 1, 2, 3], k: "Backpressure",
     t: "Pull-based consumption is built-in backpressure", b: "Consumers fetch only what they can handle, so a slow consumer builds lag instead of crashing. You can pause partitions while a dependency recovers."},
    {path: ["lag"], chip: "SLO-based alert", code: "alert", hl: [0, 1, 2], k: "Alert",
     t: "Alert on lag that threatens your promises", b: "Tie alerts to time lag against a target, and make sure retention comfortably exceeds the worst lag, or unconsumed events expire unprocessed.",
     set: {lag: {cls: "good", s: "back under 1 min"}}}
  ]
});

lesson({
  id: "msg-es", title: "Event sourcing and CQRS",
  intro: "Instead of storing a job's current status, store every event that happened to it and derive the status. Then build separate read models for each screen. Powerful, and costly.",
  w: 1240, h: 470,
  nodes: {
    cmd: {x: 130, y: 230, w: 200, t: "Command", s: "CloseJob 731"},
    agg: {x: 440, y: 230, w: 210, t: "Job aggregate", s: "rebuilt from events"},
    store: {x: 780, y: 110, w: 240, t: "Event store", s: "append-only"},
    proj: {x: 780, y: 360, w: 240, t: "Projections", s: "build read models"},
    read: {x: 1120, y: 360, w: 200, t: "Read models", s: "dashboard, search"}
  },
  edges: [["cmd","agg"],["agg","store"],["store","agg"],["store","proj"],["proj","read"]],
  code: {
    events: {f: "Events for job 731", l: "text", c: `#1 JobCreated     {title: "Bogie overhaul", depot: "JHS"}
#2 TechAssigned   {techId: 18}
#3 PartsIssued    {sku: "BRK-PAD-01", qty: 4}
#4 TechAssigned   {techId: 7}           <- reassigned
#5 JobClosed      {by: 18}
State is never overwritten; history is the data.`},
    rebuild: {f: "Rebuilding state", l: "java", c: `Job job = new Job();
for (JobEvent e : store.load(731)) job.apply(e);   // replay 5 events
job.close(cmd);                                   // validate against current state
store.append(731, expectedVersion = 5, new JobClosed(...));
// optimistic concurrency: fails if someone appended #6 meanwhile`},
    cqrs: {f: "CQRS", l: "text", c: `Command side: validates and appends events (the write model)
Query side:   projections listen to events and maintain
              read models shaped for each screen
              (a dashboard table, a search index, a report cube)`},
    benefits: {f: "What you gain", l: "text", c: `Full audit trail for free: who changed what, when
Rebuild any read model, or a NEW one, by replaying history
"What did this job look like last Tuesday?" is a query`},
    costs: {f: "What it costs", l: "text", c: `Read models are eventually consistent
Event schemas live forever: versioning and upcasting
Long streams need snapshots to load quickly
A different way of thinking for the whole team
Use it where history IS the domain (ledgers, audits), not everywhere`},
    snap: {f: "Snapshots", l: "text", c: `Every 100 events store the aggregate's state:
load snapshot #500 + events #501..#523 instead of 523 events`}
  },
  steps: [
    {path: ["store"], chip: "5 events", code: "events", hl: [0, 1, 2, 3, 4, 5], k: "Events",
     t: "Store what happened, not just the result", b: "Job 731's history is a sequence of events. Nothing is updated in place; the current status is whatever the events add up to.",
     key: "In event sourcing, the event log is the source of truth.", set: {proj: {cls: "dim"}, read: {cls: "dim"}}},
    {path: ["cmd", "agg", "store", "agg"], chip: "replay #1–#5", code: "rebuild", hl: [0, 1], k: "Rebuild",
     t: "Load an entity by replaying its events", b: "To handle CloseJob, the aggregate is rebuilt by applying the five stored events in order.",
     set: {agg: {cls: "good", s: "state at version 5"}}},
    {path: ["agg", "store"], chip: "append #6", code: "rebuild", hl: [2, 3, 4], k: "Append",
     t: "Validate, then append a new event", b: "The aggregate checks the command against its state and appends JobClosed, expecting version 5. If another writer appended first, the append fails and the command retries.",
     set: {store: {cls: "good", s: "6 events"}}},
    {path: ["store", "proj", "read"], chip: "JobClosed", code: "cqrs", hl: [0, 1, 2, 3], k: "CQRS",
     t: "CQRS: separate models for reading", b: "Projections consume the events and update read models built for each screen: a dashboard table, a search index. Writes and reads use different models, each optimised for its job.",
     set: {proj: {cls: "good"}, read: {cls: "good"}}},
    {path: ["store", "proj"], chip: "replay all", code: "benefits", hl: [0, 1, 2], k: "Benefits",
     t: "History pays off", b: "You get a complete audit trail, can answer questions about any past moment, and can build a brand-new read model by replaying everything."},
    {path: ["proj", "read"], chip: "eventual", code: "costs", hl: [0, 1, 2, 3, 4], k: "Costs",
     t: "And it has real costs", b: "Read models lag behind writes, events are permanent contracts that need versioning, and long histories need snapshots. Use it where history is the business, like ledgers, not as a default.",
     key: "Event sourcing is a tool for specific domains, not an architecture for everything.", set: {read: {cls: "bad", s: "a moment behind"}}},
    {path: ["store", "agg"], chip: "snapshot #500", code: "snap", hl: [0, 1], k: "Snapshots",
     t: "Snapshots keep loading fast", b: "Periodically saving the aggregate's state means loading replays only the events since the last snapshot.",
     set: {read: {cls: "good"}}}
  ]
});

lesson({
  id: "msg-schema", title: "Schema evolution with Avro or Protobuf",
  intro: "Producers and consumers deploy at different times, so old and new event shapes coexist. A schema registry and compatibility rules let the JobClosed event change safely.",
  w: 1240, h: 460,
  nodes: {
    prodNew: {x: 140, y: 120, w: 220, t: "Producer v2", s: "adds closedReason"},
    reg: {x: 520, y: 120, w: 230, t: "Schema registry", s: "checks compatibility"},
    topic: {x: 520, y: 340, w: 230, t: "job-events", s: "schema id + bytes"},
    consOld: {x: 940, y: 220, w: 220, t: "Consumer v1", s: "old schema"},
    consNew: {x: 940, y: 400, w: 220, t: "Consumer v2", s: "new schema"}
  },
  edges: [["prodNew","reg"],["prodNew","topic"],["topic","consOld"],["topic","consNew"],["reg","consOld"]],
  code: {
    v1: {f: "JobClosed v1 (Avro)", l: "json", c: `{ "type": "record", "name": "JobClosed", "fields": [
    { "name": "jobId",    "type": "long" },
    { "name": "closedBy", "type": "long" },
    { "name": "closedAt", "type": { "type": "long", "logicalType": "timestamp-millis" } }
]}`},
    v2: {f: "v2: add a field WITH a default", l: "json", c: `{ "name": "closedReason", "type": ["null", "string"], "default": null }
// Old consumers ignore it; new consumers reading OLD events get the default.`},
    reg: {f: "Registry check", l: "text", c: `Producer registers v2 under subject job-events-value
Registry (BACKWARD compatibility): can consumers using v2 read data
written with v1? Yes, the new field has a default -> accepted, id 42
Removing a required field or changing a type -> REJECTED at deploy time`},
    wire: {f: "On the wire", l: "text", c: `[magic byte][schema id 42][Avro binary payload]
Consumers fetch schema 42 once, cache it, and decode.
No field names in each message: compact.`},
    modes: {f: "Compatibility modes", l: "text", c: `BACKWARD  new readers read old data   -> upgrade consumers first
FORWARD   old readers read new data    -> upgrade producers first
FULL      both directions
Safe changes: add optional fields with defaults, remove optional fields`},
    proto: {f: "Protobuf equivalent", l: "protobuf", c: `message JobClosed {
  int64 job_id = 1;
  int64 closed_by = 2;
  int64 closed_at = 3;
  optional string closed_reason = 4;   // new number, never reuse old ones
  reserved 5;                          // a field that was removed
}`}
  },
  steps: [
    {path: ["topic", "consOld"], chip: "v1 events", code: "v1", hl: [0, 1, 2, 3, 4], k: "Schema",
     t: "Events have an explicit schema", b: "JobClosed is defined in Avro: a job id, who closed it and when. Producers and consumers agree on it through a schema registry rather than by convention.",
     set: {consNew: {cls: "dim"}, prodNew: {cls: "dim"}}},
    {path: ["prodNew", "reg"], chip: "register v2", code: "v2", hl: [0, 1], k: "Evolve",
     t: "Add a field, with a default", b: "Version 2 adds closedReason as an optional field defaulting to null. Old and new versions can still understand each other.",
     set: {prodNew: {cls: ""}}},
    {path: ["prodNew", "reg"], chip: "compatible?", code: "reg", hl: [0, 1, 2, 3], k: "Check",
     t: "The registry rejects breaking changes", b: "Before the producer can use v2, the registry checks it against the compatibility rule. A rename or type change would be rejected here, at deploy time, instead of breaking consumers in production.",
     key: "Compatibility checks turn runtime breakage into a failed deploy.", set: {reg: {cls: "good", s: "v2 accepted, id 42"}}},
    {path: ["prodNew", "topic"], chip: "[42][bytes]", code: "wire", hl: [0, 1, 2], k: "Wire",
     t: "Messages carry a schema id, not field names", b: "Each message starts with the schema id. Payloads are compact binary; consumers look up and cache the schema to decode.",
     set: {topic: {cls: "good"}}},
    {path: ["topic", "consOld", "topic", "consNew"], chip: "both work", code: "modes", hl: [0, 1, 2, 3, 4], k: "Coexist",
     t: "Old and new consumers keep working", b: "The v1 consumer ignores closedReason; the v2 consumer reads old events with the default. Compatibility modes tell you whether to deploy consumers or producers first.",
     set: {consOld: {cls: "good"}, consNew: {cls: "good"}}},
    {path: ["prodNew", "topic"], chip: "Protobuf", code: "proto", hl: [0, 1, 2, 3, 4, 5, 6], k: "Protobuf",
     t: "Protobuf follows the same rules", b: "With Protobuf, field numbers carry the compatibility: new fields get new numbers, removed ones are reserved, and old readers skip unknown fields."}
  ]
});

lesson({
  id: "msg-streams", title: "Kafka Streams basics",
  intro: "Count closed jobs per depot in 1-hour windows, continuously, inside an ordinary Spring Boot app. Kafka Streams turns topics into tables and keeps local, fault-tolerant state.",
  w: 1240, h: 460,
  nodes: {
    in: {x: 130, y: 230, w: 200, t: "job-events", s: "input topic"},
    filter: {x: 400, y: 230, w: 180, t: "filter", s: "JobClosed only"},
    group: {x: 650, y: 230, w: 200, t: "groupBy depot", s: "repartition"},
    window: {x: 900, y: 230, w: 220, t: "windowed count", s: "1-hour windows"},
    state: {x: 900, y: 400, w: 220, t: "State store", s: "RocksDB + changelog"},
    out: {x: 1150, y: 100, w: 170, t: "Output", s: "closures-per-hour"}
  },
  edges: [["in","filter"],["filter","group"],["group","window"],["window","state"],["window","out"]],
  code: {
    topo: {f: "Topology", l: "java", c: `builder.stream("job-events", Consumed.with(Serdes.Long(), jobEventSerde))
    .filter((jobId, e) -> e instanceof JobClosed)
    .groupBy((jobId, e) -> e.depot(), Grouped.with(Serdes.String(), jobEventSerde))
    .windowedBy(TimeWindows.ofSizeWithNoGrace(Duration.ofHours(1)))
    .count(Materialized.as("closures-per-depot"))
    .toStream()
    .to("closures-per-hour");`},
    repart: {f: "Repartitioning", l: "text", c: `Input is keyed by jobId; counting needs all of a depot's events together.
groupBy writes to an internal repartition topic keyed by depot,
so one task sees every event for "JHS".`},
    stateful: {f: "Local state", l: "text", c: `Counts live in a local RocksDB store on the instance.
Every update is also written to a compacted changelog topic.
Instance dies -> another instance restores the store from the changelog.`},
    time: {f: "Event time and windows", l: "text", c: `Windows use the event's timestamp, not arrival time.
Late events: a grace period lets windows accept them for a while.
Tumbling (fixed), hopping (overlapping), session (activity-based) windows.`},
    scale: {f: "Scaling", l: "text", c: `It's a library, not a cluster: run more app instances.
Work is split into tasks per input partition; instances share tasks
like a consumer group. processing.guarantee=exactly_once_v2 available.`},
    ktable: {f: "Streams and tables", l: "text", c: `KStream: every event   ("731 closed", "732 closed", ...)
KTable:  latest value per key  (depot -> current count)
Joins: enrich a stream of jobs with a table of depots.`}
  },
  steps: [
    {path: ["in", "filter"], chip: "JobClosed?", code: "topo", hl: [0, 1], k: "Stream",
     t: "Read the topic as a stream", b: "Kafka Streams is a Java library. The topology starts from the job-events topic and filters to JobClosed events.",
     set: {state: {cls: "dim"}, out: {cls: "dim"}}},
    {path: ["filter", "group"], chip: "key → depot", code: "repart", hl: [0, 1, 2], k: "Repartition",
     t: "Re-key by depot", b: "Events are keyed by job id, but counting by depot needs a depot's events together. groupBy writes them to an internal topic keyed by depot.",
     set: {group: {cls: "good"}}},
    {path: ["group", "window"], chip: "1-hour window", code: "time", hl: [0, 1, 2], k: "Windows",
     t: "Count within time windows", b: "Counts are kept per depot per hour, using each event's own timestamp. A grace period decides how long late events still count.",
     set: {window: {cls: "good"}}},
    {path: ["window", "state"], chip: "RocksDB", code: "stateful", hl: [0, 1, 2], k: "State",
     t: "State is local and backed up to Kafka", b: "Running counts live in a local RocksDB store, and every change is logged to a compacted changelog topic. If the instance dies, another restores the state from that topic.",
     key: "Kafka Streams state is local for speed and replicated through Kafka for safety.", set: {state: {cls: "good"}}},
    {path: ["window", "out"], chip: "JHS 10:00 = 37", code: "ktable", hl: [0, 1, 2], k: "Output",
     t: "Results flow out as a stream or table", b: "Each updated count is written to an output topic. Conceptually it's a table, the latest count per depot and window, which other services can consume or join.",
     set: {out: {cls: "good"}}},
    {path: ["in", "filter", "group", "window"], chip: "more instances", code: "scale", hl: [0, 1, 2], k: "Scale",
     t: "Scale by starting more instances", b: "No separate cluster: instances split the work by partition, like a consumer group, and can run with exactly-once processing."}
  ]
});
