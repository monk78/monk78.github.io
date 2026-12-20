// Module 11, security.

lesson({
  id: "sec-authn", title: "Authentication vs authorization",
  intro: "A storekeeper at the Jhansi depot tries to approve a purchase order for Delhi. Two separate questions get asked: who are you, and are you allowed to do this?",
  w: 1240, h: 450,
  nodes: {
    user: {x: 130, y: 225, w: 190, t: "Storekeeper", s: "Priya, Jhansi"},
    authn: {x: 470, y: 110, w: 230, t: "Authentication", s: "who are you?"},
    authz: {x: 470, y: 340, w: 230, t: "Authorization", s: "may you do this?"},
    api: {x: 880, y: 225, w: 230, t: "Purchase API", s: "approve PO 88"}
  },
  edges: [["user","authn"],["authn","authz"],["authz","api"]],
  code: {
    authn: {f: "Authentication", l: "text", c: `Proves identity: password + OTP, SSO login, a client certificate.
Result: a verified identity (principal) and its attributes:
  sub = priya, roles = [STOREKEEPER], depot = JHS
Failure -> 401 Unauthorized (really "unauthenticated")`},
    authz: {f: "Authorization", l: "text", c: `Decides whether THIS identity may do THIS action on THIS resource:
approve PO 88 (depot DEL, amount ₹2.4 lakh)?
Rules: role must be STORE_MANAGER, depot must match, limit ₹1 lakh
Failure -> 403 Forbidden`},
    spring: {f: "In Spring Security", l: "java", c: `http.authorizeHttpRequests(a -> a
        .requestMatchers(HttpMethod.POST, "/pos/*/approve").hasRole("STORE_MANAGER")
        .anyRequest().authenticated())
    .oauth2ResourceServer(o -> o.jwt(withDefaults()));      // authentication

@PreAuthorize("@poPolicy.canApprove(authentication, #poId)")  // object-level check
public void approve(long poId) { ... }`},
    obj: {f: "Object-level checks", l: "text", c: `Role checks alone aren't enough: a STORE_MANAGER at Jhansi must not
approve Delhi's orders. Check ownership of the specific object
(depot, tenant, owner) in the service, on every request.
Missing this is the #1 API vulnerability (broken object level authorization).`},
    codes: {f: "Status codes", l: "text", c: `401: we don't know who you are (missing/expired/invalid credentials)
403: we know who you are, and the answer is no
404 instead of 403 when even revealing existence would leak information`}
  },
  steps: [
    {path: ["user", "authn"], chip: "SSO + OTP", code: "authn", hl: [0, 1, 2, 3], k: "Authentication",
     t: "Authentication establishes identity", b: "Priya logs in through SSO with a one-time code. The result is a verified identity with attributes: her username, roles and depot.",
     set: {authz: {cls: "dim"}, api: {cls: "dim"}, authn: {cls: "good"}}},
    {path: ["authn", "authz"], chip: "approve PO 88?", code: "authz", hl: [0, 1, 2, 3], k: "Authorization",
     t: "Authorization decides what that identity may do", b: "Approving PO 88 needs the store manager role, the same depot, and an amount within her limit. Priya is a storekeeper at a different depot.",
     key: "Authentication: who you are. Authorization: what you may do.", set: {authz: {cls: "bad", s: "no: role + depot"}}},
    {path: ["authz", "user"], chip: "403 Forbidden", code: "codes", hl: [0, 1, 2], k: "Status",
     t: "Return the right status code", b: "401 means we don't know who you are; 403 means we know and you're not allowed. Sometimes 404 avoids revealing that something exists.",
     set: {user: {cls: "bad", s: "403"}}},
    {path: ["user", "authn", "authz", "api"], chip: "hasRole + policy", code: "spring", hl: [0, 1, 2, 3, 5, 6], k: "Spring",
     t: "Spring separates the two cleanly", b: "The resource server validates the token (authentication); URL rules and method-level policies decide access (authorization).",
     set: {user: {cls: "", s: "Priya, Jhansi"}, authz: {cls: "good", s: "policy checks"}, api: {cls: ""}}},
    {path: ["authz", "api"], chip: "depot = DEL?", code: "obj", hl: [0, 1, 2, 3], k: "Object level",
     t: "Always check the specific object", b: "Role checks pass for any store manager, but each request must also confirm the object belongs to them: right depot, right tenant. Skipping this is the most common API flaw.",
     set: {api: {cls: "good"}}}
  ]
});

lesson({
  id: "sec-filters", title: "The Spring Security filter chain",
  intro: "Follow GET /api/jobs/731 with a bearer token through Spring Security's filters, before it ever reaches your controller.",
  w: 1260, h: 460,
  frames: [{x: 260, y: 36, w: 780, h: 400, label: "SecurityFilterChain (inside FilterChainProxy)"}],
  nodes: {
    req: {x: 120, y: 230, w: 180, t: "Request", s: "Bearer eyJ…"},
    cors: {x: 400, y: 110, w: 200, t: "CorsFilter", s: "preflights"},
    csrf: {x: 650, y: 110, w: 200, t: "CsrfFilter", s: "browser forms"},
    bearer: {x: 900, y: 110, w: 220, t: "BearerToken filter", s: "validates JWT"},
    ctx: {x: 900, y: 350, w: 220, t: "SecurityContext", s: "Authentication"},
    exc: {x: 650, y: 350, w: 200, t: "ExceptionTranslation", s: "401 / 403"},
    authz: {x: 400, y: 350, w: 200, t: "AuthorizationFilter", s: "rules"},
    ctrl: {x: 1170, y: 230, w: 160, t: "Controller", s: "finally"}
  },
  edges: [["req","cors"],["cors","csrf"],["csrf","bearer"],["bearer","ctx"],["ctx","exc"],["exc","authz"],["authz","ctrl"]],
  code: {
    entry: {f: "How it plugs in", l: "text", c: `Servlet container -> DelegatingFilterProxy -> FilterChainProxy
FilterChainProxy picks the first SecurityFilterChain whose matcher
fits the request (/api/** vs /admin/** can have different chains)
and runs its filters in a fixed order.`},
    config: {f: "SecurityConfig.java", l: "java", c: `@Bean
SecurityFilterChain api(HttpSecurity http) throws Exception {
    return http.securityMatcher("/api/**")
        .cors(withDefaults())
        .csrf(c -> c.disable())                     // stateless API with bearer tokens
        .sessionManagement(s -> s.sessionCreationPolicy(STATELESS))
        .oauth2ResourceServer(o -> o.jwt(withDefaults()))
        .authorizeHttpRequests(a -> a.anyRequest().authenticated())
        .build();
}`},
    bearer: {f: "Authentication", l: "text", c: `BearerTokenAuthenticationFilter reads "Authorization: Bearer ..."
JwtDecoder checks signature (JWKS from the issuer), exp, iss, aud
Success: a JwtAuthenticationToken is stored in the SecurityContext
Failure: 401 with WWW-Authenticate`},
    ctx: {f: "SecurityContext", l: "java", c: `Authentication auth = SecurityContextHolder.getContext().getAuthentication();
// or in a controller: @AuthenticationPrincipal Jwt jwt
// Thread-local by default: one per request thread`},
    authz: {f: "Authorization", l: "text", c: `AuthorizationFilter evaluates the authorizeHttpRequests rules.
Denied: AccessDeniedException -> ExceptionTranslationFilter turns it
into 403 (or 401 if not authenticated at all).
Method security (@PreAuthorize) runs later, around your service methods.`},
    debug: {f: "Debugging", l: "properties", c: `logging.level.org.springframework.security=TRACE
# logs every filter in order and why access was granted or denied
# @EnableWebSecurity(debug = true) prints the chain per request (dev only)`}
  },
  steps: [
    {path: ["req", "cors"], chip: "FilterChainProxy", code: "entry", hl: [0, 1, 2, 3], k: "Entry",
     t: "Security runs as servlet filters", b: "Before any controller, the request passes through FilterChainProxy, which chooses the matching SecurityFilterChain and runs its ordered filters.",
     set: {csrf: {cls: "dim"}, bearer: {cls: "dim"}, ctx: {cls: "dim"}, exc: {cls: "dim"}, authz: {cls: "dim"}, ctrl: {cls: "dim"}}},
    {path: ["cors", "csrf"], chip: "config", code: "config", hl: [0, 1, 2, 3, 4, 5, 6, 7, 8], k: "Config",
     t: "Your configuration builds the chain", b: "For a stateless API: CORS on, CSRF off (no cookies are used), no HTTP session, JWT authentication, and every request must be authenticated.",
     set: {cors: {cls: "good"}, csrf: {cls: "", s: "disabled for API"}}},
    {path: ["csrf", "bearer"], chip: "verify JWT", code: "bearer", hl: [0, 1, 2, 3], k: "Authenticate",
     t: "The bearer token filter authenticates", b: "It reads the Authorization header and validates the JWT's signature, expiry, issuer and audience. Invalid tokens get a 401 right here.",
     key: "Authentication happens in a filter, before your code.", set: {bearer: {cls: "good"}}},
    {path: ["bearer", "ctx"], chip: "Authentication", code: "ctx", hl: [0, 1, 2], k: "Context",
     t: "The result goes into the SecurityContext", b: "The authenticated principal is stored for this request, so later filters and your code can read it.",
     set: {ctx: {cls: "good"}}},
    {path: ["ctx", "exc", "authz"], chip: "rules", code: "authz", hl: [0, 1, 2, 3], k: "Authorize",
     t: "Authorization rules run last", b: "AuthorizationFilter checks the URL rules. A denial is turned into a 403 by ExceptionTranslationFilter. Method-level checks run later around your services.",
     set: {authz: {cls: "good"}, exc: {cls: ""}}},
    {path: ["authz", "ctrl"], chip: "allowed", code: "debug", hl: [0, 1, 2], k: "Controller",
     t: "Only then does the controller run", b: "When something is unexpectedly denied, TRACE logging for Spring Security shows every filter and decision.",
     set: {ctrl: {cls: "good"}}}
  ]
});

