// Module 16, DSA for interviews.

// Helper: a row of array cells named p0, p1, ...
function dsaCells(vals, y, opts) {
  opts = opts || {};
  var n = vals.length, gap = opts.gap || 117, w = opts.w || 100, h = opts.h || 80;
  var x0 = opts.x0 != null ? opts.x0 : 600 - (n - 1) * gap / 2;
  var p = opts.p || "c", out = {};
  vals.forEach(function (v, i) {
    out[p + i] = {x: x0 + i * gap, y: y, w: w, h: h, t: String(v), s: opts.sub ? opts.sub(i) : "i = " + i};
  });
  return out;
}

lesson({
  id: "dsa-twopointers", title: "Two pointers",
  intro: "Find two numbers in a sorted array that add up to 10. Instead of checking every pair, move two pointers inward: one pass, no extra memory.",
  w: 1200, h: 400, chipLift: 56,
  notes: [{x: 600, y: 360, t: "L starts at the left end, R at the right end; target = 10"}],
  nodes: Object.assign(dsaCells([1, 3, 4, 6, 8, 11], 220), {sum: {x: 140, y: 70, w: 200, h: 56, t: "L + R", s: "compare to 10"}}),
  edges: [],
  code: {
    tp: {f: "TwoSumSorted.java", l: "java", c: `int[] pairWithSum(int[] a, int target) {
    int l = 0, r = a.length - 1;
    while (l < r) {
        int sum = a[l] + a[r];
        if (sum == target) return new int[]{l, r};
        if (sum < target) l++;      // need bigger: move left pointer right
        else r--;                   // need smaller: move right pointer left
    }
    return null;
}`},
    brute: {f: "Brute force", l: "text", c: `Check every pair: n(n-1)/2 pairs -> O(n^2)
Two pointers on sorted input: each step discards one element -> O(n), O(1) space`},
    family: {f: "The family", l: "text", c: `Opposite ends: pair sum, container with most water, 3Sum (fix one + two pointers)
Same direction (slow/fast): remove duplicates in place, partition arrays,
  linked-list cycle detection (Floyd), middle of a list`}
  },
  steps: [
    {path: ["c0", "c5"], chip: "1 + 11 = 12", code: "tp", hl: [1, 2, 3], k: "Start",
     t: "Pointers at both ends", b: "L points at 1, R at 11. Their sum is 12, too big.",
     set: {c0: {s: "L"}, c5: {s: "R"}, sum: {s: "12 > 10"}}},
    {path: ["c5", "c4"], chip: "12 > 10 → R--", code: "tp", hl: [6], k: "Too big",
     t: "Too big: move R left", b: "The array is sorted, so pairing 11 with anything to the right of 1 is even bigger. 11 can't be part of the answer: drop it.",
     key: "Each comparison safely eliminates one element.", set: {c5: {cls: "dim", s: "i = 5"}, c4: {s: "R"}, sum: {s: "1 + 8 = 9"}}},
    {path: ["c0", "c1"], chip: "9 < 10 → L++", code: "tp", hl: [5], k: "Too small",
     t: "Too small: move L right", b: "1 + 8 = 9 is too small, and 1 paired with anything smaller than 8 is smaller still. 1 can't be in the answer.",
     set: {c0: {cls: "dim", s: "i = 0"}, c1: {s: "L"}, sum: {s: "3 + 8 = 11"}}},
    {path: ["c4", "c3"], chip: "11 > 10 → R--", code: "tp", hl: [6], k: "Too big",
     t: "Too big again", b: "3 + 8 = 11: move R left to 6.",
     set: {c4: {cls: "dim", s: "i = 4"}, c3: {s: "R"}, sum: {s: "3 + 6 = 9"}}},
    {path: ["c1", "c2"], chip: "9 < 10 → L++", code: "tp", hl: [5], k: "Too small",
     t: "Too small again", b: "3 + 6 = 9: move L right to 4.",
     set: {c1: {cls: "dim", s: "i = 1"}, c2: {s: "L"}, sum: {s: "4 + 6 = 10"}}},
    {path: ["c2", "c3"], chip: "4 + 6 = 10 ✓", code: "brute", hl: [0, 1], k: "Found",
     t: "Found in one pass", b: "4 + 6 = 10. Five comparisons instead of up to fifteen pairs, with no extra memory.",
     set: {c2: {cls: "good"}, c3: {cls: "good"}, sum: {cls: "good", s: "found"}}},
    {path: ["sum"], chip: "variants", code: "family", hl: [0, 1, 2, 3], k: "Pattern",
     t: "Recognise the pattern", b: "Sorted input plus a pair or partition condition suggests opposite-end pointers. Slow and fast pointers solve in-place array edits and linked-list cycles.",
     key: "Sorted + pairs → two pointers."}
  ]
});

lesson({
  id: "dsa-window", title: "Sliding window",
  intro: "Find the shortest stretch of consecutive days whose total parts issued reaches at least 7. Grow the window on the right, shrink it from the left, never restart.",
  w: 1200, h: 400, chipLift: 56,
  notes: [{x: 600, y: 360, t: "target: sum ≥ 7. The window is the highlighted range between L and R"}],
  nodes: Object.assign(dsaCells([2, 3, 1, 2, 4, 3], 220), {best: {x: 140, y: 70, w: 220, h: 56, t: "best length", s: "∞"}}),
  edges: [],
  code: {
    sw: {f: "MinWindow.java", l: "java", c: `int minLen(int[] a, int target) {
    int l = 0, sum = 0, best = Integer.MAX_VALUE;
    for (int r = 0; r < a.length; r++) {
        sum += a[r];                         // grow: include a[r]
        while (sum >= target) {              // valid: try to shrink
            best = Math.min(best, r - l + 1);
            sum -= a[l++];
        }
    }
    return best == Integer.MAX_VALUE ? 0 : best;
}`},
    cx: {f: "Why it's O(n)", l: "text", c: `Each element enters the window once (r moves) and leaves at most once
(l moves). Total pointer moves <= 2n -> O(n), despite the nested while.
Brute force over all subarrays: O(n^2).`},
    family: {f: "Window problems", l: "text", c: `Longest substring without repeating characters (window + set/map)
Max sum of k consecutive elements (fixed-size window)
Smallest window containing all required characters
Requirement: shrinking/growing must change the condition monotonically
(works with non-negative numbers; negatives break it -> prefix sums)`}
  },
  steps: [
    {path: ["c0", "c3"], chip: "2+3+1+2 = 8", code: "sw", hl: [2, 3], k: "Grow",
     t: "Grow until the window is valid", b: "Add elements on the right: 2, 5, 6, then 8. At 8 the sum reaches the target with length 4.",
     set: {c0: {s: "L"}, c3: {s: "R"}, c1: {cls: "good"}, c2: {cls: "good"}, best: {s: "4"}}},
    {path: ["c0", "c1"], chip: "drop 2 → 6", code: "sw", hl: [4, 5, 6], k: "Shrink",
     t: "Shrink while still valid", b: "Remove 2 from the left: the sum drops to 6, below 7. Stop shrinking.",
     key: "Grow to become valid, shrink to find the shortest.", set: {c0: {cls: "dim", s: "i = 0"}, c1: {cls: "good", s: "L"}, c3: {cls: "good", s: "R"}}},
    {path: ["c3", "c4"], chip: "+4 → 10", code: "sw", hl: [3], k: "Grow",
     t: "Grow again", b: "Add 4: the window 3, 1, 2, 4 sums to 10, valid with length 4. No improvement yet.",
     set: {c4: {cls: "good", s: "R"}, c3: {s: "i = 3"}}},
    {path: ["c1", "c2"], chip: "drop 3 → 7", code: "sw", hl: [5, 6], k: "Shrink",
     t: "Shrink: length 3 still valid", b: "Drop 3: 1 + 2 + 4 = 7, still valid, so the best becomes 3. Drop 1: 6, invalid. Stop.",
     set: {c1: {cls: "dim", s: "i = 1"}, c2: {cls: "dim", s: "i = 2"}, c3: {s: "L"}, best: {s: "3"}}},
    {path: ["c4", "c5"], chip: "+3 → 9", code: "sw", hl: [3, 5, 6], k: "Grow + shrink",
     t: "Grow, then shrink to length 2", b: "Add 3: 2 + 4 + 3 = 9. Drop 2: 4 + 3 = 7, valid, length 2. Drop 4: 3, invalid.",
     set: {c3: {cls: "dim", s: "i = 3"}, c4: {cls: "good", s: "L"}, c5: {cls: "good", s: "R"}, best: {cls: "good", s: "2"}}},
    {path: ["best"], chip: "O(n)", code: "cx", hl: [0, 1, 2], k: "Complexity",
     t: "Linear time despite the inner loop", b: "Each element is added once and removed at most once, so total work is proportional to n.",
     key: "Amortised: count total pointer moves, not loop nesting."},
    {path: ["c0", "c5"], chip: "when it applies", code: "family", hl: [0, 1, 2, 3, 4], k: "Pattern",
     t: "Contiguous ranges with a monotonic condition", b: "Substrings, subarrays and streams with a condition that grows or shrinks predictably. With negative numbers, use prefix sums instead.",
     set: {c0: {cls: ""}, c1: {cls: ""}, c2: {cls: ""}, c3: {cls: ""}, c4: {cls: ""}, c5: {cls: ""}}}
  ]
});

