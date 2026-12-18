/* ================================================================
   fuckass videos — progressie-app
   Alles wordt opgeslagen in localStorage op je telefoon.
   ================================================================ */
(() => {
  "use strict";

  // ---------- helpers ----------
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const nf = new Intl.NumberFormat("nl-NL");
  const eur = (n) => "€" + nf.format(Math.round(n));
  const big = (n) => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(".", ",") + "M"
                    : n >= 1e4 ? Math.round(n / 1e3) + "K" : nf.format(Math.round(n));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dayKey = (d = new Date()) => d.toLocaleDateString("sv-SE"); // YYYY-MM-DD
  const addDays = (key, n) => { const d = new Date(key + "T12:00:00"); d.setDate(d.getDate() + n); return dayKey(d); };
  const todayKey = () => dayKey();

  // ---------- state ----------
  const KEY = "fav_state_v1";
  const defaults = () => ({
    created: todayKey(), xp: 0, days: {}, stats: {}, manual: {}, money: [], reached: [],
    journal: {}, hist: {}, token: null,
    settings: { apiKey: "", handle: "", clientId: "", sound: true, haptic: true, week: null, schoolGoal: true, ntfy: "" },
    week: {}, longStage: 0, schedule: null,
    dream: { photo: "", parts: [
      { name: "Huisje (stuga) in Zweden", amt: 150000 },
      { name: "Kas + moestuin", amt: 10000 },
      { name: "Studeren + leefgeld", amt: 30000 },
      { name: "Buffer / verhuizing", amt: 10000 },
    ] },
  });
  let S;
  try { S = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { S = defaults(); }
  S.settings = Object.assign(defaults().settings, S.settings);
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));
  const cfg = (k) => {
    const map = { apiKey: "apiKey", handle: "handle", clientId: "oauthClientId" };
    return (S.settings[k] || (window.CONFIG || {})[map[k]] || "").trim();
  };
  const GOAL = (window.CONFIG && CONFIG.goalAmount) || 200000;

  // ---------- current values ----------
  const val = {
    subs: () => S.stats.subs ?? S.manual.subs ?? (window.CONFIG?.startSubs || 0),
    hours: () => S.stats.hours ?? S.manual.hours ?? 0,
    money: () => (S.stats.revenue || 0) + S.money.reduce((a, m) => a + m.amt, 0),
  };
  const isMonetized = () => val.subs() >= 1000 && val.hours() >= 4000;
  const msValue = (m) => m.type === "subs" ? val.subs() : m.type === "hours" ? val.hours()
    : (m.type === "money" || m.type === "final") ? val.money() : 0;
  const msDone = (m) => m.type === "phase" ? false : m.type === "monetized" ? (isMonetized() || val.money() > 0) : msValue(m) >= m.target;

  // ================================================================
  //  GELUID + TRILLEN
  // ================================================================
  let AC;
  const audio = () => (AC ||= new (window.AudioContext || window.webkitAudioContext)());
  function tone(freq, dur = 0.15, type = "sine", delay = 0, vol = 0.18) {
    if (!S.settings.sound) return;
    try {
      const ac = audio(), t = ac.currentTime + delay;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
    } catch {}
  }
  const buzz = (p) => { if (S.settings.haptic && navigator.vibrate) navigator.vibrate(p); };
  const sfx = {
    tick: () => { tone(880, 0.06, "square", 0, 0.06); buzz(10); },
    done: (n = 0) => { const b = 523 * Math.pow(1.12, n); tone(b, 0.12, "triangle"); tone(b * 1.5, 0.25, "triangle", 0.08); buzz([20, 40, 30]); },
    undo: () => { tone(300, 0.12, "sine"); buzz(15); },
    fanfare: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, "triangle", i * 0.09, 0.2)); buzz([40, 60, 40, 60, 120]); },
    start: () => { [262, 330, 392, 523].forEach((f, i) => tone(f, 0.5, "sawtooth", i * 0.05, 0.06)); tone(1047, 0.6, "triangle", 0.25, 0.15); buzz([30, 50, 80]); },
    level: () => { [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.2, "square", i * 0.06, 0.08)); buzz([50, 30, 50, 30, 200]); },
  };

  // ================================================================
  //  CONFETTI
  // ================================================================
  const cv = $("#confetti"), cx = cv.getContext("2d");
  let parts = [], raf = 0;
  const COLORS = ["#b6ff3b", "#ff3d8b", "#3be8ff", "#ffd23b", "#ffffff"];
  function sizeCanvas() { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; }
  sizeCanvas(); addEventListener("resize", sizeCanvas);
  function burst(x, y, n = 40, spread = 1) {
    const d = devicePixelRatio;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = (2 + Math.random() * 6) * spread;
      parts.push({ x: x * d, y: y * d, vx: Math.cos(a) * s * d, vy: (Math.sin(a) * s - 5) * d, r: (3 + Math.random() * 4) * d,
        c: COLORS[i % COLORS.length], rot: Math.random() * 6, vr: (Math.random() - .5) * .4, life: 90 + Math.random() * 50 });
    }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function rain(n = 160) {
    const d = devicePixelRatio;
    for (let i = 0; i < n; i++) parts.push({ x: Math.random() * cv.width, y: -Math.random() * cv.height * .6, vx: (Math.random() - .5) * 2 * d,
      vy: (2 + Math.random() * 3) * d, r: (3 + Math.random() * 5) * d, c: COLORS[i % COLORS.length], rot: Math.random() * 6, vr: (Math.random() - .5) * .3, life: 260 });
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function loop() {
    cx.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter((p) => p.life-- > 0 && p.y < cv.height + 40);
    for (const p of parts) {
      p.vy += 0.18 * devicePixelRatio; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c; cx.globalAlpha = Math.min(1, p.life / 30);
      cx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); cx.restore();
    }
    raf = parts.length ? requestAnimationFrame(loop) : 0;
    if (!raf) cx.clearRect(0, 0, cv.width, cv.height);
  }

  // ---------- toast / celebrate ----------
  let toastT;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2400); }
  const celQueue = [];
  function celebrate(eyebrow, title, text) {
    celQueue.push({ eyebrow, title, text });
    if (celQueue.length === 1) showCel();
  }
  function showCel() {
    const c = celQueue[0]; if (!c) return;
    $("#celEyebrow").textContent = c.eyebrow; $("#celTitle").textContent = c.title; $("#celText").textContent = c.text;
    $("#celebrate").classList.remove("hidden"); sfx.fanfare(); rain();
  }
  $("#celClose").onclick = () => { $("#celebrate").classList.add("hidden"); celQueue.shift(); setTimeout(showCel, 250); };

  // ================================================================
  //  XP + LEVELS + STREAK
  // ================================================================
  const levelOf = (xp) => { let l = 1; while (xp >= 50 * l * (l + 1)) l++; return l; };
  const lvlFloor = (l) => 50 * (l - 1) * l;
  function addXP(n) {
    const before = levelOf(S.xp);
    S.xp = Math.max(0, S.xp + n); save();
    const after = levelOf(S.xp);
    renderLevel();
    if (after > before) { sfx.level(); $("#lvlBadge").classList.remove("bump"); void $("#lvlBadge").offsetWidth; $("#lvlBadge").classList.add("bump");
      toast(`LEVEL ${after}! 🚀`); rain(80); }
  }
  function renderLevel() {
    const l = levelOf(S.xp), lo = lvlFloor(l), hi = lvlFloor(l + 1);
    $("#lvlBadge").textContent = l;
    $("#lvlFill").style.width = ((S.xp - lo) / (hi - lo)) * 100 + "%";
  }
  const dayDone = (k) => (S.days[k]?.goals || []).filter((g) => g.done).length;
  const qualifies = (k) => {
    const g = S.days[k]?.goals || [], m = g.filter((x) => x.must);
    return m.length ? m.every((x) => x.done) : g.filter((x) => x.done).length >= 3;
  };
  function streak() {
    let k = todayKey(), n = 0;
    if (!qualifies(k)) k = addDays(k, -1);
    while (qualifies(k)) { n++; k = addDays(k, -1); }
    return n;
  }
  function renderStreak() {
    const n = streak();
    $("#streakNum").textContent = n;
    $("#streakPill").classList.toggle("hot", n >= 3);
    $("#startStreak").textContent = n ? `🔥 ${n} ${n === 1 ? "dag" : "dagen"} streak` : "";
    const today = S.days[todayKey()];
    const done = dayDone(todayKey()), tot = today?.goals?.length || CONFIG.goalsPerDay;
    $("#startSub").textContent = done ? `vandaag ${done}/${tot} gedaan, ga door` : "tik om te beginnen";
  }

  // ================================================================
  //  DAGDOELEN
  // ================================================================
  function rng(seedStr) {
    let h = 1779033703 ^ seedStr.length;
    for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  }
  const hasData = () => !!(S.stats.updated && (S.stats.videos?.length || S.stats.hours != null));
  const short = (t, n = 46) => (t.length > n ? t.slice(0, n - 1) + "…" : t);

  // Doelen op basis van je echte kanaaldata
  function dataGoals() {
    const out = [], vids = (S.stats.videos || []).filter((v) => v.secs > 180).slice().sort((a, b) => b.published.localeCompare(a.published));
    if (vids.length) {
      const days = Math.floor((Date.now() - new Date(vids[0].published)) / 864e5);
      const withC = vids.find((v) => v.comments > 0 && (Date.now() - new Date(v.published)) < 14 * 864e5);
      if (withC) { const c = Math.min(withC.comments, 40);
        out.push({ id: "d-comments-" + withC.id, slot: "engage", data: true, xp: 50, count: c, step: Math.max(1, Math.ceil(c / 5)),
          title: `Beantwoord alle ${c} comments onder "${short(withC.title)}"`, why: `${withC.comments} reacties. Elk antwoord houdt de video actief.` }); }
      if (vids.length >= 3) {
        const top = vids.slice(0, 10).reduce((a, b) => (b.views > a.views ? b : a));
        out.push({ id: "d-follow-" + top.id, slot: "learn", data: true, xp: 60,
          title: `Schrijf op waarom "${short(top.title)}" je beste video is, en gebruik dat in je volgende video`, why: `${nf.format(top.views)} views: je beste van je laatste ${Math.min(10, vids.length)} uploads. Meer van wat werkt.` });
        const old = vids.slice(0, 10).filter((v) => (Date.now() - new Date(v.published)) > 3 * 864e5);
        if (old.length >= 2) { const low = old.reduce((a, b) => (b.views < a.views ? b : a));
          if (low.id !== top.id) out.push({ id: "d-repack-" + low.id, slot: "package", data: true, xp: 60,
            title: `Nieuwe titel + thumbnail voor "${short(low.title)}"`, why: `Maar ${nf.format(low.views)} views na ${Math.floor((Date.now() - new Date(low.published)) / 864e5)} dagen. Geef hem een tweede kans.` }); }
      }
    }
    const weak = (S.stats.top || []).find((v) => !v.isShort && v.avgPct && v.avgPct < 40);
    if (weak) out.push({ id: "d-ret-" + weak.id, slot: "learn", data: true, xp: 50,
      title: `Zoek het afhaakmoment in "${short(weak.title || "je video")}" en schrijf op waarom`,
      why: `Kijkers zien gemiddeld maar ${Math.round(weak.avgPct)}% (Studio > Analytics > Kijkersbehoud). Fix dat in je volgende video.` });
    return out;
  }


  // ---------- plan: weken, sprints, dagtypes ----------
  const weekStart = (key) => { const d = new Date(key + "T12:00:00"); return addDays(key, -((d.getDay() + 6) % 7)); };
  const dow = (key) => (new Date(key + "T12:00:00").getDay() + 6) % 7; // 0 = maandag
  S.planStart ||= weekStart(S.created);
  const weekNo = (key = todayKey()) => Math.floor((new Date(weekStart(key)) - new Date(S.planStart)) / (7 * 864e5)) + 1;
  function sprint(key = todayKey()) {
    const w = weekNo(key), cyc = Math.floor((w - 1) / 13) + 1, wi = ((w - 1) % 13) + 1;
    return { ...(SPRINTS.find((x) => wi >= x.from && wi <= x.to) || SPRINTS[SPRINTS.length - 1]), week: w, wi, cycle: cyc };
  }
  const schedDay = (key) => S.schedule?.days?.[key];
  function dayType(key) {
    const sd = schedDay(key); if (sd?.type && DAY_TYPES[sd.type]) return sd.type;
    return (S.settings.week || DEFAULT_WEEK)[dow(key)];
  }
  const hasSchool = (key) => { const sd = schedDay(key); return sd ? !!sd.school : ["zwaar", "school"].includes(dayType(key)); };
  function weekCounts(key = todayKey()) {
    const ws = weekStart(key), m = S.week[ws] || { long: 0 };
    let auto = 0;
    (S.stats.videos || []).forEach((v) => { const k = dayKey(new Date(v.published));
      if (k >= ws && k <= addDays(ws, 6) && v.secs > 180) auto++; });
    return { long: Math.max(m.long || 0, auto) };
  }
  function bumpWeek(kind, n) {
    const ws = weekStart(todayKey()); S.week[ws] ||= { long: 0 };
    S.week[ws][kind] = Math.max(0, (S.week[ws][kind] || 0) + n);
  }

  function buildGoals(key, keep = []) {
    const r = rng(key), t = DAY_TYPES[dayType(key)] || DAY_TYPES.school;
    const used = new Set(keep.map((g) => g.id)), dg = dataGoals();
    const yest = S.days[addDays(key, -1)];
    const yIds = (yest?.goals || []).map((g) => g.id);
    const fromPool = (pool, slot) => {
      let p = pool.filter((x) => x.slot === slot && !used.has(x.id) && !yIds.includes(x.id));
      if (!p.length) p = pool.filter((x) => x.slot === slot && !used.has(x.id));
      return p[Math.floor(r() * p.length)];
    };
    const pick = (slot) => {
      if (slot === "school") return S.settings.schoolGoal && hasSchool(key) ? SCHOOL_GOAL : null;
      if (slot === "long") {
        const i = (S.longStage + list.filter((g) => g.slot === "long" && !g.done).length) % VIDEO_STAGES.length;
        return { ...VIDEO_STAGES[i], id: "stage" + i, slot: "long" };
      }
      if (slot === "light") {
        const st = VIDEO_STAGES[S.longStage % VIDEO_STAGES.length];
        return { ...LIGHT_GOAL, why: "Huidige stap: " + st.title.replace(/^Video: /, "") + ". " + LIGHT_GOAL.why };
      }
      return dg.find((d) => d.slot === slot && !used.has(d.id)) || fromPool(GOAL_POOL, slot);
    };
    const list = [...keep];
    const add = (g, must) => { if (g && !used.has(g.id)) { used.add(g.id); list.push({ ...g, must: !!must, progress: 0, done: false }); } };
    if (S.settings.schoolGoal === false || !hasSchool(key)) used.add("school");
    // inhaal: MOET-doelen die gisteren bleven liggen
    (yest?.goals || []).filter((g) => g.must && !g.done && g.slot !== "school" && !g.id.startsWith("inhaal"))
      .slice(0, 1).forEach((g) => add({ ...g, id: "inhaal-" + g.id, title: "INHAAL: " + g.title, why: "Gisteren gemist. Eerst dit." }, true));
    t.must.forEach((s) => add(pick(s), true));
    if (dow(key) === 6) add({ id: "review", slot: "review", xp: 60, title: "Weekreview in je dagboek: hoeveel video's online, je beste video, en wat je volgende week anders doet",
      why: "Zondag = evalueren. Zonder meten geen groei." }, true);
    t.bonus.forEach((s) => add(pick(s), false));
    return list;
  }

  function ensureToday() {
    const k = todayKey();
    let d = S.days[k];
    if (!d) { d = S.days[k] = { goals: buildGoals(k), dataBased: hasData(), rerolls: 0 }; save(); }
    else if (!d.dataBased && hasData()) {
      // stats kwamen later binnen: vervang de nog niet gedane doelen door data-doelen
      d.goals = buildGoals(k, d.goals.filter((g) => g.done || g.custom || g.must)); d.dataBased = true; save();
    }
    return d;
  }

  function nextMilestone() {
    return MILESTONES.find((m) => m.type !== "phase" && !msDone(m));
  }

  function renderGoals() {
    const d = ensureToday(), ul = $("#goalList");
    $("#todayDate").textContent = new Date().toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" });
    const nm = nextMilestone();
    let note = hasData() ? "📊 Doelen deels gebaseerd op je echte kanaaldata." : "Koppel je stats (Stats-tab) voor doelen op basis van jouw data.";
    if (nm && nm.target && nm.type !== "final") note += ` Volgende mijlpaal: ${nm.title} (nog ${nm.type === "money" ? eur(nm.target - msValue(nm)) : nf.format(Math.ceil(nm.target - msValue(nm)))}).`;
    $("#goalSource").textContent = note;
    ul.innerHTML = d.goals.map((g, i) => `
      <li class="goal ${g.done ? "done" : ""}" data-i="${i}">
        <div class="check">${g.done ? "✓" : ""}</div>
        <div class="g-main">
          <div class="g-title">${esc(g.title)}</div>
          ${g.why ? `<div class="g-why">${esc(g.why)}</div>` : ""}
          ${g.count ? `<div class="g-prog"><div style="width:${Math.min(100, (g.progress / g.count) * 100)}%"></div></div>` : ""}
          <div class="g-meta">
            <span class="tag xp">+${g.xp} XP</span>
            ${g.count ? `<span class="tag">${g.progress}/${g.count}</span>` : ""}
            ${g.data ? `<span class="tag data">📊 jouw data</span>` : ""}
            ${g.custom ? `<span class="tag">eigen</span>` : ""}
            ${g.must ? `<span class="tag must">MOET</span>` : `<span class="tag">bonus</span>`}
          </div>
        </div>
        ${!g.custom && !g.id.startsWith("inhaal") && !g.id.startsWith("achter") && GOAL_POOL.some((p) => p.slot === g.slot && p.id !== g.id) && d.rerolls < 1 ? `<button class="reroll" data-reroll="${i}" aria-label="Ander doel">🎲</button>` : ""}
      </li>`).join("");
    const done = d.goals.filter((g) => g.done).length, tot = d.goals.length;
    $("#ringTxt").textContent = `${done}/${tot}`;
    const mu = d.goals.filter((g) => g.must), mud = mu.filter((g) => g.done).length;
    const dt = DAY_TYPES[dayType(todayKey())], sd = schedDay(todayKey());
    $("#mustLine").innerHTML = `<b class="${mud === mu.length ? "ok" : "bad"}">MOET ${mud}/${mu.length}</b> · ${esc(dt.label)} · ${sd ? `${sd.free} min vrij${sd.freeFrom ? " vanaf " + sd.freeFrom : ""} (agenda)` : esc(dt.time)}`;
    $("#ringFg").style.strokeDashoffset = 100 - (done / Math.max(1, tot)) * 100;
    renderStreak();
  }

  $("#goalList").addEventListener("click", (e) => {
    const d = ensureToday();
    const rr = e.target.closest("[data-reroll]");
    if (rr) {
      e.stopPropagation();
      const i = +rr.dataset.reroll, old = d.goals[i];
      const ids = new Set(d.goals.map((g) => g.id));
      const pool = GOAL_POOL.filter((p) => p.slot === old.slot && !ids.has(p.id));
      if (!pool.length) return toast("Geen ander doel in deze categorie");
      d.goals[i] = { ...pool[Math.floor(Math.random() * pool.length)], must: old.must, progress: 0, done: false };
      d.rerolls++; save(); sfx.tick(); renderGoals(); toast("🎲 Nieuw doel. Je reroll voor vandaag is op.");
      return;
    }
    const li = e.target.closest(".goal"); if (!li) return;
    const i = +li.dataset.i, g = d.goals[i];
    const rect = li.getBoundingClientRect();
    if (g.done) { // ongedaan maken
      g.done = false; g.progress = 0; addXP(-g.xp); if (d.perfect) { d.perfect = false; addXP(-100); }
      if (g.counts) bumpWeek(g.counts, -(g.count || 1));
      if (g.slot === "long") S.longStage = Math.max(0, S.longStage - 1);
      save(); syncStatus(d); sfx.undo(); renderGoals(); renderRoad(); return;
    }
    if (g.count) {
      g.progress = Math.min(g.count, g.progress + (g.step || 1));
      if (g.progress < g.count) { save(); sfx.tick(); burst(rect.right - 40, rect.top + rect.height / 2, 8, .5); renderGoals(); return; }
    }
    g.done = true;
    if (g.counts) bumpWeek(g.counts, g.count || 1);
    if (g.slot === "long") S.longStage++;
    save(); syncStatus(d);
    const n = d.goals.filter((x) => x.done).length;
    sfx.done(n); burst(rect.left + 30, rect.top + rect.height / 2, 50);
    addXP(g.xp);
    renderGoals();
    const li2 = $(`.goal[data-i="${i}"]`);
    if (li2) { const f = document.createElement("span"); f.className = "xp-fly"; f.textContent = `+${g.xp}`; li2.appendChild(f); }
    const mu = d.goals.filter((x) => x.must);
    if (g.must && mu.every((x) => x.done)) toast(`🔥 Alle MOET-doelen binnen. Streak: ${streak()}`);
    if (n === d.goals.length && !d.perfect) {
      d.perfect = true; save(); addXP(100);
      $("#todayRing").classList.add("full");
      setTimeout(() => celebrate("perfecte dag", "ALLES GEDAAN 🔥", `+100 bonus XP. Streak: ${streak()} ${streak() === 1 ? "dag" : "dagen"}. Zweden komt dichterbij.`), 500);
    }
  });

  $("#addGoalBtn").onclick = () => {
    const t = prompt("Welke concrete actie ga je vandaag doen?");
    if (!t || !t.trim()) return;
    const d = ensureToday();
    d.goals.push({ id: "c" + Date.now(), slot: "custom", custom: true, title: t.trim(), xp: 40, progress: 0, done: false });
    syncStatus(d);
    save(); renderGoals(); sfx.tick();
  };

  // ================================================================
  //  DE WEG (progressiebalk)
  // ================================================================
  function renderRoad() {
    let firstOpen = -1;
    const html = MILESTONES.map((m, i) => {
      const done = msDone(m);
      if (!done && m.type !== "phase" && firstOpen < 0) firstOpen = i;
      const cur = i === firstOpen;
      const icon = m.type === "final" ? "🏡" : m.type === "phase" ? "" : done ? "✓" : cur ? "📍" :
        { subs: "👥", hours: "⏱", money: "€", monetized: "💸" }[m.type] || "";
      let prog = "";
      if (cur && m.target) {
        const v = msValue(m), pct = Math.min(100, (v / m.target) * 100);
        const fmt = m.type === "money" || m.type === "final" ? eur : (x) => nf.format(Math.round(x));
        prog = `<div class="n-prog"><div style="width:${pct}%"></div></div><div class="n-sub">${fmt(v)} / ${fmt(m.target)} · nog ${fmt(m.target - v)}</div>`;
      }
      return `<div class="node ${m.type === "phase" ? "phase" : ""} ${m.type === "final" ? "final" : ""} ${done ? "done" : ""} ${cur ? "current" : ""}" data-i="${i}">
        <div class="dot"><i>${icon}</i></div>
        <div class="n-body"><div class="n-title">${esc(m.title)}</div>${m.sub ? `<div class="n-sub">${esc(m.sub)}</div>` : ""}${prog}</div></div>`;
    }).join("");
    $("#roadNodes").innerHTML = html;
    const steps = MILESTONES.filter((m) => m.type !== "phase"), doneN = steps.filter(msDone).length;
    $("#roadSummary").textContent = `Stap ${doneN} van ${steps.length} gehaald. Onderaan staat het huisje.`;
    requestAnimationFrame(() => {
      const road = $("#road"), target = firstOpen < 0 ? null : $(`.node[data-i="${firstOpen}"]`);
      const h = target ? target.offsetTop + target.offsetHeight / 2 : road.offsetHeight;
      $("#roadFill").style.height = h + "px";
    });
    checkMilestones();
  }

  $("#jumpBtn").onclick = () => { const c = $(".node.current"); if (c) c.scrollIntoView({ behavior: "smooth", block: "center" }); sfx.tick(); };

  function checkMilestones() {
    const newly = [];
    MILESTONES.forEach((m, i) => { if (m.type !== "phase" && msDone(m) && !S.reached.includes(i)) { S.reached.push(i); newly.push(m); } });
    if (!newly.length) return;
    save();
    const first = !S.reachedInit; S.reachedInit = true; save();
    const last = newly[newly.length - 1];
    if (first && newly.length > 1) celebrate("welkom", `${newly.length} mijlpalen al binnen`, `Je laatste: ${last.title}. Op naar de volgende.`);
    else newly.forEach((m) => celebrate(m.type === "final" ? "HET DOEL" : "mijlpaal gehaald", m.title, m.sub || "Weer een stap dichter bij Zweden."));
    addXP(newly.length * 75);
  }

  // ================================================================
  //  STATS (YouTube koppeling)
  // ================================================================
  const YT = "https://www.googleapis.com/youtube/v3/";
  const YTA = "https://youtubeanalytics.googleapis.com/v2/reports";
  const SCOPES = ["https://www.googleapis.com/auth/youtube.readonly",
    "https://www.googleapis.com/auth/yt-analytics.readonly",
    "https://www.googleapis.com/auth/yt-analytics-monetary.readonly"].join(" ");
  const tokenOk = () => S.token && S.token.exp > Date.now() + 60e3;

  async function api(url, params, auth) {
    const u = new URL(url);
    Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
    if (!auth) u.searchParams.set("key", cfg("apiKey"));
    const r = await fetch(u, auth ? { headers: { Authorization: "Bearer " + S.token.access } } : {});
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || r.status);
    return j;
  }

  function login() {
    const cid = cfg("clientId");
    if (!cid) { toast("Vul eerst je OAuth Client ID in"); $(".settings").open = true; return; }
    const st = Math.random().toString(36).slice(2); sessionStorage.setItem("oauth_state", st);
    const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    u.search = new URLSearchParams({ client_id: cid, redirect_uri: location.origin + location.pathname, response_type: "token",
      scope: SCOPES, include_granted_scopes: "true", state: st, prompt: "select_account" });
    location.href = u.toString();
  }
  function handleRedirect() {
    if (!location.hash.includes("access_token")) return false;
    const p = new URLSearchParams(location.hash.slice(1));
    const st = sessionStorage.getItem("oauth_state");
    history.replaceState(null, "", location.pathname);
    if (st && p.get("state") !== st) { toast("Inloggen mislukt (state)"); return true; }
    S.token = { access: p.get("access_token"), exp: Date.now() + (+p.get("expires_in") || 3600) * 1000 }; save();
    return true;
  }

  let loading = false;
  async function refreshStats(silent) {
    if (loading) return;
    const useAuth = tokenOk(), key = cfg("apiKey");
    if (!useAuth && !key) { if (!silent) toast("Nog niets gekoppeld. Zie instellingen onderaan."); renderStats(); return; }
    loading = true; $("#refreshBtn").classList.add("spin"); $("#statsStatus").textContent = "Laden…";
    const prevSubs = val.subs();
    try {
      // --- Publieke / kanaal data (Data API) ---
      const chParams = { part: "snippet,statistics,contentDetails" };
      if (useAuth) chParams.mine = "true"; else chParams.forHandle = cfg("handle") || "@YTLuma";
      const ch = (await api(YT + "channels", chParams, useAuth)).items?.[0];
      if (!ch) throw new Error("Kanaal niet gevonden");
      S.stats.channelTitle = ch.snippet.title;
      S.stats.totalViews = +ch.statistics.viewCount;
      S.stats.videoCount = +ch.statistics.videoCount;
      if (!ch.statistics.hiddenSubscriberCount) S.stats.subs = +ch.statistics.subscriberCount;
      const pl = ch.contentDetails.relatedPlaylists.uploads;
      const items = (await api(YT + "playlistItems", { part: "contentDetails", playlistId: pl, maxResults: 12 }, useAuth)).items || [];
      if (items.length) {
        const vs = (await api(YT + "videos", { part: "snippet,statistics,contentDetails", id: items.map((x) => x.contentDetails.videoId).join(",") }, useAuth)).items || [];
        S.stats.videos = vs.map((v) => ({ id: v.id, title: v.snippet.title, published: v.snippet.publishedAt,
          thumb: v.snippet.thumbnails?.medium?.url || v.snippet.thumbnails?.default?.url,
          views: +v.statistics.viewCount || 0, likes: +v.statistics.likeCount || 0, comments: +v.statistics.commentCount || 0,
          secs: dur(v.contentDetails.duration) }));
      }
      // --- Prive data (Analytics API, alleen met inloggen) ---
      if (useAuth) {
        const end = todayKey(), q = (p) => api(YTA, { ids: "channel==MINE", endDate: end, ...p }, true);
        try {
          const r = await q({ startDate: addDays(end, -365), metrics: "estimatedMinutesWatched,views", dimensions: "creatorContentType" });
          S.stats.hours = (r.rows || []).filter((x) => !/short/i.test(x[0])).reduce((a, x) => a + x[1], 0) / 60;
        } catch { const r = await q({ startDate: addDays(end, -365), metrics: "estimatedMinutesWatched" }); S.stats.hours = (r.rows?.[0]?.[0] || 0) / 60; }
        try {
          const r = await q({ startDate: addDays(end, -90), metrics: "views", dimensions: "creatorContentType" });
          S.stats.shorts = (r.rows || []).filter((x) => /short/i.test(x[0])).reduce((a, x) => a + x[1], 0);
        } catch {}
        try {
          const r = await q({ startDate: addDays(end, -28), metrics: "views,subscribersGained", dimensions: "day", sort: "day" });
          S.stats.daily = (r.rows || []).map((x) => ({ d: x[0], v: x[1], s: x[2] }));
        } catch {}
        try {
          const r = await q({ startDate: addDays(end, -28), metrics: "views,averageViewPercentage", dimensions: "video", sort: "-views", maxResults: 10 });
          S.stats.top = (r.rows || []).map((x) => { const v = (S.stats.videos || []).find((y) => y.id === x[0]);
            return { id: x[0], views: x[1], avgPct: x[2], title: v?.title, isShort: v ? v.secs <= 180 : false }; });
        } catch {}
        try {
          const r = await q({ startDate: "2010-01-01", metrics: "estimatedRevenue", currency: "EUR" });
          S.stats.revenue = r.rows?.[0]?.[0] || 0;
        } catch { /* nog niet monetized of geen toegang: prima */ }
      }
      S.stats.updated = Date.now(); S.stats.source = useAuth ? "google" : "public";
      S.hist[todayKey()] = { subs: S.stats.subs };
      save();
      if (!silent) toast("Stats bijgewerkt ✓");
      if (S.stats.subs > prevSubs && prevSubs > 0) { toast(`+${S.stats.subs - prevSubs} abonnees 🎉`); sfx.done(3); burst(innerWidth / 2, 160, 60); }
    } catch (err) {
      $("#statsStatus").textContent = "Fout: " + err.message;
      if (/auth|credential|401|token/i.test(err.message)) { S.token = null; save(); }
      if (!silent) toast("Ophalen mislukt");
    } finally {
      loading = false; $("#refreshBtn").classList.remove("spin");
      renderStats(); renderGoals(); renderRoad(); renderDream();
    }
  }
  function dur(iso) { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || "") || []; return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0); }
  function ago(t) { const d = Math.floor((Date.now() - new Date(t)) / 864e5); return d === 0 ? "vandaag" : d === 1 ? "gisteren" : d + " dagen geleden"; }

  function renderStats() {
    const st = S.stats;
    if (st.updated) {
      const mins = Math.round((Date.now() - st.updated) / 6e4);
      $("#statsStatus").textContent = `${st.channelTitle || ""} · ${st.source === "google" ? "Google gekoppeld" : "publieke data"} · ${mins < 1 ? "net" : mins + " min geleden"} bijgewerkt`
        + (st.source !== "google" ? ". Log in met Google voor kijkuren." : "")
        + (st.source === "google" && !tokenOk() ? " (sessie verlopen: tik 'Inloggen met Google')" : "");
    } else if (S.manual.subs != null) $("#statsStatus").textContent = "Handmatige waarden.";
    $("#kSubs").textContent = big(val.subs());
    const yk = Object.keys(S.hist).filter((k) => k < todayKey()).sort().pop();
    const delta = yk && S.hist[yk].subs != null ? val.subs() - S.hist[yk].subs : null;
    $("#kSubsDelta").textContent = delta != null ? `${delta >= 0 ? "+" : ""}${delta} sinds ${yk === addDays(todayKey(), -1) ? "gisteren" : yk}` : "doel 1.000";
    $("#kSubsDelta").className = delta > 0 ? "up" : "";
    $("#kHours").textContent = big(val.hours());
    $("#kShorts").textContent = st.totalViews != null ? big(st.totalViews) : "–";
    $("#kMoney").textContent = eur(val.money());

    const row = (lbl, v, t) => `<div class="ypp-row"><div class="lbl"><span>${lbl}</span><b>${nf.format(Math.floor(v))} / ${nf.format(t)}</b></div>
      <div class="bar"><div class="bar-fill" style="width:${Math.min(100, (v / t) * 100)}%"></div></div></div>`;
    $("#yppBox").innerHTML = isMonetized() ? `<p>✅ Je haalt de eisen. Vraag aan via Studio > Verdienen.</p>`
      : row("Abonnees", val.subs(), 1000) + row("Kijkuren (12 mnd)", val.hours(), 4000)
        + `<p class="muted small">Kijkuren hier zijn een schatting (YouTube telt alleen openbare lange video's).</p>`;

    if (st.daily?.length) {
      const mx = Math.max(...st.daily.map((x) => x.v), 1);
      $("#dailyBars").innerHTML = st.daily.map((x) => `<div class="b ${x.v === mx ? "max" : ""}" style="height:${(x.v / mx) * 100}%" title="${x.d}: ${x.v}"></div>`).join("");
      $("#dailyBars").insertAdjacentHTML("afterend", "");
      const tot = st.daily.reduce((a, x) => a + x.v, 0), subs = st.daily.reduce((a, x) => a + (x.s || 0), 0);
      let cap = $("#barsCap"); if (!cap) { cap = document.createElement("div"); cap.id = "barsCap"; cap.className = "bars-cap"; $("#dailyBars").after(cap); }
      cap.innerHTML = `<span>${nf.format(tot)} views</span><span>+${nf.format(subs)} abonnees</span><span>piek ${nf.format(mx)}</span>`;
    }
    if (st.videos?.length) {
      $("#vidList").innerHTML = st.videos.slice().sort((a, b) => b.published.localeCompare(a.published)).slice(0, 8).map((v) => `
        <li><img src="${esc(v.thumb)}" alt="" loading="lazy"/><div><div class="v-t">${esc(v.title)}</div>
        <div class="v-m">${v.secs <= 180 ? "Short · " : ""}${nf.format(v.views)} views · ${nf.format(v.comments)} comments · ${ago(v.published)}</div></div></li>`).join("");
    }
    $("#moneyLog").innerHTML = (st.revenue ? `<li><span>YouTube (schatting, automatisch)</span><b>${eur(st.revenue)}</b></li>` : "")
      + S.money.slice().reverse().slice(0, 15).map((m) => `<li><span>${m.d}</span><b>+${eur(m.amt)}</b></li>`).join("");
  }

  $("#refreshBtn").onclick = () => refreshStats(false);
  $("#loginBtn").onclick = login;
  $("#moneyAdd").onclick = () => {
    const a = parseFloat(String($("#moneyInput").value).replace(",", "."));
    if (!(a > 0)) return toast("Vul een bedrag in");
    S.money.push({ d: todayKey(), amt: a }); save(); $("#moneyInput").value = "";
    sfx.fanfare(); rain(120); toast(`+${eur(a)} richting Zweden 💸`);
    renderStats(); renderRoad(); renderDream();
  };
  function loadSettingsForm() {
    $("#setKey").value = S.settings.apiKey || ""; $("#setHandle").value = S.settings.handle || "";
    $("#setClient").value = S.settings.clientId || ""; $("#setSound").checked = S.settings.sound; $("#setHaptic").checked = S.settings.haptic;
    $("#manSubs").value = S.manual.subs ?? ""; $("#manHours").value = S.manual.hours ?? "";
  }
  $("#saveSettings").onclick = () => {
    S.settings.apiKey = $("#setKey").value.trim(); S.settings.handle = $("#setHandle").value.trim(); S.settings.clientId = $("#setClient").value.trim();
    save(); toast("Opgeslagen"); refreshStats(true);
  };
  $("#setSound").onchange = (e) => { S.settings.sound = e.target.checked; save(); };
  $("#setHaptic").onchange = (e) => { S.settings.haptic = e.target.checked; save(); };
  $("#saveManual").onclick = () => {
    const n = (id) => { const v = $(id).value; return v === "" ? undefined : +v; };
    S.manual = { subs: n("#manSubs"), hours: n("#manHours") };
    if (S.stats.source !== "google") { delete S.stats.hours; }
    if (!S.stats.updated) delete S.stats.subs;
    S.hist[todayKey()] = { subs: val.subs() };
    save(); toast("Opgeslagen"); renderStats(); renderRoad(); renderGoals();
  };
  $("#exportBtn").onclick = () => {
    const b = new Blob([JSON.stringify(S, null, 1)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `fuckass-backup-${todayKey()}.json`; a.click();
  };
  $("#importFile").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const j = JSON.parse(await f.text()); if (!j.days) throw 0; localStorage.setItem(KEY, JSON.stringify(j)); location.reload(); }
    catch { toast("Dat is geen geldige backup"); }
  };

  // ================================================================
  //  DOEL + DAGBOEK
  // ================================================================
  const PROMPTS = [
    "Waar sta ik vandaag, in één zin?", "Wat heb ik vandaag gemaakt of geüpload?", "Wat werkte deze week, en wat niet?",
    "Hoe ziet een ochtend in het huisje eruit?", "Wat staat er straks in mijn kas?", "Wat wil ik in Zweden gaan studeren, en waarom?",
    "Welke video ben ik het meest trots op, en waarom?", "Wat houdt me tegen, en wat doe ik er morgen aan?",
    "Welke comment van een kijker bleef hangen?", "Wat ga ik morgen als eerste doen?",
  ];
  function renderDream() {
    const have = val.money(), pct = Math.min(100, (have / GOAL) * 100);
    $("#dreamHave").textContent = eur(have);
    $("#dreamBar").style.width = Math.max(pct, 0.6) + "%";
    const nm = MILESTONES.find((m) => (m.type === "money" || m.type === "final") && !msDone(m));
    const daysIn = Math.max(1, Math.round((new Date(todayKey()) - new Date(S.created)) / 864e5) + 1);
    $("#dreamLeft").textContent = `${pct.toFixed(pct < 1 ? 3 : 1).replace(".", ",")}% · nog ${eur(GOAL - have)}`
      + (nm ? ` · volgende stap: ${nm.title}` : "") + ` · dag ${daysIn} van de reis`;
    if (S.dream.photo) { $("#dreamPhoto").style.backgroundImage = `url(${S.dream.photo})`; $("#dreamPhoto").classList.add("has"); }
    const tot = S.dream.parts.reduce((a, p) => a + (+p.amt || 0), 0);
    $("#partList").innerHTML = S.dream.parts.map((p, i) => `<li>
      <input value="${esc(p.name)}" data-pn="${i}" />
      <input class="p-amt" type="number" inputmode="numeric" value="${p.amt}" data-pa="${i}" />
      <button class="del" data-pd="${i}">✕</button></li>`).join("")
      + `<li class="parts-total">Totaal: ${eur(tot)}${tot !== GOAL ? ` (doel is ${eur(GOAL)}, pas aan in config.js)` : " ✓"}</li>`;
  }
  $("#partList").addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.pn) S.dream.parts[+t.dataset.pn].name = t.value;
    if (t.dataset.pa) S.dream.parts[+t.dataset.pa].amt = +t.value || 0;
    save(); renderDream();
  });
  $("#partList").addEventListener("click", (e) => {
    const d = e.target.dataset.pd; if (d == null) return;
    S.dream.parts.splice(+d, 1); save(); renderDream();
  });
  $("#addPart").onclick = () => { S.dream.parts.push({ name: "Nieuw onderdeel", amt: 0 }); save(); renderDream(); };
  $("#dreamFile").onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 1000 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = img.width * s; c.height = img.height * s; c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      S.dream.photo = c.toDataURL("image/jpeg", 0.8); save(); renderDream(); toast("Daar ga je wonen 🏡");
    };
    img.src = URL.createObjectURL(f);
  };

  $("#codeList").innerHTML = (window.CODES || []).map((c) => `<li>${esc(c)}</li>`).join("");

  function journalStreak() {
    let k = todayKey(), n = 0;
    if (!S.journal[k]) k = addDays(k, -1);
    while (S.journal[k]) { n++; k = addDays(k, -1); }
    return n;
  }
  function renderJournal() {
    const k = todayKey();
    $("#journalPrompt").textContent = "Vraag van vandaag: " + PROMPTS[Math.floor(rng(k + "p")() * PROMPTS.length)];
    $("#journalText").value = S.journal[k] || "";
    $("#journalSave").textContent = S.journal[k] ? "Bijwerken" : "Opslaan (+25 XP)";
    $("#journalStreak").textContent = "✍️ " + journalStreak();
    $("#entryList").innerHTML = Object.keys(S.journal).sort().reverse().slice(0, 40).map((d) =>
      `<li><b>${new Date(d + "T12:00").toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" })}</b>${esc(S.journal[d])}</li>`).join("");
  }
  $("#journalSave").onclick = () => {
    const t = $("#journalText").value.trim(); if (!t) return toast("Schrijf eerst iets");
    const first = !S.journal[todayKey()];
    S.journal[todayKey()] = t; save();
    if (first) { addXP(25); sfx.done(2); const r = $("#journalSave").getBoundingClientRect(); burst(r.left + r.width / 2, r.top, 40); toast(`✍️ Dagboek streak: ${journalStreak()}`); }
    else toast("Bijgewerkt");
    renderJournal();
  };

  // ================================================================
  //  PLAN-TAB + MELDINGEN (ntfy) + AGENDA (data/schedule.json)
  // ================================================================
  const ntfyTopic = () => (S.settings.ntfy || "").trim();
  async function ntfy(topic, body, headers = {}) {
    try { await fetch("https://ntfy.sh/" + encodeURIComponent(topic), { method: "POST", body, headers }); return true; }
    catch { return false; }
  }
  // Laat de meldingen-robot weten of je MOET-doelen vandaag binnen zijn (dan stopt het zeuren).
  function syncStatus(d) {
    const topic = ntfyTopic(); if (!topic) return;
    const mu = d.goals.filter((g) => g.must), ok = mu.length > 0 && mu.every((g) => g.done);
    const left = mu.filter((g) => !g.done).map((g) => g.title).slice(0, 3).join(" | ");
    const msg = ok ? `done ${todayKey()}` : `open ${todayKey()} ${mu.length - mu.filter((g) => g.done).length} ${left}`;
    if (d.lastStatus === msg) return;
    d.lastStatus = msg; save();
    ntfy(topic + "-status", msg);
  }

  async function loadSchedule() {
    try {
      const r = await fetch("data/schedule.json?" + Date.now(), { cache: "no-store" });
      if (!r.ok) return;
      const j = await r.json();
      if (j && j.days) { S.schedule = j; save(); }
    } catch {}
  }

  function renderPlan() {
    const sp = sprint(), wc = weekCounts(), k = todayKey();
    $("#sprintName").textContent = sp.name;
    $("#sprintWeek").textContent = `week ${sp.wi} van 13${sp.cycle > 1 ? ` · ronde ${sp.cycle}` : ""}`;
    $("#sprintFocus").textContent = sp.focus;
    $("#sprintBar").style.width = (sp.wi / 13) * 100 + "%";
    const row = (lbl, v, t, kind) => `<div class="ypp-row"><div class="lbl"><span>${lbl}</span>
      <span class="row"><button class="mini" data-wk="${kind}" data-n="-1">−</button><b class="${v >= t ? "ok" : ""}">${v} / ${t}</b><button class="mini" data-wk="${kind}" data-n="1">+</button></span></div>
      <div class="bar"><div class="bar-fill" style="width:${Math.min(100, (v / t) * 100)}%"></div></div></div>`;
    const stI = S.longStage % VIDEO_STAGES.length;
    $("#weekBox").innerHTML = row("Lange video's online deze week", wc.long, sp.videos, "long")
      + `<p class="muted small">Productielijn: stap ${stI + 1} van ${VIDEO_STAGES.length}</p><ol class="stages">${VIDEO_STAGES.map((v, i) =>
        `<li class="${i < stI ? "past" : i === stI ? "now" : ""}">${esc(v.title.replace(/^Video: /, ""))}</li>`).join("")}</ol>`;
    // weekritme
    const wk = S.settings.week || DEFAULT_WEEK, names = ["ma", "di", "wo", "do", "vr", "za", "zo"], ws = weekStart(k);
    $("#weekPlan").innerHTML = names.map((n, i) => {
      const key = addDays(ws, i), sd = schedDay(key), isT = key === k;
      return `<li class="${isT ? "today-row" : ""}"><span class="wd">${n}</span>
        <select data-day="${i}">${Object.entries(DAY_TYPES).map(([id, t]) => `<option value="${id}" ${wk[i] === id ? "selected" : ""}>${t.label} (${t.time})</option>`).join("")}</select>
        ${sd ? `<span class="cal" title="uit je agenda">📅 ${sd.free}m</span>` : ""}</li>`;
    }).join("");
    $("#schedInfo").textContent = S.schedule?.updated
      ? `📅 Agenda gekoppeld, bijgewerkt ${new Date(S.schedule.updated).toLocaleString("nl-NL", { weekday: "short", hour: "2-digit", minute: "2-digit" })}. Waar een 📅 staat, bepaalt je agenda het dagtype.`
      : "Stel per dag in hoe druk je bent. De doelen passen zich daarop aan.";
    $("#setNtfy").value = S.settings.ntfy || "";
    $("#setSchool").checked = S.settings.schoolGoal !== false;
  }
  $("#weekBox").addEventListener("click", (e) => {
    const b = e.target.closest("[data-wk]"); if (!b) return;
    bumpWeek(b.dataset.wk, +b.dataset.n); save(); sfx.tick(); renderPlan();
  });
  $("#weekPlan").addEventListener("change", (e) => {
    const i = e.target.dataset.day; if (i == null) return;
    S.settings.week = [...(S.settings.week || DEFAULT_WEEK)]; S.settings.week[+i] = e.target.value; save();
    if (+i === dow(todayKey())) { const d = S.days[todayKey()]; if (d && !d.goals.some((g) => g.done)) { delete S.days[todayKey()]; } }
    toast("Weekritme opgeslagen"); renderGoals(); renderPlan();
  });
  $("#setSchool").onchange = (e) => { S.settings.schoolGoal = e.target.checked; save(); };
  $("#saveNtfy").onclick = () => {
    let v = $("#setNtfy").value.trim().replace(/^https?:\/\/ntfy\.sh\//, "");
    if (v && !/^[A-Za-z0-9_-]{12,}$/.test(v)) return toast("Gebruik minstens 12 letters/cijfers, geen spaties");
    S.settings.ntfy = v; save(); toast("Opgeslagen"); const d = S.days[todayKey()]; if (d) { d.lastStatus = ""; syncStatus(d); }
  };
  $("#genNtfy").onclick = () => {
    const a = new Uint8Array(9); crypto.getRandomValues(a);
    $("#setNtfy").value = "fav-" + [...a].map((x) => x.toString(36).padStart(2, "0")).join("").slice(0, 16);
  };
  $("#testNtfy").onclick = async () => {
    const t = ntfyTopic(); if (!t) return toast("Sla eerst een topic op");
    const ok = await ntfy(t, "Test geslaagd. Vanaf nu zit ik je achter de broek aan. 🔥", { Title: "fuckass videos", Tags: "fire" });
    toast(ok ? "Verstuurd, check je ntfy-app" : "Versturen mislukt (geen internet?)");
  };

  // ================================================================
  //  NAVIGATIE + START
  // ================================================================
  function showTab(name) {
    $$(".tab").forEach((t) => t.classList.toggle("active", t.id === "tab-" + name));
    $$(".tabbtn").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
    sfx.tick();
  }
  $$(".tabbtn").forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));

  function enterApp() {
    $("#start").classList.add("leaving");
    setTimeout(() => $("#start").classList.add("hidden"), 600);
    $("#app").classList.remove("hidden");
    renderAll();
    if (!S.stats.updated || Date.now() - S.stats.updated > 30 * 6e4) refreshStats(true);
  }
  $("#playBtn").onclick = () => {
    try { audio().resume(); } catch {}
    sfx.start(); const r = $("#playBtn").getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 70, 1.3);
    enterApp();
  };
  function renderAll() { renderLevel(); renderGoals(); renderPlan(); renderRoad(); renderStats(); renderDream(); renderJournal(); loadSettingsForm(); }

  // dag wisselt terwijl de app open staat
  let lastDay = todayKey();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (todayKey() !== lastDay) { lastDay = todayKey(); renderAll(); }
    if (!$("#app").classList.contains("hidden") && S.stats.updated && Date.now() - S.stats.updated > 30 * 6e4) refreshStats(true);
  });

  // gedeeld met bank.js (geluid, confetti, meldingen)
  window.FX = { toast, celebrate, rain, burst, sfx };

  // ---------- boot ----------
  renderStreak();
  if (handleRedirect()) { $("#start").classList.add("hidden"); $("#app").classList.remove("hidden"); renderAll(); showTab("stats"); refreshStats(false); }
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