lesson({
  id: "sec-refresh", title: "Access tokens and refresh tokens",
  intro: "Short-lived access tokens limit damage if stolen; long-lived refresh tokens avoid constant logins. Watch them work together, including rotation and stolen-token detection.",
  w: 1240, h: 460,
  nodes: {
    app: {x: 140, y: 230, w: 200, t: "Mobile app", s: "stores tokens"},
    api: {x: 520, y: 100, w: 220, t: "Jobs API", s: "checks access token"},
    auth: {x: 520, y: 360, w: 220, t: "Auth server", s: "issues tokens"},
    family: {x: 930, y: 360, w: 240, t: "Refresh token family", s: "rotation chain"},
    thief: {x: 930, y: 100, w: 200, t: "Attacker", s: "stole a token"}
  },
  edges: [["app","api"],["app","auth"],["auth","family"],["thief","auth"]],
  code: {
    pair: {f: "Login returns two tokens", l: "json", c: `{
  "access_token": "eyJhbGciOi...",     // JWT, expires in 10 minutes
  "refresh_token": "rt_7Gk2...",        // opaque, expires in 30 days
  "expires_in": 600
}`},
    access: {f: "Access token", l: "text", c: `Sent on every API call. Verified locally by signature (no DB lookup).
Can't easily be revoked before expiry -> keep it SHORT (5-15 min).
If stolen, it's useful only for minutes.`},
    refresh: {f: "Refreshing", l: "http", c: `POST /oauth2/token
grant_type=refresh_token&refresh_token=rt_7Gk2...
-> new access token + NEW refresh token (rotation); old one is now used`},
    reuse: {f: "Reuse detection", l: "text", c: `Each refresh token can be used once.
If an already-used token is presented again, someone copied it:
revoke the WHOLE family -> both the attacker and the user must log in again.`},
    store: {f: "Storing them", l: "text", c: `Mobile: platform secure storage (Keychain / Android Keystore)
Browser SPA: prefer a backend-for-frontend holding tokens server-side
with an HttpOnly, Secure, SameSite cookie to the browser;
never localStorage for refresh tokens (readable by any injected script)`},
    revoke: {f: "Logout and revocation", l: "text", c: `Logout: revoke the refresh token family at the auth server
Password change / account disabled: revoke all families
Access tokens expire on their own within minutes`}
  },
  steps: [
    {path: ["app", "auth", "app"], chip: "login", code: "pair", hl: [0, 1, 2, 3, 4], k: "Two tokens",
     t: "Login returns an access token and a refresh token", b: "The access token is a short-lived JWT for API calls. The refresh token is long-lived, opaque, and only ever sent to the auth server.",
     set: {thief: {cls: "dim"}, family: {cls: "dim"}}},
    {path: ["app", "api"], chip: "Bearer (10 min)", code: "access", hl: [0, 1, 2], k: "Access",
     t: "Access tokens are checked without a lookup", b: "The API verifies the signature locally, which is fast and scalable. The trade-off: it can't be revoked early, so it lives only minutes.",
     key: "Short-lived access tokens make theft time-limited.", set: {api: {cls: "good"}}},
    {path: ["app", "auth", "family"], chip: "rotate", code: "refresh", hl: [0, 1, 2], k: "Refresh",
     t: "Refresh: swap the old refresh token for new tokens", b: "When the access token expires, the app sends its refresh token and gets a new access token and a new refresh token. The old refresh token is now spent.",
     set: {family: {cls: "good", s: "rt_1 → rt_2"}}},
    {path: ["thief", "auth", "family"], chip: "reused rt_1!", code: "reuse", hl: [0, 1, 2], k: "Reuse",
     t: "Reusing a spent refresh token reveals theft", b: "An attacker presents the old refresh token they copied. Because it was already used, the auth server knows the family is compromised and revokes it entirely.",
     set: {thief: {cls: "bad", s: "rejected"}, family: {cls: "bad", s: "family revoked"}}},
    {path: ["app"], chip: "secure storage", code: "store", hl: [0, 1, 2, 3, 4], k: "Storage",
     t: "Store tokens where scripts can't reach them", b: "Use the platform keystore on mobile. In browsers, keep tokens server-side in a BFF and give the browser an HttpOnly cookie.",
     set: {thief: {cls: "dim"}}},
    {path: ["app", "auth"], chip: "logout", code: "revoke", hl: [0, 1, 2], k: "Revoke",
     t: "Revocation targets refresh tokens", b: "Logging out or disabling an account revokes refresh token families. Outstanding access tokens expire within minutes.",
     set: {family: {cls: "", s: "revoked on logout"}}}
  ]
});