lesson({
  id: "dsa-prefix", title: "Hashing and prefix sums",
  intro: "Count subarrays that sum to exactly 3 in [1, 2, 3]. Running totals plus a hash map of totals seen so far answer it in one pass, even with negative numbers.",
  w: 1200, h: 420, chipLift: 56,
  nodes: Object.assign(dsaCells([1, 2, 3], 160, {gap: 160}), {
    map: {x: 300, y: 340, w: 340, h: 64, t: "seen prefix sums", s: "{0: 1}"},
    count: {x: 880, y: 340, w: 240, h: 64, t: "count", s: "0"}
  }),
  edges: [],
  code: {
    idea: {f: "The idea", l: "text", c: `prefix[i] = sum of a[0..i]
sum(a[j+1..i]) = prefix[i] - prefix[j]
A subarray ending at i sums to k  <=>  some earlier prefix == prefix[i] - k
So keep a map: prefix value -> how many times seen.`},
    code: {f: "SubarraySumK.java", l: "java", c: `int count(int[] a, int k) {
    Map<Integer, Integer> seen = new HashMap<>(Map.of(0, 1));  // empty prefix
    int sum = 0, count = 0;
    for (int x : a) {
        sum += x;
        count += seen.getOrDefault(sum - k, 0);   // earlier prefixes that complete k
        seen.merge(sum, 1, Integer::sum);
    }
    return count;
}`},
    hash: {f: "Hashing patterns", l: "text", c: `Two Sum (unsorted): map value -> index, look up target - x
Group anagrams: map sorted-letters -> list
First unique / duplicates: counts in a map or set
Prefix sums + map: subarray sum = k, equal 0s and 1s, divisible by k
2D prefix sums: rectangle sums in O(1) after O(n·m) setup`}
  },
  steps: [
    {path: ["map"], chip: "{0: 1}", code: "idea", hl: [0, 1, 2, 3], k: "Idea",
     t: "Subarray sums are differences of prefix sums", b: "The sum of a range equals the running total at its end minus the running total before its start. Start the map with 0 seen once, for ranges that begin at index 0.",
     set: {map: {cls: "good"}}},
    {path: ["map", "c0"], chip: "sum 1, need -2", code: "code", hl: [4, 5, 6], k: "i = 0",
     t: "Index 0: running sum 1", b: "We need an earlier prefix of 1 − 3 = −2. None. Record prefix 1.",
     set: {c0: {s: "prefix 1"}, map: {s: "{0: 1, 1: 1}"}}},
    {path: ["c0", "c1"], chip: "sum 3, need 0 ✓", code: "code", hl: [5], k: "i = 1",
     t: "Index 1: running sum 3", b: "We need an earlier prefix of 3 − 3 = 0: seen once. That's the subarray [1, 2]. Count becomes 1.",
     key: "Look up \"current − k\" in the map of earlier prefixes.", set: {c1: {s: "prefix 3"}, c0: {cls: "good"}, map: {s: "{0:1, 1:1, 3:1}"}, count: {cls: "good", s: "1"}}},
    {path: ["c1", "c2"], chip: "sum 6, need 3 ✓", code: "code", hl: [5, 6], k: "i = 2",
     t: "Index 2: running sum 6", b: "We need an earlier prefix of 6 − 3 = 3: seen once. That's the subarray [3]. Count becomes 2.",
     set: {c0: {cls: ""}, c1: {cls: ""}, c2: {cls: "good", s: "prefix 6"}, map: {s: "{0:1, 1:1, 3:1, 6:1}"}, count: {s: "2"}}},
    {path: ["count"], chip: "O(n) time", code: "hash", hl: [0, 1, 2, 3, 4], k: "Patterns",
     t: "Hash maps turn searches into lookups", b: "One pass, O(n) time and space, and unlike sliding windows it works with negative numbers. The same trade of memory for speed appears in Two Sum, anagrams and duplicate detection."}
  ]
});

lesson({
  id: "dsa-monostack", title: "Monotonic stacks",
  intro: "For each day's stock reading, find the next day with a higher reading. A stack that stays in decreasing order answers every query in one pass.",
  w: 1200, h: 430, chipLift: 56,
  nodes: Object.assign(dsaCells([2, 1, 2, 4, 3], 150, {gap: 150}), {
    stack: {x: 300, y: 340, w: 300, h: 64, t: "stack (indexes)", s: "[ ]"},
    ans: {x: 880, y: 340, w: 320, h: 64, t: "next greater", s: "[?, ?, ?, ?, ?]"}
  }),
  edges: [],
  code: {
    code: {f: "NextGreater.java", l: "java", c: `int[] nextGreater(int[] a) {
    int[] ans = new int[a.length];
    Arrays.fill(ans, -1);
    Deque<Integer> stack = new ArrayDeque<>();     // indexes, values decreasing
    for (int i = 0; i < a.length; i++) {
        while (!stack.isEmpty() && a[stack.peek()] < a[i])
            ans[stack.pop()] = a[i];                // a[i] is their next greater
        stack.push(i);
    }
    return ans;                                     // leftovers have none: -1
}`},
    uses: {f: "Where it appears", l: "text", c: `Next greater / smaller element, daily temperatures
Stock span, largest rectangle in a histogram, trapping rain water
Remove k digits to make the smallest number
Each index is pushed and popped at most once: O(n)`}
  },
  steps: [
    {path: ["c0", "stack"], chip: "push 0", code: "code", hl: [4, 7], k: "i = 0",
     t: "Push indexes that still await an answer", b: "Index 0 (value 2) has no answer yet, so it goes on the stack.",
     set: {stack: {s: "[0]"}}},
    {path: ["c1", "stack"], chip: "1 < 2: push 1", code: "code", hl: [5, 7], k: "i = 1",
     t: "Smaller values just stack up", b: "1 isn't greater than 2, so it answers nothing. Push index 1. The stack's values stay in decreasing order.",
     set: {stack: {s: "[0, 1]"}}},
    {path: ["c2", "c1"], chip: "2 > 1: pop 1", code: "code", hl: [5, 6], k: "i = 2",
     t: "A bigger value answers the smaller ones below it", b: "2 is greater than the value at index 1, so 2 is index 1's next greater. Pop it. The value at index 0 is also 2, not smaller, so stop and push index 2.",
     key: "When a bigger value arrives, it resolves everything smaller on the stack.", set: {c1: {cls: "good", s: "→ 2"}, stack: {s: "[0, 2]"}, ans: {s: "[?, 2, ?, ?, ?]"}}},
    {path: ["c3", "c2", "c0"], chip: "4: pop 2, pop 0", code: "code", hl: [5, 6, 7], k: "i = 3",
     t: "One value can resolve several", b: "4 is greater than both remaining entries, so it answers index 2 and index 0. Push index 3.",
     set: {c2: {cls: "good", s: "→ 4"}, c0: {cls: "good", s: "→ 4"}, stack: {s: "[3]"}, ans: {s: "[4, 2, 4, ?, ?]"}}},
    {path: ["c4", "stack"], chip: "3 < 4: push", code: "code", hl: [7, 9], k: "i = 4",
     t: "Leftovers have no greater element", b: "3 is pushed. The loop ends; indexes 3 and 4 remain with no answer: −1.",
     set: {c3: {cls: "dim", s: "→ −1"}, c4: {cls: "dim", s: "→ −1"}, stack: {s: "[3, 4]"}, ans: {cls: "good", s: "[4, 2, 4, −1, −1]"}}},
    {path: ["ans"], chip: "O(n)", code: "uses", hl: [0, 1, 2, 3], k: "Pattern",
     t: "Linear time for \"next greater\" style questions", b: "Each index is pushed once and popped at most once. The same idea solves histograms, rain water and stock spans."}
  ]
});

