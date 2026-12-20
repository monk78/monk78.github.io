// Module 17, SDE3 skills beyond code.

lesson({
  id: "lead-review", title: "Running a design review",
  intro: "Your design for moving incentives onto events is ready. A good review finds the problems while they're cheap to fix, and ends with a decision rather than a debate.",
  w: 1240, h: 440,
  nodes: {
    doc: {x: 130, y: 220, w: 190, t: "Design doc", s: "sent 2 days ahead"},
    people: {x: 420, y: 100, w: 220, t: "The right people", s: "owners, dependents"},
    meet: {x: 420, y: 340, w: 220, t: "Review meeting", s: "45 minutes"},
    issues: {x: 760, y: 220, w: 220, t: "Open questions", s: "risks, gaps"},
    decide: {x: 1080, y: 220, w: 200, t: "Decision", s: "+ owners, dates"}
  },
  edges: [["doc","people"],["doc","meet"],["people","meet"],["meet","issues"],["issues","decide"]],
  code: {
    prep: {f: "Before the meeting", l: "text", c: `Share the doc 2-3 working days ahead; ask for written comments first
Make the doc reviewable: problem, goals/non-goals, options considered,
the proposal, risks, rollout and rollback, open questions
State what you want from the review: "approve option B" or "pick A or B"`},
    who: {f: "Who to invite", l: "text", c: `Owners of systems you change or depend on (billing, workforce)
Someone from operations/SRE; security if data or access changes
A senior engineer outside the team for fresh eyes
Not everyone: 4-7 people who can actually decide or object`},
    run: {f: "In the room", l: "text", c: `Don't present the doc; everyone read it. Start from the comments.
Time-box each topic; park tangents in a list
Ask the uncomfortable questions yourself: what fails at 10x?
what if Kafka is down for an hour? how do we roll back?`},
    disagree: {f: "Handling disagreement", l: "text", c: `Separate facts from preferences; ask what evidence would change minds
Disagree and commit once a decision is made, and record the dissent
Escalate early with a clear summary of the options if stuck`},
    close: {f: "Close with a decision", l: "text", c: `Approved / approved with changes / needs another pass
Action items with owners and dates, recorded in the doc
Decision captured as an ADR (next lesson)`}
  },
  steps: [
    {path: ["doc"], chip: "read before", code: "prep", hl: [0, 1, 2, 3], k: "Prepare",
     t: "Send a reviewable doc early", b: "Share it days ahead with the options, the proposal, the risks and exactly what you need from reviewers. Written comments first make the meeting short.",
     set: {people: {cls: "dim"}, meet: {cls: "dim"}, issues: {cls: "dim"}, decide: {cls: "dim"}, doc: {cls: "good"}}},
    {path: ["doc", "people"], chip: "4-7 people", code: "who", hl: [0, 1, 2, 3], k: "Invite",
     t: "Invite the people who can find problems", b: "Owners of affected systems, operations, security when relevant, and one outsider. Small enough to decide.",
     set: {people: {cls: "good"}}},
    {path: ["people", "meet"], chip: "start from comments", code: "run", hl: [0, 1, 2, 3, 4], k: "Run it",
     t: "Spend the meeting on the hard questions", b: "Skip the presentation. Work through comments, time-box topics, and raise failure scenarios and rollback yourself.",
     key: "A design review is for finding problems, not presenting slides.", set: {meet: {cls: "good"}}},
    {path: ["meet", "issues"], chip: "disagree and commit", code: "disagree", hl: [0, 1, 2], k: "Disagreement",
     t: "Resolve disagreement with evidence", b: "Ask what would change people's minds, decide, record dissent, and escalate quickly with clear options if the group is stuck.",
     set: {issues: {cls: "good"}}},
    {path: ["issues", "decide"], chip: "approved with changes", code: "close", hl: [0, 1, 2], k: "Decide",
     t: "Always end with a decision and owners", b: "Record the outcome, the follow-ups with owners and dates, and the decision itself.",
     set: {decide: {cls: "good"}}}
  ]
});

