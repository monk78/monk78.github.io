// Module 4, databases: SDE2 core.

lesson({
  id: "db-sql", title: "SQL fluency: joins, window functions, CTEs",
  intro: "One question, answered step by step: for each workshop, which technician closed the most jobs this month? Joins, a CTE and a window function do it in one query.",
  w: 1220, h: 450,
  nodes: {
    jobs: {x: 140, y: 120, w: 200, t: "jobs", s: "id, tech_id, closed_at"},
    techs: {x: 140, y: 330, w: 200, t: "technicians", s: "id, name, workshop"},
    join: {x: 470, y: 220, w: 220, t: "JOIN", s: "jobs × technicians"},
    cte: {x: 760, y: 220, w: 220, t: "CTE: counts", s: "GROUP BY tech"},
    win: {x: 1050, y: 220, w: 230, t: "Window: RANK()", s: "per workshop"}
  },
  edges: [["jobs","join"],["techs","join"],["join","cte"],["cte","win"]],
  code: {
    join: {f: "Joins", l: "sql", c: `SELECT t.workshop, t.name, j.id
FROM jobs j
JOIN technicians t ON t.id = j.tech_id          -- INNER: only matching rows
WHERE j.closed_at >= date_trunc('month', now());

-- LEFT JOIN technicians with no jobs still appear (job columns NULL)
-- Filter on the right table in ON, not WHERE, or LEFT becomes INNER`},
    group: {f: "Aggregate in a CTE", l: "sql", c: `WITH counts AS (
  SELECT t.workshop, t.name, count(*) AS closed
  FROM jobs j JOIN technicians t ON t.id = j.tech_id
  WHERE j.closed_at >= date_trunc('month', now())
  GROUP BY t.workshop, t.name
)
SELECT * FROM counts;`},
    window: {f: "Window function", l: "sql", c: `WITH counts AS ( ... ),
ranked AS (
  SELECT workshop, name, closed,
         RANK() OVER (PARTITION BY workshop ORDER BY closed DESC) AS rnk
  FROM counts
)
SELECT workshop, name, closed FROM ranked WHERE rnk = 1;`},
    diff: {f: "GROUP BY vs window", l: "text", c: `GROUP BY   collapses rows: one row per group
OVER (...) keeps every row and adds a computed column
PARTITION BY = the "group" for the window; ORDER BY = order inside it
ROW_NUMBER: 1,2,3   RANK: 1,1,3   DENSE_RANK: 1,1,2`},
    more: {f: "Other useful windows", l: "sql", c: `SUM(amount) OVER (ORDER BY day)                       -- running total
LAG(closed) OVER (PARTITION BY name ORDER BY month)    -- previous month
AVG(closed) OVER (ORDER BY day ROWS 6 PRECEDING)      -- 7-day moving average`},
    result: {f: "Result", l: "text", c: ` workshop | name          | closed
----------+---------------+--------
 delhi    | Arjun Mehta   |     41
 jhansi   | Priya Nair    |     37
 jhansi   | Ravi Kumar    |     37     <- tie: RANK keeps both`}
  },
  steps: [
    {path: ["jobs", "join"], chip: "JOIN ON tech_id", code: "join", hl: [0, 1, 2, 3], k: "Join",
     t: "Join jobs to their technicians", b: "An inner join keeps job rows that have a matching technician, adding the technician's name and workshop to each.",
     set: {cte: {cls: "dim"}, win: {cls: "dim"}}},
    {path: ["techs", "join"], chip: "LEFT JOIN?", code: "join", hl: [5, 6], k: "Outer joins",
     t: "Outer joins keep unmatched rows", b: "A LEFT JOIN from technicians would also list people with zero jobs. A common bug: filtering the right-hand table in WHERE quietly turns it back into an inner join."},
    {path: ["join", "cte"], chip: "count(*)", code: "group", hl: [0, 1, 2, 3, 4, 5], k: "CTE",
     t: "Aggregate inside a named CTE", b: "A WITH clause gives the intermediate result a name, counts, so the query reads top to bottom like steps. GROUP BY collapses jobs into one row per technician with a count.",
     set: {cte: {cls: "good"}}},
    {path: ["cte", "win"], chip: "RANK() OVER", code: "window", hl: [2, 3, 4, 5, 7], k: "Window",
     t: "Rank within each workshop", b: "RANK() OVER (PARTITION BY workshop ORDER BY closed DESC) numbers technicians inside each workshop, without collapsing rows. Keeping rank 1 gives the top technician per workshop.",
     key: "Window functions compute across related rows without grouping them away.", set: {win: {cls: "good"}}},
    {path: ["win"], chip: "RANK vs ROW_NUMBER", code: "diff", hl: [0, 1, 2, 3], k: "Ties",
     t: "Pick the ranking function for ties", b: "ROW_NUMBER breaks ties arbitrarily, RANK gives ties the same number and skips the next, DENSE_RANK doesn't skip. Here RANK keeps both tied technicians in Jhansi."},
    {path: ["win"], chip: "result", code: "result", hl: [0, 2, 3, 4], k: "Result",
     t: "One query, no application loops", b: "The database does the joining, counting and ranking close to the data, instead of loading thousands of rows into Java and looping."},
    {path: ["cte", "win"], chip: "LAG, running SUM", code: "more", hl: [0, 1, 2], k: "More",
     t: "Windows also do running totals and comparisons", b: "Running totals, month-over-month changes with LAG, and moving averages are all one window expression away, and are common interview questions."}
  ]
});

