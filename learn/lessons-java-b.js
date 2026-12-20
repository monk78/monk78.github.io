// Module 1, Core Java and the JVM: SDE3 depth lessons.

lesson({
  id: "java-gc", title: "Garbage collection: G1 regions, ZGC, reading GC logs",
  intro: "G1, the default collector since Java 9, splits the heap into regions and collects the ones with the most garbage first. Follow a heap through young, concurrent and mixed collections.",
  w: 1220, h: 470,
  frames: [{x: 250, y: 36, w: 950, h: 410, label: "Heap: about 2,048 equal regions"}],
  nodes: {
    roots: {x: 115, y: 240, w: 190, t: "GC roots", s: "stacks, statics"},
    eden: {x: 400, y: 140, w: 200, t: "Eden regions", s: "new objects"},
    surv: {x: 680, y: 140, w: 210, t: "Survivor regions", s: "young survivors"},
    old: {x: 980, y: 140, w: 200, t: "Old regions", s: "promoted objects"},
    mark: {x: 400, y: 350, w: 210, t: "Concurrent mark", s: "while app runs"},
    mixed: {x: 680, y: 350, w: 210, t: "Mixed GC", s: "young + some old"},
    hum: {x: 980, y: 350, w: 200, t: "Humongous", s: "≥ half a region"}
  },
  edges: [["roots","eden"],["eden","surv"],["surv","old"],["roots","mark"],["mark","mixed"],["mixed","old"]],
  code: {
    reach: {f: "What counts as alive", l: "text", c: `GC roots: local variables on thread stacks, static fields,
          JNI references, active monitors
Alive  = reachable from a root by following references
Garbage = everything else, even if objects point to each other`},
    young: {f: "GC log: a young collection (-Xlog:gc)", l: "text", c: `[12.483s][info][gc] GC(41) Pause Young (Normal) (G1 Evacuation Pause)
                     612M->148M(1024M) 9.871ms
// heap used before -> after (total), and the pause time`},
    promo: {f: "Promotion", l: "text", c: `Objects that survive enough young GCs are copied to old regions.
Region roles change freely: a region can be Eden now, Old later.`},
    ihop: {f: "Concurrent marking", l: "text", c: `Old occupancy passes the initiating threshold (45% by default,
adapted at runtime) -> concurrent mark starts.
It finds live objects in old regions while the application runs,
with only short pauses at the start and end.`},
    mixed: {f: "GC log: mixed collection", l: "text", c: `GC(57) Pause Young (Mixed) (G1 Evacuation Pause) 801M->402M(1024M) 14.2ms
// Young regions + the old regions with the MOST garbage:
// "garbage first" is where G1 gets its name`},
    tune: {f: "Tuning and choosing a collector", l: "text", c: `-XX:MaxGCPauseMillis=200    G1's pause target (default 200 ms)
-Xms = -Xmx                  avoid resizing in containers
-XX:+UseZGC                  concurrent compaction, sub-millisecond pauses
                             (generational ZGC since Java 21)
"Pause Full (Allocation Failure)" in logs = investigate now`}
  },
  steps: [
    {path: ["roots"], chip: "reachable?", code: "reach", hl: [0, 1, 2, 3], k: "Reachability",
     t: "Alive means reachable from a root", b: "The collector starts from GC roots, mainly thread stacks and static fields, and follows references. Anything it can't reach is garbage, even objects that reference each other in a cycle.",
     key: "Java doesn't count references; it traces from roots.", set: {mark: {cls: "dim"}, mixed: {cls: "dim"}, hum: {cls: "dim"}}},
    {path: ["roots", "eden"], chip: "allocate", code: "promo", hl: [1], k: "Regions",
     t: "The heap is a grid of regions", b: "G1 divides the heap into equal regions, typically 1 to 32 MB. Each region plays a role: Eden, Survivor, Old or Humongous, and roles change over time. New objects go into Eden regions."},
    {path: ["eden", "surv"], chip: "Pause Young", code: "young", hl: [0, 1, 2], k: "Young GC",
     t: "Young GC evacuates the survivors", b: "When Eden regions fill up, G1 pauses the application, copies live objects to survivor regions in parallel, and frees the Eden regions whole. In the log: 612 MB used before, 148 MB after, a 10 ms pause.",
     set: {eden: {s: "freed"}, surv: {cls: "good"}}},
    {path: ["surv", "old"], chip: "promote", code: "promo", hl: [0, 1], k: "Promotion",
     t: "Survivors are eventually promoted", b: "Objects that keep surviving move to old regions. Caches and long-lived data accumulate here, and young GCs never clean it.",
     set: {eden: {s: "new objects"}, surv: {cls: ""}, old: {s: "filling up"}}},
    {path: ["roots", "mark"], chip: "45% full", code: "ihop", hl: [0, 1, 2, 3], k: "Concurrent mark",
     t: "Marking old regions runs alongside the app", b: "When the old generation passes a threshold, G1 starts a concurrent marking cycle that finds live objects in old regions while your threads keep running, with only brief pauses.",
     set: {mark: {cls: ""}}},
    {path: ["mark", "mixed", "old"], chip: "garbage first", code: "mixed", hl: [0, 1, 2], k: "Mixed GC",
     t: "Mixed GCs clean the dirtiest old regions", b: "Using the marking results, the next few collections include old regions with the most garbage alongside the young ones, staying within the pause-time target. That priority is where \"Garbage First\" gets its name.",
     key: "G1 trades total throughput for predictable pauses.", set: {mixed: {cls: "good"}, old: {s: "compacted"}}},
    {path: ["hum"], chip: "big byte[]", code: "tune", hl: [0, 1, 2, 3, 4], k: "Tuning",
     t: "Humongous objects, ZGC and what to watch", b: "Objects of at least half a region, like huge arrays, get dedicated humongous regions and can fragment the heap. If pauses still matter, ZGC compacts concurrently with sub-millisecond pauses. A Full GC in the logs always deserves investigation.",
     set: {hum: {cls: "bad"}}}
  ]
});

