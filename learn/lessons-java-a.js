// Module 1, Core Java and the JVM: SDE2 core lessons.

lesson({
  id: "java-run", title: "How Java code runs: bytecode, class loading, the JIT compiler",
  intro: "Follow one small method from source code to machine code, and see why Java starts slow and then gets fast.",
  w: 1220, h: 470,
  frames: [{x: 520, y: 36, w: 680, h: 410, label: "Inside the JVM"}],
  nodes: {
    src: {x: 100, y: 240, w: 160, t: "Sum.java", s: "source code"},
    javac: {x: 280, y: 240, w: 140, t: "javac", s: "compiler"},
    cls: {x: 440, y: 240, w: 140, t: "Sum.class", s: "bytecode"},
    loader: {x: 640, y: 240, w: 170, t: "Class loader", s: "load, link, init"},
    interp: {x: 860, y: 130, w: 170, t: "Interpreter", s: "runs + profiles"},
    c1: {x: 860, y: 350, w: 170, t: "C1 compiler", s: "quick, tier 3"},
    c2: {x: 1080, y: 350, w: 170, t: "C2 compiler", s: "optimised, tier 4"},
    cache: {x: 1080, y: 130, w: 170, t: "Code cache", s: "machine code"}
  },
  edges: [["src","javac"],["javac","cls"],["cls","loader"],["loader","interp"],["interp","c1"],["c1","c2"],["c2","cache"],["interp","cache"]],
  code: {
    src: {f: "Sum.java", l: "java", c: `class Sum {
    static int sum(int n) {
        int s = 0;
        for (int i = 0; i < n; i++) s += i;
        return s;
    }
}`},
    byte: {f: "javap -c Sum", l: "text", c: `static int sum(int);
   0: iconst_0
   1: istore_1        // s = 0
   2: iconst_0
   3: istore_2        // i = 0
   4: iload_2
   5: iload_0
   6: if_icmpge 19    // i >= n ? jump to 19
   9: iload_1
  10: iload_2
  11: iadd
  12: istore_1        // s = s + i
  13: iinc 2, 1       // i++
  16: goto 4
  19: iload_1
  20: ireturn`},
    load: {f: "The three phases of class loading", l: "text", c: `Loading         find Sum.class bytes (classpath, jar, module)
Linking         verify bytecode is safe
                prepare static fields with default values
                resolve symbolic references (lazily)
Initialization  run static initialisers, on first active use`},
    tier: {f: "Tiered compilation levels", l: "text", c: `Tier 0  interpreter, gathers counts
Tier 3  C1: compiled fast, with full profiling
Tier 4  C2: heavily optimised using the profile
// A method is promoted as its call and loop counters grow`},
    opt: {f: "What C2 does with the profile", l: "text", c: `Inlining          small callees are pasted into the caller
Escape analysis   objects that never escape skip the heap
Loop optimisation unrolling, range-check elimination
Speculation       "this call always hits ArrayList": assume it
// If a speculation turns out wrong: deoptimise back to tier 0`},
    warm: {f: "Why benchmarks need warm-up", l: "java", c: `@Benchmark                  // JMH runs warm-up iterations first,
@Warmup(iterations = 5)     // so you measure C2 code, not the interpreter
public int sum() { return Sum.sum(1_000); }`}
  },
  steps: [
    {path: ["src"], chip: "Sum.java", code: "src", hl: [1, 2, 3, 4], k: "Source",
     t: "It starts as plain source code", b: "A small method that adds up the numbers below n. Nothing about it is tied to Windows, Linux or a particular CPU yet.",
     set: {c1: {cls: "dim"}, c2: {cls: "dim"}, cache: {cls: "dim"}}},
    {path: ["src", "javac", "cls"], chip: "bytecode", code: "byte", hl: [5, 6, 7, 11, 12, 13], k: "javac",
     t: "javac compiles it to bytecode", b: "javac produces Sum.class: instructions for a stack machine, not for a real CPU. The loop becomes compares, adds and a goto. The same .class file runs on any JVM.",
     key: "Write once, run anywhere comes from bytecode, not from the source."},
    {path: ["cls", "loader"], chip: "loadClass(\"Sum\")", code: "load", hl: [0, 1, 2, 3, 4], k: "Class loading",
     t: "The class is loaded on first use", b: "When the program first touches Sum, a class loader reads the bytes, the verifier checks they're safe, static fields are prepared, and static initialisers run. Classes you never use are never loaded."},
    {path: ["loader", "interp"], chip: "tier 0", code: "tier", hl: [0], k: "Interpreter",
     t: "The interpreter runs it and keeps score", b: "At first the JVM interprets bytecode one instruction at a time. That's slow, but it starts instantly, and it counts how often each method and loop runs.",
     key: "Most code runs only a few times; compiling it all would waste startup time."},
    {path: ["interp", "c1"], chip: "hot method", code: "tier", hl: [1, 3], k: "C1",
     t: "Hot methods get compiled quickly", b: "Once sum() is called often enough, the C1 compiler turns it into native code fast, with instrumentation that records types and branches actually taken.",
     set: {c1: {cls: ""}}},
    {path: ["c1", "c2"], chip: "very hot", code: "opt", hl: [0, 1, 2, 3], k: "C2",
     t: "Very hot methods get fully optimised", b: "If sum() keeps running, C2 recompiles it using that profile: inlining calls, removing allocations that never escape, unrolling the loop, and making speculative assumptions.",
     set: {c2: {cls: ""}}},
    {path: ["c2", "cache"], chip: "machine code", code: "opt", hl: [4], k: "Code cache",
     t: "Future calls run native code", b: "The optimised machine code goes into the code cache and later calls jump straight to it. If an assumption breaks, say a new subclass appears, the JVM deoptimises and falls back to the interpreter safely.",
     set: {cache: {cls: "good"}}},
    {path: ["cache"], chip: "warm-up", code: "warm", hl: [0, 1, 2], k: "Warm-up",
     t: "Why Java services warm up", b: "A fresh JVM is slower for its first seconds or minutes, until hot paths are compiled. That's why load tests and benchmarks need warm-up, and why new pods can show higher latency right after a deploy.",
     key: "Measure steady state, not the first thousand requests."}
  ]
});