lesson({
  id: "lead-adr", title: "Architecture decision records",
  intro: "Eighteen months from now someone will ask why the platform uses Pub/Sub instead of Kafka. An architecture decision record answers that in two minutes.",
  w: 1240, h: 440,
  nodes: {
    q: {x: 130, y: 220, w: 200, t: "\"Why did we…?\"", s: "a new engineer"},
    adr: {x: 480, y: 220, w: 230, t: "ADR-0012", s: "docs/adr/ in the repo"},
    ctx: {x: 860, y: 90, w: 220, t: "Context", s: "forces at the time"},
    dec: {x: 860, y: 220, w: 220, t: "Decision", s: "what we chose"},
    cons: {x: 860, y: 350, w: 220, t: "Consequences", s: "good and bad"}
  },
  edges: [["q","adr"],["adr","ctx"],["adr","dec"],["adr","cons"]],
  code: {
    tmpl: {f: "docs/adr/0012-use-pubsub-for-domain-events.md", l: "markdown", c: `# 12. Use GCP Pub/Sub for domain events

Status: Accepted (2026-03-14). Supersedes: none.

## Context
Services need async events (job.closed, parts.issued). Team of 6, no
Kafka experience; already on GCP; ~200 events/s, no stream processing.

## Decision
Use Pub/Sub with ordering keys per job id and dead-letter topics.

## Consequences
+ No brokers to operate; scales automatically; IAM integration
- Weaker replay than Kafka (seek by time only); vendor lock-in
- Revisit if we need stream processing or > 10k events/s`},
    why: {f: "Why bother", l: "text", c: `Decisions outlive the people who made them.
Without the context, later engineers either repeat old debates or
"fix" things that were deliberate trade-offs.`},
    rules: {f: "How to keep them useful", l: "text", c: `Short (one page), in the repo next to the code, numbered
Written when the decision is made, not reconstructed later
Never edited after acceptance: a new ADR supersedes an old one
For decisions that are costly to reverse; not for every library bump`}
  },
  steps: [
    {path: ["q", "adr"], chip: "why Pub/Sub?", code: "why", hl: [0, 1, 2], k: "Problem",
     t: "Context gets lost; decisions remain", b: "Without a record, people repeat old debates or undo deliberate trade-offs because they can't see why things are as they are.",
     set: {ctx: {cls: "dim"}, dec: {cls: "dim"}, cons: {cls: "dim"}, adr: {cls: "good"}}},
    {path: ["adr", "ctx"], chip: "team, scale, cloud", code: "tmpl", hl: [5, 6, 7], k: "Context",
     t: "Record the context that forced the choice", b: "Team skills, existing platform and expected scale explain the decision far better than the decision alone.",
     set: {ctx: {cls: "good"}}},
    {path: ["adr", "dec"], chip: "Pub/Sub + ordering keys", code: "tmpl", hl: [9, 10], k: "Decision",
     t: "State the decision plainly", b: "One or two sentences on what was chosen.",
     set: {dec: {cls: "good"}}},
    {path: ["adr", "cons"], chip: "+ and −", code: "tmpl", hl: [12, 13, 14, 15], k: "Consequences",
     t: "Be honest about the downsides", b: "List what gets better, what gets worse, and the conditions under which to revisit. Future readers need the trade-offs, not a sales pitch.",
     key: "An ADR records the trade-off, including what you gave up.", set: {cons: {cls: "good"}}},
    {path: ["adr"], chip: "short, immutable", code: "rules", hl: [0, 1, 2, 3], k: "Practice",
     t: "Keep them short, versioned and immutable", b: "One page in the repo, written at decision time. Changing course means a new ADR that supersedes the old one, preserving history."}
  ]
});