lesson({
  id: "java-jmm", title: "Threads and the Java Memory Model: visibility, happens-before",
  intro: "Thread A sets running = false to stop Thread B. Without the right keyword, Thread B may never notice. Here's why, and what fixes it.",
  w: 1200, h: 470,
  nodes: {
    ta: {x: 120, y: 160, w: 200, t: "Thread A", s: "running = false"},
    va: {x: 380, y: 160, w: 210, t: "A's local view", s: "registers, store buffer"},
    mem: {x: 650, y: 280, w: 230, t: "Shared memory", s: "running = true"},
    vb: {x: 920, y: 160, w: 210, t: "B's local view", s: "registers, cache"},
    tb: {x: 1100, y: 340, w: 190, t: "Thread B", s: "while (running)"}
  },
  edges: [["ta","va"],["va","mem"],["mem","vb"],["vb","tb"]],
  code: {
    bug: {f: "Worker.java (broken)", l: "java", c: `class Worker {
    boolean running = true;          // not volatile

    void loop() {                    // Thread B
        while (running) { doWork(); }
    }
    void stop() { running = false; } // Thread A
}`},
    hoist: {f: "What the JIT is allowed to do", l: "java", c: `// The JIT may legally turn B's loop into:
if (running) {
    while (true) { doWork(); }       // running read once, never again
}`},
    fix: {f: "Worker.java (fixed)", l: "java", c: `volatile boolean running = true;
// A volatile write happens-before every later read of that field:
// B is guaranteed to see false, and everything A wrote before it`},
    hb: {f: "Happens-before rules (the main ones)", l: "text", c: `Unlocking a monitor  -> later locking the same monitor
volatile write       -> later read of the same variable
Thread.start()       -> everything in the started thread
Everything in a thread -> another thread's join() returning
Without one of these, there's no guarantee of visibility or order`},
    atomic: {f: "volatile is not atomic", l: "java", c: `volatile int count;
count++;   // read, add, write: two threads can both read 5 and write 6

AtomicInteger count = new AtomicInteger();
count.incrementAndGet();   // atomic compare-and-swap`},
    dcl: {f: "Safe lazy initialisation", l: "java", c: `private static volatile Config config;
static Config get() {
    Config c = config;
    if (c == null) {
        synchronized (Config.class) {
            c = config;
            if (c == null) config = c = load();
        }
    }
    return c;   // without volatile, B could see a half-built Config
}`}
  },
  steps: [
    {path: ["tb", "vb", "mem"], chip: "read running", code: "bug", hl: [1, 3, 4], k: "The setup",
     t: "One thread loops, another wants to stop it", b: "Thread B loops while running is true. Later, Thread A calls stop() and sets it to false. It looks obviously correct.",
     set: {mem: {s: "running = true"}}},
    {path: ["mem", "vb", "tb"], chip: "true (cached)", back: true, code: "hoist", hl: [0, 1, 2, 3], k: "Reordering",
     t: "B may read the field only once", b: "With no synchronisation, the Java Memory Model allows the JIT to read running once and keep it in a register, since nothing in B's loop changes it. The loop can then spin forever.",
     key: "Without a happens-before edge, one thread's write may never be seen by another.", set: {vb: {s: "running = true (kept)"}}},
    {path: ["ta", "va", "mem"], chip: "write false", code: "bug", hl: [6], k: "The write",
     t: "A's write doesn't reach B", b: "Thread A writes false. Even once that write reaches shared memory, B isn't obliged to look again. On some machines the program stops; on others it hangs. It may only fail in production.",
     set: {mem: {s: "running = false"}, tb: {cls: "bad", s: "still looping"}}},
    {path: ["ta", "va", "mem", "vb", "tb"], chip: "volatile", code: "fix", hl: [0, 1, 2], k: "volatile",
     t: "volatile creates a happens-before edge", b: "Declaring the field volatile forbids caching it and reordering around it. A volatile write happens-before any later read of it, so B sees false, plus everything A wrote before that write.",
     set: {tb: {cls: "good", s: "stops"}, vb: {s: "reads fresh value"}}},
    {path: ["mem"], chip: "happens-before", code: "hb", hl: [0, 1, 2, 3, 4], k: "The rules",
     t: "The rules that guarantee visibility", b: "Locks, volatile fields, starting and joining threads all create happens-before edges. Higher-level tools like ConcurrentHashMap, BlockingQueue and CompletableFuture build on them, which is why using them is safe.",
     key: "Reason about concurrency with happens-before, not timing."},
    {path: ["ta", "mem", "tb"], chip: "count++", code: "atomic", hl: [0, 1, 3, 4], k: "Atomicity",
     t: "Visible isn't the same as atomic", b: "volatile makes each read and write visible, but count++ is a read, an add and a write. Two threads can interleave and lose an update. Use AtomicInteger, LongAdder or a lock for compound actions.",
     set: {tb: {cls: "", s: "while (running)"}, mem: {cls: "bad", s: "count lost an update"}}},
    {path: ["mem"], chip: "safe publication", code: "dcl", hl: [0, 4, 5, 6, 7, 10], k: "Publication",
     t: "Publishing objects safely", b: "Double-checked locking is only correct with volatile: otherwise another thread can see the reference before the constructor's writes. Simpler options are a static holder class, final fields, or an enum.",
     set: {mem: {cls: "good", s: "safely published"}}}
  ]
});

