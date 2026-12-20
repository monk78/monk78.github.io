// Site shell: hash routing between home, module and lesson pages, search and progress.
{
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const slug = s => s.toLowerCase().replace(/@/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  // Build the lesson index from the catalog
  const MODS = [], BY = {}, ALL = [];
  window.CATALOG.forEach((m, mi) => {
    const mod = {key: m.key, id: "m-" + m.key, n: mi + 1, title: m.title, blurb: m.blurb, groups: []};
    [["SDE2 core", m.core], ["SDE3 depth", m.depth]].forEach(([label, list]) => {
      if (!list || !list.length) return;
      const g = {label, lessons: []};
      list.forEach(raw => {
        let s = raw, star = false, id = null;
        if (s.startsWith("*")) { star = true; s = s.slice(1); }
        const at = s.match(/^@([a-z0-9-]+)\|/); if (at) { id = at[1]; s = s.slice(at[0].length); }
        if (!id) { id = (m.key + "-" + slug(s)).slice(0, 56).replace(/-$/, ""); let k = 2, base = id; while (BY[id]) id = base + "-" + k++; }
        const L = {id, title: s, star, level: label, mod, live: !!window.LESSONS[id]};
        BY[id] = L; ALL.push(L); g.lessons.push(L);
      });
      mod.groups.push(g);
    });
    mod.lessons = mod.groups.flatMap(g => g.lessons);
    MODS.push(mod); BY[mod.id] = mod;
  });
  const LIVE = ALL.filter(l => l.live);

  // Tracks: groups of modules, numbered within the track
  const TRACKS = (window.TRACKS || []).map(t => {
    const tr = {key: t.key, id: "t-" + t.key, title: t.title, blurb: t.blurb, soon: !!t.soon, preview: t.preview || [],
      mods: (t.modules || []).map(k => MODS.find(m => m.key === k)).filter(Boolean)};
    tr.mods.forEach((m, i) => { m.track = tr; m.n = i + 1; });
    tr.lessons = tr.mods.flatMap(m => m.lessons);
    BY[tr.id] = tr;
    return tr;
  });
  // any module not listed in a track still shows up, under an "Other" track
  const loose = MODS.filter(m => !m.track);
  if (loose.length) {
    const tr = {key: "other", id: "t-other", title: "Other", blurb: "", soon: false, preview: [], mods: loose};
    loose.forEach((m, i) => { m.track = tr; m.n = i + 1; }); tr.lessons = loose.flatMap(m => m.lessons);
    TRACKS.push(tr); BY[tr.id] = tr;
  }
  const modCard = m => {
    const live = m.lessons.filter(l => l.live).length, d = m.lessons.filter(l => done.has(l.id)).length;
    return `<a class="mod" href="#${m.id}"><span class="n">Module ${m.n}</span><h3>${esc(m.title)}</h3><p>${esc(m.blurb)}</p>
      <span class="meta"><span>${m.lessons.length} lessons · ${live} animated</span><span>${d}/${m.lessons.length}</span></span>
      <span class="bar" aria-hidden="true"><i style="width:${Math.round(100 * d / m.lessons.length)}%"></i></span></a>`;
  };

  // Progress, kept in this browser only
  let done = new Set();
  try { done = new Set(JSON.parse(localStorage.getItem("bim-done") || "[]")); } catch (e) {}
  const markDone = id => { done.add(id); try { localStorage.setItem("bim-done", JSON.stringify([...done])); } catch (e) {} };
  const setLast = id => { try { localStorage.setItem("bim-last", id); } catch (e) {} };
  const getLast = () => { try { return localStorage.getItem("bim-last"); } catch (e) { return null; } };

  const view = document.getElementById("view");
  const searchBox = document.getElementById("q");
  let player = null;

  const tags = L => `<span class="tags">${L.live ? '<span class="tag live">▶ Animated</span>' : '<span class="tag">Planned</span>'}${done.has(L.id) ? '<span class="tag done">✓ Done</span>' : ""}</span>`;
  const row = (L, i) => `<a class="lrow" href="#${L.id}"><span class="i">${L.star ? "★" : i}</span><span class="tt">${esc(L.title)}</span>${tags(L)}</a>`;

  function home() {
    const last = getLast(), lastL = last && BY[last] && !BY[last].groups && !BY[last].mods ? BY[last] : null;
    const doneN = ALL.filter(l => done.has(l.id)).length;
    view.innerHTML = `
      <section class="band hero"><div class="wrap">
        <h1>Interactive Engineering</h1>
        <p>Watch a request travel through Spring Boot, a pod get scheduled on Kubernetes, a sliding window move across an array. Every lesson plays step by step, with the code beside it, from SDE2 fundamentals to SDE3 depth.</p>
        <div class="stats">
          <div><b>${TRACKS.filter(t => !t.soon).length}</b><span>tracks</span></div>
          <div><b>${MODS.length}</b><span>modules</span></div>
          <div><b>${LIVE.length}</b><span>animated lessons</span></div>
          <div><b>${doneN}</b><span>completed by you</span></div>
        </div>
        <div class="cta">
          <a class="btn main" href="#${lastL ? lastL.id : "rest-flow"}">${lastL ? "Continue: " + esc(lastL.title) : "Start with the REST request lesson"}</a>
          <a class="btn" href="#animated">See all lessons</a>
        </div>
      </div></section>
      <section class="band"><div class="wrap"><h2 class="sec-h">Choose a track</h2><div class="mods tracks">
        ${TRACKS.map((t, i) => {
          if (t.soon) return `<a class="mod track soon" href="#${t.id}"><span class="n">Track ${i + 1} <span class="tag">Coming soon</span></span><h3>${esc(t.title)}</h3><p>${esc(t.blurb)}</p>
            <span class="meta"><span>In preparation</span></span></a>`;
          const d = t.lessons.filter(l => done.has(l.id)).length;
          return `<a class="mod track" href="#${t.id}"><span class="n">Track ${i + 1}</span><h3>${esc(t.title)}</h3><p>${esc(t.blurb)}</p>
            <span class="meta"><span>${t.mods.length} module${t.mods.length === 1 ? "" : "s"} · ${t.lessons.length} lessons</span><span>${d}/${t.lessons.length}</span></span>
            <span class="bar" aria-hidden="true"><i style="width:${Math.round(100 * d / Math.max(1, t.lessons.length))}%"></i></span></a>`;
        }).join("")}
      </div></div></section>`;
    document.title = "Backend in Motion";
  }

  function trackPage(t) {
    const body = t.soon
      ? `<div class="planned"><h2>Coming soon</h2><p>This track is being prepared. It will cover:</p>
          <ul>${t.preview.map(p => `<li>${esc(p)}</li>`).join("")}</ul></div>`
      : `<div class="mods">${t.mods.map(modCard).join("")}</div>`;
    view.innerHTML = `
      <div class="band"><div class="wrap">
        <div class="crumb"><a href="#home">All tracks</a> · <b>${esc(t.title)}</b></div>
        <div class="mhead"><h1>${esc(t.title)}</h1><p>${esc(t.blurb)}</p></div>
        ${body}
      </div></div>`;
    document.title = t.title + " · Backend in Motion";
  }

  function modulePage(m) {
    view.innerHTML = `
      <div class="band"><div class="wrap">
        <div class="crumb"><a href="#home">All tracks</a> · <a href="#${m.track.id}">${esc(m.track.title)}</a> · <b>Module ${m.n}</b></div>
        <div class="mhead"><h1>${esc(m.title)}</h1><p>${esc(m.blurb)}</p></div>
        ${m.groups.map(g => `<div class="lgroup"><h2>${g.label}</h2>${g.lessons.map((l, i) => row(l, i + 1)).join("")}</div>`).join("")}
      </div></div>`;
    document.title = m.title + " · Backend in Motion";
  }

  function animatedPage() {
    view.innerHTML = `<div class="band"><div class="wrap results">
      <div class="crumb" style="padding-top:0;margin-bottom:10px"><a href="#home">All tracks</a></div>
      <h1>All lessons (${LIVE.length})</h1>
      ${TRACKS.filter(t => !t.soon).map(t => `<h2 class="sec-h">${esc(t.title)}</h2>` + t.lessons.filter(l => l.live).map((l, i) => row(l, i + 1)).join("")).join("")}</div></div>`;
    document.title = "All lessons · Backend in Motion";
  }

  function lessonPage(L) {
    const m = L.mod, idx = m.lessons.indexOf(L), prev = m.lessons[idx - 1], next = m.lessons[idx + 1];
    const def = window.LESSONS[L.id];
    const pager = `<nav class="band" aria-label="Lesson navigation"><div class="wrap pager">
      ${prev ? `<a href="#${prev.id}"><small>← Previous</small>${esc(prev.title)}</a>` : `<a href="#${m.id}"><small>← Back to</small>${esc(m.title)}</a>`}
      ${next ? `<a class="nx" href="#${next.id}"><small>Next →</small>${esc(next.title)}</a>` : `<a class="nx" href="#${m.id}"><small>Back to →</small>${esc(m.title)}</a>`}
    </div></nav>`;
    const head = `<div class="band"><div class="wrap">
      <div class="crumb"><a href="#${m.track.id}">${esc(m.track.title)}</a> · <a href="#${m.id}">Module ${m.n}: ${esc(m.title)}</a> · <b>${L.level}</b></div>
      <div class="lhead"><h1>${esc(def ? def.title : L.title)}</h1>${def && def.intro ? `<p>${esc(def.intro)}</p>` : ""}</div>
    </div></div>`;
    if (def) {
      view.innerHTML = head + `<div id="player"></div>` + pager;
      player = window.Player(document.getElementById("player"), def, {onDone: () => markDone(L.id)});
      setLast(L.id);
    } else {
      const others = m.lessons.filter(l => l.live);
      view.innerHTML = head + `<div class="band"><div class="wrap"><div class="planned">
        <h2>This animation is planned for a later version</h2>
        <p>"${esc(L.title)}" is part of the ${esc(m.title)} syllabus at ${L.level} level${L.star ? ", and it's marked as a strong candidate for animation" : ""}. Until it's built, try ${others.length ? "an animated lesson from this module:" : "an animated lesson from another module."}</p>
        ${others.length ? `<ul>${others.map(o => `<li><a href="#${o.id}">${esc(o.title)}</a></li>`).join("")}</ul>` : `<ul><li><a href="#animated">All animated lessons</a></li></ul>`}
      </div></div></div>` + pager;
    }
    document.title = L.title + " · Backend in Motion";
  }

  function results(qs) {
    const words = qs.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = ALL.filter(l => words.every(w => (l.title + " " + l.mod.title).toLowerCase().includes(w)));
    view.innerHTML = `<div class="band"><div class="wrap results">
      <h1>${hits.length} lesson${hits.length === 1 ? "" : "s"} for "${esc(qs)}"</h1>
      ${hits.length ? hits.map((l, i) => row(l, i + 1)).join("") : '<p class="empty">No lessons match. Try a shorter word, such as "kafka" or "cache".</p>'}
    </div></div>`;
  }

  function route() {
    if (player) { player.destroy(); player = null; }
    const h = decodeURIComponent(location.hash.slice(1));
    if (searchBox.value && h !== "search") searchBox.value = "";
    if (!h || h === "home") home();
    else if (h === "animated") animatedPage();
    else if (BY[h] && BY[h].mods) trackPage(BY[h]);
    else if (BY[h] && BY[h].groups) modulePage(BY[h]);
    else if (BY[h]) lessonPage(BY[h]);
    else home();
    window.scrollTo(0, 0);
  }

  searchBox.addEventListener("input", () => {
    const v = searchBox.value.trim();
    if (!v) { route(); return; }
    if (player) { player.destroy(); player = null; }
    results(v);
  });
  document.getElementById("searchform").addEventListener("submit", e => {
    e.preventDefault();
    const first = view.querySelector(".lrow"); if (first) { searchBox.value = ""; location.hash = first.getAttribute("href"); }
  });
  addEventListener("hashchange", route);
  addEventListener("claude:export", e => e.detail.setRows("#view", ALL.map(l => ({Track: l.mod.track.title, Module: l.mod.n + ". " + l.mod.title, Level: l.level, Lesson: l.title, Animated: l.live ? "yes" : "planned", Link: "#" + l.id}))));
  route();
}