lesson({
  id: "java-memory", title: "JVM memory: stack, heap and metaspace",
  intro: "One method call, one new object: where each piece lives, how long it lives, and which error you get when each area runs out.",
  w: 1220, h: 470,
  frames: [{x: 30, y: 36, w: 330, h: 410, label: "Thread stack (one per thread)"}, {x: 400, y: 36, w: 600, h: 410, label: "Heap (shared)"}],
  nodes: {
    f1: {x: 195, y: 140, w: 250, t: "frame: main()", s: "args"},
    f2: {x: 195, y: 290, w: 250, t: "frame: createOrder()", s: "qty = 3, o = ref"},
    eden: {x: 545, y: 140, w: 220, t: "Eden", s: "new objects"},
    surv: {x: 840, y: 140, w: 220, t: "Survivor spaces", s: "survived a GC"},
    old: {x: 700, y: 340, w: 240, t: "Old generation", s: "long-lived objects"},
    meta: {x: 1110, y: 290, w: 190, t: "Metaspace", s: "class metadata"}
  },
  edges: [["f1","f2"],["f2","eden"],["eden","surv"],["surv","old"]],
  code: {
    code: {f: "OrderService.java", l: "java", c: `List<Order> orders = new ArrayList<>();   // a field: lives on the heap

void createOrder() {
    int qty = 3;                 // primitive: stored in the stack frame
    Order o = new Order(qty);    // o (reference) on the stack, Order on the heap
    orders.add(o);               // now reachable from a long-lived list
}`},
    tlab: {f: "Allocation is cheap", l: "text", c: `Each thread gets a TLAB: a private chunk of Eden.
new Order(...) = move a pointer forward + write the header.
No lock, no search for free space: a few nanoseconds.`},
    gc: {f: "Minor GC (young collection)", l: "text", c: `Eden full -> pause -> copy live objects to a survivor space
Dead objects are never visited: they're simply overwritten later
Each survival increases the object's age`},
    tenure: {f: "Promotion", l: "text", c: `Age reaches the tenuring threshold (up to 15)
  -> copied to the old generation
Old gen is collected less often, by a major or mixed GC`},
    meta: {f: "Metaspace", l: "text", c: `Holds class metadata: Order.class's methods, fields, bytecode
Lives in native memory, not in the Java heap (since Java 8)
Grows as classes load; limit with -XX:MaxMetaspaceSize`},
    errs: {f: "Which error means what", l: "text", c: `StackOverflowError                    deep or infinite recursion
OutOfMemoryError: Java heap space     too many live objects
OutOfMemoryError: Metaspace           too many classes (often a class-loader leak)
Flags: -Xss (stack per thread), -Xmx (max heap)`}
  },
  steps: [
    {path: ["f1", "f2"], chip: "call createOrder()", code: "code", hl: [2, 3], k: "Stack frame",
     t: "A method call pushes a stack frame", b: "Each thread has its own stack. Calling createOrder() pushes a frame holding its local variables. When the method returns, the frame is popped instantly: no garbage collection involved.",
     key: "Stack memory is per thread and freed automatically on return.", set: {old: {cls: "dim"}, surv: {cls: "dim"}}},
    {path: ["f2"], chip: "qty = 3", code: "code", hl: [3, 4], k: "Locals",
     t: "Primitives and references live in the frame", b: "qty is an int, so its value sits directly in the frame. o is a reference: the frame stores the address, but the Order object itself goes on the heap."},
    {path: ["f2", "eden"], chip: "new Order(3)", code: "tlab", hl: [0, 1, 2], k: "Allocate",
     t: "New objects are born in Eden", b: "The Order is allocated in Eden, part of the young generation. Allocation is just bumping a pointer in the thread's private buffer, so creating objects in Java is very fast.",
     set: {eden: {s: "Order #1"}}},
    {path: ["f2", "f1"], chip: "return", back: true, code: "code", hl: [5], k: "Return",
     t: "The frame is gone, the object may stay", b: "createOrder() returns and its frame disappears, including the local reference o. The Order survives only because the orders list, a field, still points to it.",
     key: "An object lives as long as something reachable points to it.", set: {f2: {cls: "dim", s: "popped"}}},
    {path: ["eden", "surv"], chip: "minor GC", code: "gc", hl: [0, 1, 2], k: "Minor GC",
     t: "A minor GC copies survivors", b: "When Eden fills up, the JVM briefly pauses, copies live objects like our Order to a survivor space, and treats the rest of Eden as empty. Most objects die young, so this is cheap.",
     set: {eden: {s: "emptied"}, surv: {cls: "", s: "Order #1 (age 1)"}}},
    {path: ["surv", "old"], chip: "age 15", code: "tenure", hl: [0, 1, 2], k: "Promotion",
     t: "Long-lived objects are promoted", b: "After surviving enough collections, the Order is promoted to the old generation. Caches, sessions and singletons end up here; it's collected less often, and that's where long pauses come from.",
     set: {old: {cls: "", s: "Order #1"}, surv: {s: "survived a GC"}}},
    {path: ["meta"], chip: "Order.class", code: "meta", hl: [0, 1, 2], k: "Metaspace",
     t: "Class definitions live in Metaspace", b: "The description of the Order class itself, its fields, methods and bytecode, is stored in Metaspace, outside the Java heap. Since Java 8 it replaced PermGen and grows as needed.",
     set: {meta: {cls: "good"}}},
    {path: ["f1"], chip: "which OOM?", code: "errs", hl: [0, 1, 2, 3], k: "Errors",
     t: "Each area fails differently", b: "Infinite recursion fills a stack: StackOverflowError. Too many reachable objects fill the heap: OutOfMemoryError: Java heap space. Too many loaded classes: OutOfMemoryError: Metaspace. The message tells you where to look.",
     key: "Read the OutOfMemoryError message: it names the area that ran out."}
  ]
});