lesson({
  id: "lead-estimation", title: "Milestones and estimation",
  intro: "Leadership asks when the new inventory module will be ready. Break it down, estimate with ranges, plan milestones that deliver value, and communicate uncertainty honestly.",
  w: 1240, h: 440,
  nodes: {
    ask: {x: 130, y: 220, w: 190, t: "\"When?\"", s: "from leadership"},
    break: {x: 440, y: 220, w: 210, t: "Break it down", s: "tasks ≤ 3 days"},
    range: {x: 760, y: 100, w: 220, t: "Ranges", s: "6–9 weeks"},
    mile: {x: 760, y: 340, w: 220, t: "Milestones", s: "each usable"},
    track: {x: 1090, y: 220, w: 200, t: "Track + update", s: "weekly"}
  },
  edges: [["ask","break"],["break","range"],["break","mile"],["range","track"],["mile","track"]],
  code: {
    breakdown: {f: "Decompose", l: "text", c: `Stock ledger schema + migrations         3d
Issue/receipt APIs                        5d
Reorder levels + alerts                   4d
Integration with job cards (events)       5d
Reports                                   4d
Load test, security review, rollout plan  4d
+ unknowns: legacy data import ????`},
    ranges: {f: "Estimate with ranges", l: "text", c: `Each task: best case / likely / worst case
Sum likely ≈ 25 days of work; with meetings, reviews, support load,
a team gets ~60% of time on project work -> 6-9 weeks
Say "6 to 9 weeks, 80% confident by 9", not "7 weeks".`},
    risk: {f: "Reduce uncertainty first", l: "text", c: `Biggest unknown: importing 10 years of legacy stock data.
Spike it in week 1 (time-boxed 3 days) before committing to dates.
Do the riskiest work early, while there's time to adjust.`},
    miles: {f: "Milestones that deliver value", l: "text", c: `M1 (week 3): stock ledger + issue API live for ONE depot
M2 (week 6): all depots, job-card integration
M3 (week 8): reorder alerts + reports, legacy import complete
Each milestone is usable and demo-able, not "backend 70% done".`},
    comms: {f: "Communicate", l: "text", c: `Weekly: status vs plan, risks, decisions needed
Bad news early: "the import spike shows 2 more weeks; options:
cut reports from M3, or move M3 by 2 weeks"
Offer scope/time trade-offs; don't silently absorb them.`}
  },
  steps: [
    {path: ["ask", "break"], chip: "≤ 3-day tasks", code: "breakdown", hl: [0, 1, 2, 3, 4, 5, 6], k: "Decompose",
     t: "Break the work into small, estimable pieces", b: "Tasks of a few days each are far easier to estimate than one big block, and listing them exposes unknowns, like the legacy import.",
     set: {range: {cls: "dim"}, mile: {cls: "dim"}, track: {cls: "dim"}, break: {cls: "good"}}},
    {path: ["break", "range"], chip: "6–9 weeks", code: "ranges", hl: [0, 1, 2, 3], k: "Ranges",
     t: "Give ranges with a confidence level", b: "Estimate best, likely and worst cases, account for time lost to meetings and support, and communicate a range with a confidence level instead of a single date.",
     key: "An estimate without a range hides the uncertainty.", set: {range: {cls: "good"}}},
    {path: ["break"], chip: "spike the unknown", code: "risk", hl: [0, 1, 2], k: "De-risk",
     t: "Attack the biggest unknown first", b: "A short, time-boxed spike on the legacy import replaces guesses with knowledge before the dates firm up.",
     set: {break: {cls: "good", s: "spike week 1"}}},
    {path: ["break", "mile"], chip: "M1: one depot live", code: "miles", hl: [0, 1, 2, 3], k: "Milestones",
     t: "Plan milestones that deliver something usable", b: "Each milestone puts working software in front of users, starting with one depot. Progress becomes visible and feedback comes early.",
     set: {mile: {cls: "good"}}},
    {path: ["range", "track", "mile", "track"], chip: "bad news early", code: "comms", hl: [0, 1, 2, 3, 4], k: "Communicate",
     t: "Report progress and trade-offs early", b: "Share status weekly and surface slips immediately, with options to trade scope against time. Surprises at the deadline destroy trust.",
     set: {track: {cls: "good"}}}
  ]
});

