// Lesson player: draws a lesson's diagram and plays its steps.
// A lesson is data only; see lessons-*.js for the format.
window.LESSONS = window.LESSONS || {};
window.lesson = def => { window.LESSONS[def.id] = def; };

window.Player = function (root, L, opts) {
  opts = opts || {};
  const NS = "http://www.w3.org/2000/svg";
  const W = L.w || 1320, H = L.h || 470;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const minW = L.minW || Math.round(W * 0.82);

  root.innerHTML = `
    <section class="stagebox"><div class="wrap stagex">
      <svg class="stage" viewBox="0 0 ${W} ${H}" style="min-width:${minW}px" role="img" aria-label="${esc(L.alt || L.title)}">
        <g class="decor"></g><g class="edges"></g><g class="boxes"></g>
        <g class="chip" opacity="0"><rect x="0" y="-15" height="30" rx="15"/><text x="12" y="5"></text></g>
      </svg>
    </div></section>
    <div class="band"><div class="wrap ctrl">
      <button class="prev" type="button">← Back</button>
      <button class="play" type="button">▶ Play</button>
      <button class="next" type="button">Next →</button>
      <div class="dots" role="group" aria-label="Jump to step"></div>
      <span class="count"></span>
    </div></div>
    <div class="band"><div class="wrap explain">
      <div class="say" aria-live="polite"><div class="kick"></div><h2 class="st"></h2><p class="sb"></p><p class="key"></p></div>
      <div class="code"><div class="tab"><span class="file"></span><span class="lang"></span></div><pre></pre></div>
    </div></div>`;
  const q = s => root.querySelector(s);
  const svg = q(".stage"), box = q(".stagex"), chip = q(".chip"), chipR = chip.querySelector("rect"), chipT = chip.querySelector("text");
  const mk = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };

  // Decorations: labelled frames and rings
  const decor = q(".decor");
  (L.frames || []).forEach(f => {
    mk("rect", {class: "ctn", x: f.x, y: f.y, width: f.w, height: f.h, rx: 22}, decor);
    if (f.label) mk("text", {class: "ctl", x: f.x + 22, y: f.y + 28}, decor).textContent = f.label;
  });
  (L.rings || []).forEach(r => {
    mk("circle", {class: "ring", cx: r.cx, cy: r.cy, r: r.r}, decor);
    if (r.label) mk("text", {class: "ctl", x: r.cx, y: r.cy + 5, "text-anchor": "middle"}, decor).textContent = r.label;
  });
  (L.notes || []).forEach(n => { mk("text", {class: "note", x: n.x, y: n.y, "text-anchor": n.anchor || "middle"}, decor).textContent = n.t; });

  // Boxes and edges
  const N = L.nodes, boxEl = {}, edgeEl = {};
  for (const [a, b] of (L.edges || [])) {
    edgeEl[a + ">" + b] = edgeEl[b + ">" + a] = mk("line", {class: "edge", x1: N[a].x, y1: N[a].y, x2: N[b].x, y2: N[b].y}, q(".edges"));
  }
  for (const id in N) {
    const n = N[id], h = n.h || 62, g = mk("g", {class: "box"}, q(".boxes"));
    mk("rect", {class: "halo", x: n.x - n.w / 2, y: n.y - h / 2, width: n.w, height: h, rx: 14}, g);
    mk("rect", {class: "body", x: n.x - n.w / 2, y: n.y - h / 2, width: n.w, height: h, rx: 14}, g);
    const two = n.s != null && n.s !== "";
    const t = mk("text", {class: "t", x: n.x, y: two ? n.y - 3 : n.y + 5, "text-anchor": "middle"}, g); t.textContent = n.t;
    const s = mk("text", {class: "s", x: n.x, y: n.y + 16, "text-anchor": "middle"}, g); s.textContent = two ? n.s : "";
    boxEl[id] = {g, t, s, base: {t: n.t, s: n.s || ""}};
  }

  // Steps, dots
  const S = L.steps, dots = q(".dots");
  dots.innerHTML = S.map((s, i) => `<button type="button" aria-label="Step ${i + 1}: ${esc(s.k)}"></button>`).join("");
  const dotBtns = [...dots.children];
  let cur = 0, playing = false, token = 0, alive = true;
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  const setChip = (txt, back) => {
    chipT.textContent = txt; chip.classList.toggle("back", !!back);
    const w = chipT.getComputedTextLength() + 24; chipR.setAttribute("width", w); chip.dataset.w = w;
  };
  const putChip = (x, y) => {
    const w = +chip.dataset.w || 100, lift = L.chipLift || 52;
    const tx = Math.min(Math.max(x - w / 2, 6), W - w - 6);
    const ty = y - lift - 15 < 4 ? y + lift : y - lift;   // no room above: show it below
    chip.setAttribute("transform", `translate(${tx},${ty})`); chip.setAttribute("opacity", 1);
  };
  const follow = id => {
    if (box.scrollWidth <= box.clientWidth + 4) return;
    const scale = svg.clientWidth / W;
    box.scrollTo({left: N[id].x * scale - box.clientWidth / 2, behavior: calm ? "auto" : "smooth"});
  };
  const glide = (a, b, my) => new Promise(res => {
    if (calm) { putChip(b.x, b.y); return res(); }
    const d = Math.hypot(b.x - a.x, b.y - a.y), dur = Math.max(260, d * 2.2), t0 = performance.now();
    const f = now => {
      if (my !== token || !alive) return res();
      const p = Math.min(1, (now - t0) / dur), e = p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      putChip(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e);
      p < 1 ? requestAnimationFrame(f) : res();
    };
    requestAnimationFrame(f);
  });

  // State of labels and colours after steps 0..i (step.set changes are cumulative)
  const stateAt = i => {
    const st = {};
    for (let j = 0; j <= i; j++) for (const id in (S[j].set || {})) st[id] = Object.assign(st[id] || {}, S[j].set[id]);
    return st;
  };
  const visited = i => { const v = new Set(); for (let j = 0; j < i; j++) S[j].path.forEach(p => v.add(p)); return v; };

  const showText = i => {
    const s = S[i], c = (L.code || {})[s.code] || {f: "", l: "", c: ""};
    q(".kick").textContent = `Step ${i + 1} · ${s.k}`; q(".st").textContent = s.t; q(".sb").textContent = s.b; q(".key").textContent = s.key || "";
    q(".key").hidden = !s.key;
    q(".file").textContent = c.f; q(".lang").textContent = c.l;
    q("pre").innerHTML = c.c.split("\n").map((l, j) => `<span class="ln${(s.hl || []).includes(j) ? " hl" : ""}">${esc(l) || " "}</span>`).join("");
    q(".count").textContent = `Step ${i + 1} of ${S.length}`;
    dotBtns.forEach((b, j) => { b.className = j < i ? "done" : j === i ? "cur" : ""; b.setAttribute("aria-current", j === i ? "step" : "false"); });
    q(".prev").disabled = i === 0; q(".next").disabled = i === S.length - 1;
  };

  async function go(i, animate) {
    const my = ++token; cur = i; const s = S[i];
    showText(i);
    const past = visited(i), st = stateAt(i);
    for (const id in boxEl) {
      const b = boxEl[id], o = st[id] || {};
      b.t.textContent = o.t != null ? o.t : b.base.t;
      b.s.textContent = o.s != null ? o.s : b.base.s;
      b.g.setAttribute("class", "box" + (past.has(id) ? " past" : "") + (o.cls ? " " + o.cls : ""));
    }
    for (const k in edgeEl) edgeEl[k].classList.remove("hot");
    setChip(s.chip, s.back);
    const p = s.path;
    if (!animate || p.length === 1) { const n = N[p[p.length - 1]]; putChip(n.x, n.y); }
    else {
      putChip(N[p[0]].x, N[p[0]].y);
      for (let k = 1; k < p.length; k++) {
        if (my !== token) return;
        const e = edgeEl[p[k - 1] + ">" + p[k]]; if (e) e.classList.add("hot");
        boxEl[p[k - 1]].g.classList.add("past");
        follow(p[k]);
        await glide(N[p[k - 1]], N[p[k]], my);
      }
    }
    if (my !== token) return;
    boxEl[p[p.length - 1]].g.classList.add("on");
    follow(p[p.length - 1]);
    if (i === S.length - 1 && opts.onDone) opts.onDone();
  }
  async function play() {
    playing = true; q(".play").textContent = "❚❚ Pause";
    if (cur === S.length - 1) { await go(0, false); await sleep(400); }
    while (playing && alive) {
      const my = token;
      await sleep(4600);
      if (!playing || my !== token || !alive) break;
      if (cur >= S.length - 1) { stop(); break; }
      await go(cur + 1, true);
    }
  }
  function stop() { playing = false; q(".play").textContent = cur === S.length - 1 ? "↺ Replay" : "▶ Play"; }
  q(".play").addEventListener("click", () => playing ? stop() : play());
  q(".next").addEventListener("click", () => { stop(); if (cur < S.length - 1) go(cur + 1, true); });
  q(".prev").addEventListener("click", () => { stop(); if (cur > 0) go(cur - 1, false); });
  dotBtns.forEach((b, i) => b.addEventListener("click", () => { stop(); go(i, i === cur + 1); }));
  const onKey = e => {
    if (!root.isConnected) return;
    if (e.target.closest("input,textarea,select")) return;
    if (e.key === "ArrowRight") q(".next").click();
    else if (e.key === "ArrowLeft") q(".prev").click();
    else if (e.key === " " && !e.target.closest("button,a")) { e.preventDefault(); q(".play").click(); }
  };
  addEventListener("keydown", onKey);
  go(0, false);
  if (document.fonts) document.fonts.ready.then(() => { if (alive) go(cur, false); });
  return { destroy() { alive = false; token++; playing = false; removeEventListener("keydown", onKey); } };
};