lesson({
  id: "java-collections", title: "Collections internals: ArrayList, LinkedHashMap, TreeMap",
  intro: "Why ArrayList.add is usually instant but sometimes copies everything, why removing from the front is slow, and what LinkedHashMap and TreeMap add on top of a hash map.",
  w: 1200, h: 470,
  nodes: {
    add: {x: 110, y: 140, w: 160, t: "list.add(e)", s: "append"},
    arr: {x: 380, y: 140, w: 220, t: "elementData", s: "Object[0]"},
    grow: {x: 660, y: 140, w: 210, t: "grow()", s: "old + old / 2"},
    copy: {x: 940, y: 140, w: 220, t: "Arrays.copyOf", s: "copy every element"},
    rm: {x: 380, y: 340, w: 220, t: "remove(0)", s: "shift left"},
    lhm: {x: 660, y: 340, w: 210, t: "LinkedHashMap", s: "hash + linked list"},
    tm: {x: 940, y: 340, w: 220, t: "TreeMap", s: "red-black tree"}
  },
  edges: [["add","arr"],["arr","grow"],["grow","copy"],["arr","rm"]],
  code: {
    first: {f: "ArrayList: the first add", l: "java", c: `List<String> list = new ArrayList<>();   // elementData = {} (empty)
list.add("a");                           // allocates Object[10]
// Default capacity 10 is allocated lazily, on the first add`},
    fill: {f: "Adds 2 to 10", l: "java", c: `elementData[size++] = e;   // just a store: O(1)`},
    grow: {f: "ArrayList.grow (simplified)", l: "java", c: `int newCapacity = oldCapacity + (oldCapacity >> 1);  // 10 -> 15 -> 22 -> 33
elementData = Arrays.copyOf(elementData, newCapacity);
// One O(n) copy, but rare: amortised O(1) per add
// Tip: new ArrayList<>(expectedSize) avoids the copies`},
    get: {f: "Random access", l: "java", c: `list.get(7)   // elementData[7]: O(1), cache-friendly
// LinkedList.get(7) walks node by node: O(n)`},
    rm: {f: "Removing from the front", l: "java", c: `list.remove(0);
// System.arraycopy shifts elements 1..n-1 one place left: O(n)
// Need a queue? Use ArrayDeque: O(1) at both ends`},
    lhm: {f: "LinkedHashMap", l: "java", c: `Map<String, Integer> m = new LinkedHashMap<>();  // insertion order
m.put("b", 2); m.put("a", 1);
m.keySet();   // [b, a], not hash order
new LinkedHashMap<>(16, 0.75f, true);  // access order: the basis of an LRU cache`},
    tm: {f: "TreeMap", l: "java", c: `TreeMap<Integer, String> slots = new TreeMap<>();
slots.put(900, "a"); slots.put(1100, "b"); slots.put(1400, "c");
slots.floorKey(1200);       // 1100: greatest key <= 1200
slots.subMap(1000, 1500);   // {1100=b, 1400=c}
// O(log n) per operation, keys always sorted`}
  },
  steps: [
    {path: ["add", "arr"], chip: "add(\"a\")", code: "first", hl: [0, 1, 2], k: "First add",
     t: "ArrayList is an array with a size counter", b: "A new ArrayList starts with an empty shared array. The first add allocates a real array of 10 slots. Until then, an unused list costs almost nothing.",
     set: {arr: {s: "Object[10], size 1"}, lhm: {cls: "dim"}, tm: {cls: "dim"}}},
    {path: ["add", "arr"], chip: "add × 9", code: "fill", hl: [0], k: "Fill",
     t: "Most adds are a single store", b: "While there's spare capacity, add writes into the next slot and increments size. That's constant time, and the elements sit next to each other in memory.",
     set: {arr: {s: "Object[10], size 10"}}},
    {path: ["arr", "grow", "copy"], chip: "11th add → 15", code: "grow", hl: [0, 1, 2, 3], k: "Grow",
     t: "When full, it grows by half and copies", b: "The 11th add finds no room. ArrayList allocates an array 1.5 times bigger and copies every element across. That one add is O(n), but it happens rarely enough that adds average out to O(1).",
     key: "Amortised O(1): occasionally expensive, cheap on average.", set: {arr: {s: "Object[15], size 11"}}},
    {path: ["copy", "grow", "arr"], chip: "get(7)", back: true, code: "get", hl: [0, 1], k: "get",
     t: "Index access is instant", b: "get(i) reads one array slot. Because elements are contiguous, iterating an ArrayList is also very CPU-cache friendly, which is why it usually beats LinkedList even for inserts in practice."},
    {path: ["arr", "rm"], chip: "remove(0)", code: "rm", hl: [0, 1, 2], k: "Remove",
     t: "Removing from the front shifts everything", b: "Removing index 0 means moving every remaining element one place left. On a large list used as a queue, that's O(n) per poll. ArrayDeque, a circular array, does it in O(1).",
     set: {rm: {cls: "bad"}}},
    {path: ["lhm"], chip: "insertion order", code: "lhm", hl: [0, 1, 2, 3], k: "LinkedHashMap",
     t: "LinkedHashMap remembers order", b: "It's a HashMap whose entries are also chained in a doubly linked list. Iteration follows insertion order, or access order if you ask, which is the core of an LRU cache.",
     set: {lhm: {cls: ""}, rm: {cls: ""}}},
    {path: ["tm"], chip: "floorKey(1200)", code: "tm", hl: [1, 2, 3, 4], k: "TreeMap",
     t: "TreeMap keeps keys sorted", b: "TreeMap is a red-black tree: every operation is O(log n), and keys stay sorted. That buys range queries like floorKey, ceilingKey and subMap, perfect for time slots, price bands or consistent hashing rings.",
     key: "HashMap for lookups, LinkedHashMap for order, TreeMap for ranges.", set: {tm: {cls: "good"}}}
  ]
});