lesson({
  id: "lead-techdebt", title: "Making the case for technical debt",
  intro: "The incentive calculation code is fragile and every change takes a week. \"We need a refactor\" won't get prioritised. A case in business terms will.",
  w: 1240, h: 440,
  nodes: {
    pain: {x: 130, y: 220, w: 200, t: "The pain", s: "fragile module"},
    data: {x: 460, y: 100, w: 220, t: "Evidence", s: "incidents, lead time"},
    cost: {x: 460, y: 340, w: 220, t: "Cost of doing nothing", s: "per quarter"},
    plan: {x: 800, y: 220, w: 220, t: "Proposal", s: "scoped, incremental"},
    yes: {x: 1100, y: 220, w: 180, t: "Prioritised", s: "on the roadmap"}
  },
  edges: [["pain","data"],["pain","cost"],["data","plan"],["cost","plan"],["plan","yes"]],
  code: {
    bad: {f: "What doesn't work", l: "text", c: `"The code is ugly and we should rewrite it."
-> sounds like engineers wanting to play; no business reason to say yes`},
    data: {f: "Gather evidence", l: "text", c: `Last 6 months, incentive module:
  4 production incidents (2 paid wrong incentives, manual corrections)
  average change lead time 8 days vs 2 days elsewhere
  60% of support tickets about incentives
  only 1 engineer comfortable changing it (bus factor 1)`},
    cost: {f: "Translate into cost and risk", l: "text", c: `Each incident: ~3 days of engineering + finance corrections
Upcoming roadmap: 5 incentive-rule changes next quarter
  -> at 8 days each = 40 days; after the fix ~10 days
Risk: wrong payments to technicians damage trust; audit findings`},
    plan: {f: "A concrete, incremental plan", l: "text", c: `Not a big rewrite. 3 weeks, in steps that each ship:
1. Characterisation tests around current behaviour
2. Extract rules into a tested IncentiveRules component
3. Move rule parameters to configuration
Payback: the 5 planned changes alone save ~30 days.`},
    habits: {f: "Ongoing habits", l: "text", c: `Keep a visible debt register with impact estimates
Reserve a steady share of capacity (e.g. 15-20%)
Fix debt where you're already working (boy-scout rule)
Pair debt work with features that touch the same code`}
  },
  steps: [
    {path: ["pain"], chip: "\"it's ugly\"", code: "bad", hl: [0, 1], k: "Framing",
     t: "Code quality alone isn't a business reason", b: "Saying the code is messy invites \"later\". The case has to be about speed, risk and money.",
     set: {data: {cls: "dim"}, cost: {cls: "dim"}, plan: {cls: "dim"}, yes: {cls: "dim"}, pain: {cls: "bad"}}},
    {path: ["pain", "data"], chip: "4 incidents, 8-day changes", code: "data", hl: [0, 1, 2, 3, 4], k: "Evidence",
     t: "Collect evidence", b: "Incidents, change lead time, support load and how few people can work on it turn a feeling into facts.",
     set: {data: {cls: "good"}}},
    {path: ["pain", "cost"], chip: "40 days next quarter", code: "cost", hl: [0, 1, 2, 3], k: "Cost",
     t: "Show the cost of doing nothing", b: "The planned rule changes alone would cost 40 days at today's speed, plus incident time and the risk of paying technicians wrongly.",
     key: "Frame debt as interest you're paying every quarter.", set: {cost: {cls: "good"}}},
    {path: ["data", "plan", "cost", "plan"], chip: "3 weeks, incremental", code: "plan", hl: [0, 1, 2, 3, 4], k: "Proposal",
     t: "Propose a small, incremental fix with payback", b: "Not a rewrite: tests first, then extract and configure, shipping each step. The payback is visible within the same quarter.",
     set: {plan: {cls: "good"}}},
    {path: ["plan", "yes"], chip: "approved", code: "habits", hl: [0, 1, 2, 3], k: "Habits",
     t: "Make debt work routine", b: "A visible debt register, a steady capacity share and improving code where you already work keep debt from piling up again.",
     set: {yes: {cls: "good"}, pain: {cls: "good", s: "being fixed"}}}
  ]
});