lesson({
  id: "dsa-heaps", title: "Heaps: top-k and running median",
  intro: "Keep the 3 largest values from a stream using a min-heap of size 3. The heap's smallest element is the bar a new value must beat.",
  w: 1200, h: 430, chipLift: 56,
  nodes: Object.assign(dsaCells([5, 1, 9, 3, 7, 4, 8], 130, {gap: 140, w: 96}), {
    heap: {x: 360, y: 320, w: 380, h: 70, t: "min-heap (size 3)", s: "{ }"},
    top: {x: 900, y: 320, w: 260, h: 70, t: "heap.peek()", s: "the bar to beat"}
  }),
  edges: [],
  code: {
    code: {f: "TopK.java", l: "java", c: `List<Integer> topK(int[] a, int k) {
    PriorityQueue<Integer> heap = new PriorityQueue<>();   // min-heap
    for (int x : a) {
        if (heap.size() < k) heap.offer(x);
        else if (x > heap.peek()) { heap.poll(); heap.offer(x); }
    }
    return new ArrayList<>(heap);        // O(n log k) time, O(k) space
}`},
    median: {f: "Running median with two heaps", l: "java", c: `PriorityQueue<Integer> low = new PriorityQueue<>(Comparator.reverseOrder()); // max-heap
PriorityQueue<Integer> high = new PriorityQueue<>();                         // min-heap
void add(int x) {
    low.offer(x); high.offer(low.poll());          // route through both
    if (high.size() > low.size()) low.offer(high.poll());   // keep low >= high
}
double median() { return low.size() > high.size() ? low.peek() : (low.peek() + high.peek()) / 2.0; }`},
    when: {f: "Heap patterns", l: "text", c: `Top-k / k-th largest: min-heap of size k
Merge k sorted lists: heap of the current heads
Scheduling: always take the earliest deadline / smallest cost
Dijkstra: priority queue of distances
Heap ops: offer/poll O(log n), peek O(1)`}
  },
  steps: [
    {path: ["c0", "c1", "c2", "heap"], chip: "fill to 3", code: "code", hl: [3], k: "Fill",
     t: "Fill the heap with the first k values", b: "5, 1 and 9 go in. In a min-heap the smallest, 1, sits on top.",
     set: {c0: {cls: "good"}, c1: {cls: "good"}, c2: {cls: "good"}, heap: {s: "{1, 5, 9}"}, top: {s: "1"}}},
    {path: ["c3", "top", "heap"], chip: "3 > 1: replace", code: "code", hl: [4], k: "Beat the bar",
     t: "A bigger value replaces the smallest", b: "3 beats the bar of 1, so 1 is removed and 3 added. The heap always holds the best 3 seen so far.",
     key: "Min-heap of size k: its top is the k-th largest so far.", set: {c1: {cls: "dim"}, c3: {cls: "good"}, heap: {s: "{3, 5, 9}"}, top: {s: "3"}}},
    {path: ["c4", "top", "heap"], chip: "7 > 3", code: "code", hl: [4], k: "Replace",
     t: "7 replaces 3", b: "The bar rises to 5.",
     set: {c3: {cls: "dim"}, c4: {cls: "good"}, heap: {s: "{5, 7, 9}"}, top: {s: "5"}}},
    {path: ["c5", "top"], chip: "4 < 5: skip", code: "code", hl: [4], k: "Skip",
     t: "Values below the bar are ignored", b: "4 can't be in the top 3, so it never enters the heap. One comparison, O(1).",
     set: {c5: {cls: "dim"}}},
    {path: ["c6", "top", "heap"], chip: "8 > 5", code: "code", hl: [4, 6], k: "Result",
     t: "Done: the heap holds the top 3", b: "8 replaces 5. The answer is {7, 8, 9}, in O(n log k) time and O(k) memory, which works on endless streams.",
     set: {c0: {cls: "dim"}, c6: {cls: "good"}, heap: {cls: "good", s: "{7, 8, 9}"}, top: {s: "7"}}},
    {path: ["heap", "top"], chip: "two heaps", code: "median", hl: [0, 1, 2, 3, 4, 5, 6], k: "Median",
     t: "Two heaps give a running median", b: "A max-heap holds the lower half and a min-heap the upper half, kept balanced. The median is at their tops, available after every insert.",
     set: {heap: {s: "low half (max-heap)"}, top: {s: "high half (min-heap)"}}},
    {path: ["heap"], chip: "patterns", code: "when", hl: [0, 1, 2, 3, 4], k: "Pattern",
     t: "Reach for a heap when you repeatedly need the best item", b: "Top-k, merging sorted lists, scheduling and shortest paths all repeatedly take the smallest or largest item."}
  ]
});

lesson({
  id: "dsa-trees", title: "Trees: traversals, BST, lowest common ancestor",
  intro: "A binary search tree of part numbers. Walk it in order, search it, and find the lowest common ancestor of two nodes using the BST property.",
  w: 1200, h: 460,
  nodes: {
    n8: {x: 600, y: 70, w: 90, h: 64, t: "8", s: "root"},
    n3: {x: 380, y: 180, w: 90, h: 64, t: "3", s: ""},
    n10: {x: 820, y: 180, w: 90, h: 64, t: "10", s: ""},
    n1: {x: 260, y: 290, w: 90, h: 64, t: "1", s: ""},
    n6: {x: 500, y: 290, w: 90, h: 64, t: "6", s: ""},
    n14: {x: 940, y: 290, w: 90, h: 64, t: "14", s: ""},
    n4: {x: 420, y: 400, w: 90, h: 64, t: "4", s: ""},
    n7: {x: 580, y: 400, w: 90, h: 64, t: "7", s: ""}
  },
  edges: [["n8","n3"],["n8","n10"],["n3","n1"],["n3","n6"],["n10","n14"],["n6","n4"],["n6","n7"]],
  code: {
    bst: {f: "BST property", l: "text", c: `For every node: everything in the left subtree is smaller,
everything in the right subtree is larger.
Search, insert, delete: O(height) -> O(log n) if balanced, O(n) if not.`},
    inorder: {f: "Traversals", l: "java", c: `void inorder(Node n, List<Integer> out) {   // left, node, right
    if (n == null) return;
    inorder(n.left, out); out.add(n.val); inorder(n.right, out);
}
// in-order on a BST: 1 3 4 6 7 8 10 14 (sorted!)
// pre-order (node, left, right): copy/serialise a tree
// post-order (left, right, node): delete / compute heights
// level-order: BFS with a queue`},
    search: {f: "Search for 7", l: "text", c: `7 < 8 -> go left to 3
7 > 3 -> go right to 6
7 > 6 -> go right to 7: found (3 comparisons)`},
    lca: {f: "LCA in a BST", l: "java", c: `Node lca(Node n, int p, int q) {
    while (n != null) {
        if (p < n.val && q < n.val) n = n.left;        // both left
        else if (p > n.val && q > n.val) n = n.right;  // both right
        else return n;                                 // they split here
    }
    return null;
}
// lca(4, 7): 8 (both left) -> 3 (both right) -> 6 (split) = 6`},
    general: {f: "LCA in any binary tree", l: "java", c: `Node lca(Node n, Node p, Node q) {
    if (n == null || n == p || n == q) return n;
    Node l = lca(n.left, p, q), r = lca(n.right, p, q);
    return l != null && r != null ? n : (l != null ? l : r);
}   // O(n): found in both subtrees -> this node is the LCA`}
  },
  steps: [
    {path: ["n8", "n3", "n1"], chip: "left < node < right", code: "bst", hl: [0, 1, 2], k: "BST",
     t: "The BST property orders the tree", b: "Everything left of a node is smaller and everything right is larger, at every level. That turns search into a path from the root.",
     set: {n8: {cls: "good"}}},
    {path: ["n1", "n3", "n4", "n6", "n7", "n8", "n10", "n14"], chip: "1 3 4 6 7 8 10 14", code: "inorder", hl: [0, 1, 2, 4], k: "In-order",
     t: "In-order traversal visits a BST in sorted order", b: "Left subtree, node, right subtree, recursively. On a BST that produces the values sorted, a fact behind many interview answers.",
     key: "In-order of a BST = sorted order."},
    {path: ["n8", "n3", "n6", "n7"], chip: "find 7", code: "search", hl: [0, 1, 2], k: "Search",
     t: "Search follows one path", b: "Compare and go left or right: 8, 3, 6, 7. Three comparisons; a balanced tree with a million nodes needs about twenty.",
     set: {n7: {cls: "good", s: "found"}}},
    {path: ["n8", "n3", "n6"], chip: "LCA(4, 7)", code: "lca", hl: [0, 1, 2, 3, 4, 5, 6, 7, 8], k: "LCA",
     t: "LCA in a BST: walk until the targets split", b: "Both 4 and 7 are smaller than 8: go left. Both larger than 3: go right. At 6, one is smaller and one larger: 6 is their lowest common ancestor.",
     set: {n7: {cls: ""}, n4: {cls: "good"}, n6: {cls: "good", s: "LCA"}, n8: {cls: ""}}},
    {path: ["n6", "n4", "n6", "n7"], chip: "any tree: recursion", code: "general", hl: [0, 1, 2, 3, 4], k: "General",
     t: "Without ordering, search both sides", b: "In a general binary tree, recurse left and right. The node where both targets are found in different subtrees is the LCA. O(n) instead of O(height).",
     key: "Use the BST property when you have it; recursion on both subtrees when you don't."}
  ]
});