lesson({
  id: "java-equals", title: "equals and hashCode contract, immutability, records",
  intro: "Put a Point into a HashSet, then look for an equal Point. Depending on how the class is written, the set finds it, misses it, or loses it forever.",
  w: 1200, h: 470,
  nodes: {
    p: {x: 120, y: 240, w: 190, t: "new Point(1, 2)", s: "the key"},
    hc: {x: 400, y: 130, w: 190, t: "hashCode()", s: "picks the bucket"},
    eq: {x: 400, y: 350, w: 190, t: "equals()", s: "confirms the match"},
    set: {x: 700, y: 240, w: 190, t: "HashSet", s: "buckets"},
    entry: {x: 990, y: 240, w: 210, t: "stored Point", s: "(1, 2)"}
  },
  edges: [["p","hc"],["p","eq"],["hc","set"],["eq","set"],["set","entry"]],
  code: {
    none: {f: "No overrides", l: "java", c: `class Point { int x, y; Point(int x, int y) { ... } }

set.add(new Point(1, 2));
set.contains(new Point(1, 2));   // false: Object.equals compares identity`},
    eqonly: {f: "equals without hashCode", l: "java", c: `@Override public boolean equals(Object o) {
    return o instanceof Point p && p.x == x && p.y == y;
}
// hashCode still from Object: two equal Points, different hashes
set.contains(new Point(1, 2));   // false: looks in the wrong bucket`},
    both: {f: "Both overridden", l: "java", c: `@Override public boolean equals(Object o) {
    return o instanceof Point p && p.x == x && p.y == y;
}
@Override public int hashCode() { return Objects.hash(x, y); }

set.contains(new Point(1, 2));   // true`},
    mut: {f: "Mutating a key", l: "java", c: `Point p = new Point(1, 2);
set.add(p);          // stored in the bucket for hash(1, 2)
p.x = 9;             // hash is now hash(9, 2)
set.contains(p);     // false: searched in the wrong bucket
set.remove(p);       // false: the entry is stuck there forever`},
    rec: {f: "A record", l: "java", c: `record Point(int x, int y) { }
// final fields, constructor, accessors, equals, hashCode, toString
// all generated: equal components => equal and same hash`},
    rules: {f: "The contract", l: "text", c: `equals: reflexive, symmetric, transitive, consistent,
        x.equals(null) is false
a.equals(b)  =>  a.hashCode() == b.hashCode()   (must)
a.hashCode() == b.hashCode()  =/=>  a.equals(b) (collisions are fine)`}
  },
  steps: [
    {path: ["p", "hc", "set"], chip: "identity hash", code: "none", hl: [0, 2, 3], k: "No overrides",
     t: "By default, equal-looking objects aren't equal", b: "Without overrides, equals and hashCode come from Object and are based on identity. A second new Point(1, 2) is a different object, so the set says it isn't there.",
     set: {set: {cls: "bad"}}},
    {path: ["p", "hc", "set"], chip: "wrong bucket", code: "eqonly", hl: [0, 1, 3, 4], k: "equals only",
     t: "Overriding only equals isn't enough", b: "HashSet first uses hashCode to choose a bucket, and only then calls equals inside it. With the default hashCode, the second Point goes to a different bucket, so equals is never even called.",
     key: "Equal objects must have equal hash codes: always override both."},
    {path: ["p", "hc", "set", "entry"], chip: "Objects.hash(1, 2)", code: "both", hl: [3, 5], k: "Both",
     t: "With both, lookups work", b: "Now equal Points produce the same hash, land in the same bucket, and equals confirms the match. The set finds it.",
     set: {set: {cls: ""}, entry: {cls: "good"}}},
    {path: ["p", "eq", "set"], chip: "equals ✓", code: "rules", hl: [0, 1, 2, 3], k: "The contract",
     t: "The rules behind it", b: "equals must be reflexive, symmetric, transitive and consistent. Equal objects must share a hash code, but different objects may share one too: that's just a collision, handled by equals."},
    {path: ["p", "set"], chip: "p.x = 9", code: "mut", hl: [2, 3, 4], k: "Mutation",
     t: "Changing a key after inserting it loses it", b: "If you mutate a field used in hashCode, the object now hashes to a different bucket. The set can't find it, can't remove it, and the entry leaks. This bug is easy to write and hard to find.",
     key: "Never mutate an object while it's a key in a hash-based collection.", set: {entry: {cls: "bad", s: "stuck, unreachable"}}},
    {path: ["p", "hc", "set", "entry"], chip: "record Point", code: "rec", hl: [0, 1, 2], k: "Records",
     t: "Records make it correct by default", b: "A record has final fields and generated equals, hashCode and toString based on its components. Immutable value objects can't be changed after insertion, so the whole class of bugs disappears.",
     key: "Prefer immutable value objects for keys: records are the easy way.", set: {entry: {cls: "good", s: "(1, 2)"}}}
  ]
});