lesson({
  id: "db-schema", title: "Schema design, normalisation and denormalisation",
  intro: "An inventory spreadsheet turned into tables: why we split it up, what each normal form removes, and when copying data back together is the right call.",
  w: 1220, h: 460,
  nodes: {
    flat: {x: 160, y: 230, w: 240, t: "One wide table", s: "issues spreadsheet"},
    items: {x: 560, y: 100, w: 200, t: "items", s: "sku, name, unit"},
    wh: {x: 560, y: 230, w: 200, t: "warehouses", s: "code, city"},
    issues: {x: 560, y: 360, w: 220, t: "issues", s: "item, wh, qty, date"},
    stock: {x: 960, y: 230, w: 240, t: "stock_summary", s: "denormalised"}
  },
  edges: [["flat","items"],["flat","wh"],["flat","issues"],["issues","stock"]],
  code: {
    flat: {f: "The spreadsheet", l: "text", c: ` sku        | item_name  | unit | wh  | wh_city | qty | date
 BRK-PAD-01 | Brake pad  | pcs  | DEL | Delhi   |  4  | 12-01
 BRK-PAD-01 | Brake pad  | pcs  | JHS | Jhansi  |  2  | 12-02
 BRK-PAD-01 | Brake pads | pcs  | DEL | New Delhi | 1 | 12-03   <- drift`},
    anomalies: {f: "Anomalies", l: "text", c: `Update anomaly:  rename an item -> must change every row (some get missed)
Insert anomaly:  can't record a new warehouse until something is issued
Delete anomaly:  delete the last issue -> lose the warehouse's city`},
    nf: {f: "Normal forms, briefly", l: "text", c: `1NF  atomic values, no repeating groups ("qty1, qty2, qty3")
2NF  every column depends on the WHOLE key
3NF  no column depends on another non-key column
     (wh_city depends on wh, not on the issue -> own table)
Rule of thumb: each fact stored once.`},
    tables: {f: "Normalised schema", l: "sql", c: `CREATE TABLE items      (sku text PRIMARY KEY, name text NOT NULL, unit text NOT NULL);
CREATE TABLE warehouses (code text PRIMARY KEY, city text NOT NULL);
CREATE TABLE issues (
  id bigserial PRIMARY KEY,
  sku text NOT NULL REFERENCES items,
  wh  text NOT NULL REFERENCES warehouses,
  qty int  NOT NULL CHECK (qty > 0),
  issued_at timestamptz NOT NULL
);
CREATE INDEX ON issues (sku, wh);`},
    denorm: {f: "Denormalise on purpose", l: "sql", c: `-- Dashboard needs current stock for 50k SKUs, constantly
CREATE TABLE stock_summary (sku text, wh text, on_hand int,
                            PRIMARY KEY (sku, wh));
-- kept in sync in the same transaction as each issue/receipt,
-- or rebuilt as a materialized view:
CREATE MATERIALIZED VIEW stock_mv AS SELECT ...;
REFRESH MATERIALIZED VIEW CONCURRENTLY stock_mv;`},
    rules: {f: "Choosing", l: "text", c: `Start normalised: correctness, constraints, flexible queries
Denormalise for measured read hot spots:
  counters, summaries, search documents, read models
Every copy needs an owner and an update path`}
  },
  steps: [
    {path: ["flat"], chip: "3 spellings", code: "flat", hl: [0, 1, 2, 3], k: "Flat",
     t: "Everything in one table repeats facts", b: "The item name and warehouse city are copied into every row. After a few months, the same item has three spellings and Delhi appears as two cities.",
     set: {flat: {cls: "bad"}, items: {cls: "dim"}, wh: {cls: "dim"}, issues: {cls: "dim"}, stock: {cls: "dim"}}},
    {path: ["flat"], chip: "anomalies", code: "anomalies", hl: [0, 1, 2], k: "Anomalies",
     t: "Duplication causes anomalies", b: "Updating, inserting or deleting one fact touches many rows, or can't be done at all. These are the problems normalisation exists to remove."},
    {path: ["flat", "items"], chip: "split by fact", code: "nf", hl: [0, 1, 2, 3, 4], k: "Normalise",
     t: "Store each fact exactly once", b: "The normal forms are a checklist: atomic values, columns depending on the whole key, and nothing depending on a non-key column. The warehouse's city depends on the warehouse, so it gets its own table.",
     key: "Normalisation = each fact in one place.", set: {flat: {cls: "dim"}, items: {cls: "good"}, wh: {cls: "good"}}},
    {path: ["flat", "issues"], chip: "foreign keys", code: "tables", hl: [2, 3, 4, 5, 6, 7], k: "Schema",
     t: "Issues reference items and warehouses", b: "The issues table stores only keys and the facts of the issue itself. Foreign keys and CHECK constraints let the database reject bad data, whatever the application does.",
     set: {issues: {cls: "good"}}},
    {path: ["issues", "stock"], chip: "SUM over 2M rows?", code: "denorm", hl: [0, 1, 2, 3, 4], k: "Denormalise",
     t: "Some reads are too expensive to recompute", b: "The dashboard asks for current stock of every SKU every few seconds. Summing millions of issue rows each time is wasteful, so keep a summary table updated in the same transaction, or a materialized view.",
     set: {stock: {cls: "good"}}},
    {path: ["stock"], chip: "owned copy", code: "rules", hl: [0, 1, 2, 3], k: "Trade-off",
     t: "Denormalise deliberately, with an owner", b: "Normalised tables are the source of truth. Copies are added for measured read hot spots, and each copy has a defined way of staying in sync.",
     key: "Normalise for correctness; denormalise for measured performance."}
  ]
});