lesson({
  id: "dsa-graphs", title: "Graphs: BFS, DFS, topological sort, union-find",
  intro: "A coach overhaul has steps that depend on each other. Topological sort finds a valid order; BFS, DFS and union-find answer the other common graph questions.",
  w: 1200, h: 450,
  nodes: {
    a: {x: 150, y: 220, w: 170, h: 64, t: "A: inspect", s: "in-degree 0"},
    b: {x: 420, y: 110, w: 190, h: 64, t: "B: order parts", s: "in-degree 1"},
    c: {x: 420, y: 330, w: 190, h: 64, t: "C: strip bogie", s: "in-degree 1"},
    d: {x: 720, y: 220, w: 170, h: 64, t: "D: fit parts", s: "in-degree 2"},
    e: {x: 1000, y: 220, w: 170, h: 64, t: "E: test run", s: "in-degree 1"}
  },
  edges: [["a","b"],["a","c"],["b","d"],["c","d"],["d","e"]],
  code: {
    kahn: {f: "Topological sort (Kahn's algorithm)", l: "java", c: `List<String> order(Map<String, List<String>> g, Map<String, Integer> indeg) {
    Deque<String> q = new ArrayDeque<>();
    indeg.forEach((v, d) -> { if (d == 0) q.add(v); });
    List<String> out = new ArrayList<>();
    while (!q.isEmpty()) {
        String v = q.poll(); out.add(v);
        for (String w : g.getOrDefault(v, List.of()))
            if (indeg.merge(w, -1, Integer::sum) == 0) q.add(w);
    }
    if (out.size() != indeg.size()) throw new IllegalStateException("cycle!");
    return out;
}`},
    bfs: {f: "BFS and DFS", l: "text", c: `BFS (queue): explores level by level
  -> shortest path in UNWEIGHTED graphs, minimum steps, grid flood fill
DFS (recursion/stack): goes deep first
  -> connected components, cycle detection, path existence, backtracking
Both O(V + E) with a visited set.`},
    uf: {f: "Union-find", l: "java", c: `int find(int x) { return parent[x] == x ? x : (parent[x] = find(parent[x])); } // path compression
void union(int a, int b) {
    int ra = find(a), rb = find(b);
    if (ra == rb) return;
    if (rank[ra] < rank[rb]) { int t = ra; ra = rb; rb = t; }
    parent[rb] = ra; if (rank[ra] == rank[rb]) rank[ra]++;
}
// Nearly O(1) per op: connected components as edges arrive, Kruskal's MST`},
    pick: {f: "Which one?", l: "text", c: `Order with dependencies           -> topological sort
Fewest hops / steps                -> BFS
Explore everything / detect cycles -> DFS
"Are these connected?" with merges -> union-find
Weighted shortest path             -> Dijkstra (later lesson)`}
  },
  steps: [
    {path: ["a", "b", "d", "e"], chip: "dependencies", code: "kahn", hl: [0], k: "Model",
     t: "Model tasks as a directed graph", b: "An arrow means \"must happen before\". In-degree counts how many prerequisites each step has.",
     set: {}},
    {path: ["a"], chip: "in-degree 0 → queue", code: "kahn", hl: [1, 2], k: "Start",
     t: "Start with steps that have no prerequisites", b: "Only inspection has nothing before it, so it goes into the queue first.",
     set: {a: {cls: "good", s: "output #1"}}},
    {path: ["a", "b", "a", "c"], chip: "remove A's edges", code: "kahn", hl: [5, 6, 7], k: "Release",
     t: "Finishing a step releases its dependants", b: "Taking A out reduces the in-degree of B and C to zero, so both are ready.",
     set: {b: {cls: "good", s: "output #2"}, c: {cls: "good", s: "output #3"}}},
    {path: ["b", "d", "c", "d", "e"], chip: "A B C D E", code: "kahn", hl: [5, 6, 7, 9], k: "Order",
     t: "D waits for both, then E", b: "D's in-degree hits zero only after both B and C. Then E. If some nodes never reach zero, there's a cycle and no valid order.",
     key: "Topological sort: repeatedly take what has no remaining prerequisites.", set: {d: {cls: "good", s: "output #4"}, e: {cls: "good", s: "output #5"}}},
    {path: ["a", "b", "c", "d"], chip: "BFS vs DFS", code: "bfs", hl: [0, 1, 2, 3, 4, 5], k: "BFS / DFS",
     t: "BFS for fewest steps, DFS for exploring", b: "BFS explores level by level and finds shortest paths in unweighted graphs. DFS goes deep and suits components, cycles and backtracking. Both are O(V + E)."},
    {path: ["a", "c"], chip: "union / find", code: "uf", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Union-find",
     t: "Union-find answers connectivity as edges arrive", b: "With path compression and union by rank, merging groups and asking whether two items are connected are almost constant time."},
    {path: ["e"], chip: "which algorithm?", code: "pick", hl: [0, 1, 2, 3, 4], k: "Choose",
     t: "Pick by the question asked", b: "Dependencies, fewest hops, full exploration, dynamic connectivity and weighted paths each have their standard tool."}
  ]
});

lesson({
  id: "dsa-backtrack", title: "Recursion and backtracking",
  intro: "Generate every order in which three technicians can be assigned. Backtracking builds a choice, explores it fully, then undoes it and tries the next.",
  w: 1200, h: 450,
  nodes: {
    root: {x: 600, y: 60, w: 140, h: 60, t: "[ ]", s: "start"},
    p1: {x: 300, y: 170, w: 140, h: 60, t: "[1]", s: ""},
    p2: {x: 600, y: 170, w: 140, h: 60, t: "[2]", s: ""},
    p3: {x: 900, y: 170, w: 140, h: 60, t: "[3]", s: ""},
    p12: {x: 200, y: 280, w: 140, h: 60, t: "[1, 2]", s: ""},
    p13: {x: 400, y: 280, w: 140, h: 60, t: "[1, 3]", s: ""},
    p123: {x: 200, y: 390, w: 150, h: 60, t: "[1, 2, 3]", s: "✓ output"},
    p132: {x: 400, y: 390, w: 150, h: 60, t: "[1, 3, 2]", s: "✓ output"}
  },
  edges: [["root","p1"],["root","p2"],["root","p3"],["p1","p12"],["p1","p13"],["p12","p123"],["p13","p132"]],
  code: {
    code: {f: "Permutations.java", l: "java", c: `void permute(int[] items, List<Integer> path, boolean[] used, List<List<Integer>> out) {
    if (path.size() == items.length) { out.add(new ArrayList<>(path)); return; }  // complete
    for (int i = 0; i < items.length; i++) {
        if (used[i]) continue;
        used[i] = true;  path.add(items[i]);          // choose
        permute(items, path, used, out);              // explore
        path.remove(path.size() - 1);  used[i] = false;   // un-choose (backtrack)
    }
}`},
    template: {f: "The template", l: "text", c: `backtrack(state):
    if state is a complete solution: record it; return
    for each choice available in this state:
        if choice is invalid: skip (prune)
        make the choice
        backtrack(new state)
        undo the choice`},
    prune: {f: "Pruning", l: "text", c: `Stop exploring a branch as soon as it can't lead to a solution:
N-Queens: a queen attacked -> skip the column
Combination sum: running total > target -> stop (sorted input)
Pruning is what makes exponential searches practical.`},
    cx: {f: "Complexity", l: "text", c: `Permutations of n: n! leaves; subsets: 2^n; each copied in O(n)
Exponential by nature: fine for n ≈ 10-20, not more.
If subproblems repeat, it's a dynamic programming problem instead.`}
  },
  steps: [
    {path: ["root", "p1"], chip: "choose 1", code: "code", hl: [2, 3, 4], k: "Choose",
     t: "Make a choice", b: "Start with an empty assignment and choose technician 1 first. Mark it used.",
     set: {root: {cls: "good"}, p1: {cls: "good"}, p2: {cls: "dim"}, p3: {cls: "dim"}, p13: {cls: "dim"}, p132: {cls: "dim"}}},
    {path: ["p1", "p12", "p123"], chip: "go deeper", code: "code", hl: [1, 5], k: "Explore",
     t: "Recurse until the choice is complete", b: "Choose 2, then 3. All three are placed, so [1, 2, 3] is recorded as a solution.",
     set: {p12: {cls: "good"}, p123: {cls: "good"}}},
    {path: ["p123", "p12", "p1"], chip: "undo, undo", code: "code", hl: [6], k: "Backtrack",
     t: "Undo choices to try alternatives", b: "Return up the tree, removing 3 and then 2, so that technician 1 can be followed by technician 3 instead.",
     key: "Choose, explore, un-choose: the whole of backtracking.", set: {p12: {cls: "dim"}, p13: {cls: ""}}},
    {path: ["p1", "p13", "p132"], chip: "[1, 3, 2]", code: "code", hl: [1], k: "Next branch",
     t: "Explore the next branch the same way", b: "Choose 3, then the only remaining option, 2. Another complete solution. The same process continues under [2] and [3], giving 3! = 6 in total.",
     set: {p13: {cls: "good"}, p132: {cls: "good"}, p2: {cls: ""}, p3: {cls: ""}}},
    {path: ["root"], chip: "template", code: "template", hl: [0, 1, 2, 3, 4, 5, 6], k: "Template",
     t: "One template for many problems", b: "Permutations, subsets, combination sums, N-Queens and Sudoku all follow the same shape with different choices and checks."},
    {path: ["root", "p2", "root", "p3"], chip: "prune early", code: "prune", hl: [0, 1, 2, 3], k: "Prune",
     t: "Prune branches that can't succeed", b: "Checking validity before recursing cuts huge parts of the search tree."},
    {path: ["root"], chip: "n! / 2^n", code: "cx", hl: [0, 1, 2], k: "Complexity",
     t: "Expect exponential cost", b: "Backtracking explores combinations, so it's only practical for small inputs. Repeated subproblems signal dynamic programming."}
  ]
});