lesson({
  id: "sec-passwords", title: "Password storage: bcrypt and argon2",
  intro: "The users table leaks. With plain SHA-256 hashes, most passwords are cracked within hours. With a slow, salted hash like bcrypt or argon2, the attacker gets almost nothing.",
  w: 1240, h: 450,
  nodes: {
    pw: {x: 130, y: 225, w: 180, t: "Password", s: "Jhansi@2024"},
    sha: {x: 520, y: 100, w: 240, t: "SHA-256", s: "fast: billions/s"},
    bc: {x: 520, y: 350, w: 240, t: "bcrypt / argon2", s: "slow + salted"},
    gpu: {x: 930, y: 225, w: 230, t: "Attacker GPUs", s: "after a breach"}
  },
  edges: [["pw","sha"],["pw","bc"],["sha","gpu"],["bc","gpu"]],
  code: {
    plain: {f: "Never", l: "text", c: `Plain text: a breach exposes every password immediately
Encryption: whoever has the key (or steals it) can decrypt all of them
Passwords must be HASHED with a one-way function.`},
    fast: {f: "Why fast hashes fail", l: "text", c: `SHA-256 is designed to be fast: a GPU computes billions per second.
Without a salt, identical passwords share a hash, and precomputed
tables crack common ones instantly. Even salted, a fast hash lets
attackers try huge wordlists per user.`},
    salt: {f: "Salt", l: "text", c: `A random value per user, stored with the hash.
Same password, different users -> different hashes.
Defeats precomputed tables; attackers must attack each user separately.`},
    slow: {f: "Slow, adaptive hashing", l: "text", c: `bcrypt: cost factor (10 = 2^10 rounds); ~tens of ms per hash
argon2id: memory-hard (e.g. 19 MiB), resists GPU/ASIC parallelism
Tune so one hash takes ~100 ms on your servers: fine for a login,
crippling for an attacker trying billions of guesses.`},
    spring: {f: "In Spring Security", l: "java", c: `@Bean PasswordEncoder passwordEncoder() {
    return PasswordEncoderFactories.createDelegatingPasswordEncoder();  // bcrypt by default
}
// stored: {bcrypt}$2a$10$N9qo8uLOickgx2ZMRZoMye...
// {id} prefix lets you migrate to argon2 later: upgrade on next login`},
    more: {f: "Also", l: "text", c: `Check new passwords against breached-password lists
Rate-limit and lock out login attempts; offer MFA
Never log passwords (watch request logging!)`}
  },
  steps: [
    {path: ["pw"], chip: "never plain text", code: "plain", hl: [0, 1, 2], k: "Basics",
     t: "Store a one-way hash, never the password", b: "Plain text or reversible encryption means a breach exposes every password. Store only a one-way hash.",
     set: {sha: {cls: "dim"}, bc: {cls: "dim"}, gpu: {cls: "dim"}}},
    {path: ["pw", "sha", "gpu"], chip: "10^9 guesses/s", code: "fast", hl: [0, 1, 2, 3], k: "Fast hash",
     t: "Fast hashes are easy to brute-force", b: "SHA-256 is built for speed, so a stolen table can be attacked with billions of guesses per second. Common passwords fall almost instantly.",
     set: {sha: {cls: "bad"}, gpu: {cls: "bad", s: "cracks most in hours"}}},
    {path: ["pw", "bc"], chip: "random salt", code: "salt", hl: [0, 1, 2], k: "Salt",
     t: "A unique salt per user", b: "Mixing a random salt into each hash means identical passwords look different and precomputed tables are useless.",
     set: {sha: {cls: "dim"}, gpu: {cls: "dim", s: "after a breach"}, bc: {cls: "good"}}},
    {path: ["bc", "gpu"], chip: "~100 ms per guess", code: "slow", hl: [0, 1, 2, 3], k: "Slow",
     t: "Slow hashing makes guessing expensive", b: "bcrypt and argon2 are deliberately slow and tunable; argon2 also needs lots of memory. One login costs 100 ms, but billions of guesses become impractical.",
     key: "Use a slow, salted, adaptive hash: bcrypt or argon2id.", set: {gpu: {cls: "good", s: "barely progresses"}}},
    {path: ["pw", "bc"], chip: "{bcrypt}$2a$10$…", code: "spring", hl: [0, 1, 2, 3, 4], k: "Spring",
     t: "Spring's delegating encoder", b: "It hashes with bcrypt by default and stores the algorithm id with the hash, so you can move to argon2 later and upgrade users as they log in."},
    {path: ["pw"], chip: "MFA, lockout", code: "more", hl: [0, 1, 2], k: "Also",
     t: "Defence in depth around passwords", b: "Block known-breached passwords, rate-limit logins, offer MFA, and never log passwords."}
  ]
});

lesson({
  id: "sec-rbac", title: "Role- and permission-based access",
  intro: "Technicians, supervisors and store managers need different powers across 20 depots. Model roles as bundles of permissions, add attribute checks, and keep the rules in one place.",
  w: 1240, h: 460,
  nodes: {
    user: {x: 130, y: 230, w: 190, t: "User", s: "Ravi"},
    roles: {x: 470, y: 120, w: 220, t: "Roles", s: "SUPERVISOR @ JHS"},
    perms: {x: 470, y: 340, w: 220, t: "Permissions", s: "job:close, po:view"},
    policy: {x: 860, y: 230, w: 230, t: "Policy check", s: "permission + attributes"},
    res: {x: 1140, y: 230, w: 160, t: "Job 731", s: "depot JHS"}
  },
  edges: [["user","roles"],["roles","perms"],["perms","policy"],["policy","res"]],
  code: {
    roles: {f: "Roles bundle permissions", l: "text", c: `TECHNICIAN     job:view, task:update, part:request
SUPERVISOR     + job:assign, job:close
STORE_MANAGER  part:issue, po:create, po:approve(<= ₹1 lakh)
Code checks PERMISSIONS, not role names: adding a role is data, not code.`},
    jwt: {f: "Carrying them", l: "json", c: `{ "sub": "ravi", "depot": "JHS",
  "roles": ["SUPERVISOR"],
  "scope": "job:view job:assign job:close" }
// Keep tokens small: for many permissions, look them up server-side (cached)`},
    spring: {f: "Checking in Spring", l: "java", c: `@PreAuthorize("hasAuthority('SCOPE_job:close') and @depots.same(authentication, #jobId)")
public void close(long jobId) { ... }

@Component("depots")
class DepotPolicy {
    boolean same(Authentication a, long jobId) {
        return jobs.depotOf(jobId).equals(((Jwt) a.getPrincipal()).getClaimAsString("depot"));
    }
}`},
    abac: {f: "Attributes (ABAC)", l: "text", c: `Some rules depend on attributes, not just roles:
same depot, amount under the user's limit, during shift hours,
job not already closed. Express them as policies next to the domain.
Big systems: a policy engine (OPA, Cedar) with rules as code.`},
    pitfalls: {f: "Pitfalls", l: "text", c: `Checking only in the UI (hidden buttons are not security)
if (role == "ADMIN") scattered everywhere
Forgetting list endpoints: filter results by depot too
Never trust a depot or role sent in the request body`}
  },
  steps: [
    {path: ["user", "roles"], chip: "SUPERVISOR", code: "roles", hl: [0, 1, 2, 3, 4], k: "Roles",
     t: "Roles are bundles of permissions", b: "Users get roles; roles grant permissions. Code checks permissions like job:close, so creating a new role is configuration, not a code change.",
     set: {perms: {cls: "dim"}, policy: {cls: "dim"}, res: {cls: "dim"}, roles: {cls: "good"}}},
    {path: ["roles", "perms"], chip: "scope claim", code: "jwt", hl: [0, 1, 2, 3, 4], k: "Carry",
     t: "The token carries identity and permissions", b: "Roles, scopes and the user's depot travel in the access token. For large permission sets, look them up server-side and cache them.",
     set: {perms: {cls: "good"}}},
    {path: ["perms", "policy", "res"], chip: "job:close + depot", code: "spring", hl: [0, 1, 3, 4, 5, 6, 7, 8], k: "Check",
     t: "Combine permissions with object attributes", b: "Closing job 731 requires the job:close permission and the job being in Ravi's depot. The policy lives in one named bean, used by every endpoint that needs it.",
     key: "Permission says what kind of action; attributes say on which objects.", set: {policy: {cls: "good"}, res: {cls: "good"}}},
    {path: ["policy"], chip: "amount ≤ limit", code: "abac", hl: [0, 1, 2, 3, 4], k: "ABAC",
     t: "Attribute-based rules capture real policy", b: "Limits, shifts and states are attributes. Keep these rules close to the domain, or in a policy engine for large organisations."},
    {path: ["user", "res"], chip: "hidden button ≠ secure", code: "pitfalls", hl: [0, 1, 2, 3], k: "Pitfalls",
     t: "Enforce on the server, everywhere", b: "Hiding buttons in the UI protects nothing. Filter list endpoints by depot too, and never trust role or depot values sent by the client.",
     set: {res: {cls: "bad", s: "check server-side"}}}
  ]
});