lesson({
  id: "java-exceptions", title: "Exceptions: checked vs unchecked, try-with-resources",
  intro: "An exception thrown deep in a repository climbs the call stack. Watch what catches it, what gets closed on the way, and what Spring does with it.",
  w: 1220, h: 470,
  nodes: {
    ctrl: {x: 130, y: 200, w: 200, t: "OrderController", s: "handles HTTP"},
    svc: {x: 420, y: 200, w: 200, t: "OrderService", s: "@Transactional"},
    repo: {x: 710, y: 200, w: 200, t: "InvoiceReader", s: "reads a file"},
    res: {x: 1010, y: 200, w: 210, t: "BufferedReader", s: "a resource"},
    adv: {x: 130, y: 390, w: 240, t: "@RestControllerAdvice", s: "maps to HTTP"},
    tx: {x: 420, y: 390, w: 200, t: "Transaction", s: "commit or rollback"}
  },
  edges: [["ctrl","svc"],["svc","repo"],["repo","res"],["ctrl","adv"],["svc","tx"]],
  code: {
    tree: {f: "The hierarchy", l: "text", c: `Throwable
├── Error                  (OutOfMemoryError: don't catch)
└── Exception              (checked: must be declared or caught)
    ├── IOException, SQLException ...
    └── RuntimeException   (unchecked)
        ├── IllegalArgumentException
        └── NullPointerException ...`},
    twr: {f: "InvoiceReader.java", l: "java", c: `Invoice read(Path p) throws IOException {
    try (BufferedReader r = Files.newBufferedReader(p)) {
        return parse(r.readLine());
    }   // r.close() runs here, even if parse throws
}`},
    wrap: {f: "OrderService.java", l: "java", c: `@Transactional
public void bill(long orderId) {
    try {
        invoices.read(pathFor(orderId));
    } catch (IOException e) {
        throw new InvoiceUnavailableException(orderId, e);   // keep the cause!
    }
}`},
    tx: {f: "@Transactional rollback rules", l: "text", c: `RuntimeException or Error  -> rollback (default)
Checked exception          -> COMMIT (default!)
@Transactional(rollbackFor = Exception.class)  -> roll back on checked too`},
    adv: {f: "ApiErrors.java", l: "java", c: `@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(InvoiceUnavailableException.class)
    ProblemDetail unavailable(InvoiceUnavailableException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE,
            "Invoice for order " + e.orderId() + " is not available yet");
    }
}`}
  },
  steps: [
    {path: ["ctrl", "svc", "repo", "res"], chip: "bill(42)", code: "tree", hl: [0, 1, 2, 4], k: "Two kinds",
     t: "Checked and unchecked exceptions", b: "Checked exceptions such as IOException must be declared or caught: the compiler forces you to think about them. Unchecked ones, subclasses of RuntimeException, signal bugs or invalid input and needn't be declared. Errors are for the JVM itself.",
     set: {adv: {cls: "dim"}, tx: {cls: "dim"}}},
    {path: ["res"], chip: "IOException", code: "twr", hl: [0, 1, 2], k: "Thrown",
     t: "Something fails at the bottom", b: "Reading the invoice file fails: the file isn't there yet. readLine throws an IOException deep inside InvoiceReader.",
     set: {res: {cls: "bad"}}},
    {path: ["res", "repo"], chip: "close()", back: true, code: "twr", hl: [1, 3], k: "try-with-resources",
     t: "Resources are closed on the way out", b: "Because the reader was opened in a try-with-resources block, close() runs automatically before the exception leaves the method. If close() also fails, that error is attached as a suppressed exception instead of hiding the original.",
     key: "Anything that's AutoCloseable belongs in try-with-resources."},
    {path: ["repo", "svc"], chip: "wrap with cause", back: true, code: "wrap", hl: [4, 5], k: "Wrap",
     t: "The service translates it", b: "The service catches the low-level IOException and throws a meaningful, unchecked InvoiceUnavailableException, passing the original as the cause so the full stack trace survives in the logs.",
     key: "Wrap, don't swallow: always pass the cause."},
    {path: ["svc", "tx"], chip: "rollback", code: "tx", hl: [0, 1, 2], k: "Transaction",
     t: "The transaction rolls back", b: "An unchecked exception leaving a @Transactional method triggers a rollback. Watch out: by default a checked exception commits the transaction, a classic source of half-saved data.",
     set: {tx: {cls: "good", s: "rolled back"}}},
    {path: ["svc", "ctrl", "adv"], chip: "503 ProblemDetail", back: true, code: "adv", hl: [0, 2, 3, 4, 5], k: "To HTTP",
     t: "One place maps exceptions to responses", b: "The exception passes through the controller untouched and reaches a @RestControllerAdvice, which turns it into a clear 503 response with a ProblemDetail body. Controllers stay free of try/catch.",
     key: "Throw domain exceptions; translate them to HTTP in one place.", set: {adv: {cls: "good"}}}
  ]
});