lesson({
  id: "db-explain", title: "Reading EXPLAIN ANALYZE output",
  intro: "A job-history query takes 1.8 seconds. Read the plan PostgreSQL actually ran, spot the problem node, add an index and read the plan again. Timings are illustrative.",
  w: 1220, h: 450,
  nodes: {
    q: {x: 140, y: 220, w: 200, t: "Query", s: "1.8 s (example)"},
    plan: {x: 470, y: 220, w: 230, t: "EXPLAIN ANALYZE", s: "the real plan"},
    seq: {x: 830, y: 110, w: 240, t: "Seq Scan on jobs", s: "2M rows read"},
    sort: {x: 830, y: 230, w: 240, t: "Sort", s: "in memory"},
    idx: {x: 830, y: 360, w: 240, t: "Index Scan", s: "reads 20 rows"}
  },
  edges: [["q","plan"],["plan","seq"],["plan","sort"],["plan","idx"]],
  code: {
    q: {f: "The query", l: "sql", c: `EXPLAIN (ANALYZE, BUFFERS)
SELECT id, title, closed_at
FROM jobs
WHERE workshop_id = 7 AND status = 'CLOSED'
ORDER BY closed_at DESC
LIMIT 20;`},
    bad: {f: "Plan (before)", l: "text", c: `Limit  (actual time=1795.2..1795.3 rows=20 loops=1)
  ->  Sort  (cost=...) (actual time=1795.2..1795.2 rows=20 loops=1)
        Sort Key: closed_at DESC
        Sort Method: top-N heapsort  Memory: 27kB
        ->  Seq Scan on jobs  (cost=0.00..48210.00 rows=4100 width=52)
                              (actual time=0.03..1771.9 rows=4312 loops=1)
              Filter: ((workshop_id = 7) AND (status = 'CLOSED'))
              Rows Removed by Filter: 1995688
              Buffers: shared read=23210`},
    read: {f: "How to read it", l: "text", c: `Read from the innermost (most indented) node outwards
cost=     planner's ESTIMATE (arbitrary units)
actual=   measured ms: time to first row .. time to last row
rows=     estimated vs actual: a big gap means bad statistics
loops=    times the node ran (multiply time by loops)
Rows Removed by Filter: work thrown away`},
    index: {f: "Fix: an index matching filter + order", l: "sql", c: `CREATE INDEX CONCURRENTLY jobs_ws_status_closed
  ON jobs (workshop_id, status, closed_at DESC);
-- equality columns first, then the ORDER BY column`},
    good: {f: "Plan (after)", l: "text", c: `Limit  (actual time=0.04..0.09 rows=20 loops=1)
  ->  Index Scan using jobs_ws_status_closed on jobs
        (actual time=0.04..0.08 rows=20 loops=1)
        Index Cond: ((workshop_id = 7) AND (status = 'CLOSED'))
        Buffers: shared hit=24
Execution Time: 0.12 ms`},
    tips: {f: "Other red flags", l: "text", c: `Estimated rows=10, actual rows=500000  -> run ANALYZE, check stats
Nested Loop with a large outer side     -> missing join index
Sort Method: external merge Disk        -> work_mem too small or no index
Index Scan but huge "Heap Fetches"      -> consider a covering index
Function on a column: WHERE lower(email) = ... -> needs an expression index`}
  },
  steps: [
    {path: ["q", "plan"], chip: "EXPLAIN ANALYZE", code: "q", hl: [0, 1, 2, 3, 4, 5], k: "Run it",
     t: "Ask the database what it actually did", b: "EXPLAIN shows the planner's plan; adding ANALYZE runs the query and reports real timings and row counts. BUFFERS shows how many pages were read. Be careful: ANALYZE really executes the statement, including updates.",
     set: {idx: {cls: "dim"}}},
    {path: ["plan"], chip: "innermost first", code: "read", hl: [0, 1, 2, 3, 4, 5], k: "Reading",
     t: "Read from the inside out", b: "Each indented node feeds its parent. Compare estimated rows with actual rows, and look at where actual time jumps.",
     key: "Find the node where the time goes, then ask why."},
    {path: ["plan", "seq"], chip: "1,995,688 removed", code: "bad", hl: [4, 5, 6, 7, 8], k: "Seq Scan",
     t: "The culprit: a sequential scan", b: "PostgreSQL read all 2 million rows, about 23,000 pages, and discarded all but 4,312 of them. That accounts for almost all 1.8 seconds.",
     set: {seq: {cls: "bad"}}},
    {path: ["plan", "sort"], chip: "top-N sort", code: "bad", hl: [1, 2, 3], k: "Sort",
     t: "Then it sorts to find the latest 20", b: "The sort itself is cheap here, but it can only start after the scan has found every matching row. An index in the right order would avoid both.",
     set: {sort: {cls: "bad"}}},
    {path: ["plan", "idx"], chip: "CREATE INDEX", code: "index", hl: [0, 1, 2], k: "Index",
     t: "Add an index matching the filter and the order", b: "A composite index on (workshop_id, status, closed_at DESC) lets PostgreSQL jump to workshop 7's closed jobs, already ordered by date. CONCURRENTLY builds it without blocking writes.",
     set: {idx: {cls: ""}}},
    {path: ["plan", "idx", "q"], chip: "0.12 ms", back: true, code: "good", hl: [0, 1, 2, 3, 4, 5], k: "After",
     t: "The new plan reads 20 rows", b: "The plan is now an Index Scan that stops after 20 rows, with no sort node. 24 pages from cache instead of 23,000 from disk.",
     set: {seq: {cls: "dim"}, sort: {cls: "dim"}, idx: {cls: "good"}, q: {cls: "good", s: "0.12 ms (example)"}}},
    {path: ["plan"], chip: "red flags", code: "tips", hl: [0, 1, 2, 3, 4], k: "Patterns",
     t: "Learn the common red flags", b: "Big gaps between estimated and actual rows, nested loops over large inputs, sorts spilling to disk, and functions wrapped around indexed columns cover most slow queries you'll meet."}
  ]
});

lesson({
  id: "db-acid", title: "Transactions and ACID",
  intro: "Issuing 4 brake pads to a job takes two writes: reduce stock and record the issue. Follow what Atomicity, Consistency, Isolation and Durability each guarantee when things go wrong.",
  w: 1220, h: 460,
  nodes: {
    app: {x: 130, y: 230, w: 200, t: "Inventory service", s: "issue 4 pads"},
    tx: {x: 460, y: 230, w: 210, t: "Transaction", s: "BEGIN … COMMIT"},
    stock: {x: 820, y: 110, w: 220, t: "stock", s: "on_hand 10 → 6"},
    issue: {x: 820, y: 230, w: 220, t: "issues", s: "+1 row"},
    wal: {x: 820, y: 370, w: 220, t: "Write-ahead log", s: "fsync on commit"}
  },
  edges: [["app","tx"],["tx","stock"],["tx","issue"],["tx","wal"]],
  code: {
    tx: {f: "The transaction", l: "sql", c: `BEGIN;
UPDATE stock SET on_hand = on_hand - 4
 WHERE sku = 'BRK-PAD-01' AND wh = 'DEL';
INSERT INTO issues (sku, wh, qty, job_id) VALUES ('BRK-PAD-01', 'DEL', 4, 731);
COMMIT;`},
    atom: {f: "Atomicity", l: "text", c: `UPDATE stock ...         ok
INSERT INTO issues ...   ERROR: job 731 does not exist (foreign key)
-> ROLLBACK: the stock update is undone too
All or nothing: never "stock reduced but no issue recorded"`},
    cons: {f: "Consistency", l: "sql", c: `ALTER TABLE stock ADD CONSTRAINT stock_non_negative CHECK (on_hand >= 0);
-- Issuing 12 when 10 are on hand:
-- ERROR: new row violates check constraint "stock_non_negative"
-- Constraints, foreign keys and unique keys keep the data valid`},
    iso: {f: "Isolation", l: "text", c: `Two technicians issue the last pads at the same moment.
Isolation decides what each transaction sees of the other:
the row lock taken by UPDATE makes the second one wait,
then it re-reads on_hand and the CHECK stops it going below 0.`},
    dur: {f: "Durability", l: "text", c: `COMMIT returns only after the change is in the write-ahead log
and flushed to disk (fsync). Power cut one millisecond later:
on restart, PostgreSQL replays the WAL and the issue is there.
Replicas give durability against losing the whole machine.`},
    spring: {f: "In Spring", l: "java", c: `@Transactional
public void issue(String sku, String wh, int qty, long jobId) {
    stockRepo.decrement(sku, wh, qty);   // both statements share
    issueRepo.save(new Issue(sku, wh, qty, jobId));   // one transaction
}   // commit on return, rollback on RuntimeException`}
  },
  steps: [
    {path: ["app", "tx"], chip: "BEGIN", code: "tx", hl: [0, 1, 2, 3, 4], k: "Transaction",
     t: "Two writes, one unit of work", b: "Reducing stock and recording the issue only make sense together. Wrapping them in a transaction makes the database treat them as one change.",
     set: {wal: {cls: "dim"}}},
    {path: ["tx", "stock", "tx", "issue"], chip: "FK error!", code: "atom", hl: [0, 1, 2, 3], k: "Atomicity",
     t: "Atomicity: all or nothing", b: "The insert fails because job 731 doesn't exist. The whole transaction rolls back, including the stock update that had already run. The data never shows pads leaving stock without a record.",
     set: {issue: {cls: "bad", s: "insert failed"}, stock: {cls: "dim", s: "undone: still 10"}}},
    {path: ["tx", "stock"], chip: "issue 12?", code: "cons", hl: [0, 1, 2, 3, 4], k: "Consistency",
     t: "Consistency: rules always hold", b: "Constraints describe what valid data looks like. A transaction that would leave stock negative is rejected, so every committed state obeys the rules.",
     key: "Put invariants in the database, where no code path can skip them.",
     set: {issue: {cls: "", s: "+1 row"}, stock: {cls: "bad", s: "CHECK violated"}}},
    {path: ["app", "tx", "stock"], chip: "two at once", code: "iso", hl: [0, 1, 2, 3], k: "Isolation",
     t: "Isolation: concurrent transactions don't trample each other", b: "Two issues of the last pads run at the same time. The first UPDATE locks the row; the second waits, then sees the new value and fails the check. How much each transaction sees of others depends on the isolation level, the next lesson.",
     set: {stock: {cls: "good", s: "on_hand 10 → 6"}}},
    {path: ["tx", "wal"], chip: "fsync", code: "dur", hl: [0, 1, 2, 3], k: "Durability",
     t: "Durability: committed means it survives a crash", b: "COMMIT returns only once the change is safely in the write-ahead log on disk. If the server loses power right after, the change is replayed on restart.",
     set: {wal: {cls: "good"}, issue: {cls: "good"}}},
    {path: ["app", "tx"], chip: "@Transactional", code: "spring", hl: [0, 1, 2, 3, 4], k: "Spring",
     t: "In Spring, one annotation draws the boundary", b: "@Transactional on the service method puts both repository calls in one transaction: commit when the method returns, roll back on a runtime exception.",
     key: "Transaction boundaries belong at the service method that represents one business action."}
  ]
});