lesson({
  id: "lead-mentoring", title: "Mentoring and code review",
  intro: "A senior engineer's impact multiplies through others. Review a junior engineer's pull request in a way that improves the code and the engineer, then grow them over months.",
  w: 1240, h: 440,
  nodes: {
    pr: {x: 130, y: 220, w: 190, t: "Pull request", s: "N+1 in job list"},
    review: {x: 460, y: 110, w: 220, t: "Code review", s: "kind, specific"},
    teach: {x: 460, y: 340, w: 220, t: "Teach the why", s: "not just the fix"},
    grow: {x: 820, y: 220, w: 220, t: "Growth plan", s: "stretch tasks"},
    mult: {x: 1110, y: 220, w: 180, t: "Multiplier", s: "team gets better"}
  },
  edges: [["pr","review"],["pr","teach"],["review","grow"],["teach","grow"],["grow","mult"]],
  code: {
    priorities: {f: "What to review, in order", l: "text", c: `1. Correctness and safety: bugs, security, data loss, concurrency
2. Design: does it fit; will it be easy to change?
3. Tests: do they prove the behaviour?
4. Readability: names, structure
5. Style: automate it (formatter, linters); don't spend humans on it`},
    comments: {f: "Writing comments", l: "text", c: `Instead of: "This is wrong."
Write: "This loads technicians once per job (N+1): for 200 jobs that's
201 queries. A join fetch or @EntityGraph would do it in one. Want to
pair on it?"
Label severity: blocking / suggestion / nit. Praise good things specifically.`},
    teach: {f: "Teach, don't just fix", l: "text", c: `Ask questions that lead to the insight: "how many queries run here?"
Link to the lesson or doc; next time they'll catch it themselves.
Don't rewrite their PR; review promptly (within a day) so they keep momentum.`},
    grow: {f: "Mentoring over months", l: "text", c: `Agree on goals: "own the inventory service's on-call by Q3"
Stretch assignments with a safety net (you review, they lead)
Regular 1:1s: their questions, not your status updates
Give credit publicly; give corrective feedback privately`},
    mult: {f: "Why it matters for SDE3", l: "text", c: `An SDE3's output is measured by the team's output.
Fewer bugs reaching review, more people able to own systems,
decisions not bottlenecked on you.`}
  },
  steps: [
    {path: ["pr", "review"], chip: "correctness first", code: "priorities", hl: [0, 1, 2, 3, 4], k: "Priorities",
     t: "Review what matters most first", b: "Correctness, safety and design before readability; automate style entirely so reviews focus on substance.",
     set: {teach: {cls: "dim"}, grow: {cls: "dim"}, mult: {cls: "dim"}, review: {cls: "good"}}},
    {path: ["pr", "review"], chip: "explain + offer help", code: "comments", hl: [0, 1, 2, 3, 4, 5], k: "Comments",
     t: "Write comments that explain the problem and the way out", b: "Describe the issue concretely, its impact and a suggested fix, label how important it is, and offer to pair. Point out good work specifically.",
     key: "Review the code, support the person."},
    {path: ["pr", "teach"], chip: "\"how many queries?\"", code: "teach", hl: [0, 1, 2], k: "Teach",
     t: "Lead them to the insight", b: "A good question teaches more than a rewritten diff. Review quickly so they keep momentum.",
     set: {teach: {cls: "good"}}},
    {path: ["review", "grow", "teach", "grow"], chip: "own on-call by Q3", code: "grow", hl: [0, 1, 2, 3], k: "Grow",
     t: "Grow people deliberately over months", b: "Agree on goals, give stretch work with a safety net, hold regular one-to-ones driven by their questions, and credit them publicly.",
     set: {grow: {cls: "good"}}},
    {path: ["grow", "mult"], chip: "team output", code: "mult", hl: [0, 1, 2], k: "Multiplier",
     t: "Your impact is the team's impact", b: "At SDE3 level, success shows up as more capable teammates and fewer bottlenecks on you.",
     set: {mult: {cls: "good"}}}
  ]
});