lesson({
  id: "dsa-dp", title: "Dynamic programming patterns",
  intro: "Make ₹6 with coins of 1, 3 and 4 using the fewest coins. Greedy says 3 coins; dynamic programming finds 2 by building answers for every smaller amount.",
  w: 1200, h: 430, chipLift: 56,
  nodes: Object.assign(dsaCells(["0", "?", "?", "?", "?", "?", "?"], 220, {gap: 140, w: 110, sub: function (i) { return "amount " + i; }, p: "d"}), {
    coins: {x: 160, y: 70, w: 240, h: 56, t: "coins {1, 3, 4}", s: "target 6"}
  }),
  edges: [],
  code: {
    greedy: {f: "Greedy fails", l: "text", c: `Always take the biggest coin that fits: 4, then 1, then 1 = 3 coins
But 3 + 3 = 2 coins. Taking the locally best choice isn't always best overall.`},
    rec: {f: "Recurrence", l: "text", c: `dp[a] = fewest coins to make amount a
dp[0] = 0
dp[a] = 1 + min(dp[a - c]) over coins c <= a
Every answer is built from answers to smaller amounts.`},
    code: {f: "CoinChange.java", l: "java", c: `int minCoins(int[] coins, int amount) {
    int[] dp = new int[amount + 1];
    Arrays.fill(dp, Integer.MAX_VALUE);
    dp[0] = 0;
    for (int a = 1; a <= amount; a++)
        for (int c : coins)
            if (c <= a && dp[a - c] != Integer.MAX_VALUE)
                dp[a] = Math.min(dp[a], dp[a - c] + 1);
    return dp[amount] == Integer.MAX_VALUE ? -1 : dp[amount];
}   // O(amount x coins) time, O(amount) space`},
    patterns: {f: "Common DP shapes", l: "text", c: `1D over an amount/index: coin change, climbing stairs, house robber
Knapsack (take/skip with capacity): subset sum, 0/1 knapsack
Two sequences, 2D table: longest common subsequence, edit distance
Intervals: matrix chain, burst balloons
Grids: unique paths, minimum path sum`},
    recipe: {f: "Recipe", l: "text", c: `1. Define the state in words: dp[a] = "fewest coins for amount a"
2. Write the recurrence from smaller states
3. Base cases
4. Order: compute smaller states first (or memoise recursion)
5. Optimise space if only the last row/few cells are needed`}
  },
  steps: [
    {path: ["coins", "d6"], chip: "4 + 1 + 1 = 3 coins", code: "greedy", hl: [0, 1], k: "Greedy",
     t: "The greedy answer is wrong", b: "Taking the biggest coin first gives 4 + 1 + 1, three coins. But 3 + 3 uses two. We need to consider every option, without recomputing everything.",
     set: {d0: {cls: "good"}}},
    {path: ["d0", "d1", "d2"], chip: "dp[a] = 1 + min(...)", code: "rec", hl: [0, 1, 2, 3], k: "Recurrence",
     t: "Define answers in terms of smaller ones", b: "The fewest coins for amount a is one coin plus the best answer for a minus that coin. dp[1] = 1, dp[2] = 2.",
     key: "DP = a recurrence over states + remembering the answers.", set: {d1: {cls: "good", t: "1"}, d2: {cls: "good", t: "2"}}},
    {path: ["d0", "d3", "d4"], chip: "dp[3]=1, dp[4]=1", code: "code", hl: [4, 5, 6, 7], k: "Fill",
     t: "Fill the table from small to large", b: "dp[3] uses the 3 coin: 1. dp[4] uses the 4 coin: 1.",
     set: {d3: {cls: "good", t: "1"}, d4: {cls: "good", t: "1"}}},
    {path: ["d4", "d5"], chip: "dp[5] = dp[4] + 1", code: "code", hl: [6, 7], k: "dp[5]",
     t: "dp[5] = 2", b: "Options: 1 + dp[4] = 2, 1 + dp[2] = 3, 1 + dp[1] = 2. The best is 2 coins.",
     set: {d5: {cls: "good", t: "2"}}},
    {path: ["d3", "d6"], chip: "dp[6] = dp[3] + 1 = 2", code: "code", hl: [6, 7, 9], k: "dp[6]",
     t: "dp[6] = 2: two 3-coins", b: "Options: 1 + dp[5] = 3, 1 + dp[3] = 2, 1 + dp[2] = 3. The answer is 2, found by checking each coin against already-solved smaller amounts.",
     set: {d6: {cls: "good", t: "2"}}},
    {path: ["coins"], chip: "shapes", code: "patterns", hl: [0, 1, 2, 3, 4], k: "Patterns",
     t: "Most DP problems fit a few shapes", b: "One-dimensional sequences, knapsack, two-sequence tables, intervals and grids cover most interview questions."},
    {path: ["d0", "d6"], chip: "state → recurrence", code: "recipe", hl: [0, 1, 2, 3, 4], k: "Recipe",
     t: "Follow a recipe", b: "Name the state in words, write the recurrence, set base cases, fix the order, then optimise space. The first step is the hard one.",
     key: "If you can say what dp[i] means in one sentence, you're most of the way there."}
  ]
});