lesson({
  id: "db-isolation", title: "Isolation levels and their anomalies",
  intro: "Two transactions touch the same rows at the same time. Watch the anomalies each isolation level allows, using PostgreSQL's behaviour.",
  w: 1240, h: 470,
  frames: [{x: 30, y: 36, w: 360, h: 410, label: "Transaction A"}, {x: 850, y: 36, w: 360, h: 410, label: "Transaction B"}],
  nodes: {
    a: {x: 210, y: 230, w: 240, t: "A: reads stock", s: "report"},
    row: {x: 620, y: 140, w: 220, t: "stock row", s: "on_hand = 10"},
    doc: {x: 620, y: 330, w: 220, t: "on_call rows", s: "2 doctors on call"},
    b: {x: 1030, y: 230, w: 240, t: "B: issues 4", s: "commits mid-way"}
  },
  edges: [["a","row"],["b","row"],["a","doc"],["b","doc"]],
  code: {
    levels: {f: "SQL standard levels", l: "text", c: `                  dirty read  non-repeatable  phantom   write skew
READ UNCOMMITTED  possible*   possible        possible  possible
READ COMMITTED    no          possible        possible  possible
REPEATABLE READ   no          no              possible* possible
SERIALIZABLE      no          no              no        no
* PostgreSQL: READ UNCOMMITTED acts as READ COMMITTED, and its
  REPEATABLE READ (snapshot isolation) also prevents phantoms.
Defaults: PostgreSQL READ COMMITTED, MySQL InnoDB REPEATABLE READ`},
    nonrep: {f: "Non-repeatable read (READ COMMITTED)", l: "text", c: `A: SELECT on_hand ... -> 10
                                  B: UPDATE on_hand = 6; COMMIT;
A: SELECT on_hand ... -> 6        (same query, different answer)
Each STATEMENT sees the latest committed data.`},
    rr: {f: "REPEATABLE READ", l: "text", c: `A: BEGIN ISOLATION LEVEL REPEATABLE READ;
A: SELECT on_hand -> 10        (snapshot taken)
                                  B: UPDATE on_hand = 6; COMMIT;
A: SELECT on_hand -> 10        (still the snapshot)
A: UPDATE stock SET on_hand = on_hand - 1 ...
   ERROR: could not serialize access due to concurrent update  -> retry`},
    lost: {f: "Lost update (READ COMMITTED, read-modify-write in code)", l: "text", c: `A: read 10                       B: read 10
A: write 10 - 1 = 9              B: write 10 - 4 = 6
Final: 6. A's issue vanished.
Fix: UPDATE ... SET on_hand = on_hand - 1 (atomic),
     SELECT ... FOR UPDATE, or optimistic version checks`},
    skew: {f: "Write skew (allowed by REPEATABLE READ)", l: "text", c: `Rule: at least one doctor must stay on call. Two are on call.
A: count on call -> 2, so take Alice off      (updates Alice's row)
B: count on call -> 2, so take Bob off        (updates Bob's row)
Different rows, no conflict detected -> nobody is on call.`},
    ser: {f: "SERIALIZABLE", l: "text", c: `PostgreSQL SERIALIZABLE (SSI) tracks read/write dependencies:
one of A or B fails at commit with
  ERROR: could not serialize access due to read/write dependencies
The application MUST retry the failed transaction.
Cost: more aborts; worth it where invariants span rows.`}
  },
  steps: [
    {path: ["a", "row"], chip: "levels", code: "levels", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Levels",
     t: "Isolation levels trade safety for concurrency", b: "Each level forbids more anomalies. PostgreSQL never shows uncommitted data, and its default is READ COMMITTED. MySQL InnoDB defaults to REPEATABLE READ.",
     set: {doc: {cls: "dim"}}},
    {path: ["a", "row", "b", "row", "a"], chip: "10… then 6", code: "nonrep", hl: [0, 1, 2, 3], k: "Read committed",
     t: "READ COMMITTED: each statement sees the latest commits", b: "A reads 10, B commits an issue, A reads again and sees 6. Within one transaction, the same query can return different results: a non-repeatable read.",
     set: {row: {s: "on_hand = 6"}}},
    {path: ["a", "row", "b", "row"], chip: "read 10, write…", code: "lost", hl: [0, 1, 2, 3, 4], k: "Lost update",
     t: "Read-modify-write in code loses updates", b: "If both transactions read 10 into Java, subtract, and write back, one result overwrites the other. Use an atomic UPDATE, a row lock, or a version check.",
     key: "Never read, compute in code, and blindly write back.", set: {row: {cls: "bad", s: "one issue lost"}}},
    {path: ["a", "row", "b", "row", "a"], chip: "snapshot = 10", code: "rr", hl: [0, 1, 2, 3, 4, 5], k: "Repeatable read",
     t: "REPEATABLE READ: one snapshot for the whole transaction", b: "A keeps seeing the snapshot from its first query. If A then tries to update a row B changed, PostgreSQL aborts A with a serialization error, and A must retry.",
     set: {row: {cls: "good", s: "conflict detected"}}},
    {path: ["a", "doc", "b", "doc"], chip: "both go off call", code: "skew", hl: [0, 1, 2, 3], k: "Write skew",
     t: "Write skew slips through snapshots", b: "Each transaction checks a rule across several rows, then updates a different row. No row is written by both, so snapshot isolation sees no conflict, and the rule ends up broken.",
     set: {doc: {cls: "bad", s: "0 doctors on call"}, row: {cls: "dim"}}},
    {path: ["a", "doc", "b"], chip: "SERIALIZABLE", code: "ser", hl: [0, 1, 2, 3, 4], k: "Serializable",
     t: "SERIALIZABLE detects it, and you retry", b: "PostgreSQL's serializable mode tracks what each transaction read and wrote, and aborts one of them. The result is as if they ran one after another. The price is occasional aborts that the application must retry.",
     key: "Higher isolation means fewer anomalies and more retries.", set: {doc: {cls: "good", s: "rule holds"}}}
  ]
});