lesson({
  id: "java-locks", title: "synchronized, ReentrantLock, ReadWriteLock, StampedLock",
  intro: "Three threads update the same stock count. Watch the race, then four ways to coordinate them, each with a different trade-off.",
  w: 1200, h: 470,
  nodes: {
    t1: {x: 110, y: 100, w: 170, t: "Thread 1", s: "reserve(1)"},
    t2: {x: 110, y: 240, w: 170, t: "Thread 2", s: "reserve(1)"},
    t3: {x: 110, y: 380, w: 170, t: "Thread 3", s: "read stock"},
    lock: {x: 450, y: 240, w: 200, t: "Lock", s: "free"},
    crit: {x: 780, y: 240, w: 220, t: "Critical section", s: "stock = 10"},
    queue: {x: 450, y: 400, w: 200, t: "Wait queue", s: "empty"}
  },
  edges: [["t1","lock"],["t2","lock"],["t3","lock"],["lock","crit"],["lock","queue"]],
  code: {
    race: {f: "Without a lock", l: "java", c: `int stock = 10;
void reserve(int n) {
    if (stock >= n) stock -= n;   // read, check, write: not atomic
}
// Thread 1 and 2 both read 10, both write 9: one sale is lost`},
    sync: {f: "synchronized", l: "java", c: `synchronized void reserve(int n) {
    if (stock >= n) stock -= n;
}
// One thread at a time per object; released automatically,
// even if an exception is thrown`},
    rl: {f: "ReentrantLock", l: "java", c: `private final ReentrantLock lock = new ReentrantLock();

boolean reserve(int n) throws InterruptedException {
    if (!lock.tryLock(50, TimeUnit.MILLISECONDS)) return false;  // don't wait forever
    try {
        if (stock < n) return false;
        stock -= n; return true;
    } finally {
        lock.unlock();   // always in finally
    }
}`},
    rw: {f: "ReadWriteLock", l: "java", c: `ReadWriteLock rw = new ReentrantReadWriteLock();
int stock() { rw.readLock().lock();  try { return stock; } finally { rw.readLock().unlock(); } }
void reserve(int n) { rw.writeLock().lock(); try { stock -= n; } finally { rw.writeLock().unlock(); } }
// Many readers at once, or exactly one writer`},
    st: {f: "StampedLock optimistic read", l: "java", c: `long stamp = sl.tryOptimisticRead();   // no locking at all
int s = stock;
if (!sl.validate(stamp)) {             // a write happened meanwhile?
    stamp = sl.readLock();
    try { s = stock; } finally { sl.unlockRead(stamp); }
}
// Fastest for read-heavy data; not reentrant, easy to misuse`},
    pick: {f: "Choosing", l: "text", c: `synchronized      simple, safe default
ReentrantLock     tryLock with timeout, interruptible, several conditions
ReadWriteLock     many readers, rare writers
StampedLock       hot read paths, measured need only
Atomic* / LongAdder  single variables: no lock needed
Never hold a lock while doing network or disk I/O`}
  },
  steps: [
    {path: ["t1", "crit"], chip: "read 10", code: "race", hl: [2, 4], k: "Race",
     t: "Without a lock, updates get lost", b: "Thread 1 and Thread 2 both read stock = 10 before either writes. Both write 9. Two units were sold but only one was subtracted: a lost update.",
     set: {crit: {cls: "bad", s: "stock = 9 (should be 8)"}, queue: {cls: "dim"}}},
    {path: ["t1", "lock", "crit"], chip: "monitor acquired", code: "sync", hl: [0, 1, 3, 4], k: "synchronized",
     t: "synchronized lets one thread in at a time", b: "Thread 1 acquires the object's monitor and enters. The check and the update now happen as one indivisible step from other threads' point of view.",
     set: {crit: {cls: "", s: "stock = 10 → 9"}, lock: {cls: "bad", s: "held by Thread 1"}, queue: {cls: ""}}},
    {path: ["t2", "lock", "queue"], chip: "BLOCKED", code: "sync", hl: [0], k: "Waiting",
     t: "Other threads wait their turn", b: "Thread 2 arrives while the lock is held and blocks in the wait queue. When Thread 1 exits, the lock is released, its writes become visible, and Thread 2 goes in and sees 9.",
     key: "A lock gives both mutual exclusion and visibility.", set: {queue: {s: "Thread 2"}}},
    {path: ["t2", "lock"], chip: "tryLock(50 ms)", code: "rl", hl: [0, 3, 7, 8, 9], k: "ReentrantLock",
     t: "ReentrantLock adds control", b: "ReentrantLock can give up after a timeout, be interrupted, be fair, and have several wait conditions. The price: you must unlock in a finally block yourself, every time.",
     set: {lock: {cls: "", s: "free"}, queue: {s: "empty"}, crit: {s: "stock = 8"}}},
    {path: ["t3", "lock", "crit"], chip: "read lock", code: "rw", hl: [0, 1, 3], k: "ReadWriteLock",
     t: "Readers can share", b: "If reads vastly outnumber writes, a ReadWriteLock lets many readers in together, while a writer gets exclusive access. Thread 3's read doesn't wait for other readers.",
     set: {lock: {s: "2 readers"}}},
    {path: ["t3", "crit"], chip: "optimistic read", code: "st", hl: [0, 1, 2, 3, 4], k: "StampedLock",
     t: "StampedLock can read without locking", b: "An optimistic read takes a stamp, reads, then checks nothing was written in between. If something was, it retries with a real read lock. Very fast for hot read paths, but not reentrant.",
     set: {lock: {s: "free"}}},
    {path: ["lock"], chip: "choose", code: "pick", hl: [0, 1, 2, 3, 4, 5], k: "Choosing",
     t: "Use the simplest tool that works", b: "Start with synchronized or an atomic class. Reach for ReentrantLock when you need timeouts, and read-write or stamped locks only when profiling shows read contention. Above all, keep critical sections short.",
     key: "The best lock is the one you don't need: prefer immutability and confinement.", set: {crit: {cls: "good"}}}
  ]
});