lesson({
  id: "dsa-intervals", title: "Intervals and greedy",
  intro: "Merge overlapping workshop bay bookings, then find how many bays are needed at once. Sort first, and the greedy choice becomes obvious.",
  w: 1200, h: 440,
  nodes: {
    i1: {x: 230, y: 100, w: 200, h: 56, t: "[1, 3]", s: "booking A"},
    i2: {x: 380, y: 170, w: 300, h: 56, t: "[2, 6]", s: "booking B"},
    i3: {x: 700, y: 100, w: 200, h: 56, t: "[8, 10]", s: "booking C"},
    i4: {x: 810, y: 170, w: 250, h: 56, t: "[9, 12]", s: "booking D"},
    i5: {x: 1060, y: 100, w: 200, h: 56, t: "[15, 18]", s: "booking E"},
    m1: {x: 380, y: 330, w: 300, h: 60, t: "[1, 6]", s: "merged"},
    m2: {x: 760, y: 330, w: 260, h: 60, t: "[8, 12]", s: "merged"},
    m3: {x: 1060, y: 330, w: 200, h: 60, t: "[15, 18]", s: "merged"}
  },
  edges: [["i1","m1"],["i2","m1"],["i3","m2"],["i4","m2"],["i5","m3"]],
  code: {
    merge: {f: "MergeIntervals.java", l: "java", c: `int[][] merge(int[][] iv) {
    Arrays.sort(iv, Comparator.comparingInt(a -> a[0]));   // by start
    List<int[]> out = new ArrayList<>();
    for (int[] cur : iv) {
        if (out.isEmpty() || out.getLast()[1] < cur[0]) out.add(cur);  // gap: new
        else out.getLast()[1] = Math.max(out.getLast()[1], cur[1]);    // overlap: extend
    }
    return out.toArray(new int[0][]);
}   // O(n log n) for the sort`},
    rooms: {f: "How many bays at once? (meeting rooms)", l: "java", c: `int minRooms(int[][] iv) {
    int[] starts = ..., ends = ...;        // sorted separately
    int rooms = 0, best = 0, j = 0;
    for (int s : starts) {
        while (ends[j] <= s) { j++; rooms--; }   // free bays that ended
        best = Math.max(best, ++rooms);
    }
    return best;
}   // or a min-heap of end times`},
    greedy: {f: "Greedy choices on intervals", l: "text", c: `Max non-overlapping bookings: sort by END, always take the one
that ends earliest (leaves most room for the rest).
Greedy works when a local choice can be proven never to hurt;
if you can't argue that, try DP.`}
  },
  steps: [
    {path: ["i1", "i2", "i3", "i4", "i5"], chip: "sort by start", code: "merge", hl: [1], k: "Sort",
     t: "Sort by start time first", b: "Once sorted, any interval can only overlap the one just before it, which reduces merging to a single pass.",
     key: "Interval problems almost always start with a sort.", set: {m1: {cls: "dim"}, m2: {cls: "dim"}, m3: {cls: "dim"}}},
    {path: ["i1", "i2", "m1"], chip: "2 ≤ 3: extend to 6", code: "merge", hl: [3, 4, 5], k: "Overlap",
     t: "Overlapping: extend the current interval", b: "[2, 6] starts before [1, 3] ends, so they merge into [1, 6].",
     set: {m1: {cls: "good"}}},
    {path: ["m1", "i3"], chip: "8 > 6: new", code: "merge", hl: [4], k: "Gap",
     t: "A gap starts a new interval", b: "[8, 10] starts after 6, so it begins a new merged interval.",
     set: {m2: {cls: "good", s: "[8, 10] so far"}}},
    {path: ["i3", "i4", "m2", "i5", "m3"], chip: "[8,12], [15,18]", code: "merge", hl: [4, 5, 8], k: "Done",
     t: "One pass produces the result", b: "[9, 12] extends to [8, 12]; [15, 18] stands alone. Three merged bookings, O(n log n) overall.",
     set: {m2: {cls: "good", s: "merged"}, m3: {cls: "good"}}},
    {path: ["i1", "i2"], chip: "2 bays needed", code: "rooms", hl: [0, 1, 2, 3, 4, 5, 6, 7, 8], k: "Rooms",
     t: "Count the maximum overlap", b: "Sweep through sorted start and end times: a start takes a bay, an end frees one. The peak is the number of bays needed, here 2.",
     set: {i1: {cls: "good"}, i2: {cls: "good"}}},
    {path: ["i3", "i5"], chip: "sort by end", code: "greedy", hl: [0, 1, 2, 3], k: "Greedy",
     t: "Greedy works when you can prove it", b: "To fit the most bookings, always take the one that ends earliest. Greedy choices are correct only when you can argue they never hurt; otherwise use DP."}
  ]
});

lesson({
  id: "dsa-shortest", title: "Shortest paths: Dijkstra and Bellman-Ford",
  intro: "Find the fastest route from depot A to every other depot, given travel times. Dijkstra settles the closest unsettled depot each round, using a priority queue.",
  w: 1200, h: 450,
  nodes: {
    A: {x: 150, y: 230, w: 130, h: 64, t: "A", s: "dist 0"},
    B: {x: 560, y: 90, w: 130, h: 64, t: "B", s: "dist ∞"},
    C: {x: 560, y: 370, w: 130, h: 64, t: "C", s: "dist ∞"},
    D: {x: 960, y: 230, w: 130, h: 64, t: "D", s: "dist ∞"},
    pq: {x: 960, y: 400, w: 260, h: 56, t: "priority queue", s: "(0, A)"}
  },
  edges: [["A","B"],["A","C"],["C","B"],["B","D"],["C","D"]],
  notes: [{x: 330, y: 140, t: "4"}, {x: 330, y: 320, t: "1"}, {x: 585, y: 230, t: "2"}, {x: 790, y: 140, t: "1"}, {x: 790, y: 320, t: "5"}],
  code: {
    dij: {f: "Dijkstra.java", l: "java", c: `Map<String, Integer> dijkstra(Graph g, String src) {
    Map<String, Integer> dist = new HashMap<>(Map.of(src, 0));
    PriorityQueue<Map.Entry<String, Integer>> pq = new PriorityQueue<>(Map.Entry.comparingByValue());
    pq.add(Map.entry(src, 0));
    while (!pq.isEmpty()) {
        var cur = pq.poll();
        if (cur.getValue() > dist.get(cur.getKey())) continue;   // stale entry
        for (Edge e : g.edges(cur.getKey())) {
            int nd = cur.getValue() + e.weight();
            if (nd < dist.getOrDefault(e.to(), Integer.MAX_VALUE)) {   // relax
                dist.put(e.to(), nd); pq.add(Map.entry(e.to(), nd));
            }
        }
    }
    return dist;
}   // O((V + E) log V)`},
    bf: {f: "Bellman-Ford", l: "text", c: `Relax EVERY edge, V - 1 times. O(V x E).
Handles negative edge weights (Dijkstra doesn't);
one more round that still improves = negative cycle detected.`},
    when: {f: "Choosing", l: "text", c: `Unweighted                   -> BFS
Non-negative weights         -> Dijkstra
Negative weights             -> Bellman-Ford
All pairs, small graph       -> Floyd-Warshall O(V^3)
Huge maps with a good guess  -> A* (Dijkstra + heuristic)`}
  },
  steps: [
    {path: ["A"], chip: "pop (0, A)", code: "dij", hl: [1, 2, 3, 5], k: "Start",
     t: "Start at A with distance 0", b: "Every other depot starts at infinity. The priority queue always hands back the closest unsettled depot.",
     set: {A: {cls: "good", s: "dist 0 ✓"}}},
    {path: ["A", "C", "A", "B"], chip: "relax: C=1, B=4", code: "dij", hl: [7, 8, 9, 10], k: "Relax",
     t: "Relax A's edges", b: "Through A, C is reachable in 1 and B in 4. Both go into the queue.",
     set: {C: {s: "dist 1"}, B: {s: "dist 4"}, pq: {s: "(1,C) (4,B)"}}},
    {path: ["C", "B", "C", "D"], chip: "pop C: B=3, D=6", code: "dij", hl: [5, 7, 8, 9, 10], k: "Settle C",
     t: "Settle the closest: C", b: "C at 1 is closest, so its distance is final. Through C, B improves to 1 + 2 = 3, and D becomes 6.",
     key: "The closest unsettled node can't be improved later (no negative edges).", set: {C: {cls: "good", s: "dist 1 ✓"}, B: {s: "dist 3"}, D: {s: "dist 6"}, pq: {s: "(3,B) (4,B) (6,D)"}}},
    {path: ["B", "D"], chip: "pop B: D=4", code: "dij", hl: [5, 7, 8, 9, 10], k: "Settle B",
     t: "Settle B, improve D", b: "B at 3 is next. Through B, D improves to 3 + 1 = 4. The old (4, B) entry is stale and will be skipped.",
     set: {B: {cls: "good", s: "dist 3 ✓"}, D: {s: "dist 4"}, pq: {s: "(4,D) (6,D)"}}},
    {path: ["D"], chip: "pop D", code: "dij", hl: [6, 14], k: "Done",
     t: "All settled", b: "D settles at 4 via A, C, B, D. Shortest times: B 3, C 1, D 4.",
     set: {D: {cls: "good", s: "dist 4 ✓"}, pq: {s: "empty"}}},
    {path: ["A", "B", "D"], chip: "negative edges?", code: "bf", hl: [0, 1, 2], k: "Bellman-Ford",
     t: "Negative weights need Bellman-Ford", b: "Relaxing every edge V − 1 times handles negative weights and detects negative cycles, at higher cost."},
    {path: ["pq"], chip: "choose", code: "when", hl: [0, 1, 2, 3, 4], k: "Choose",
     t: "Pick the algorithm from the weights", b: "BFS for unweighted, Dijkstra for non-negative, Bellman-Ford for negative weights, A* when a good distance estimate exists."}
  ]
});