lesson({
  id: "db-jpa", title: "JPA and Hibernate basics: entities, relationships, fetch types",
  intro: "Map jobs and their tasks with JPA, then watch which SQL Hibernate runs for each relationship and fetch type.",
  w: 1220, h: 450,
  nodes: {
    code: {x: 140, y: 220, w: 210, t: "Entities", s: "Job, Task, Technician"},
    hib: {x: 480, y: 220, w: 210, t: "Hibernate", s: "ORM"},
    sql: {x: 830, y: 220, w: 240, t: "SQL", s: "what actually runs"},
    db: {x: 830, y: 380, w: 200, t: "PostgreSQL", s: "jobs, tasks"}
  },
  edges: [["code","hib"],["hib","sql"],["sql","db"]],
  code: {
    entity: {f: "Job.java", l: "java", c: `@Entity @Table(name = "jobs")
public class Job {
    @Id @GeneratedValue(strategy = GenerationType.SEQUENCE)
    private Long id;
    private String title;

    @ManyToOne(fetch = FetchType.LAZY)          // default for ToOne is EAGER!
    @JoinColumn(name = "tech_id")
    private Technician technician;

    @OneToMany(mappedBy = "job", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Task> tasks = new ArrayList<>(); // ToMany is LAZY by default
}`},
    task: {f: "Task.java (the owning side)", l: "java", c: `@Entity
public class Task {
    @Id @GeneratedValue private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "job_id")      // the foreign key lives here
    private Job job;
}
// Owning side = the one with the FK. mappedBy marks the inverse side.`},
    lazy: {f: "Lazy loading", l: "text", c: `Job job = em.find(Job.class, 731L);
  -> select ... from jobs where id = 731
job.getTasks().size();
  -> select ... from tasks where job_id = 731   (only now)
Outside a transaction/session: LazyInitializationException`},
    eager: {f: "Why not EAGER everywhere", l: "text", c: `@ManyToOne defaults to EAGER: every Job load also loads its Technician,
even for a list screen that never shows it. Chains of EAGER associations
pull half the database. Make associations LAZY and fetch what each
use case needs explicitly.`},
    fetch: {f: "Fetch what the use case needs", l: "java", c: `@Query("select j from Job j join fetch j.technician where j.status = :s")
List<Job> findWithTechnician(Status s);

@EntityGraph(attributePaths = {"tasks"})
Optional<Job> findWithTasksById(Long id);`},
    cascade: {f: "Cascade and orphan removal", l: "java", c: `job.getTasks().add(new Task(job, "Replace brake pads"));  // persisted with the job
job.getTasks().remove(0);   // orphanRemoval = true -> DELETE that task row
// Keep both sides in sync with helper methods: addTask / removeTask`}
  },
  steps: [
    {path: ["code", "hib"], chip: "@Entity", code: "entity", hl: [0, 1, 2, 3, 4], k: "Entities",
     t: "Entities map classes to tables", b: "An @Entity class maps to a table, fields map to columns and @Id marks the primary key. Hibernate translates object operations into SQL."},
    {path: ["code", "hib"], chip: "@ManyToOne", code: "task", hl: [3, 4, 5, 7], k: "Relationships",
     t: "The foreign key decides the owning side", b: "Task has the job_id column, so Task.job is the owning side. Job.tasks with mappedBy is the inverse view of the same relationship; changes are saved through the owning side.",
     key: "Owning side = the entity whose table holds the foreign key."},
    {path: ["hib", "sql", "db"], chip: "select jobs", code: "lazy", hl: [0, 1], k: "Load",
     t: "Loading a job runs one query", b: "find() loads the job row. The lazy tasks collection is a placeholder that hasn't touched the database yet."},
    {path: ["hib", "sql", "db"], chip: "getTasks()", code: "lazy", hl: [2, 3, 4], k: "Lazy",
     t: "Lazy associations load on first access", b: "Touching job.getTasks() triggers a second query. Outside an open session that access fails with LazyInitializationException, a sign the use case should fetch tasks explicitly.",
     set: {sql: {s: "+1 query"}}},
    {path: ["code", "hib", "sql"], chip: "EAGER default", code: "eager", hl: [0, 1, 2, 3], k: "Eager",
     t: "EAGER defaults over-fetch", b: "@ManyToOne and @OneToOne are eager by default, so every job loads its technician whether it's needed or not, and eager chains snowball. Set them to LAZY.",
     set: {sql: {cls: "bad", s: "loads too much"}}},
    {path: ["code", "hib", "sql", "db"], chip: "join fetch", code: "fetch", hl: [0, 1, 3, 4], k: "Fetch plans",
     t: "Fetch per use case", b: "A JOIN FETCH query or an @EntityGraph loads exactly the associations a use case needs, in one query. The default stays lazy.",
     key: "Lazy by default; fetch explicitly per use case.", set: {sql: {cls: "good", s: "1 join query"}}},
    {path: ["code", "hib"], chip: "cascade", code: "cascade", hl: [0, 1], k: "Cascade",
     t: "Cascade the parent's lifecycle to children", b: "With cascade ALL and orphanRemoval, saving a job saves new tasks, and removing a task from the list deletes it. Use it for true parent-child ownership, not for shared entities like technicians."}
  ]
});