lesson({
  id: "sec-owasp", title: "OWASP API Top 10",
  intro: "The OWASP API Security Top 10 (2023) lists the most common ways APIs get breached. Here are the ones that bite Spring Boot services most, each shown on the jobs API.",
  w: 1240, h: 470,
  nodes: {
    attacker: {x: 130, y: 235, w: 190, t: "Attacker", s: "valid account"},
    bola: {x: 560, y: 70, w: 280, t: "API1 BOLA", s: "GET /jobs/732 (not mine)"},
    prop: {x: 560, y: 170, w: 280, t: "API3 Object properties", s: "\"status\": \"APPROVED\""},
    res: {x: 560, y: 270, w: 280, t: "API4 Resource use", s: "?limit=1000000"},
    bfla: {x: 560, y: 370, w: 280, t: "API5 Function level", s: "DELETE /admin/users"},
    ssrf: {x: 1040, y: 170, w: 220, t: "API7 SSRF", s: "fetch my URL"},
    more: {x: 1040, y: 330, w: 220, t: "Others", s: "auth, config, inventory"}
  },
  edges: [["attacker","bola"],["attacker","prop"],["attacker","res"],["attacker","bfla"],["attacker","ssrf"]],
  code: {
    bola: {f: "API1: Broken Object Level Authorization", l: "java", c: `// Vulnerable: any logged-in user can read any job by changing the id
@GetMapping("/jobs/{id}") JobDto get(@PathVariable long id) { return jobs.get(id); }

// Fixed: scope every lookup to what the caller may see
return jobs.findByIdAndDepot(id, currentUser.depot()).orElseThrow(NotFound::new);`},
    prop: {f: "API3: Broken Object Property Level Authorization", l: "java", c: `// Vulnerable: binding the request straight onto the entity (mass assignment)
PATCH /jobs/731 {"title": "x", "status": "APPROVED", "approvedBy": 1}
// Fixed: a request DTO with only editable fields; response DTOs
// that leave out internal fields (cost price, other users' data)`},
    res: {f: "API4: Unrestricted Resource Consumption", l: "text", c: `?limit=1000000, 50 MB uploads, expensive search with no timeout
Fix: cap page sizes and body sizes, timeouts, rate limits per key,
quotas for costly operations (SMS sends, exports)`},
    bfla: {f: "API5: Broken Function Level Authorization", l: "text", c: `Admin endpoints reachable by normal users because only the UI hides them
Fix: deny by default; explicit role rules for every admin/internal route`},
    ssrf: {f: "API7: Server Side Request Forgery", l: "text", c: `"Import supplier catalogue from URL" -> attacker supplies
http://169.254.169.254/... (cloud metadata) or internal admin URLs
Fix: allow-list hosts, block private IP ranges, no redirects, separate egress`},
    rest: {f: "The rest of the list", l: "text", c: `API2  Broken Authentication (weak tokens, no rate limit on login)
API6  Unrestricted Access to Sensitive Business Flows (bots buying stock)
API8  Security Misconfiguration (verbose errors, open actuator, CORS *)
API9  Improper Inventory Management (forgotten old API versions)
API10 Unsafe Consumption of APIs (trusting third-party responses blindly)`}
  },
  steps: [
    {path: ["attacker", "bola"], chip: "id 731 → 732", code: "bola", hl: [0, 1, 3, 4], k: "API1",
     t: "Number one: object level authorization", b: "A logged-in user changes the id in the URL and reads another depot's job. Every lookup must be scoped to what the caller may access.",
     key: "Every object access needs an ownership check.", set: {prop: {cls: "dim"}, res: {cls: "dim"}, bfla: {cls: "dim"}, ssrf: {cls: "dim"}, more: {cls: "dim"}, bola: {cls: "bad"}}},
    {path: ["attacker", "prop"], chip: "mass assignment", code: "prop", hl: [0, 1, 2, 3], k: "API3",
     t: "Object properties: mass assignment and over-exposure", b: "Binding request JSON directly onto entities lets users set fields like status. Use explicit request and response DTOs.",
     set: {bola: {cls: "good"}, prop: {cls: "bad"}}},
    {path: ["attacker", "res"], chip: "limit=1000000", code: "res", hl: [0, 1, 2], k: "API4",
     t: "Unbounded resource use", b: "Huge page sizes, uploads and expensive operations can take a service down or run up costs. Cap and rate-limit everything.",
     set: {prop: {cls: "good"}, res: {cls: "bad"}}},
    {path: ["attacker", "bfla"], chip: "/admin/…", code: "bfla", hl: [0, 1], k: "API5",
     t: "Function level authorization", b: "Admin functions hidden only in the UI are still callable. Deny by default and protect every privileged route explicitly.",
     set: {res: {cls: "good"}, bfla: {cls: "bad"}}},
    {path: ["attacker", "ssrf"], chip: "169.254.169.254", code: "ssrf", hl: [0, 1, 2], k: "API7",
     t: "SSRF: the server fetches what the attacker asks", b: "Features that fetch user-supplied URLs can be pointed at internal services or cloud metadata. Allow-list destinations and block private ranges.",
     set: {bfla: {cls: "good"}, ssrf: {cls: "bad"}}},
    {path: ["attacker", "more"], chip: "API2, 6, 8, 9, 10", code: "rest", hl: [0, 1, 2, 3, 4], k: "The rest",
     t: "Know the whole list", b: "Weak authentication, abuse of business flows, misconfiguration, forgotten old versions and trusting third-party APIs round out the list.",
     set: {ssrf: {cls: "good"}, more: {cls: ""}}}
  ]
});