lesson({
  id: "java-pools", title: "Thread pools and ExecutorService: queues, rejection, sizing",
  intro: "A ThreadPoolExecutor with 2 core threads, a queue of 3 and a maximum of 4 threads receives 8 tasks. The order things happen surprises most people.",
  w: 1220, h: 470,
  nodes: {
    sub: {x: 110, y: 240, w: 180, t: "submit(task)", s: "tasks 1 to 8"},
    core: {x: 430, y: 110, w: 220, t: "Core threads", s: "0 of 2"},
    queue: {x: 430, y: 270, w: 220, t: "Work queue", s: "0 of 3"},
    extra: {x: 780, y: 270, w: 220, t: "Extra threads", s: "0 of 2 (max 4)"},
    reject: {x: 780, y: 410, w: 220, t: "Rejection policy", s: "AbortPolicy"},
    done: {x: 1090, y: 110, w: 180, t: "Completed", s: "results"}
  },
  edges: [["sub","core"],["sub","queue"],["queue","extra"],["extra","reject"],["core","done"],["extra","done"]],
  code: {
    cfg: {f: "Creating the pool", l: "java", c: `ThreadPoolExecutor pool = new ThreadPoolExecutor(
    2,                                // core pool size
    4,                                // maximum pool size
    30, TimeUnit.SECONDS,             // idle time before extra threads die
    new ArrayBlockingQueue<>(3),      // bounded work queue
    new ThreadPoolExecutor.AbortPolicy());`},
    order: {f: "The order of decisions", l: "text", c: `1. Fewer than core threads running?  start a new thread
2. Otherwise, can the queue take it?  queue it
3. Queue full, below max threads?    start an extra thread
4. Otherwise                          reject the task`},
    rej: {f: "Rejection policies", l: "text", c: `AbortPolicy          throw RejectedExecutionException (default)
CallerRunsPolicy     the submitting thread runs it: natural back-pressure
DiscardPolicy        drop it silently (rarely what you want)
DiscardOldestPolicy  drop the oldest queued task`},
    traps: {f: "The Executors factory traps", l: "java", c: `Executors.newFixedThreadPool(10);
// unbounded LinkedBlockingQueue: tasks pile up until OutOfMemoryError,
// and max threads is never reached
Executors.newCachedThreadPool();
// unbounded threads: a burst can create thousands`},
    size: {f: "Sizing", l: "text", c: `CPU-bound work:  threads ≈ number of cores
I/O-bound work:  threads ≈ cores × (1 + wait time / compute time)
Then measure: queue length, active threads, task latency
Shut down with shutdown() + awaitTermination()`}
  },
  steps: [
    {path: ["sub", "core"], chip: "tasks 1, 2", code: "cfg", hl: [1, 2, 3, 4, 5], k: "Core threads",
     t: "The first tasks start core threads", b: "With fewer than 2 threads running, each new task starts a core thread, even if another is idle. Tasks 1 and 2 run immediately.",
     set: {core: {cls: "good", s: "2 of 2 busy"}, extra: {cls: "dim"}, reject: {cls: "dim"}}},
    {path: ["sub", "queue"], chip: "tasks 3, 4, 5", code: "order", hl: [1, 2], k: "Queue",
     t: "Then tasks wait in the queue, not new threads", b: "Both core threads are busy, so tasks 3 to 5 go into the queue. The pool does not start extra threads yet, even though the maximum is 4.",
     key: "Extra threads are only created when the queue is full.", set: {queue: {s: "3 of 3 (full)"}}},
    {path: ["sub", "queue", "extra"], chip: "tasks 6, 7", code: "order", hl: [3], k: "Extra threads",
     t: "A full queue finally adds threads", b: "With the queue full and only 2 of 4 threads running, tasks 6 and 7 each get a new extra thread.",
     set: {extra: {cls: "good", s: "2 of 2 busy (max 4)"}}},
    {path: ["sub", "queue", "extra", "reject"], chip: "task 8", code: "rej", hl: [0, 1], k: "Rejected",
     t: "Task 8 is rejected", b: "Queue full, maximum threads reached. The rejection policy decides: AbortPolicy throws RejectedExecutionException. CallerRunsPolicy makes the submitting thread run the task itself, which slows the producer down.",
     key: "Decide what overload should do; never let it be accidental.", set: {reject: {cls: "bad", s: "RejectedExecutionException"}}},
    {path: ["extra", "done"], chip: "idle 30 s", code: "cfg", hl: [3], k: "Shrinking",
     t: "Extra threads leave when idle", b: "As the burst passes, extra threads that stay idle for the keep-alive time end, shrinking the pool back to its core size.",
     set: {extra: {cls: "", s: "0 of 2 (max 4)"}, reject: {cls: "dim", s: "AbortPolicy"}, queue: {s: "0 of 3"}, done: {cls: "good"}}},
    {path: ["sub", "queue"], chip: "unbounded queue", code: "traps", hl: [0, 1, 2, 3, 4], k: "Traps",
     t: "The convenient factories hide two traps", b: "newFixedThreadPool uses an unbounded queue: under overload tasks pile up until memory runs out. newCachedThreadPool has no thread limit. Production code should build a ThreadPoolExecutor with explicit limits.",
     set: {queue: {cls: "bad", s: "unbounded!"}}},
    {path: ["core"], chip: "cores × (1 + W/C)", code: "size", hl: [0, 1, 2, 3], k: "Sizing",
     t: "Size pools for the kind of work", b: "CPU-bound tasks need about one thread per core; more only adds switching. Tasks that mostly wait on I/O need more threads. Then watch queue length and latency, and tune.",
     set: {queue: {cls: "", s: "0 of 3"}}}
  ]
});

lesson({
  id: "java-cf", title: "CompletableFuture and async composition",
  intro: "A profile page needs a user (300 ms) and their orders (200 ms). Run them one after another and it takes 500 ms; compose them asynchronously and it takes about 300.",
  w: 1220, h: 470,
  nodes: {
    req: {x: 110, y: 240, w: 180, t: "getProfile(42)", s: "request thread"},
    user: {x: 420, y: 120, w: 220, t: "supplyAsync", s: "getUser: 300 ms"},
    orders: {x: 420, y: 360, w: 220, t: "supplyAsync", s: "getOrders: 200 ms"},
    comb: {x: 740, y: 240, w: 220, t: "thenCombine", s: "waits for both"},
    err: {x: 740, y: 400, w: 220, t: "exceptionally", s: "fallback"},
    out: {x: 1060, y: 240, w: 200, t: "ProfileDto", s: "≈ 300 ms total"}
  },
  edges: [["req","user"],["req","orders"],["user","comb"],["orders","comb"],["comb","err"],["comb","out"]],
  code: {
    seq: {f: "Sequential version", l: "java", c: `User u = users.get(42);         // 300 ms
List<Order> o = orders.get(42); // 200 ms
return new ProfileDto(u, o);    // 500 ms in total`},
    async: {f: "ProfileService.java", l: "java", c: `CompletableFuture<User> user =
    CompletableFuture.supplyAsync(() -> users.get(42), ioPool);
CompletableFuture<List<Order>> ords =
    CompletableFuture.supplyAsync(() -> orders.get(42), ioPool);`},
    comb: {f: "Combine", l: "java", c: `CompletableFuture<ProfileDto> profile =
    user.thenCombine(ords, ProfileDto::new)
        .orTimeout(1, TimeUnit.SECONDS)
        .exceptionally(ex -> ProfileDto.partial(42));`},
    compose: {f: "thenApply vs thenCompose", l: "java", c: `user.thenApply(u -> u.name())                // sync transform: map
user.thenCompose(u -> loyalty.fetchAsync(u)) // async next step: flatMap
// thenApply with an async call gives CompletableFuture<CompletableFuture<T>>`},
    pool: {f: "Always pass an executor for I/O", l: "java", c: `ExecutorService ioPool = Executors.newVirtualThreadPerTaskExecutor(); // Java 21
// Without an executor, supplyAsync uses ForkJoinPool.commonPool():
// sized to the CPU count and shared with parallel streams.
// Blocking calls there starve everything else.`}
  },
  steps: [
    {path: ["req"], chip: "500 ms", code: "seq", hl: [0, 1, 2], k: "Sequential",
     t: "Two independent calls, made one after the other", b: "Loading the user and then the orders takes 300 + 200 = 500 ms, though the orders call never needed the user to finish first.",
     set: {err: {cls: "dim"}}},
    {path: ["req", "user"], chip: "start: user", code: "async", hl: [0, 1], k: "Async user",
     t: "Start the first call asynchronously", b: "supplyAsync runs getUser on an executor and immediately returns a CompletableFuture: a placeholder for a value that will arrive later. The request thread carries on."},
    {path: ["req", "orders"], chip: "start: orders", code: "async", hl: [2, 3], k: "Async orders",
     t: "Start the second call at the same time", b: "getOrders starts straight away on another thread. Both calls are now in flight together.",
     key: "Start independent work first, then combine the results."},
    {path: ["user", "comb"], chip: "both done", code: "comb", hl: [0, 1], k: "Combine",
     t: "Combine when both are ready", b: "thenCombine runs ProfileDto::new as soon as both futures complete. Total time is the slower call, about 300 ms, instead of the sum.",
     set: {comb: {cls: "good"}, out: {cls: "good"}}},
    {path: ["comb", "out"], chip: "thenCompose", code: "compose", hl: [0, 1, 2], k: "Chaining",
     t: "Chain dependent steps with thenCompose", b: "When the next step is itself asynchronous and needs the previous result, use thenCompose, the flatMap of futures. thenApply is for plain synchronous transformations."},
    {path: ["comb", "err"], chip: "timeout → fallback", code: "comb", hl: [2, 3], k: "Errors",
     t: "Timeouts and fallbacks are part of the chain", b: "orTimeout fails the future if it takes longer than a second, and exceptionally turns any failure into a partial profile instead of an error page.",
     set: {err: {cls: "good"}}},
    {path: ["user"], chip: "ioPool", code: "pool", hl: [0, 1, 2, 3], k: "Executors",
     t: "Never block the common pool", b: "Without an executor argument, async tasks run on the shared ForkJoinPool.commonPool, which has about one thread per core. Blocking I/O there can freeze unrelated parts of the application. Pass a dedicated executor; on Java 21, virtual threads are a good fit.",
     key: "Async without your own executor is a hidden shared bottleneck.", set: {user: {cls: "bad", s: "commonPool? no"}}}
  ]
});