lesson({
  id: "db-dirty", title: "Hibernate persistence context and dirty checking",
  intro: "You change job.setStatus(CLOSED) and never call save(), yet an UPDATE runs at commit. Here's the persistence context that makes that happen.",
  w: 1220, h: 450,
  frames: [{x: 330, y: 36, w: 560, h: 400, label: "Persistence context (one per transaction)"}],
  nodes: {
    svc: {x: 150, y: 220, w: 220, t: "JobService", s: "@Transactional"},
    entity: {x: 500, y: 130, w: 220, t: "Managed Job 731", s: "status = OPEN"},
    snap: {x: 760, y: 130, w: 200, t: "Snapshot", s: "status = OPEN"},
    flush: {x: 620, y: 340, w: 220, t: "Flush", s: "compare and write"},
    db: {x: 1080, y: 220, w: 200, t: "Database", s: "jobs"}
  },
  edges: [["svc","entity"],["entity","snap"],["entity","flush"],["snap","flush"],["flush","db"]],
  code: {
    code: {f: "JobService.java", l: "java", c: `@Transactional
public void close(long id) {
    Job job = jobRepo.findById(id).orElseThrow();
    job.setStatus(CLOSED);
    job.setClosedAt(Instant.now());
    // no save() call needed
}`},
    load: {f: "Loading", l: "text", c: `findById(731)
 1. look in the persistence context (first-level cache): miss
 2. select ... from jobs where id = 731
 3. store the entity AND a copy of its loaded state (the snapshot)
findById(731) again in the same transaction -> same object, no SQL`},
    flush: {f: "At flush (before commit)", l: "sql", c: `-- Hibernate compares every managed entity with its snapshot:
-- status and closed_at changed
update jobs set status = 'CLOSED', closed_at = '2026-12-20 10:15'  where id = 731
-- (all columns by default; @DynamicUpdate writes only changed ones)`},
    when: {f: "When does flush happen?", l: "text", c: `On commit
Before a JPQL/HQL query that touches the affected tables (FlushMode AUTO)
When you call flush() explicitly
Nothing is written while you just change fields`},
    bulk: {f: "Large batches", l: "java", c: `for (int i = 0; i < rows.size(); i++) {
    em.persist(toEntity(rows.get(i)));
    if (i % 50 == 0) { em.flush(); em.clear(); }   // keep the context small
}
// hibernate.jdbc.batch_size=50 groups the INSERTs`},
    ro: {f: "Read-only work", l: "java", c: `@Transactional(readOnly = true)
public List<JobDto> list() { ... }
// Hibernate sets flush mode to MANUAL: no dirty checking at the end,
// and can skip keeping snapshots. Use DTO projections for big reads.`}
  },
  steps: [
    {path: ["svc", "entity"], chip: "findById(731)", code: "load", hl: [0, 1, 2, 3], k: "Load",
     t: "Loaded entities become managed", b: "Inside a transaction, findById puts the Job into the persistence context, a per-transaction map from id to object. Load it again and you get the same instance with no extra query.",
     set: {flush: {cls: "dim"}}},
    {path: ["entity", "snap"], chip: "copy state", code: "load", hl: [3], k: "Snapshot",
     t: "Hibernate keeps a snapshot", b: "Alongside the entity it keeps a copy of the values it loaded. This snapshot is what later changes are compared against.",
     set: {snap: {cls: "good"}}},
    {path: ["svc", "entity"], chip: "setStatus(CLOSED)", code: "code", hl: [2, 3, 4, 5], k: "Change",
     t: "Your code just changes fields", b: "Setting the status and closed time changes the Java object only. No SQL runs, and there's no save() call.",
     set: {entity: {s: "status = CLOSED"}}},
    {path: ["entity", "flush", "snap"], chip: "dirty!", code: "flush", hl: [0, 1, 2, 3], k: "Dirty check",
     t: "At flush, Hibernate compares and writes", b: "Before committing, Hibernate compares each managed entity with its snapshot. Job 731 differs, so it's dirty, and Hibernate generates an UPDATE.",
     key: "Managed entities are saved automatically when they change.", set: {flush: {cls: "good"}, entity: {cls: "bad", s: "dirty"}}},
    {path: ["flush", "db"], chip: "UPDATE jobs", code: "flush", hl: [3], k: "Write",
     t: "The UPDATE runs, then the commit", b: "The update is sent and the transaction commits. Changing a managed entity by accident, say in a mapper, writes that change too, which is a common surprise.",
     set: {entity: {cls: "", s: "status = CLOSED"}, db: {cls: "good"}}},
    {path: ["entity", "flush"], chip: "query → auto flush", code: "when", hl: [0, 1, 2, 3], k: "Timing",
     t: "Flush also happens before related queries", b: "So a JPQL query sees your pending changes, Hibernate flushes before running it. Plain field changes alone never hit the database."},
    {path: ["svc", "entity"], chip: "flush + clear", code: "bulk", hl: [0, 1, 2, 3, 4], k: "Batches",
     t: "Large batches need clearing", b: "Every managed entity stays in memory and is checked at flush. Importing 100,000 rows in one context gets slower and slower; flush and clear every few dozen, and enable JDBC batching."},
    {path: ["svc"], chip: "readOnly = true", code: "ro", hl: [0, 1, 2, 3, 4], k: "Read-only",
     t: "Mark reads as read-only", b: "With readOnly, Hibernate skips dirty checking. For large read screens, DTO projections avoid managed entities altogether.",
     key: "The persistence context is powerful but not free: keep it small."}
  ]
});