lesson({
  id: "dsa-tries", title: "Tries and string matching",
  intro: "Store part names so that every name starting with \"bra\" can be found by walking three characters. That's a trie, the structure behind autocomplete.",
  w: 1200, h: 460,
  nodes: {
    root: {x: 150, y: 230, w: 110, h: 60, t: "root", s: ""},
    b: {x: 330, y: 230, w: 90, h: 60, t: "b", s: ""},
    r: {x: 490, y: 230, w: 90, h: 60, t: "r", s: ""},
    a: {x: 650, y: 230, w: 90, h: 60, t: "a", s: "prefix \"bra\""},
    k: {x: 820, y: 120, w: 90, h: 60, t: "k", s: ""},
    ke: {x: 990, y: 120, w: 130, h: 60, t: "e ●", s: "brake"},
    c: {x: 820, y: 340, w: 90, h: 60, t: "c", s: ""},
    ce: {x: 990, y: 340, w: 130, h: 60, t: "e ●", s: "brace"}
  },
  edges: [["root","b"],["b","r"],["r","a"],["a","k"],["k","ke"],["a","c"],["c","ce"]],
  code: {
    node: {f: "Trie.java", l: "java", c: `class TrieNode {
    final Map<Character, TrieNode> children = new HashMap<>();
    boolean isWord;
}
void insert(String w) {
    TrieNode n = root;
    for (char ch : w.toCharArray()) n = n.children.computeIfAbsent(ch, k -> new TrieNode());
    n.isWord = true;
}`},
    prefix: {f: "Prefix search", l: "java", c: `List<String> startsWith(String p) {
    TrieNode n = root;
    for (char ch : p.toCharArray()) {
        n = n.children.get(ch);
        if (n == null) return List.of();      // no word has this prefix
    }
    return collectWords(n, p);                // DFS below the prefix node
}   // O(length of prefix) to reach it, regardless of how many words exist`},
    uses: {f: "Uses", l: "text", c: `Autocomplete, spell check, IP routing (longest prefix match),
word search in grids (prune DFS when no word has the prefix)
Space: shared prefixes stored once, but node overhead is high`},
    kmp: {f: "String matching", l: "text", c: `Find a pattern in text:
naive O(n·m); KMP O(n + m) using a prefix table so it never re-scans text
Rabin-Karp: rolling hash, good for many patterns or plagiarism checks
In Java code: text.indexOf(pattern) is usually fine in practice`}
  },
  steps: [
    {path: ["root", "b", "r", "a", "k", "ke"], chip: "insert \"brake\"", code: "node", hl: [0, 1, 2, 3, 4, 5, 6, 7, 8], k: "Insert",
     t: "Each character is one step down the tree", b: "Inserting \"brake\" creates a path b, r, a, k, e and marks the last node as the end of a word.",
     set: {ke: {cls: "good"}, c: {cls: "dim"}, ce: {cls: "dim"}}},
    {path: ["root", "b", "r", "a", "c", "ce"], chip: "insert \"brace\"", code: "node", hl: [6, 7], k: "Share",
     t: "Common prefixes are shared", b: "\"brace\" reuses b, r, a and branches at the fourth letter. Shared prefixes are stored once.",
     set: {c: {cls: ""}, ce: {cls: "good"}}},
    {path: ["root", "b", "r", "a"], chip: "startsWith(\"bra\")", code: "prefix", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Prefix",
     t: "Prefix search is a short walk", b: "Walking three nodes reaches the \"bra\" node; every word below it matches. The cost depends on the prefix length, not on how many words are stored.",
     key: "Tries make prefix queries proportional to the prefix length.", set: {a: {cls: "good"}, ke: {cls: "good"}, ce: {cls: "good"}}},
    {path: ["a", "k", "a", "c"], chip: "autocomplete", code: "uses", hl: [0, 1, 2], k: "Uses",
     t: "Where tries shine", b: "Autocomplete, spell checking, routing tables and pruning grid word searches. Memory overhead per node is the price."},
    {path: ["root"], chip: "KMP, Rabin-Karp", code: "kmp", hl: [0, 1, 2, 3], k: "Matching",
     t: "Pattern matching in text", b: "KMP avoids rescanning text using a table of the pattern's own prefixes, for linear time. Rabin-Karp uses rolling hashes. In everyday code, the standard library is enough."}
  ]
});

lesson({
  id: "dsa-segtree", title: "Segment trees and Fenwick trees",
  intro: "Daily issue counts change constantly, and managers ask for totals over any date range. A segment tree answers both updates and range sums in O(log n).",
  w: 1200, h: 460,
  nodes: {
    r: {x: 600, y: 60, w: 170, h: 60, t: "24", s: "[0..7]"},
    l: {x: 340, y: 170, w: 160, h: 60, t: "11", s: "[0..3]"},
    rr: {x: 860, y: 170, w: 160, h: 60, t: "13", s: "[4..7]"},
    ll: {x: 210, y: 280, w: 150, h: 60, t: "3", s: "[0..1]"},
    lr: {x: 470, y: 280, w: 150, h: 60, t: "8", s: "[2..3]"},
    rl: {x: 730, y: 280, w: 150, h: 60, t: "6", s: "[4..5]"},
    rrr: {x: 990, y: 280, w: 150, h: 60, t: "7", s: "[6..7]"},
    arr: {x: 600, y: 400, w: 640, h: 60, t: "2  1  5  3  4  2  6  1", s: "daily counts, index 0..7"}
  },
  edges: [["r","l"],["r","rr"],["l","ll"],["l","lr"],["rr","rl"],["rr","rrr"],["ll","arr"],["rrr","arr"]],
  code: {
    idea: {f: "Structure", l: "text", c: `Each node stores the sum of a range; children split it in half.
Leaves are single days. Height = log n.
Prefix sums answer range queries in O(1) but updates cost O(n);
a segment tree makes both O(log n).`},
    query: {f: "Query sum(2..5)", l: "java", c: `int query(int node, int lo, int hi, int qlo, int qhi) {
    if (qhi < lo || hi < qlo) return 0;                 // no overlap
    if (qlo <= lo && hi <= qhi) return tree[node];      // fully inside: use it
    int mid = (lo + hi) / 2;
    return query(2*node, lo, mid, qlo, qhi) + query(2*node+1, mid+1, hi, qlo, qhi);
}
// sum(2..5) = node [2..3] (8) + node [4..5] (6) = 14`},
    update: {f: "Update a[3] = 7", l: "text", c: `Change the leaf, then fix sums on the path to the root:
[2..3]: 8 -> 12, [0..3]: 11 -> 15, [0..7]: 24 -> 28
Only log n nodes change.`},
    fenwick: {f: "Fenwick tree (binary indexed tree)", l: "java", c: `void add(int i, int delta) { for (i++; i <= n; i += i & -i) bit[i] += delta; }
int prefix(int i) { int s = 0; for (i++; i > 0; i -= i & -i) s += bit[i]; return s; }
int range(int l, int r) { return prefix(r) - (l > 0 ? prefix(l - 1) : 0); }
// Same O(log n) for sums, tiny code, less flexible (no range min/max easily)`},
    when: {f: "When to use", l: "text", c: `Many updates AND many range queries: sum, min, max, gcd
Segment tree: any associative operation, lazy propagation for range updates
Fenwick: prefix sums with point updates, minimal code`}
  },
  steps: [
    {path: ["arr", "ll", "l", "r"], chip: "sums of halves", code: "idea", hl: [0, 1, 2, 3], k: "Structure",
     t: "Each node holds the sum of a range", b: "Leaves are single days; each parent stores the sum of its two children. The root holds the total, 24.",
     set: {r: {cls: "good"}}},
    {path: ["r", "l", "lr", "r", "rr", "rl"], chip: "sum(2..5)", code: "query", hl: [0, 1, 2, 3, 4, 5, 6], k: "Query",
     t: "Range queries combine a few nodes", b: "The range 2..5 is exactly covered by the nodes [2..3] = 8 and [4..5] = 6. Answer 14, after visiting O(log n) nodes.",
     key: "Any range splits into O(log n) stored nodes.", set: {r: {cls: ""}, lr: {cls: "good"}, rl: {cls: "good"}}},
    {path: ["arr", "lr", "l", "r"], chip: "a[3]: 3 → 7", code: "update", hl: [0, 1, 2], k: "Update",
     t: "Updates fix one path to the root", b: "Changing day 3 updates the leaf and the log n ancestors above it: 8 → 12, 11 → 15, 24 → 28.",
     set: {rl: {cls: ""}, lr: {cls: "good", t: "12"}, l: {cls: "good", t: "15"}, r: {cls: "good", t: "28"}, arr: {t: "2  1  5  7  4  2  6  1"}}},
    {path: ["arr"], chip: "i & -i", code: "fenwick", hl: [0, 1, 2, 3], k: "Fenwick",
     t: "Fenwick trees do sums in a few lines", b: "A Fenwick tree uses the lowest set bit of each index to jump through partial sums. Same complexity for sums, much shorter code."},
    {path: ["r"], chip: "when", code: "when", hl: [0, 1, 2], k: "Choose",
     t: "Use them when data changes and ranges are queried", b: "If the array never changes, plain prefix sums suffice. With frequent updates and queries, use a Fenwick tree for sums or a segment tree for richer operations."}
  ]
});