lesson({
  id: "java-vthreads", title: "Virtual threads vs platform threads",
  intro: "Java 21's virtual threads let you write simple blocking code and still handle tens of thousands of concurrent requests. Watch how they share a few carrier threads.",
  w: 1220, h: 470,
  frames: [{x: 300, y: 36, w: 420, h: 410, label: "JVM scheduler (ForkJoinPool)"}],
  nodes: {
    v1: {x: 140, y: 110, w: 200, t: "Virtual thread 1", s: "request A"},
    v2: {x: 140, y: 240, w: 200, t: "Virtual thread 2", s: "request B"},
    v3: {x: 140, y: 370, w: 200, t: "Virtual thread 3", s: "request C"},
    c1: {x: 510, y: 160, w: 200, t: "Carrier thread 1", s: "idle"},
    c2: {x: 510, y: 330, w: 200, t: "Carrier thread 2", s: "idle"},
    io: {x: 900, y: 160, w: 220, t: "Blocking call", s: "JDBC query"},
    heap: {x: 900, y: 360, w: 220, t: "Heap", s: "parked stacks"}
  },
  edges: [["v1","c1"],["v2","c1"],["v3","c2"],["c1","io"],["io","heap"]],
  code: {
    plat: {f: "Platform threads", l: "text", c: `1 Java thread = 1 OS thread
~1 MB stack reserved per thread, expensive to create and switch
A server with 200 threads handles at most 200 blocking requests at once`},
    virt: {f: "Creating virtual threads", l: "java", c: `try (var exec = Executors.newVirtualThreadPerTaskExecutor()) {
    for (Order o : orders) exec.submit(() -> process(o));   // 10,000 tasks: fine
}
// Spring Boot 3.2+: spring.threads.virtual.enabled=true`},
    mount: {f: "Mounting", l: "text", c: `Carriers = about one per CPU core
A virtual thread runs by being mounted on a carrier.
Its stack frames live on the heap and grow as needed.`},
    block: {f: "What happens on a blocking call", l: "text", c: `jdbc.query(...)  -> the virtual thread parks
  its stack is saved to the heap
  the carrier is released to run other virtual threads
I/O completes    -> the virtual thread is scheduled again,
                    on any free carrier`},
    caveats: {f: "Caveats", l: "text", c: `Don't pool virtual threads: create one per task
They don't make CPU-bound work faster
Limit access to scarce resources (DB pool!) with a Semaphore
Pinning: before Java 24, blocking inside synchronized held the carrier;
         native calls still pin
ThreadLocal per virtual thread: keep it small`}
  },
  steps: [
    {path: ["v1"], chip: "1 thread = 1 OS thread", code: "plat", hl: [0, 1, 2], k: "Platform threads",
     t: "Classic threads are expensive", b: "Each platform thread is an operating-system thread with a large stack. You can afford hundreds or a few thousand, so thread-per-request servers cap concurrency at the pool size.",
     set: {io: {cls: "dim"}, heap: {cls: "dim"}}},
    {path: ["v1", "c1"], chip: "mount", code: "virt", hl: [0, 1, 2, 3], k: "Virtual threads",
     t: "Virtual threads are cheap objects", b: "A virtual thread is managed by the JVM, not the OS. Creating one costs about as much as creating an object, so you can have one per request or per task, even millions.",
     set: {c1: {cls: "good", s: "running request A"}}},
    {path: ["c1", "io"], chip: "query()", code: "block", hl: [0, 1, 2], k: "Block",
     t: "A blocking call releases the carrier", b: "Request A calls the database and blocks. Instead of holding the OS thread hostage, the virtual thread parks: its stack is copied to the heap and the carrier is freed.",
     key: "Blocking a virtual thread is cheap; blocking a carrier is not.", set: {io: {cls: ""}, v1: {s: "parked"}}},
    {path: ["io", "heap"], chip: "stack saved", code: "block", hl: [1], k: "Park",
     t: "The waiting thread costs only heap memory", b: "While the query runs, virtual thread 1 is just a small object on the heap. Thousands can wait like this at once.",
     set: {heap: {cls: "", s: "VT 1 waiting"}, c1: {cls: "", s: "free"}}},
    {path: ["v2", "c1"], chip: "mount", code: "mount", hl: [0, 1], k: "Reuse",
     t: "The same carrier runs another request", b: "Carrier 1 immediately picks up virtual thread 2. A handful of carriers, about one per core, can serve a huge number of mostly-waiting requests.",
     set: {c1: {cls: "good", s: "running request B"}, c2: {cls: "good", s: "running request C"}}},
    {path: ["heap", "c2"], chip: "resume", back: true, code: "block", hl: [3, 4], k: "Resume",
     t: "When the I/O finishes, it resumes anywhere", b: "The database answers, virtual thread 1 becomes runnable and continues on whichever carrier is free next. The code just sees a method call that returned.",
     set: {v1: {s: "request A"}, heap: {s: "parked stacks"}}},
    {path: ["c1"], chip: "Semaphore(20)", code: "caveats", hl: [0, 1, 2, 3, 4], k: "Caveats",
     t: "What virtual threads don't fix", b: "They help with waiting, not computing. Your database still has a limited connection pool, so cap concurrent access. Avoid pooling virtual threads, and watch for pinning in native code.",
     key: "Virtual threads remove the thread limit, so other limits become visible."}
  ]
});