lesson({
  id: "java-generics", title: "Generics, type erasure and wildcards",
  intro: "Generics check types at compile time and then disappear. That explains both their power and their strangest limitations.",
  w: 1200, h: 470,
  nodes: {
    src: {x: 120, y: 150, w: 200, t: "List<String>", s: "what you write"},
    javac: {x: 400, y: 150, w: 200, t: "javac", s: "checks types"},
    erased: {x: 680, y: 150, w: 210, t: "List + casts", s: "after erasure"},
    jvm: {x: 970, y: 150, w: 200, t: "JVM", s: "sees raw types"},
    ext: {x: 400, y: 360, w: 230, t: "? extends Number", s: "read from it"},
    sup: {x: 720, y: 360, w: 230, t: "? super Integer", s: "write to it"}
  },
  edges: [["src","javac"],["javac","erased"],["erased","jvm"],["javac","ext"],["javac","sup"]],
  code: {
    safe: {f: "Compile-time safety", l: "java", c: `List<String> names = new ArrayList<>();
names.add("asha");
names.add(42);              // compile error: caught before it runs
String first = names.get(0); // no cast needed`},
    erase: {f: "After erasure (what the bytecode says)", l: "java", c: `List names = new ArrayList();
names.add("asha");
String first = (String) names.get(0);   // cast inserted by javac
// List<String> and List<Integer> are the same class at runtime`},
    limits: {f: "Things erasure forbids", l: "java", c: `new T();                        // error: T is unknown at runtime
x instanceof List<String>       // error: can't check type arguments
void f(List<String> a) {}
void f(List<Integer> a) {}      // error: same erasure, clash
// Workaround: pass a Class<T> token when you need the type`},
    raw: {f: "Heap pollution with raw types", l: "java", c: `List<String> names = new ArrayList<>();
List raw = names;           // raw type: warning ignored
raw.add(42);                // compiles
String s = names.get(0);    // ClassCastException, far from the cause`},
    inv: {f: "Generics are invariant", l: "java", c: `List<Integer> ints = List.of(1, 2);
List<Number> nums = ints;   // error: otherwise you could add a Double
double total(List<? extends Number> xs) { ... }  // accepts List<Integer>`},
    pecs: {f: "PECS: Producer Extends, Consumer Super", l: "java", c: `// From java.util.Collections:
static <T> void copy(List<? super T> dest, List<? extends T> src)

List<? extends Number> src:  can read Number, can't add (except null)
List<? super Integer> dest:  can add Integer, reads only give Object`}
  },
  steps: [
    {path: ["src", "javac"], chip: "add(42)?", code: "safe", hl: [0, 2, 3], k: "Safety",
     t: "Generics catch type errors at compile time", b: "Declaring List<String> lets the compiler reject adding an Integer and removes the need for casts when reading. Mistakes are found before the program runs.",
     set: {ext: {cls: "dim"}, sup: {cls: "dim"}}},
    {path: ["javac", "erased", "jvm"], chip: "List", code: "erase", hl: [0, 2, 3], k: "Erasure",
     t: "Then the type arguments are erased", b: "After checking, javac erases type parameters to their bounds, Object here, and inserts casts where values come out. At runtime a List<String> is just a List. This kept new code compatible with pre-generics libraries.",
     key: "Generics exist for the compiler; the JVM never sees them."},
    {path: ["erased"], chip: "new T()?", code: "limits", hl: [0, 1, 2, 3, 4], k: "Limits",
     t: "Erasure explains the odd restrictions", b: "Because the type argument is gone at runtime, you can't create a T, test instanceof List<String>, or overload methods that differ only in type arguments. Frameworks pass a Class<T> token when they need the real type.",
     set: {erased: {cls: "bad"}}},
    {path: ["src", "erased"], chip: "raw.add(42)", code: "raw", hl: [1, 2, 3], k: "Raw types",
     t: "Raw types break the guarantees", b: "Using a raw List switches the checks off. The bad value gets in silently and only explodes later, where it's read, with a ClassCastException that points nowhere near the real bug.",
     key: "Treat unchecked warnings as errors.", set: {erased: {cls: ""}}},
    {path: ["javac", "ext"], chip: "List<Integer> → ?", code: "inv", hl: [1, 2], k: "Invariance",
     t: "List<Integer> is not a List<Number>", b: "If it were, you could add a Double through the List<Number> view and corrupt the list of Integers. So generics are invariant. A wildcard like List<? extends Number> accepts any list of Number subtypes, read-only.",
     set: {ext: {cls: ""}}},
    {path: ["ext", "javac", "sup"], chip: "copy(dest, src)", code: "pecs", hl: [1, 2, 4, 5], k: "PECS",
     t: "Producer extends, consumer super", b: "Use ? extends T for a parameter you read from (it produces Ts) and ? super T for one you write to (it consumes Ts). Collections.copy is the textbook example, and it makes APIs accept as many callers as possible.",
     key: "PECS: read with extends, write with super.", set: {sup: {cls: ""}}}
  ]
});

lesson({
  id: "java-streams", title: "How a stream pipeline processes elements",
  intro: "names.stream().filter(n -> n.length() > 3).map(String::toUpperCase).limit(2).toList() on five names. Watch each name travel the whole pipeline, one at a time.",
  w: 1200, h: 470,
  nodes: {
    src: {x: 110, y: 240, w: 180, t: "Source", s: "5 names"},
    filter: {x: 350, y: 240, w: 190, t: "filter", s: "length > 3"},
    map: {x: 590, y: 240, w: 190, t: "map", s: "toUpperCase"},
    limit: {x: 830, y: 240, w: 170, t: "limit(2)", s: "0 of 2"},
    out: {x: 1070, y: 240, w: 190, t: "toList()", s: "[ ]"}
  },
  edges: [["src","filter"],["filter","map"],["map","limit"],["limit","out"]],
  notes: [{x: 600, y: 400, t: "names = [Ana, Ravi, Asha, Om, Kiran]"}],
  code: {
    pipe: {f: "The pipeline", l: "java", c: `List<String> names = List.of("Ana", "Ravi", "Asha", "Om", "Kiran");

List<String> result = names.stream()
    .filter(n -> n.length() > 3)
    .map(String::toUpperCase)
    .limit(2)
    .toList();          // terminal operation: nothing runs before this`},
    lazy: {f: "Intermediate operations are lazy", l: "java", c: `Stream<String> s = names.stream()
    .filter(n -> { System.out.println("filter " + n); return n.length() > 3; });
// Prints nothing: no terminal operation yet
s.toList();   // now "filter Ana", "filter Ravi", ... appear`},
    trace: {f: "What actually runs", l: "text", c: `filter Ana    -> rejected
filter Ravi   -> map RAVI -> limit (1 of 2)
filter Asha   -> map ASHA -> limit (2 of 2) -> done
Om, Kiran     -> never touched`},
    state: {f: "Stateful operations", l: "java", c: `names.stream().sorted().limit(2).toList();
// sorted() must see every element before passing any on,
// so short-circuiting can't help it`},
    par: {f: "Parallel streams: use with care", l: "java", c: `bigList.parallelStream().mapToLong(this::score).sum();
// Runs on the shared ForkJoinPool.commonPool()
// Good: large data, CPU-bound, no blocking, no shared state
// Bad: small lists, blocking I/O, order-dependent work`}
  },
  steps: [
    {path: ["src"], chip: "build pipeline", code: "lazy", hl: [0, 1, 2], k: "Lazy",
     t: "Building a pipeline does nothing", b: "filter, map and limit are intermediate operations: they only describe what to do. Until a terminal operation like toList() asks for results, not a single element is processed.",
     key: "Streams are lazy: the terminal operation pulls elements through."},
    {path: ["src", "filter"], chip: "Ana", code: "trace", hl: [0], k: "Ana",
     t: "The first name is pulled and rejected", b: "toList() asks for an element. \"Ana\" has three letters, so filter rejects it and asks the source for the next one. map never sees it.",
     set: {filter: {cls: "bad"}}},
    {path: ["src", "filter", "map", "limit", "out"], chip: "Ravi → RAVI", code: "trace", hl: [1], k: "Ravi",
     t: "One element travels the whole pipeline", b: "\"Ravi\" passes filter, becomes \"RAVI\" in map, is counted by limit and lands in the result. Elements flow vertically, one at a time, not stage by stage.",
     key: "No intermediate lists are built between stages.", set: {filter: {cls: ""}, limit: {s: "1 of 2"}, out: {s: "[RAVI]"}}},
    {path: ["src", "filter", "map", "limit", "out"], chip: "Asha → ASHA", code: "trace", hl: [2], k: "Asha",
     t: "The limit is reached", b: "\"Asha\" takes the same route and becomes the second result. limit(2) is now satisfied and signals that no more elements are needed.",
     set: {limit: {cls: "good", s: "2 of 2"}, out: {s: "[RAVI, ASHA]"}}},
    {path: ["src"], chip: "Om, Kiran skipped", code: "trace", hl: [3], k: "Short-circuit",
     t: "The rest are never touched", b: "\"Om\" and \"Kiran\" are never read. With a huge or even infinite source, short-circuiting operations like limit, findFirst and anyMatch stop the work early.",
     set: {src: {s: "2 never read"}}},
    {path: ["src", "filter", "map"], chip: "sorted()", code: "state", hl: [0, 1, 2], k: "Stateful",
     t: "Some operations must see everything", b: "sorted() and distinct() are stateful: sorted can't emit its first element until it has seen all of them. Putting them early in a pipeline cancels the benefit of laziness.",
     set: {limit: {cls: "", s: "0 of 2"}, out: {s: "[ ]"}, src: {s: "5 names"}}},
    {path: ["src"], chip: "parallelStream()", code: "par", hl: [0, 1, 2, 3], k: "Parallel",
     t: "Parallel isn't automatically faster", b: "parallelStream splits the work across the common ForkJoinPool. It helps for large, CPU-heavy, independent work. For small lists, or anything that blocks on I/O, it's usually slower and can starve other code sharing that pool.",
     key: "Measure before going parallel, and never block inside a parallel stream."}
  ]
});