lesson({
  id: "db-propagation", title: "@Transactional propagation and rollback rules",
  intro: "OrderService calls AuditService inside a transaction. Propagation decides whether they share one transaction; rollback rules decide which exceptions undo it.",
  w: 1220, h: 460,
  nodes: {
    order: {x: 150, y: 230, w: 220, t: "OrderService.place", s: "REQUIRED"},
    tx1: {x: 520, y: 120, w: 230, t: "Transaction T1", s: "order + stock"},
    audit: {x: 520, y: 340, w: 230, t: "AuditService.log", s: "propagation?"},
    tx2: {x: 900, y: 340, w: 230, t: "Transaction T2", s: "audit only"},
    db: {x: 900, y: 120, w: 200, t: "Database", s: "commit / rollback"}
  },
  edges: [["order","tx1"],["order","audit"],["audit","tx2"],["tx1","db"],["tx2","db"]],
  code: {
    req: {f: "REQUIRED (the default)", l: "java", c: `@Transactional                       // REQUIRED
public void place(Order o) {
    orders.save(o);
    stock.reserve(o);
    audit.log("order placed", o.id());   // also REQUIRED: joins T1
}
// One transaction: if anything fails, everything rolls back`},
    newtx: {f: "REQUIRES_NEW", l: "java", c: `@Transactional(propagation = Propagation.REQUIRES_NEW)
public void log(String msg, long orderId) { auditRepo.save(...); }
// T1 is suspended, T2 starts, commits on return, T1 resumes.
// The audit row survives even if T1 later rolls back.
// Note: T2 needs its own connection from the pool.`},
    all: {f: "All propagation types", l: "text", c: `REQUIRED       join if one exists, else start one   (default)
REQUIRES_NEW   always start a new one, suspend the outer
NESTED         savepoint inside the outer (JDBC only)
MANDATORY      must already be in one, else exception
SUPPORTS       join if exists, else run without
NOT_SUPPORTED  suspend any transaction, run without
NEVER          exception if one exists`},
    rule: {f: "Default rollback rules", l: "text", c: `RuntimeException (unchecked)  -> rollback
Error                         -> rollback
Checked Exception             -> COMMIT (surprise!)`},
    rb: {f: "Changing the rules", l: "java", c: `@Transactional(rollbackFor = PaymentDeclinedException.class)
public void place(Order o) throws PaymentDeclinedException { ... }

@Transactional(noRollbackFor = StockWarning.class)`},
    marked: {f: "UnexpectedRollbackException", l: "text", c: `T1 (REQUIRED) calls inner (REQUIRED) which throws a RuntimeException.
The outer method catches it and carries on... but the shared
transaction is already marked rollback-only.
At commit: UnexpectedRollbackException. Catching doesn't undo the mark.`}
  },
  steps: [
    {path: ["order", "tx1"], chip: "begin T1", code: "req", hl: [0, 1, 2, 3, 6], k: "REQUIRED",
     t: "REQUIRED starts or joins a transaction", b: "place() starts T1. Saving the order and reserving stock run inside it.",
     set: {tx2: {cls: "dim"}}},
    {path: ["order", "audit", "tx1"], chip: "joins T1", code: "req", hl: [4], k: "Join",
     t: "Inner REQUIRED methods join the same transaction", b: "AuditService.log is also REQUIRED, so it joins T1. If payment fails later and T1 rolls back, the audit row disappears too. Sometimes that's wrong: you want a record of the attempt."},
    {path: ["order", "audit", "tx2", "db"], chip: "REQUIRES_NEW", code: "newtx", hl: [0, 1, 2, 3, 4], k: "REQUIRES_NEW",
     t: "REQUIRES_NEW runs in its own transaction", b: "With REQUIRES_NEW, T1 is suspended, T2 commits the audit row on its own, then T1 resumes. The audit survives T1's rollback. It needs a second connection, so heavy use can exhaust the pool.",
     key: "REQUIRES_NEW = independent commit, and a second connection.", set: {tx2: {cls: "good"}}},
    {path: ["audit"], chip: "7 options", code: "all", hl: [0, 1, 2, 3, 4, 5, 6], k: "Options",
     t: "The other propagation types", b: "NESTED uses a savepoint so an inner failure undoes only its part. MANDATORY documents that callers must already have a transaction. The rest are rare."},
    {path: ["order", "tx1", "db"], chip: "checked exception", code: "rule", hl: [0, 1, 2], k: "Rollback rules",
     t: "Checked exceptions commit by default", b: "Spring rolls back on unchecked exceptions and errors. A checked exception such as PaymentDeclinedException leaves the transaction to COMMIT, saving an order you meant to cancel.",
     set: {db: {cls: "bad", s: "committed by mistake"}}},
    {path: ["order", "tx1"], chip: "rollbackFor", code: "rb", hl: [0, 1, 3], k: "Fix",
     t: "Say which exceptions roll back", b: "rollbackFor adds checked exceptions to the rollback list; noRollbackFor removes ones that shouldn't undo work.",
     set: {db: {cls: "good", s: "rolled back"}}},
    {path: ["audit", "order", "tx1"], chip: "rollback-only", code: "marked", hl: [0, 1, 2, 3], k: "Trap",
     t: "Catching an inner exception doesn't save the transaction", b: "When a joined inner method throws, the shared transaction is marked rollback-only. Catching it in the outer method doesn't clear the mark, so the commit fails with UnexpectedRollbackException.",
     key: "Decide transaction boundaries deliberately; don't catch your way out of them.", set: {tx1: {cls: "bad", s: "rollback-only"}}}
  ]
});

lesson({
  id: "db-hikari", title: "Connection pooling with HikariCP",
  intro: "200 request threads share 10 database connections. Watch borrowing, waiting and timeouts, and why a bigger pool often makes things slower.",
  w: 1240, h: 460,
  frames: [{x: 360, y: 36, w: 460, h: 400, label: "HikariCP pool (maximumPoolSize = 10)"}],
  nodes: {
    threads: {x: 160, y: 230, w: 230, t: "Request threads", s: "200 Tomcat threads"},
    idle: {x: 590, y: 110, w: 260, t: "Idle connections", s: "ready to lend"},
    busy: {x: 590, y: 230, w: 260, t: "In use", s: "borrowed"},
    wait: {x: 590, y: 360, w: 260, t: "Waiting threads", s: "connectionTimeout"},
    db: {x: 1060, y: 230, w: 220, t: "PostgreSQL", s: "4 cores"}
  },
  edges: [["threads","idle"],["idle","busy"],["busy","db"],["threads","wait"]],
  code: {
    why: {f: "Why pool", l: "text", c: `Opening a PostgreSQL connection: TCP + TLS + auth + a new
backend process on the server: milliseconds and memory each time.
A pool opens connections once and lends them out.`},
    cfg: {f: "application.yml", l: "yaml", c: `spring:
  datasource:
    hikari:
      maximum-pool-size: 10        # default 10
      minimum-idle: 10             # default = max: a fixed-size pool
      connection-timeout: 3000     # ms to wait for a connection (default 30000)
      max-lifetime: 1800000        # retire connections before the DB/firewall does
      leak-detection-threshold: 20000`},
    borrow: {f: "Borrow and return", l: "text", c: `getConnection()  -> takes an idle connection (microseconds)
... run queries ...
close()          -> returns it to the pool (doesn't close the socket)
With @Transactional, the connection is held for the WHOLE method.`},
    full: {f: "Pool exhausted", l: "text", c: `All 10 connections busy -> next thread waits up to connectionTimeout
then: SQLTransientConnectionException:
  HikariPool-1 - Connection is not available, request timed out after 3000ms
Usual cause: slow queries, or slow work INSIDE transactions
(an HTTP call while holding a connection).`},
    size: {f: "Sizing", l: "text", c: `Bigger is not better: the database has a few cores and disks.
1000 connections just queue inside the database, with more
context switching and memory. A starting point from the PostgreSQL
wiki: connections ≈ (cores × 2) + effective spindles.
Total across ALL app instances must fit the DB's max_connections.`},
    hold: {f: "Hold connections briefly", l: "java", c: `// Bad: connection held while waiting on another service
@Transactional
void close(long id) { var j = repo.find(id); payments.charge(j); j.close(); }

// Better: do slow remote work outside the transaction
void close(long id) { var r = payments.charge(...); jobs.markClosed(id, r); }`}
  },
  steps: [
    {path: ["threads", "idle"], chip: "getConnection()", code: "why", hl: [0, 1, 2], k: "Why",
     t: "Connections are expensive to open", b: "Each new PostgreSQL connection costs a network handshake, authentication and a server process. Opening one per request would add latency and overwhelm the database.",
     set: {wait: {cls: "dim"}}},
    {path: ["threads", "idle", "busy", "db"], chip: "borrow", code: "borrow", hl: [0, 1, 2, 3], k: "Borrow",
     t: "Threads borrow and return connections", b: "A thread takes an idle connection, runs its queries and returns it. With @Transactional, the connection is held from the start of the method to its end.",
     set: {busy: {cls: "good", s: "3 of 10 in use"}}},
    {path: ["threads", "idle"], chip: "config", code: "cfg", hl: [3, 4, 5, 6, 7], k: "Config",
     t: "A small, fixed-size pool by default", b: "HikariCP defaults to 10 connections. A short connection timeout makes overload fail fast instead of piling up threads for 30 seconds. max-lifetime retires connections before the database or a firewall drops them."},
    {path: ["threads", "wait"], chip: "11th request waits", code: "full", hl: [0, 1, 2, 3, 4, 5], k: "Exhausted",
     t: "When all connections are busy, threads queue", b: "Slow queries or slow work inside transactions keep connections busy. New requests wait, then time out. The pool isn't too small; connections are held too long.",
     set: {busy: {cls: "bad", s: "10 of 10 in use"}, wait: {cls: "bad", s: "timeouts"}}},
    {path: ["busy", "db"], chip: "pool = 200?", code: "size", hl: [0, 1, 2, 3, 4, 5], k: "Sizing",
     t: "A bigger pool usually makes it worse", b: "The database can only run a few queries per core at once. Hundreds of connections just queue inside it, with more context switching. Size the pool to the database, and remember every app instance has its own pool.",
     key: "Small pool, short transactions, fast queries.", set: {db: {cls: "bad", s: "overloaded"}}},
    {path: ["threads", "busy"], chip: "no HTTP in tx", code: "hold", hl: [0, 1, 2, 4, 5], k: "Hold briefly",
     t: "Hold connections only while using them", b: "Move remote calls and slow processing outside the transaction. The same 10 connections then serve far more requests.",
     set: {busy: {cls: "good", s: "short holds"}, wait: {cls: "", s: "empty"}, db: {cls: "", s: "4 cores"}}}
  ]
});