lesson({
  id: "lead-incidents", title: "Owning incidents and postmortems",
  intro: "Beyond fixing the bug: an SDE3 steers incidents, protects the team under pressure, and makes sure the follow-up actually reduces risk across the organisation.",
  w: 1240, h: 440,
  nodes: {
    inc: {x: 130, y: 220, w: 190, t: "Incident", s: "month-end outage"},
    lead: {x: 440, y: 100, w: 220, t: "Lead calmly", s: "IC or advisor"},
    shield: {x: 440, y: 340, w: 220, t: "Shield the team", s: "one channel"},
    pm: {x: 780, y: 220, w: 220, t: "Postmortem", s: "systemic fixes"},
    org: {x: 1100, y: 220, w: 190, t: "Org learning", s: "patterns, standards"}
  },
  edges: [["inc","lead"],["inc","shield"],["lead","pm"],["shield","pm"],["pm","org"]],
  code: {
    lead: {f: "During the incident", l: "text", c: `Take the incident commander role, or support the IC with expertise
Push for mitigation first ("can we roll back?") over root-causing live
Keep a timeline; make decisions explicit ("we're failing over now")`},
    shield: {f: "Protect the responders", l: "text", c: `One incident channel; stakeholders get updates from comms, not DMs
to the engineer debugging. Rotate people on long incidents.
No blame, no "who did this" during or after.`},
    pm: {f: "Follow-up that matters", l: "text", c: `Facilitate the postmortem; ask "how did the system allow it?"
Push back on action items like "be more careful"
Prioritise the few actions that remove a whole class of failure
Track them to completion; report back when done`},
    org: {f: "Beyond your team", l: "text", c: `Notice patterns across incidents: "3 of the last 5 involved migrations"
-> propose a standard (migration checklist, pipeline guard) for all teams
Share postmortems widely; run a learning review each quarter`},
    oncall: {f: "Healthy on-call", l: "text", c: `Reasonable rotations, handover notes, runbooks for every page,
alert hygiene (see the alerting lesson), compensation for out-of-hours work.
A burnt-out on-call team causes the next incident.`}
  },
  steps: [
    {path: ["inc", "lead"], chip: "mitigate first", code: "lead", hl: [0, 1, 2], k: "Lead",
     t: "Lead with calm, explicit decisions", b: "Take command or support the commander, push for the quickest safe mitigation, and say decisions out loud so everyone knows the plan.",
     set: {shield: {cls: "dim"}, pm: {cls: "dim"}, org: {cls: "dim"}, lead: {cls: "good"}, inc: {cls: "bad"}}},
    {path: ["inc", "shield"], chip: "one channel", code: "shield", hl: [0, 1, 2, 3], k: "Shield",
     t: "Protect the people fixing it", b: "Route stakeholder questions through communications, rotate responders on long incidents, and keep blame out entirely.",
     set: {shield: {cls: "good"}}},
    {path: ["lead", "pm", "shield", "pm"], chip: "systemic actions", code: "pm", hl: [0, 1, 2, 3], k: "Postmortem",
     t: "Drive follow-ups that remove failure classes", b: "Reject vague actions, prioritise the few that eliminate a whole category of failure, and see them through.",
     key: "The postmortem's value is in completed actions, not the document.", set: {pm: {cls: "good"}, inc: {cls: "good", s: "resolved"}}},
    {path: ["pm", "org"], chip: "3 of 5: migrations", code: "org", hl: [0, 1, 2, 3], k: "Organisation",
     t: "Look for patterns across teams", b: "Spotting that several incidents share a cause, and proposing a standard for everyone, is senior-level impact.",
     set: {org: {cls: "good"}}},
    {path: ["inc", "shield"], chip: "sustainable on-call", code: "oncall", hl: [0, 1, 2], k: "Sustain",
     t: "Keep on-call sustainable", b: "Fair rotations, runbooks, quiet alerts and recognition for out-of-hours work prevent burnout, which itself causes incidents."}
  ]
});