lesson({
  id: "java-optional", title: "Optional and functional interfaces",
  intro: "findUser(42).map(User::address).map(Address::city).orElse(\"Unknown\"): follow a present value, then an empty one, through the same chain.",
  w: 1200, h: 470,
  nodes: {
    find: {x: 110, y: 200, w: 180, t: "findUser(42)", s: "repository"},
    opt: {x: 350, y: 200, w: 190, t: "Optional<User>", s: "present"},
    m1: {x: 600, y: 200, w: 190, t: "map(address)", s: "Optional<Address>"},
    m2: {x: 850, y: 200, w: 190, t: "map(city)", s: "Optional<String>"},
    or: {x: 1080, y: 200, w: 200, t: "orElse(…)", s: "unwrap"},
    fi: {x: 600, y: 390, w: 280, t: "Functional interfaces", s: "Function, Supplier, Predicate"}
  },
  edges: [["find","opt"],["opt","m1"],["m1","m2"],["m2","or"]],
  code: {
    chain: {f: "UserService.java", l: "java", c: `String city = users.findById(42)          // Optional<User>
    .map(User::address)                   // Optional<Address>
    .map(Address::city)                   // Optional<String>
    .orElse("Unknown");`},
    empty: {f: "Empty short-circuits", l: "java", c: `Optional.empty().map(anything)   // still empty; the function never runs
// No NullPointerException anywhere in the chain`},
    lazy: {f: "orElse vs orElseGet", l: "java", c: `.orElse(loadDefaultCity())          // loadDefaultCity() ALWAYS runs
.orElseGet(() -> loadDefaultCity())  // runs only if the Optional is empty
.orElseThrow(() -> new UserNotFoundException(42))`},
    fi: {f: "The functional interfaces behind it", l: "java", c: `Function<T, R>   R apply(T t)      // map(User::address)
Supplier<T>      T get()           // orElseGet(() -> ...)
Predicate<T>     boolean test(T t) // filter(u -> u.isActive())
Consumer<T>      void accept(T t)  // ifPresent(u -> log(u))
// A lambda or method reference is an instance of one of these`},
    donts: {f: "Good and bad uses", l: "java", c: `Optional<User> findById(long id)    // good: a return type that may be absent
class Order { Optional<Note> note; }  // avoid: fields, parameters, collections
opt.get()                             // avoid: throws if empty; use orElseThrow`}
  },
  steps: [
    {path: ["find", "opt"], chip: "User asha", code: "chain", hl: [0], k: "Present",
     t: "Optional makes absence explicit", b: "findById returns Optional<User> instead of a User that might be null. The type itself tells the caller to handle the missing case.",
     key: "Optional is a return type for \"may be absent\".", set: {fi: {cls: "dim"}}},
    {path: ["opt", "m1", "m2"], chip: "\"Pune\"", code: "chain", hl: [1, 2], k: "map",
     t: "map transforms the value if there is one", b: "Each map applies a function to the value inside and wraps the result. The user's address, then its city, come through as Optional<String>."},
    {path: ["m2", "or"], chip: "Pune", code: "chain", hl: [3], k: "orElse",
     t: "orElse unwraps it", b: "At the end, orElse returns the city because one is present. \"Unknown\" isn't used.",
     set: {or: {cls: "good", s: "→ \"Pune\""}}},
    {path: ["find", "opt", "m1", "m2", "or"], chip: "empty", code: "empty", hl: [0, 1], k: "Empty",
     t: "An empty Optional skips every step", b: "If user 42 doesn't exist, findById returns Optional.empty(). Each map sees nothing and passes the emptiness along without calling its function, and orElse supplies \"Unknown\". No null checks, no NullPointerException.",
     set: {opt: {cls: "dim", s: "empty"}, m1: {cls: "dim"}, m2: {cls: "dim"}, or: {cls: "good", s: "→ \"Unknown\""}}},
    {path: ["or"], chip: "orElseGet", code: "lazy", hl: [0, 1, 2], k: "Laziness",
     t: "orElse is eager, orElseGet is lazy", b: "The argument to orElse is evaluated every time, even when the value is present. If the default is expensive, like a database call, use orElseGet with a Supplier, or orElseThrow to fail clearly.",
     key: "Expensive default? orElseGet, not orElse."},
    {path: ["fi"], chip: "Function<T, R>", code: "fi", hl: [0, 1, 2, 3, 4], k: "Functional interfaces",
     t: "Lambdas are functional interfaces", b: "map takes a Function, orElseGet a Supplier, filter a Predicate, ifPresent a Consumer. Each is an interface with one abstract method, and a lambda or method reference is simply an implementation of it.",
     set: {fi: {cls: "good"}, opt: {cls: "", s: "present"}, m1: {cls: ""}, m2: {cls: ""}, or: {cls: ""}}},
    {path: ["opt"], chip: "don't: fields", code: "donts", hl: [0, 1, 2], k: "Guidelines",
     t: "Where Optional belongs", b: "Use Optional for return values that may be missing. Avoid it for fields, parameters and collection elements, and avoid calling get() directly. These rules come from the JDK designers' own guidance."}
  ]
});