lesson({
  id: "java-chm", title: "ConcurrentHashMap internals, atomics and CAS",
  intro: "Three threads use one map at once. ConcurrentHashMap lets them work in parallel by locking as little as possible, and often not at all.",
  w: 1220, h: 470,
  frames: [{x: 400, y: 36, w: 440, h: 410, label: "Node[] table"}],
  nodes: {
    t1: {x: 140, y: 110, w: 210, t: "Thread 1", s: "put(\"pen\", 5)"},
    t2: {x: 140, y: 240, w: 210, t: "Thread 2", s: "put(\"cup\", 2)"},
    t3: {x: 140, y: 370, w: 210, t: "Thread 3", s: "get(\"ink\")"},
    binA: {x: 620, y: 110, w: 220, t: "bin 3", s: "empty"},
    binB: {x: 620, y: 240, w: 220, t: "bin 9", s: "ink → mug"},
    binC: {x: 620, y: 370, w: 220, t: "bin 14", s: "lamp"},
    cnt: {x: 1030, y: 240, w: 200, t: "Counter cells", s: "size = 3"}
  },
  edges: [["t1","binA"],["t2","binB"],["t3","binB"],["binA","cnt"],["binB","cnt"]],
  code: {
    why: {f: "Why not HashMap?", l: "text", c: `HashMap from several threads: lost updates, corrupted bins,
and on Java 7, infinite loops during resize.
Collections.synchronizedMap: correct, but one lock for everything.`},
    cas: {f: "Empty bin: compare-and-swap", l: "java", c: `if (tabAt(tab, i) == null) {
    if (casTabAt(tab, i, null, new Node<>(hash, key, value)))
        break;   // installed without taking any lock
}
// CAS: "set it to X only if it's still null", one CPU instruction`},
    sync: {f: "Occupied bin: lock just that bin", l: "java", c: `synchronized (firstNodeInBin) {
    // walk the chain or tree, update or append
}
// Threads touching other bins carry on in parallel`},
    get: {f: "get() never locks", l: "java", c: `V get(Object key)   // reads table slots and node values
                    // through volatile reads: always sees completed puts`},
    size: {f: "Counting without contention", l: "text", c: `Each thread adds to its own counter cell (like LongAdder)
size() = base + sum of cells
Under concurrent updates, size() is an estimate`},
    ops: {f: "Use the atomic compound methods", l: "java", c: `// Wrong: check-then-act races between get and put
if (!map.containsKey(k)) map.put(k, load(k));

// Right: atomic per key
map.computeIfAbsent(k, this::load);
map.merge("pen", 1, Integer::sum);   // atomic counter per key
// Note: null keys and values are not allowed`}
  },
  steps: [
    {path: ["t1"], chip: "one big lock?", code: "why", hl: [0, 1, 2], k: "The problem",
     t: "Shared maps need care", b: "A plain HashMap used by several threads can lose entries or corrupt itself. Wrapping it in one big lock is correct but makes every thread wait for every other.",
     set: {cnt: {cls: "dim"}}},
    {path: ["t1", "binA"], chip: "CAS", code: "cas", hl: [0, 1, 2, 4], k: "CAS",
     t: "Inserting into an empty bin takes no lock", b: "\"pen\" hashes to bin 3, which is empty. Thread 1 installs the new node with a single compare-and-swap: set it only if it's still null. If another thread got there first, it retries.",
     key: "Compare-and-swap is optimistic: try, and retry if someone beat you.", set: {binA: {cls: "good", s: "pen"}}},
    {path: ["t2", "binB"], chip: "lock bin 9 only", code: "sync", hl: [0, 1, 3], k: "Bin lock",
     t: "An occupied bin is locked on its own", b: "\"cup\" lands in bin 9, which already has entries. Thread 2 synchronizes on that bin's first node only. Threads using any other bin aren't affected.",
     set: {binB: {cls: "bad", s: "locked by Thread 2"}}},
    {path: ["t3", "binB"], chip: "volatile read", code: "get", hl: [0, 1], k: "get",
     t: "Reads never block", b: "Thread 3 reads \"ink\" from the very bin Thread 2 has locked, without waiting. Reads use volatile semantics, so they see any completed put, and never see a half-written node.",
     set: {t3: {cls: "good", s: "got ink"}}},
    {path: ["binB", "cnt"], chip: "+1", code: "size", hl: [0, 1, 2], k: "Size",
     t: "Counting is spread out too", b: "Instead of one shared counter every thread fights over, each thread adds to its own counter cell. size() sums them, so it's exact when the map is quiet and approximate while it's changing.",
     set: {binB: {cls: "", s: "ink → mug → cup"}, cnt: {cls: "", s: "size = 5"}}},
    {path: ["t1", "binA"], chip: "computeIfAbsent", code: "ops", hl: [0, 1, 3, 4, 5, 6], k: "Compound ops",
     t: "Use atomic methods, not get-then-put", b: "Calling containsKey and then put is a race even on a concurrent map. computeIfAbsent and merge perform the whole check-and-update atomically for that key.",
     key: "A thread-safe map doesn't make your sequence of calls thread-safe."}
  ]
});