lesson({
  id: "lead-stakeholders", title: "Working with product and other teams",
  intro: "Product wants incentive changes in two weeks; billing needs three to support them; operations worries about month-end. An SDE3 turns competing asks into a plan everyone can live with.",
  w: 1240, h: 450,
  nodes: {
    pm: {x: 150, y: 100, w: 210, t: "Product", s: "\"in 2 weeks\""},
    bill: {x: 150, y: 230, w: 210, t: "Billing team", s: "\"we need 3\""},
    ops: {x: 150, y: 360, w: 210, t: "Operations", s: "\"not at month-end\""},
    you: {x: 560, y: 230, w: 220, t: "You", s: "understand, frame"},
    plan: {x: 950, y: 230, w: 240, t: "Shared plan", s: "phased, agreed"}
  },
  edges: [["pm","you"],["bill","you"],["ops","you"],["you","plan"]],
  code: {
    listen: {f: "Understand the real need", l: "text", c: `Product: "2 weeks" because the new incentive policy starts on the 1st;
         only the CALCULATION must be ready; reports can follow.
Billing: needs 3 weeks for the new export format.
Operations: no deploys in the last 3 days of the month.`},
    options: {f: "Offer options, not just problems", l: "text", c: `A) Everything in 3 weeks: misses the policy start date
B) Phase 1 (2 weeks): new calculation behind a flag, old export kept
   Phase 2 (week 3-4): billing's new export, reports
C) Cut scope: only the two most common rule changes by the 1st
Recommend B, with the trade-offs written down.`},
    align: {f: "Align and write it down", l: "text", c: `Short doc: goal, phases, owners, dates, what's out of scope, risks
Deploy freeze dates included; one decision-maker per area
Shared channel; weekly 15-minute sync until done`},
    trust: {f: "Building trust over time", l: "text", c: `Deliver what you commit to; flag slips early
Explain technical constraints in business terms
Say no with an alternative: "not by the 1st, but here's what we can do"
Make other teams' lives easier: good APIs, docs, early heads-up on changes`}
  },
  steps: [
    {path: ["pm", "you", "bill", "you", "ops", "you"], chip: "why 2 weeks?", code: "listen", hl: [0, 1, 2, 3], k: "Understand",
     t: "Find the need behind each request", b: "Asking why reveals that only the calculation must be ready by the 1st; reports and exports can follow. Constraints become flexible once understood.",
     key: "Dates and demands usually hide a narrower real need.", set: {plan: {cls: "dim"}, you: {cls: "good"}}},
    {path: ["you"], chip: "options A, B, C", code: "options", hl: [0, 1, 2, 3, 4, 5, 6], k: "Options",
     t: "Bring options with trade-offs", b: "Lay out two or three concrete options with their costs and recommend one. A phased plan with a feature flag meets the policy date without rushing billing.",
     set: {you: {cls: "good", s: "recommends B"}}},
    {path: ["you", "plan"], chip: "phases, owners, dates", code: "align", hl: [0, 1, 2], k: "Align",
     t: "Agree and write it down", b: "A short shared plan with phases, owners, dates, freeze windows and explicit non-goals prevents misunderstandings later.",
     set: {plan: {cls: "good"}, pm: {cls: "good"}, bill: {cls: "good"}, ops: {cls: "good"}}},
    {path: ["plan"], chip: "deliver, flag early", code: "trust", hl: [0, 1, 2, 3], k: "Trust",
     t: "Trust is built by delivering", b: "Keep commitments, warn early about slips, translate constraints into business terms and say no with an alternative. Over time, other teams seek you out."}
  ]
});