lesson({
  id: "dsa-concurrency", title: "Concurrency coding rounds",
  intro: "A common interview task: implement a bounded blocking queue where producers wait when it's full and consumers wait when it's empty. Lock, conditions, and the while loop that matters.",
  w: 1200, h: 440,
  nodes: {
    prod: {x: 150, y: 120, w: 200, h: 64, t: "Producers", s: "put()"},
    cons: {x: 150, y: 330, w: 200, h: 64, t: "Consumers", s: "take()"},
    queue: {x: 600, y: 225, w: 280, h: 80, t: "Bounded queue", s: "capacity 3"},
    notFull: {x: 1000, y: 120, w: 220, h: 64, t: "notFull", s: "condition"},
    notEmpty: {x: 1000, y: 330, w: 220, h: 64, t: "notEmpty", s: "condition"}
  },
  edges: [["prod","queue"],["queue","cons"],["queue","notFull"],["queue","notEmpty"]],
  code: {
    code: {f: "BoundedBlockingQueue.java", l: "java", c: `class BoundedBlockingQueue<T> {
    private final Deque<T> items = new ArrayDeque<>();
    private final int capacity;
    private final ReentrantLock lock = new ReentrantLock();
    private final Condition notFull = lock.newCondition();
    private final Condition notEmpty = lock.newCondition();

    void put(T item) throws InterruptedException {
        lock.lock();
        try {
            while (items.size() == capacity) notFull.await();   // WHILE, not if
            items.addLast(item);
            notEmpty.signal();
        } finally { lock.unlock(); }
    }

    T take() throws InterruptedException {
        lock.lock();
        try {
            while (items.isEmpty()) notEmpty.await();
            T item = items.removeFirst();
            notFull.signal();
            return item;
        } finally { lock.unlock(); }
    }
}`},
    why: {f: "Why while, not if", l: "text", c: `Spurious wakeups: await() may return without a signal.
Two consumers woken; the first takes the only item; the second must
check again, or it removes from an empty queue.`},
    other: {f: "Other classic tasks", l: "text", c: `Print odd/even numbers alternately with two threads
Rate limiter / token bucket (thread-safe)
Thread-safe LRU cache; counting with AtomicLong vs synchronized
Dining philosophers / avoiding deadlock (lock ordering)
In real code: use java.util.concurrent (ArrayBlockingQueue) instead`},
    talk: {f: "What interviewers look for", l: "text", c: `Every shared field guarded by the same lock
unlock() in finally; await in a loop; signal after changing state
Talk about deadlock, starvation, fairness and testing (stress tests,
CountDownLatch to start threads together)`}
  },
  steps: [
    {path: ["prod", "queue"], chip: "lock()", code: "code", hl: [3, 4, 5, 7, 8, 9], k: "Lock",
     t: "One lock guards the shared queue", b: "Both put and take acquire the same lock, so only one thread changes the queue at a time. Two conditions let threads wait for specific changes.",
     set: {notFull: {cls: "dim"}, notEmpty: {cls: "dim"}, queue: {cls: "good"}}},
    {path: ["prod", "queue", "notFull"], chip: "full: await", code: "code", hl: [10], k: "Full",
     t: "Producers wait while the queue is full", b: "With three items in a capacity-3 queue, put waits on notFull, releasing the lock so consumers can run.",
     set: {queue: {cls: "bad", s: "3 of 3: full"}, notFull: {cls: "good", s: "producer waiting"}}},
    {path: ["cons", "queue", "notFull", "prod"], chip: "take → signal", code: "code", hl: [19, 20, 21, 22], k: "Signal",
     t: "Taking an item signals a waiting producer", b: "A consumer removes an item, signals notFull and returns. The waiting producer wakes and rechecks the condition.",
     set: {queue: {cls: "good", s: "2 of 3"}, notFull: {s: "signalled"}}},
    {path: ["notEmpty", "cons"], chip: "while (isEmpty)", code: "why", hl: [0, 1, 2], k: "While",
     t: "Always wait in a loop", b: "A woken thread may find the condition false again: another thread got there first, or the wakeup was spurious. Rechecking in a while loop prevents taking from an empty queue.",
     key: "Condition waits always go in a while loop.", set: {notEmpty: {cls: "good"}}},
    {path: ["queue"], chip: "other tasks", code: "other", hl: [0, 1, 2, 3, 4], k: "Variants",
     t: "Know the other classics", b: "Alternating printers, thread-safe rate limiters and caches, and deadlock avoidance come up often. In production code, prefer java.util.concurrent."},
    {path: ["prod", "cons"], chip: "finally, loop, talk", code: "talk", hl: [0, 1, 2, 3], k: "Signals",
     t: "Show the habits interviewers check", b: "Consistent locking, unlock in finally, waits in loops, and discussing deadlock, fairness and how you'd stress-test it."}
  ]
});

lesson({
  id: "dsa-complexity", title: "Explaining complexity out loud",
  intro: "You've solved the problem; now explain its cost clearly. Walk through the sliding-window solution the way a strong candidate would: time, space, and the trade-offs against alternatives.",
  w: 1200, h: 440,
  nodes: {
    brute: {x: 170, y: 220, w: 220, h: 64, t: "Brute force", s: "O(n²) time"},
    better: {x: 470, y: 220, w: 220, h: 64, t: "Prefix sums", s: "O(n log n)"},
    best: {x: 770, y: 220, w: 220, h: 64, t: "Sliding window", s: "O(n), O(1) space"},
    scale: {x: 1050, y: 220, w: 200, h: 64, t: "What it means", s: "n = 10^6"}
  },
  edges: [["brute","better"],["better","best"],["best","scale"]],
  code: {
    brute: {f: "Start with the brute force", l: "text", c: `"The straightforward approach checks every subarray: n(n+1)/2 of them,
summing each incrementally -> O(n^2) time, O(1) space.
For n = 100,000 that's 5 x 10^9 operations: too slow."`},
    better: {f: "Improve step by step", l: "text", c: `"With prefix sums, the sum of any range is O(1); for each start I can
binary search the shortest end -> O(n log n) time, O(n) space."`},
    best: {f: "Then the optimal", l: "text", c: `"Because all values are non-negative, the window sum is monotonic:
I can grow and shrink a window. Each element enters once and leaves
once, so total work is O(n) even though there's a nested loop.
Extra space O(1)."`},
    scale: {f: "Translate to reality", l: "text", c: `Rough budget: ~10^8 simple operations per second
n = 10^6: O(n) ~ instant, O(n log n) ~ 20M ops fine, O(n^2) ~ 10^12 no
Mention constants and memory when they matter (hash maps vs arrays)`},
    checklist: {f: "Checklist", l: "text", c: `Name what n is (and m, k if several inputs)
Time AND space; worst case (and average if hashing)
Amortised arguments for nested loops that move pointers forward
Recursion: depth (stack space) and number of calls
Trade-offs: "O(n) memory to get O(n) time; if memory matters, here's the O(n log n) in-place option"`}
  },
  steps: [
    {path: ["brute"], chip: "n(n+1)/2 subarrays", code: "brute", hl: [0, 1, 2], k: "Baseline",
     t: "State the brute force and its cost", b: "Start with the obvious solution and its complexity. It shows you understand the problem and gives a baseline to improve on.",
     set: {better: {cls: "dim"}, best: {cls: "dim"}, scale: {cls: "dim"}, brute: {cls: "bad"}}},
    {path: ["brute", "better"], chip: "prefix + binary search", code: "better", hl: [0, 1], k: "Improve",
     t: "Improve with a named idea", b: "Explain the insight that removes repeated work and the new cost, including extra space.",
     set: {better: {cls: "good"}}},
    {path: ["better", "best"], chip: "amortised O(n)", code: "best", hl: [0, 1, 2, 3, 4], k: "Optimal",
     t: "Justify the optimal bound carefully", b: "Say why the condition allows a window, and why nested loops are still linear: each element enters and leaves once. Interviewers listen for that argument.",
     key: "Count total work, not loop nesting.", set: {best: {cls: "good"}}},
    {path: ["best", "scale"], chip: "10^8 ops/s", code: "scale", hl: [0, 1, 2, 3], k: "Reality",
     t: "Translate Big-O into real numbers", b: "With roughly a hundred million simple operations per second, a million elements are instant in O(n), fine in O(n log n), impossible in O(n²).",
     set: {scale: {cls: "good"}}},
    {path: ["brute", "better", "best", "scale"], chip: "checklist", code: "checklist", hl: [0, 1, 2, 3, 4], k: "Checklist",
     t: "Cover the full checklist", b: "Define n, give time and space, use amortised reasoning, account for recursion depth, and state the trade-offs between options."}
  ]
});