lesson({
  id: "java-deadlock", title: "Deadlocks and reading a thread dump",
  intro: "Two transfers run at once in opposite directions. Each holds one account lock and waits for the other, forever. Here's how to spot it and how to prevent it.",
  w: 1200, h: 470,
  nodes: {
    t1: {x: 130, y: 130, w: 220, t: "Thread 1", s: "transfer(A → B)"},
    t2: {x: 130, y: 350, w: 220, t: "Thread 2", s: "transfer(B → A)"},
    la: {x: 560, y: 130, w: 210, t: "Lock: account A", s: "free"},
    lb: {x: 560, y: 350, w: 210, t: "Lock: account B", s: "free"},
    dump: {x: 990, y: 240, w: 220, t: "Thread dump", s: "jstack / jcmd"}
  },
  edges: [["t1","la"],["t1","lb"],["t2","lb"],["t2","la"],["la","dump"],["lb","dump"]],
  code: {
    bad: {f: "Bank.java", l: "java", c: `void transfer(Account from, Account to, long amount) {
    synchronized (from) {
        synchronized (to) {
            from.debit(amount);
            to.credit(amount);
        }
    }
}`},
    dump: {f: "jstack <pid>", l: "text", c: `Found one Java-level deadlock:
=============================
"pool-1-thread-1":
  waiting to lock monitor 0x00007f3a..., (object 0x...b, a Account),
  which is held by "pool-1-thread-2"
"pool-1-thread-2":
  waiting to lock monitor 0x00007f3a..., (object 0x...a, a Account),
  which is held by "pool-1-thread-1"`},
    fix: {f: "Fix: always lock in the same order", l: "java", c: `void transfer(Account from, Account to, long amount) {
    Account first  = from.id() < to.id() ? from : to;
    Account second = first == from ? to : from;
    synchronized (first) {
        synchronized (second) { from.debit(amount); to.credit(amount); }
    }
}`},
    alt: {f: "Other options", l: "text", c: `tryLock with a timeout, then back off and retry (ReentrantLock)
One lock for the whole operation (simpler, less parallel)
Database row locks: SELECT ... ORDER BY id FOR UPDATE, same idea
Conditions for deadlock: mutual exclusion, hold and wait,
no preemption, circular wait. Break any one.`}
  },
  steps: [
    {path: ["t1", "la"], chip: "lock A", code: "bad", hl: [1], k: "Thread 1",
     t: "Thread 1 locks account A", b: "A transfer from A to B first locks the source account, A.",
     set: {la: {cls: "bad", s: "held by Thread 1"}, dump: {cls: "dim"}}},
    {path: ["t2", "lb"], chip: "lock B", code: "bad", hl: [1], k: "Thread 2",
     t: "At the same moment, Thread 2 locks B", b: "A transfer in the other direction, B to A, locks its source account: B.",
     set: {lb: {cls: "bad", s: "held by Thread 2"}}},
    {path: ["t1", "lb"], chip: "wait for B", code: "bad", hl: [2], k: "Waiting",
     t: "Each now needs the other's lock", b: "Thread 1 tries to lock B and blocks, because Thread 2 has it. Thread 2 tries to lock A and blocks, because Thread 1 has it. Neither can continue, and neither will ever let go.",
     key: "Deadlock = a cycle of threads each waiting for a lock another holds.", set: {t1: {cls: "bad", s: "BLOCKED on B"}, t2: {cls: "bad", s: "BLOCKED on A"}}},
    {path: ["la", "dump"], chip: "jstack", code: "dump", hl: [0, 2, 3, 4, 5, 6, 7], k: "Diagnose",
     t: "A thread dump names the cycle", b: "The service stops responding but CPU is idle. jstack or jcmd Thread.print prints every thread's state, and the JVM detects monitor deadlocks for you: it reports exactly which thread holds which lock.",
     set: {dump: {cls: "good"}}},
    {path: ["t1", "la", "lb"], chip: "lock lower id first", code: "fix", hl: [1, 2, 3, 4], k: "Fix",
     t: "Lock ordering breaks the cycle", b: "If every thread always locks the account with the lower ID first, both transfers try A first. One waits for the other to finish instead of grabbing B, so a cycle can't form.",
     key: "A global lock order makes deadlock impossible.",
     set: {t1: {cls: "good", s: "transfer(A → B)"}, t2: {cls: "", s: "waits for A, then B"}, la: {cls: "", s: "taken in order"}, lb: {cls: "", s: "taken in order"}, dump: {cls: "dim"}}},
    {path: ["t2", "la"], chip: "tryLock", code: "alt", hl: [0, 1, 2, 3, 4], k: "Alternatives",
     t: "Other ways to break a deadlock", b: "tryLock with a timeout lets a thread give up and retry. The same rule applies in databases: lock rows in a consistent order. Removing any one of the four deadlock conditions is enough."}
  ]
});

lesson({
  id: "java-leaks", title: "Memory leaks, heap dumps and OutOfMemoryError types",
  intro: "Java has a garbage collector, yet services still run out of memory. Follow a leaking cache from the first request to the heap dump that explains it.",
  w: 1220, h: 470,
  nodes: {
    req: {x: 110, y: 240, w: 170, t: "Requests", s: "each adds an entry"},
    cache: {x: 380, y: 240, w: 220, t: "static Map", s: "requestCache"},
    old: {x: 660, y: 120, w: 220, t: "Old generation", s: "30% used"},
    gc: {x: 660, y: 360, w: 200, t: "Full GC", s: "frees little"},
    oom: {x: 950, y: 120, w: 230, t: "OutOfMemoryError", s: "Java heap space"},
    dump: {x: 950, y: 360, w: 230, t: "Heap dump", s: "analyse in MAT"}
  },
  edges: [["req","cache"],["cache","old"],["old","gc"],["old","oom"],["oom","dump"],["gc","dump"]],
  code: {
    leak: {f: "ReportService.java", l: "java", c: `private static final Map<String, Report> requestCache = new HashMap<>();

Report build(String requestId) {
    Report r = generate(requestId);
    requestCache.put(requestId, r);   // put, but never removed
    return r;
}`},
    curve: {f: "What the metrics show", l: "text", c: `heap used: sawtooth pattern (allocate, GC, allocate, GC)
leak:      the LOW point after each GC keeps rising
then:      GCs get more frequent and longer, latency climbs`},
    oom: {f: "OutOfMemoryError variants", l: "text", c: `Java heap space               too many live objects (this case)
GC overhead limit exceeded    almost all time spent in GC
Metaspace                     too many classes, often a class-loader leak
Direct buffer memory          off-heap buffers (Netty, NIO)
unable to create native thread  too many threads for the OS`},
    dump: {f: "Capturing a heap dump", l: "text", c: `-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps
jcmd <pid> GC.heap_dump /dumps/live.hprof     (on demand)
In Kubernetes: write to a mounted volume, or it's lost with the pod`},
    mat: {f: "Eclipse MAT: dominator tree (example)", l: "text", c: `Class                          Retained heap
java.util.HashMap (requestCache)    1.4 GB   91%
  HashMap$Node[] ...
    Report                          ~900 KB each
// "Retained" = memory freed if this object were collected`},
    fix: {f: "Fixes", l: "java", c: `Cache<String, Report> cache = Caffeine.newBuilder()
    .maximumSize(10_000)
    .expireAfterWrite(Duration.ofMinutes(10))
    .build();
// Also common: unremoved listeners, ThreadLocal in thread pools
// (call remove()), unclosed resources, ever-growing queues`}
  },
  steps: [
    {path: ["req", "cache"], chip: "put(requestId)", code: "leak", hl: [0, 4], k: "The leak",
     t: "A leak in Java is an object kept reachable by mistake", b: "Every request stores its report in a static map and nothing ever removes it. The garbage collector can't free them, because a static field, a GC root, still points to them all.",
     key: "The GC frees unreachable objects; it can't guess which reachable ones you forgot.", set: {gc: {cls: "dim"}, oom: {cls: "dim"}, dump: {cls: "dim"}}},
    {path: ["cache", "old"], chip: "promoted", code: "curve", hl: [0, 1], k: "Growth",
     t: "The entries pile up in the old generation", b: "The reports survive every young GC and get promoted. The heap graph still looks like a sawtooth, but the low point after each collection creeps upward day by day.",
     set: {old: {s: "75% used"}}},
    {path: ["old", "gc"], chip: "Full GC", code: "curve", hl: [2], k: "GC struggles",
     t: "Garbage collection works harder and harder", b: "With less free space, collections run more often and take longer, and latency rises. Restarting the service makes it go away for a while, which is a strong hint of a leak.",
     set: {gc: {cls: "bad"}, old: {cls: "bad", s: "98% used"}}},
    {path: ["old", "oom"], chip: "OOM", code: "oom", hl: [0, 1, 2, 3, 4], k: "OutOfMemoryError",
     t: "Finally: OutOfMemoryError", b: "An allocation fails and the JVM throws OutOfMemoryError: Java heap space. The text after the colon matters: Metaspace, direct buffers or native threads point to completely different causes.",
     set: {oom: {cls: "bad"}}},
    {path: ["oom", "dump"], chip: ".hprof", code: "dump", hl: [0, 1, 2], k: "Heap dump",
     t: "Capture a heap dump", b: "With HeapDumpOnOutOfMemoryError set, the JVM writes a snapshot of every object at the moment of failure. In containers, point it at a volume that survives the pod restart.",
     set: {dump: {cls: ""}}},
    {path: ["dump"], chip: "dominator tree", code: "mat", hl: [0, 1, 2, 3, 4], k: "Analyse",
     t: "The dominator tree points at the culprit", b: "Eclipse MAT's dominator tree ranks objects by retained size: how much memory would be freed without them. Here one HashMap retains almost the whole heap, and its path to a GC root leads straight to requestCache.",
     key: "Follow retained size, then the path to the GC root.", set: {dump: {cls: "good"}}},
    {path: ["req", "cache"], chip: "bounded cache", code: "fix", hl: [0, 1, 2, 3, 4, 5], k: "Fix",
     t: "Bound everything that grows", b: "Replace the map with a cache that has a maximum size and expiry, such as Caffeine. The same review catches listeners never unregistered, ThreadLocals never removed in pooled threads, and queues without limits.",
     set: {cache: {cls: "good", s: "max 10,000, 10 min"}, old: {cls: "", s: "30% used"}, gc: {cls: "", s: "frees plenty"}, oom: {cls: "dim"}}}
  ]
});