lesson({
  id: "sec-secrets", title: "Secrets management",
  intro: "A database password committed to Git three years ago is still valid today. Move secrets into a manager, give services identities instead of keys, and rotate everything.",
  w: 1240, h: 460,
  nodes: {
    git: {x: 140, y: 110, w: 200, t: "Git repo", s: "application.yml"},
    sm: {x: 520, y: 230, w: 230, t: "Secret Manager", s: "versioned, audited"},
    pod: {x: 900, y: 230, w: 220, t: "Service pod", s: "workload identity"},
    iam: {x: 520, y: 400, w: 230, t: "IAM", s: "who may read what"},
    db: {x: 1150, y: 110, w: 170, t: "Database", s: "rotated creds"}
  },
  edges: [["git","sm"],["sm","pod"],["iam","sm"],["pod","db"]],
  code: {
    leak: {f: "The leak", l: "yaml", c: `spring:
  datasource:
    password: Prod#Pass2023     # in Git history forever, in every clone,
                                # in CI logs, readable by every developer`},
    found: {f: "If it's already leaked", l: "text", c: `1. ROTATE the secret first (deleting the commit doesn't un-leak it)
2. Check access logs for misuse
3. Then clean history if needed, and add secret scanning
   (gitleaks / GitHub secret scanning) to CI and pre-commit hooks`},
    sm: {f: "Secret manager", l: "text", c: `GCP Secret Manager / AWS Secrets Manager / HashiCorp Vault:
encrypted at rest, versioned, access logged, fine-grained IAM.
Apps fetch at startup (or mounted via CSI / External Secrets).`},
    identity: {f: "Identities instead of keys", l: "text", c: `GKE Workload Identity: the pod's Kubernetes service account maps to
a cloud IAM identity. No JSON key file to steal or rotate.
The pod may read jobs-db-password and nothing else (least privilege).`},
    rotate: {f: "Rotation", l: "text", c: `Rotate on a schedule and on any suspicion.
Dual credentials during rotation (old + new valid) avoid downtime.
Even better: short-lived dynamic credentials (Vault DB engine,
Cloud SQL IAM auth) that expire on their own.`},
    hygiene: {f: "Hygiene", l: "text", c: `Never log secrets; mask them in error messages and actuator /env
Separate secrets per environment; dev never holds prod secrets
Alert on unusual secret access`}
  },
  steps: [
    {path: ["git"], chip: "password in Git", code: "leak", hl: [0, 1, 2, 3, 4], k: "The leak",
     t: "Secrets in code spread everywhere", b: "A password in a config file lives in every clone, every fork and the Git history, and often in CI logs too.",
     set: {sm: {cls: "dim"}, pod: {cls: "dim"}, iam: {cls: "dim"}, git: {cls: "bad"}}},
    {path: ["git", "db"], chip: "rotate first", code: "found", hl: [0, 1, 2, 3], k: "Respond",
     t: "A leaked secret must be rotated", b: "Deleting the commit doesn't help; copies exist. Rotate immediately, check for misuse, then add secret scanning so it doesn't happen again.",
     key: "Leaked means rotate, not delete.", set: {db: {cls: "good", s: "password rotated"}}},
    {path: ["git", "sm", "pod"], chip: "fetch at runtime", code: "sm", hl: [0, 1, 2], k: "Manager",
     t: "Keep secrets in a secret manager", b: "Secrets live encrypted, versioned and audited in a manager. Services fetch them at runtime.",
     set: {git: {cls: "", s: "no secrets"}, sm: {cls: "good"}, pod: {cls: ""}}},
    {path: ["iam", "sm", "pod"], chip: "workload identity", code: "identity", hl: [0, 1, 2], k: "Identity",
     t: "Give workloads identities, not key files", b: "With workload identity, the pod itself is an IAM principal allowed to read exactly its own secrets. There's no long-lived key to leak.",
     set: {iam: {cls: "good"}, pod: {cls: "good"}}},
    {path: ["sm", "pod", "db"], chip: "short-lived creds", code: "rotate", hl: [0, 1, 2, 3], k: "Rotate",
     t: "Rotate regularly, or use credentials that expire", b: "Scheduled rotation with overlapping credentials avoids downtime; dynamic credentials that expire automatically are better still."},
    {path: ["pod"], chip: "mask in logs", code: "hygiene", hl: [0, 1, 2], k: "Hygiene",
     t: "Keep secrets out of logs and other environments", b: "Mask secrets everywhere they could be printed, separate them per environment, and alert on unusual access."}
  ]
});

lesson({
  id: "sec-oauth", title: "OAuth 2.0 and OpenID Connect with PKCE",
  intro: "The technician app signs users in through the company's identity provider. Follow the authorization code flow with PKCE, step by step, and see what each token is for.",
  w: 1260, h: 470,
  nodes: {
    user: {x: 120, y: 120, w: 170, t: "Technician", s: "taps Sign in"},
    app: {x: 120, y: 360, w: 170, t: "Mobile app", s: "public client"},
    idp: {x: 560, y: 120, w: 230, t: "Identity provider", s: "authorize + token"},
    api: {x: 560, y: 360, w: 230, t: "Jobs API", s: "resource server"},
    tokens: {x: 1000, y: 240, w: 240, t: "Tokens", s: "ID + access + refresh"}
  },
  edges: [["user","idp"],["app","idp"],["idp","tokens"],["app","api"]],
  code: {
    roles: {f: "Who's who", l: "text", c: `Resource owner:       the technician
Client:               the mobile app (a PUBLIC client: can't keep a secret)
Authorization server: the identity provider (Keycloak, Okta, Google, Entra)
Resource server:      the Jobs API
OAuth 2.0 = delegated authorization. OIDC adds authentication (an ID token).`},
    pkce: {f: "1. Start: PKCE challenge", l: "text", c: `App creates a random code_verifier (kept on the device)
code_challenge = BASE64URL(SHA256(code_verifier))
Opens the system browser:
GET /authorize?response_type=code&client_id=tech-app
   &redirect_uri=com.acme.tech:/cb&scope=openid profile jobs.read
   &state=xyz&code_challenge=...&code_challenge_method=S256`},
    login: {f: "2. User signs in at the IdP", l: "text", c: `Password + MFA happen on the IdP's page, never in the app.
IdP redirects back: com.acme.tech:/cb?code=SplxlOBe...&state=xyz
App checks state matches (prevents CSRF / mix-ups).`},
    exchange: {f: "3. Exchange code for tokens", l: "http", c: `POST /token
grant_type=authorization_code&code=SplxlOBe...
&redirect_uri=com.acme.tech:/cb&client_id=tech-app
&code_verifier=dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk
-- IdP hashes the verifier; must match the challenge from step 1.
-- A stolen code alone is useless without the verifier.`},
    tokens: {f: "What comes back", l: "text", c: `id_token      JWT about the USER for the app (OIDC): sub, name, email
access_token  for the API (audience = jobs-api); short-lived
refresh_token to get new access tokens
The app must not send the ID token to APIs; APIs accept access tokens.`},
    api: {f: "Calling the API", l: "text", c: `Authorization: Bearer <access_token>
Jobs API (Spring resource server) validates issuer, audience,
expiry and signature via the IdP's JWKS, then checks scopes.`},
    avoid: {f: "Avoid", l: "text", c: `Implicit flow (tokens in URL fragments): deprecated
Resource owner password grant (app collects the password): removed in OAuth 2.1
Embedded web views for login: use the system browser`}
  },
  steps: [
    {path: ["user", "idp"], chip: "roles", code: "roles", hl: [0, 1, 2, 3, 4], k: "Roles",
     t: "Four parties, two protocols", b: "OAuth 2.0 lets the app act for the user on the API. OpenID Connect adds a standard way to learn who the user is. The mobile app is a public client: it can't keep a secret.",
     set: {api: {cls: "dim"}, tokens: {cls: "dim"}}},
    {path: ["app", "idp"], chip: "code_challenge", code: "pkce", hl: [0, 1, 2, 3, 4, 5, 6], k: "Authorize",
     t: "Start with a PKCE challenge", b: "The app makes a random secret, the code verifier, and sends only its hash with the authorization request, opened in the system browser.",
     set: {app: {cls: "good"}}},
    {path: ["user", "idp", "app"], chip: "code + state", code: "login", hl: [0, 1, 2], k: "Login",
     t: "The user signs in at the identity provider", b: "Credentials and MFA are entered on the provider's page; the app never sees the password. The provider redirects back with a one-time code.",
     key: "Users authenticate with the identity provider, not your app.", set: {idp: {cls: "good"}}},
    {path: ["app", "idp", "tokens"], chip: "code + verifier", code: "exchange", hl: [0, 1, 2, 3, 4, 5], k: "Exchange",
     t: "Exchange the code, proving PKCE", b: "The app swaps the code for tokens, sending the original verifier. The provider checks it hashes to the earlier challenge, so an intercepted code is useless to anyone else.",
     set: {tokens: {cls: "good"}}},
    {path: ["tokens", "app"], chip: "id / access / refresh", code: "tokens", hl: [0, 1, 2, 3], k: "Tokens",
     t: "Each token has one job", b: "The ID token tells the app who signed in. The access token is for the API. The refresh token renews access. Never send ID tokens to APIs."},
    {path: ["app", "api"], chip: "Bearer access token", code: "api", hl: [0, 1, 2], k: "API",
     t: "The API validates access tokens", b: "The resource server checks issuer, audience, expiry and signature using the provider's public keys, then checks scopes.",
     set: {api: {cls: "good"}}},
    {path: ["app", "idp"], chip: "no implicit flow", code: "avoid", hl: [0, 1, 2], k: "Avoid",
     t: "Use the code flow with PKCE everywhere", b: "Implicit and password grants are deprecated or removed. Authorization code with PKCE is the standard for mobile, browser and even server apps."}
  ]
});