lesson({
  id: "lead-star", title: "Behavioural interviews with STAR stories",
  intro: "\"Tell me about a time you handled a difficult technical decision.\" Turn real experience into a tight STAR story that shows SDE3-level scope and judgement. The example story is illustrative: replace it with your own facts and numbers.",
  w: 1240, h: 440,
  nodes: {
    s: {x: 150, y: 220, w: 190, t: "Situation", s: "brief context"},
    t: {x: 430, y: 220, w: 190, t: "Task", s: "your responsibility"},
    a: {x: 710, y: 220, w: 190, t: "Action", s: "what YOU did"},
    r: {x: 990, y: 220, w: 190, t: "Result", s: "measured outcome"},
    bank: {x: 570, y: 380, w: 280, t: "Story bank", s: "8-10 stories, many uses"}
  },
  edges: [["s","t"],["t","a"],["a","r"],["r","bank"]],
  code: {
    s: {f: "Situation (2-3 sentences)", l: "text", c: `"At my company, our workforce service computed monthly incentives
synchronously from three other services. At month-end it regularly
timed out and supervisors waited hours for incentive sheets."`},
    t: {f: "Task", l: "text", c: `"I was asked to make incentive generation reliable before the next
quarter's new incentive policy, without changing the other teams' services."`},
    a: {f: "Action (most of the time here)", l: "text", c: `"I proposed moving to events: services publish attendance and job
events to Kafka, and the workforce service keeps its own read model.
I wrote the design doc, reviewed it with the two owning teams, and
we agreed a phased rollout behind a feature flag. I built the consumers
with idempotency and a DLQ, and ran both systems in parallel for a
month, comparing results daily until they matched."`},
    r: {f: "Result (numbers)", l: "text", c: `"Generation time dropped from hours to under 10 minutes, month-end
timeouts stopped, and the next policy change shipped in 3 days.
I'd now add contract tests between the services earlier."`},
    tips: {f: "Tips", l: "text", c: `Say "I", not "we", for your actions (credit the team elsewhere)
Show SDE3 signals: scope across teams, trade-offs, influence, risk management
2-3 minutes; numbers in the result; a reflection at the end
Be honest; interviewers probe details`},
    bank: {f: "Build a story bank", l: "text", c: `Prepare 8-10 real stories, each tagged with themes:
conflict, failure, ambiguity, leadership without authority, a hard
technical decision, mentoring, delivering under pressure, customer focus.
One good story can answer several questions.`}
  },
  steps: [
    {path: ["s"], chip: "month-end timeouts", code: "s", hl: [0, 1, 2], k: "Situation",
     t: "Situation: just enough context", b: "Two or three sentences set the scene: what system, what was going wrong, why it mattered.",
     set: {t: {cls: "dim"}, a: {cls: "dim"}, r: {cls: "dim"}, bank: {cls: "dim"}, s: {cls: "good"}}},
    {path: ["s", "t"], chip: "your responsibility", code: "t", hl: [0, 1], k: "Task",
     t: "Task: what you were responsible for", b: "State the goal and its constraints, and make clear it was yours to solve.",
     set: {t: {cls: "good"}}},
    {path: ["t", "a"], chip: "what I did", code: "a", hl: [0, 1, 2, 3, 4, 5], k: "Action",
     t: "Action: the heart of the story", b: "Spend most of the time here. Describe your decisions, how you aligned other teams, and how you reduced risk, using \"I\" for your own actions.",
     key: "Interviewers assess your actions and judgement, not the team's.", set: {a: {cls: "good"}}},
    {path: ["a", "r"], chip: "hours → 10 min", code: "r", hl: [0, 1, 2], k: "Result",
     t: "Result: measurable, plus a reflection", b: "End with numbers and what you'd do differently. Reflection signals maturity.",
     set: {r: {cls: "good"}}},
    {path: ["s", "t", "a", "r"], chip: "SDE3 signals", code: "tips", hl: [0, 1, 2, 3], k: "Signals",
     t: "Show senior-level signals", b: "Cross-team scope, explicit trade-offs, influence without authority and risk management. Keep it to a few minutes and be ready for detailed follow-ups."},
    {path: ["r", "bank"], chip: "8-10 stories", code: "bank", hl: [0, 1, 2, 3, 4], k: "Prepare",
     t: "Prepare a story bank", b: "Write down eight to ten real stories tagged by theme. Most behavioural questions map to one of them, so you're never improvising.",
     set: {bank: {cls: "good"}}}
  ]
});
