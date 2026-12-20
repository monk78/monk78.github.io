// Tracks group modules (by CATALOG key). A module belongs to exactly one track.
// Add a module to a track by adding its key here; add a new track by adding an entry.
window.TRACKS = [
  { key: "backend", title: "Backend with Java",
    blurb: "Java, Spring Boot, APIs, data, messaging, microservices and security: everything a backend engineer needs from SDE2 to SDE3.",
    modules: ["java", "spring", "web", "db", "cache", "msg", "dist", "micro", "sec", "test", "perf", "lead"] },
  { key: "devops", title: "DevOps",
    blurb: "Containers, Kubernetes, cloud, CI/CD, infrastructure as code, and keeping production observable and reliable.",
    modules: ["ops", "obs"] },
  { key: "dsa", title: "DSA",
    blurb: "Data structures and algorithms for interviews, each pattern animated on a small example.",
    modules: ["dsa"] },
  { key: "hld", title: "High-level design (HLD)",
    blurb: "System design from requirements to architecture: estimation, the interview framework, and case studies with every request path animated.",
    modules: ["hld"] },
  { key: "lld", title: "Low-level design (LLD)",
    blurb: "Object-oriented design that survives change: SOLID, design patterns, UML, and the classic LLD interview problems.",
    modules: ["lld"] },
  { key: "fde", title: "Forward Deployed Engineer", soon: true,
    blurb: "Building and deploying solutions directly with customers: discovery, integrating with their systems and data, shipping fast in their environment, and owning the outcome.",
    preview: [
      "Customer discovery: turning a vague problem into a scoped solution",
      "Integrating with customer systems: legacy APIs, files, databases, SSO",
      "Data pipelines and cleaning messy real-world data",
      "Deploying into customer environments: on-premise, private cloud, air-gapped",
      "Building on LLMs: retrieval, tool use, evaluation, guardrails",
      "Demos, pilots and proving value with metrics",
      "Feeding field learnings back into the core product"
    ],
    modules: [] }
];