lesson({
  id: "sec-tls", title: "TLS and mutual TLS",
  intro: "What actually happens when the app connects to https://api.acme.com, and how mutual TLS lets two services prove their identities to each other.",
  w: 1240, h: 460,
  nodes: {
    client: {x: 150, y: 230, w: 210, t: "Client", s: "browser / service"},
    server: {x: 600, y: 230, w: 220, t: "Server", s: "api.acme.com"},
    ca: {x: 600, y: 400, w: 220, t: "Certificate authority", s: "trusted root"},
    keys: {x: 1030, y: 100, w: 220, t: "Session keys", s: "symmetric, per connection"},
    mtls: {x: 1030, y: 360, w: 220, t: "Client certificate", s: "mutual TLS"}
  },
  edges: [["client","server"],["server","ca"],["server","keys"],["client","mtls"]],
  code: {
    why: {f: "What TLS gives you", l: "text", c: `Confidentiality: nobody on the network can read the traffic
Integrity: nobody can alter it undetected
Server authentication: you're really talking to api.acme.com`},
    hello: {f: "TLS 1.3 handshake (simplified)", l: "text", c: `ClientHello: supported ciphers + a key share (ECDHE)
ServerHello: chosen cipher + its key share
Both derive the same secret (Diffie-Hellman); everything after is encrypted
Server sends its certificate + a signature proving it holds the private key
1 round trip before application data (0-RTT on resumption)`},
    cert: {f: "Certificate validation", l: "text", c: `Certificate: subject api.acme.com, public key, issuer, validity dates
Client checks: chain up to a trusted root CA, hostname matches,
not expired, not revoked. Fail any -> connection refused.`},
    sym: {f: "Session keys", l: "text", c: `Asymmetric crypto only for the handshake; bulk data uses fast
symmetric encryption (AES-GCM / ChaCha20) with per-session keys.
Ephemeral keys give forward secrecy: a stolen server key later
can't decrypt recorded old sessions.`},
    mtls: {f: "Mutual TLS", l: "text", c: `Server also asks for a CLIENT certificate.
Both sides prove identity: "this is really jobs-svc calling inventory".
Used for service-to-service auth (service meshes automate it),
partner integrations, and device fleets.`},
    ops: {f: "Operating TLS", l: "text", c: `Automate certificate issuance/renewal (cert-manager, ACME/Let's Encrypt)
Alert well before expiry (expired certs cause real outages)
TLS 1.2+ only; HSTS for websites`}
  },
  steps: [
    {path: ["client", "server"], chip: "https://", code: "why", hl: [0, 1, 2], k: "Purpose",
     t: "TLS protects data in transit", b: "It keeps traffic private and unaltered, and proves the server is who it claims to be.",
     set: {ca: {cls: "dim"}, keys: {cls: "dim"}, mtls: {cls: "dim"}}},
    {path: ["client", "server", "client"], chip: "key shares", code: "hello", hl: [0, 1, 2, 3, 4], k: "Handshake",
     t: "The handshake agrees on a shared secret", b: "Client and server exchange key shares and both derive the same secret without ever sending it. In TLS 1.3 this takes one round trip.",
     set: {server: {cls: "good"}}},
    {path: ["server", "ca"], chip: "verify chain", code: "cert", hl: [0, 1, 2], k: "Certificate",
     t: "The client verifies the server's certificate", b: "The certificate must chain to a trusted authority, match the hostname and be valid. That's what stops an attacker impersonating the server.",
     key: "Encryption without authentication protects you from nobody.", set: {ca: {cls: "good"}}},
    {path: ["server", "keys"], chip: "AES-GCM", code: "sym", hl: [0, 1, 2, 3], k: "Session keys",
     t: "Data flows under fast symmetric keys", b: "After the handshake, traffic is encrypted with per-session symmetric keys. Ephemeral key exchange gives forward secrecy.",
     set: {keys: {cls: "good"}}},
    {path: ["client", "mtls", "server"], chip: "client cert", code: "mtls", hl: [0, 1, 2, 3], k: "mTLS",
     t: "Mutual TLS: both sides present certificates", b: "The server also verifies a client certificate, so each service knows exactly which service is calling. Service meshes issue and rotate these automatically.",
     set: {mtls: {cls: "good"}}},
    {path: ["server", "ca"], chip: "auto-renew", code: "ops", hl: [0, 1, 2], k: "Operate",
     t: "Automate certificates", b: "Expired certificates are a classic outage. Automate renewal and alert well ahead of expiry."}
  ]
});