lesson({
  id: "db-migrations", title: "Database migrations with Flyway or Liquibase",
  intro: "Every environment's schema should be built by the same versioned scripts. Watch Flyway bring a fresh database and an existing one to the same version.",
  w: 1220, h: 450,
  nodes: {
    repo: {x: 140, y: 220, w: 220, t: "db/migration", s: "V1 … V4 scripts"},
    fly: {x: 470, y: 220, w: 200, t: "Flyway", s: "runs at startup"},
    hist: {x: 820, y: 100, w: 250, t: "flyway_schema_history", s: "applied versions"},
    dev: {x: 820, y: 240, w: 220, t: "Fresh dev DB", s: "version: none"},
    prod: {x: 820, y: 380, w: 220, t: "Production DB", s: "version 3"}
  },
  edges: [["repo","fly"],["fly","hist"],["fly","dev"],["fly","prod"]],
  code: {
    files: {f: "src/main/resources/db/migration", l: "text", c: `V1__create_jobs.sql
V2__create_tasks.sql
V3__add_jobs_closed_at.sql
V4__index_jobs_workshop_status.sql
R__refresh_reporting_views.sql      (repeatable: reruns when changed)`},
    v4: {f: "V4__index_jobs_workshop_status.sql", l: "sql", c: `-- flyway:executeInTransaction=false
CREATE INDEX CONCURRENTLY IF NOT EXISTS jobs_ws_status
    ON jobs (workshop_id, status);`},
    hist: {f: "flyway_schema_history", l: "text", c: ` version | description          | checksum   | success
 1       | create jobs          | 1834590213 | t
 2       | create tasks         | -32114709  | t
 3       | add jobs closed at   | 902347123  | t`},
    run: {f: "On startup", l: "text", c: `1. Read history table: production is at version 3
2. Find pending scripts: V4
3. Run V4, record it with its checksum
Fresh database: run V1, V2, V3, V4 in order`},
    rules: {f: "Rules", l: "text", c: `Never edit a script after it has run anywhere: checksum mismatch -> startup fails
Fix mistakes with a NEW migration (V5)
Migrations are code: review them, test them against a prod-like copy
Spring Boot runs Flyway automatically when flyway-core is on the classpath`},
    lb: {f: "Liquibase, for comparison", l: "yaml", c: `databaseChangeLog:
  - changeSet:
      id: 4
      author: varun
      changes:
        - createIndex: { tableName: jobs, indexName: jobs_ws_status,
                         columns: [ {name: workshop_id}, {name: status} ] }
# Database-independent changesets, rollback blocks, more features; Flyway is plain SQL`}
  },
  steps: [
    {path: ["repo"], chip: "V1…V4", code: "files", hl: [0, 1, 2, 3, 4], k: "Scripts",
     t: "Schema changes live in versioned scripts", b: "Every change to the schema is a numbered SQL file in the repository, reviewed and released with the code that needs it. No one changes production by hand.",
     set: {dev: {cls: "dim"}, prod: {cls: "dim"}}},
    {path: ["repo", "fly", "hist"], chip: "read history", code: "hist", hl: [0, 1, 2, 3], k: "History",
     t: "A history table records what has run", b: "Flyway keeps a table listing each applied version and a checksum of its file. That's how it knows each database's current version.",
     set: {hist: {cls: "good"}}},
    {path: ["fly", "prod"], chip: "run V4", code: "run", hl: [0, 1, 2], k: "Upgrade",
     t: "Existing databases get only what's missing", b: "Production is at version 3, so at startup Flyway runs just V4 and records it. Index builds use CONCURRENTLY outside a transaction to avoid locking the table.",
     set: {prod: {cls: "good", s: "version 4"}}},
    {path: ["fly", "dev"], chip: "V1→V4", code: "run", hl: [3], k: "Fresh",
     t: "Fresh databases are built from scratch", b: "A new developer database or a Testcontainers instance runs every script in order and ends at exactly the same schema as production.",
     key: "Every environment built by the same scripts = no schema drift.", set: {dev: {cls: "good", s: "version 4"}}},
    {path: ["repo", "fly"], chip: "edited V3?", code: "rules", hl: [0, 1, 2, 3], k: "Rules",
     t: "Never edit an applied migration", b: "Changing V3 after it ran changes its checksum, and Flyway refuses to start, deliberately. Fix mistakes with a new migration.",
     set: {fly: {cls: "bad", s: "checksum mismatch"}}},
    {path: ["repo", "fly"], chip: "Liquibase", code: "lb", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Alternatives",
     t: "Liquibase does the same job differently", b: "Liquibase describes changes in XML, YAML or SQL changesets and supports rollbacks and multiple database types. Flyway's plain SQL is simpler; both solve schema versioning.",
     set: {fly: {cls: "", s: "runs at startup"}}}
  ]
});