lesson({
  id: "java-classloaders", title: "Class loaders and reflection",
  intro: "The first time your code uses OrderService, the JVM has to find it. Follow the request up the class loader hierarchy, then see how frameworks like Spring use reflection on the result.",
  w: 1220, h: 470,
  nodes: {
    req: {x: 120, y: 240, w: 200, t: "new OrderService()", s: "first use"},
    app: {x: 420, y: 240, w: 220, t: "App class loader", s: "classpath"},
    plat: {x: 720, y: 240, w: 220, t: "Platform loader", s: "java.sql, etc."},
    boot: {x: 1040, y: 240, w: 220, t: "Bootstrap loader", s: "java.base"},
    jar: {x: 420, y: 400, w: 220, t: "app.jar", s: "OrderService.class"},
    refl: {x: 800, y: 400, w: 240, t: "Reflection API", s: "inspect and invoke"}
  },
  edges: [["req","app"],["app","plat"],["plat","boot"],["app","jar"],["jar","refl"]],
  code: {
    delegate: {f: "Parent-first delegation", l: "text", c: `loadClass("com.acme.OrderService"):
  1. already loaded by this loader? return it
  2. ask the parent loader first
  3. only if the parents can't find it, look in my own sources`},
    why: {f: "Why parent first", l: "text", c: `Your jar can't replace java.lang.String with its own version:
the bootstrap loader always answers for core classes first.`},
    ident: {f: "A class is name + loader", l: "text", c: `com.acme.Order loaded by loader X  !=  com.acme.Order loaded by loader Y
ClassCastException: com.acme.Order cannot be cast to com.acme.Order
// Happens with app servers, plugins and hot-reload tools`},
    refl: {f: "Reflection", l: "java", c: `Class<?> c = Class.forName("com.acme.OrderService");
for (Method m : c.getDeclaredMethods()) {
    if (m.isAnnotationPresent(Transactional.class)) { ... }
}
Object svc = c.getDeclaredConstructor(OrderRepository.class).newInstance(repo);`},
    cost: {f: "Costs and limits", l: "text", c: `Slower than direct calls, and errors appear at runtime, not compile time
Modules: private members need the package to be opened
Native images (GraalVM): reflection must be declared ahead of time
Spring Boot 3's AOT processing generates that metadata for you`}
  },
  steps: [
    {path: ["req", "app"], chip: "loadClass", code: "delegate", hl: [0, 1], k: "First use",
     t: "Classes are loaded lazily, on first use", b: "The JVM doesn't load your whole application at startup. When code first needs OrderService, the application class loader is asked for it.",
     set: {refl: {cls: "dim"}}},
    {path: ["app", "plat", "boot"], chip: "ask parent first", code: "delegate", hl: [2, 3], k: "Delegate",
     t: "Each loader asks its parent first", b: "The application loader passes the request to the platform loader, which passes it to the bootstrap loader that holds core classes like java.lang.String.",
     key: "Parent-first delegation means core classes can't be overridden."},
    {path: ["boot", "plat", "app"], chip: "not found", back: true, code: "why", hl: [0, 1], k: "Not found",
     t: "The parents don't have it", b: "OrderService isn't a JDK class, so the bootstrap and platform loaders both come back empty-handed. Only now does the application loader search its own classpath.",
     set: {boot: {cls: "dim"}, plat: {cls: "dim"}}},
    {path: ["app", "jar"], chip: "OrderService.class", code: "delegate", hl: [3], k: "Load",
     t: "The application loader finds it in the jar", b: "It reads OrderService.class from app.jar, defines the class, and caches it, so later requests return immediately.",
     set: {jar: {cls: "good"}}},
    {path: ["jar"], chip: "Order ≠ Order", code: "ident", hl: [0, 1, 2], k: "Identity",
     t: "A class's identity includes its loader", b: "The same class file loaded by two different loaders produces two different classes. That's how you get the baffling \"Order cannot be cast to Order\" in plugin systems, app servers and hot-reload setups.",
     set: {jar: {cls: "bad"}}},
    {path: ["jar", "refl"], chip: "getDeclaredMethods()", code: "refl", hl: [0, 1, 2, 4], k: "Reflection",
     t: "Frameworks inspect classes with reflection", b: "Spring finds @Service classes, reads annotations, calls constructors and builds proxies through reflection. Jackson uses it to read and write fields. Your code never names those classes; the framework discovers them.",
     set: {refl: {cls: "good"}, jar: {cls: ""}}},
    {path: ["refl"], chip: "AOT hints", code: "cost", hl: [0, 1, 2, 3], k: "Costs",
     t: "Reflection has costs", b: "It's slower than direct calls, moves errors from compile time to runtime, and needs permission under the module system. For GraalVM native images it must be declared in advance, which Spring Boot 3's AOT processing does automatically.",
     key: "Use reflection in frameworks and tools, rarely in business code."}
  ]
});