lesson({
  id: "sec-tenant", title: "Multi-tenant data isolation",
  intro: "The platform serves several railway zones as separate customers in one deployment. One missing WHERE clause would show one zone's data to another. Make isolation hard to get wrong.",
  w: 1240, h: 460,
  nodes: {
    req: {x: 130, y: 230, w: 190, t: "Request", s: "tenant: north-zone"},
    ctx: {x: 460, y: 230, w: 210, t: "Tenant context", s: "from the token"},
    shared: {x: 860, y: 100, w: 240, t: "Shared tables", s: "tenant_id column"},
    schema: {x: 860, y: 230, w: 240, t: "Schema per tenant", s: "north.jobs"},
    dbper: {x: 860, y: 360, w: 240, t: "DB per tenant", s: "strongest isolation"}
  },
  edges: [["req","ctx"],["ctx","shared"],["ctx","schema"],["ctx","dbper"]],
  code: {
    ctx: {f: "Where the tenant comes from", l: "text", c: `From the authenticated token (claim "tenant"), never from a header
or body the client controls. Stored in a request-scoped context
and propagated to async work and outgoing messages.`},
    models: {f: "Three models", l: "text", c: `Shared tables + tenant_id   cheapest, most tenants; isolation by query
Schema per tenant           moderate; per-tenant backup/restore easier
Database per tenant         strongest, costly; for large/regulated tenants
Often a mix: small tenants shared, big ones dedicated.`},
    rls: {f: "Enforce it in the database (PostgreSQL RLS)", l: "sql", c: `ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON jobs
  USING (tenant_id = current_setting('app.tenant_id')::uuid);
-- app sets it per transaction:
SET LOCAL app.tenant_id = '…north-zone uuid…';
-- a query that forgets WHERE tenant_id = ... still sees only its tenant`},
    hib: {f: "Or in the ORM", l: "java", c: `@Entity @FilterDef(name = "tenant", parameters = @ParamDef(name = "id", type = UUID.class))
@Filter(name = "tenant", condition = "tenant_id = :id")
class Job { ... }
// Hibernate 6: @TenantId on a field + CurrentTenantIdentifierResolver`},
    leaks: {f: "Other leak paths", l: "text", c: `Caches: include the tenant in every key (jobs:{tenant}:731)
Search indexes, file storage paths, logs, exports, analytics
Background jobs: run with the tenant explicitly set
Tests: automated cross-tenant access tests on every endpoint`},
    noisy: {f: "Noisy neighbours", l: "text", c: `One tenant's heavy report shouldn't slow others:
per-tenant rate limits, quotas, separate queues for big tenants.`}
  },
  steps: [
    {path: ["req", "ctx"], chip: "tenant from token", code: "ctx", hl: [0, 1, 2], k: "Context",
     t: "Take the tenant from authentication, never from input", b: "The tenant comes from a verified token claim and is held in a request-scoped context. A tenant id the client can set is an open door.",
     set: {shared: {cls: "dim"}, schema: {cls: "dim"}, dbper: {cls: "dim"}, ctx: {cls: "good"}}},
    {path: ["ctx", "shared", "ctx", "schema", "ctx", "dbper"], chip: "3 models", code: "models", hl: [0, 1, 2, 3, 4], k: "Models",
     t: "Choose an isolation model", b: "Shared tables with a tenant column are cheapest; a schema or database per tenant isolates more strongly at higher cost. Many platforms mix them by tenant size.",
     set: {shared: {cls: ""}, schema: {cls: ""}, dbper: {cls: ""}}},
    {path: ["ctx", "shared"], chip: "row level security", code: "rls", hl: [0, 1, 2, 3, 4, 5, 6], k: "Enforce",
     t: "Enforce isolation below the application", b: "PostgreSQL row level security filters every query by the tenant set for the transaction. Even a forgotten WHERE clause can't return another tenant's rows.",
     key: "Make the safe path the default, enforced by the database.", set: {shared: {cls: "good"}}},
    {path: ["ctx", "shared"], chip: "@TenantId", code: "hib", hl: [0, 1, 2, 3], k: "ORM",
     t: "The ORM can add filters too", b: "Hibernate's tenant filters or @TenantId add the condition automatically. Database-level enforcement is the stronger backstop."},
    {path: ["ctx"], chip: "caches, files, logs", code: "leaks", hl: [0, 1, 2, 3], k: "Leaks",
     t: "Isolation applies beyond the database", b: "Cache keys, search indexes, files, exports and background jobs all need the tenant. Automated cross-tenant tests catch regressions.",
     set: {ctx: {cls: "bad", s: "cache key missing tenant?"}}},
    {path: ["req", "ctx"], chip: "quotas", code: "noisy", hl: [0, 1], k: "Fairness",
     t: "Protect tenants from each other's load", b: "Per-tenant limits and separate queues stop one tenant's heavy workload from slowing everyone else.",
     set: {ctx: {cls: "good", s: "from the token"}}}
  ]
});

lesson({
  id: "sec-zerotrust", title: "Zero-trust networking basics",
  intro: "An attacker compromises one pod. In a flat, trusted network they can reach every database and service. Zero trust assumes the network is hostile and checks every request.",
  w: 1240, h: 460,
  nodes: {
    attacker: {x: 130, y: 230, w: 190, t: "Compromised pod", s: "reports-svc"},
    net: {x: 470, y: 230, w: 210, t: "Network", s: "flat? or segmented"},
    jobs: {x: 860, y: 100, w: 220, t: "jobs-svc", s: "mTLS + authz"},
    db: {x: 860, y: 230, w: 220, t: "payments DB", s: "not reachable"},
    admin: {x: 860, y: 360, w: 220, t: "Admin tools", s: "via identity proxy"}
  },
  edges: [["attacker","net"],["net","jobs"],["net","db"],["net","admin"]],
  code: {
    old: {f: "Perimeter security", l: "text", c: `Strong firewall outside; everything inside trusts everything else.
Once inside (a vulnerable pod, a phished laptop), an attacker
moves laterally: any service, any database, plain HTTP.`},
    principles: {f: "Zero-trust principles", l: "text", c: `Never trust the network location; verify explicitly every request
Least privilege for every identity (people, services, devices)
Assume breach: limit blast radius, log and monitor everything`},
    ident: {f: "Service identity", l: "text", c: `Every workload has a cryptographic identity (mTLS certificate, SPIFFE ID)
jobs-svc accepts calls only from identities its policy allows:
  reports-svc may call GET /jobs/summary, nothing else`},
    netpol: {f: "Network segmentation", l: "yaml", c: `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: payments-db-ingress }
spec:
  podSelector: { matchLabels: { app: payments-db } }
  ingress:
    - from: [ { podSelector: { matchLabels: { app: payments-svc } } } ]
# default-deny everything else`},
    people: {f: "People and admin access", l: "text", c: `No VPN-means-trusted: admin tools behind an identity-aware proxy
(SSO + MFA + device checks per request), just-in-time elevated access,
every action audited.`}
  },
  steps: [
    {path: ["attacker", "net", "db", "attacker", "net", "jobs"], chip: "lateral movement", code: "old", hl: [0, 1, 2], k: "Perimeter",
     t: "A trusted interior lets attackers roam", b: "With only a perimeter firewall, one compromised pod can reach every service and database inside.",
     set: {db: {cls: "bad", s: "reachable!"}, jobs: {cls: "bad", s: "trusts the network"}, admin: {cls: "bad", s: "open on VPN"}}},
    {path: ["net"], chip: "never trust, verify", code: "principles", hl: [0, 1, 2], k: "Principles",
     t: "Zero trust: location grants nothing", b: "Every request is authenticated and authorised on its own merits, privileges are minimal, and the design assumes something is already compromised.",
     key: "Being on the network is not a credential."},
    {path: ["attacker", "net", "jobs"], chip: "identity: reports-svc", code: "ident", hl: [0, 1, 2], k: "Identity",
     t: "Services authenticate each other", b: "With mTLS identities, jobs-svc knows the caller is reports-svc and lets it call only the summary endpoint it needs.",
     set: {jobs: {cls: "good", s: "allow: summary only"}}},
    {path: ["attacker", "net", "db"], chip: "NetworkPolicy", code: "netpol", hl: [0, 1, 2, 3, 4, 5, 6, 7, 8], k: "Segment",
     t: "Default-deny network policies", b: "Network policies allow the payments database to accept connections only from payments-svc. The compromised pod can't even open a socket to it.",
     set: {db: {cls: "good", s: "not reachable"}, net: {cls: "good", s: "segmented"}}},
    {path: ["attacker", "net", "admin"], chip: "SSO + MFA + device", code: "people", hl: [0, 1, 2], k: "People",
     t: "The same rules apply to people", b: "Admin tools sit behind an identity-aware proxy checking user, MFA and device on every request, with temporary elevated access and full audit logs.",
     set: {admin: {cls: "good", s: "via identity proxy"}, attacker: {cls: "bad", s: "contained"}}}
  ]
});