lesson({
  id: "java-modern", title: "Java 17 to 21 features: records, sealed classes, pattern matching",
  intro: "Model payments as a closed set of types and let the compiler check you've handled every case, using features that are standard in Java 21.",
  w: 1200, h: 470,
  nodes: {
    sealed: {x: 600, y: 90, w: 300, t: "sealed interface Payment", s: "permits Card, Upi, Cash"},
    card: {x: 300, y: 250, w: 200, t: "record Card", s: "number, network"},
    upi: {x: 600, y: 250, w: 200, t: "record Upi", s: "vpa"},
    cash: {x: 900, y: 250, w: 200, t: "record Cash", s: "no fields"},
    sw: {x: 600, y: 400, w: 260, t: "switch (payment)", s: "pattern matching"}
  },
  edges: [["sealed","card"],["sealed","upi"],["sealed","cash"],["card","sw"],["upi","sw"],["cash","sw"]],
  code: {
    rec: {f: "Records (Java 16+)", l: "java", c: `record Card(String number, String network) implements Payment { }
record Upi(String vpa) implements Payment { }
record Cash() implements Payment { }
// Immutable data carriers: constructor, accessors, equals,
// hashCode and toString are generated`},
    sealed: {f: "Sealed types (Java 17)", l: "java", c: `sealed interface Payment permits Card, Upi, Cash { }
// No other class can implement Payment.
// The compiler knows the complete list of subtypes.`},
    inst: {f: "Pattern matching for instanceof (Java 16+)", l: "java", c: `if (p instanceof Card c && c.network().equals("VISA")) {
    // c is already cast; no (Card) p needed
}`},
    sw: {f: "Pattern matching for switch (Java 21)", l: "java", c: `BigDecimal fee(Payment p) {
    return switch (p) {
        case Card(var number, var network) when network.equals("AMEX") -> pct(2.5);
        case Card c   -> pct(1.8);
        case Upi u    -> BigDecimal.ZERO;
        case Cash c   -> BigDecimal.ZERO;
    };   // no default: the compiler checks every Payment is covered
}`},
    exh: {f: "Adding a new type", l: "java", c: `sealed interface Payment permits Card, Upi, Cash, Wallet { }
record Wallet(String provider) implements Payment { }

// fee(...) now fails to compile:
// "the switch expression does not cover all possible input values"`},
    misc: {f: "Also worth knowing", l: "java", c: `var orders = new ArrayList<Order>();   // local type inference (10)
String sql = """
    SELECT * FROM orders
    WHERE status = 'OPEN'
    """;                                  // text blocks (15)
// LTS releases: 17 (2021), 21 (2023), 25 (2025)`}
  },
  steps: [
    {path: ["card"], chip: "record", code: "rec", hl: [0, 1, 2, 3, 4], k: "Records",
     t: "Records are concise, immutable data", b: "Each payment kind is a record: one line declares the fields, and Java generates the constructor, accessors, equals, hashCode and toString. Fields are final.",
     set: {sealed: {cls: "dim"}, sw: {cls: "dim"}}},
    {path: ["card", "sealed"], chip: "permits", code: "sealed", hl: [0, 1, 2], k: "Sealed",
     t: "A sealed interface closes the hierarchy", b: "sealed ... permits lists every allowed implementation. No other code can add a Payment type, so the compiler knows the complete set: Card, Upi and Cash.",
     key: "Sealed types model \"one of these, and nothing else\".", set: {sealed: {cls: ""}}},
    {path: ["card"], chip: "instanceof Card c", code: "inst", hl: [0, 1], k: "instanceof",
     t: "Pattern matching removes casts", b: "instanceof can bind a variable directly. If the test passes, c is already a Card: no separate cast, and no chance of casting to the wrong type."},
    {path: ["card", "sw"], chip: "case Card(…)", code: "sw", hl: [1, 2, 3], k: "Switch",
     t: "switch can match on type and shape", b: "In Java 21, switch accepts patterns. A record pattern like Card(var number, var network) unpacks the fields, and a when guard adds a condition. AMEX cards get one fee, other cards another.",
     set: {sw: {cls: ""}}},
    {path: ["upi", "sw"], chip: "case Upi u", code: "sw", hl: [4, 5, 6, 7], k: "Exhaustive",
     t: "No default branch needed", b: "Because Payment is sealed, the compiler can see that Card, Upi and Cash cover every case, so the switch needs no default.",
     key: "Sealed + switch = the compiler checks you handled everything.", set: {sw: {cls: "good"}}},
    {path: ["sealed", "cash", "sw"], chip: "+ Wallet", code: "exh", hl: [0, 1, 3, 4], k: "Safety",
     t: "Adding a type breaks the build, usefully", b: "When someone adds Wallet to the permits list, every switch that doesn't handle it stops compiling. A default branch would have silently swallowed the new case instead.",
     set: {sw: {cls: "bad", s: "doesn't compile"}}},
    {path: ["sealed"], chip: "Java 21 LTS", code: "misc", hl: [0, 1, 2, 3, 4, 5], k: "And more",
     t: "Other everyday features", b: "var for local type inference and text blocks for multi-line strings round out the modern toolkit. Java 17, 21 and 25 are long-term support releases; Spring Boot 3 requires at least 17.",
     set: {sw: {cls: "", s: "pattern matching"}}}
  ]
});