lesson({
  id: "sec-audit", title: "Audit logging and compliance",
  intro: "An auditor asks: who approved purchase order 88, when, from where, and what changed? Application logs can't answer reliably. A proper audit trail can.",
  w: 1240, h: 460,
  nodes: {
    action: {x: 140, y: 230, w: 200, t: "Sensitive action", s: "approve PO 88"},
    svc: {x: 480, y: 230, w: 210, t: "Service", s: "writes audit event"},
    store: {x: 860, y: 110, w: 240, t: "Audit store", s: "append-only"},
    siem: {x: 860, y: 350, w: 240, t: "SIEM / alerts", s: "suspicious patterns"},
    auditor: {x: 1140, y: 230, w: 160, t: "Auditor", s: "queries"}
  },
  edges: [["action","svc"],["svc","store"],["svc","siem"],["store","auditor"]],
  code: {
    what: {f: "What to audit", l: "text", c: `Authentication: logins, failures, MFA changes, password resets
Authorization changes: roles granted/revoked
Business-critical actions: approvals, payments, stock adjustments,
data exports, deletions, configuration changes`},
    event: {f: "An audit event", l: "json", c: `{
  "at": "2026-12-20T10:15:02.331Z",
  "actor": {"id": "u-18", "role": "STORE_MANAGER", "ip": "10.2.4.7"},
  "action": "PO_APPROVED",
  "target": {"type": "purchase_order", "id": 88},
  "changes": {"status": ["PENDING", "APPROVED"]},
  "traceId": "4bf92f35…", "outcome": "SUCCESS"
}`},
    integrity: {f: "Tamper resistance", l: "text", c: `Append-only: no UPDATE/DELETE permissions for the app
Write-once storage (object lock / WORM buckets) for retention
Hash-chain entries (each includes the previous entry's hash)
so missing or edited records are detectable`},
    tx: {f: "Don't lose events", l: "text", c: `Write the audit record in the SAME transaction as the change
(or via the transactional outbox), so an approval can't happen
without its audit entry.`},
    privacy: {f: "Privacy and retention", l: "text", c: `Record WHO and WHAT, but not secrets or unnecessary personal data
Retention per regulation (e.g. years for finance), then delete
Access to audit logs is itself audited`}
  },
  steps: [
    {path: ["action", "svc"], chip: "what matters", code: "what", hl: [0, 1, 2, 3], k: "Scope",
     t: "Decide what deserves an audit record", b: "Logins, permission changes and business-critical actions like approvals, payments, exports and deletions.",
     set: {store: {cls: "dim"}, siem: {cls: "dim"}, auditor: {cls: "dim"}}},
    {path: ["svc", "store"], chip: "PO_APPROVED", code: "event", hl: [0, 1, 2, 3, 4, 5, 6, 7], k: "Event",
     t: "Record who, what, when, where and the change", b: "A structured event names the actor, their role and IP, the action, the target, the before and after values, and a trace id linking it to everything else.",
     key: "An audit record should answer an auditor's question without guesswork.", set: {store: {cls: "good"}}},
    {path: ["action", "svc", "store"], chip: "same transaction", code: "tx", hl: [0, 1, 2], k: "Atomic",
     t: "Write it atomically with the change", b: "If the approval commits, its audit entry commits too. Writing audit records separately risks gaps exactly when something goes wrong."},
    {path: ["store"], chip: "append-only, chained", code: "integrity", hl: [0, 1, 2, 3], k: "Integrity",
     t: "Make tampering impossible or obvious", b: "The application can only append; storage is write-once; entries are hash-chained so any removal or edit breaks the chain.",
     set: {store: {cls: "good", s: "tamper-evident"}}},
    {path: ["svc", "siem"], chip: "5 exports at 2 a.m.", code: "what", hl: [3], k: "Detect",
     t: "Feed audit events into detection", b: "A SIEM watches for unusual patterns, like bulk exports at night or repeated permission changes, and alerts security.",
     set: {siem: {cls: "good"}}},
    {path: ["store", "auditor"], chip: "who approved PO 88?", code: "privacy", hl: [0, 1, 2], k: "Retain",
     t: "Retain long enough, and no longer", b: "Keep records for the period regulations require, exclude secrets, and audit who reads the audit log itself.",
     set: {auditor: {cls: "good"}}}
  ]
});

lesson({
  id: "sec-threat", title: "Threat modelling a feature",
  intro: "Before building 'technicians upload inspection photos', spend 30 minutes asking what could go wrong. STRIDE gives a checklist; each threat gets a mitigation in the design.",
  w: 1240, h: 470,
  nodes: {
    dfd: {x: 150, y: 235, w: 220, t: "Data flow diagram", s: "app → API → storage"},
    stride: {x: 520, y: 235, w: 220, t: "STRIDE", s: "6 threat types"},
    t1: {x: 920, y: 70, w: 260, t: "Spoofing / Tampering", s: "who, and is it altered?"},
    t2: {x: 920, y: 180, w: 260, t: "Repudiation / Info leak", s: "deny it? expose it?"},
    t3: {x: 920, y: 290, w: 260, t: "DoS / Elevation", s: "overload? escalate?"},
    plan: {x: 920, y: 400, w: 260, t: "Mitigations", s: "tickets, tests"}
  },
  edges: [["dfd","stride"],["stride","t1"],["stride","t2"],["stride","t3"],["stride","plan"]],
  code: {
    dfd: {f: "Draw the flow", l: "text", c: `Technician app -> POST /jobs/731/photos (upload URL)
-> app uploads to object storage via signed URL
-> image-processing worker (thumbnails, EXIF strip) -> photo record
Trust boundaries: phone | internet | our API | storage | worker`},
    s: {f: "Spoofing and Tampering", l: "text", c: `S: Can someone upload as another technician? -> authenticated requests,
   job ownership check before issuing the upload URL
T: Can the photo or its job link be altered? -> signed URL bound to
   one object key, content-type and size; checksum recorded`},
    r: {f: "Repudiation and Information disclosure", l: "text", c: `R: "I never uploaded that" -> audit log: who, when, which job
I: Photos contain GPS in EXIF, faces, documents -> strip metadata,
   private bucket, short-lived signed read URLs, depot-scoped access`},
    d: {f: "Denial of service and Elevation of privilege", l: "text", c: `D: 500 MB uploads, millions of files -> size limits, per-user quotas,
   rate limits, async processing with bounded queues
E: Malicious image exploits the image library -> process in an isolated,
   low-privilege worker; keep libraries patched; validate file types`},
    out: {f: "Outcome", l: "text", c: `Each threat -> a mitigation, a ticket and, where possible, a test.
Accept small risks explicitly and write down why.
Revisit when the feature changes.`}
  },
  steps: [
    {path: ["dfd"], chip: "trust boundaries", code: "dfd", hl: [0, 1, 2, 3, 4], k: "Model",
     t: "Draw the data flow and trust boundaries", b: "Sketch how a photo travels from the phone to storage and through processing, marking each point where trust changes. Threats cluster at those boundaries.",
     set: {t1: {cls: "dim"}, t2: {cls: "dim"}, t3: {cls: "dim"}, plan: {cls: "dim"}, dfd: {cls: "good"}}},
    {path: ["dfd", "stride", "t1"], chip: "S, T", code: "s", hl: [0, 1, 2, 3, 4], k: "S + T",
     t: "Spoofing and tampering", b: "Upload URLs are issued only to authenticated technicians who own the job, and each signed URL is bound to one object, type and size.",
     key: "STRIDE: Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege.", set: {stride: {cls: "good"}, t1: {cls: "good"}}},
    {path: ["stride", "t2"], chip: "R, I", code: "r", hl: [0, 1, 2, 3], k: "R + I",
     t: "Repudiation and information disclosure", b: "Uploads are audited. Photos can reveal locations and personal data, so metadata is stripped and access goes through short-lived, depot-scoped URLs.",
     set: {t2: {cls: "good"}}},
    {path: ["stride", "t3"], chip: "D, E", code: "d", hl: [0, 1, 2, 3, 4], k: "D + E",
     t: "Denial of service and elevation of privilege", b: "Size limits, quotas and rate limits stop abuse; image processing runs isolated and low-privileged, because image parsers are a classic exploit target.",
     set: {t3: {cls: "good"}}},
    {path: ["stride", "plan"], chip: "tickets + tests", code: "out", hl: [0, 1, 2], k: "Outcome",
     t: "Turn findings into work", b: "Each threat becomes a mitigation with a ticket and a test, or an explicitly accepted risk. Thirty minutes up front saves an incident later.",
     set: {plan: {cls: "good"}}}
  ]
});
