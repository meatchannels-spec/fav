/* ================================================================
   Bank — inkomsten, uitgaven en de spaarpot voor het huisje in Zweden.
   Alles staat in localStorage op je telefoon (sleutel fav_bank_v1).
   Transacties komen binnen via een ING CSV-download of met de hand.
   ================================================================ */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const fx = () => window.FX || { toast: () => {}, celebrate: () => {}, rain: () => {}, sfx: { tick() {}, done() {}, undo() {} } };
  const cents = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" });
  const whole = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const eur = (n) => cents.format(n);
  const eur0 = (n) => whole.format(Math.round(n));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dayKey = (d = new Date()) => d.toLocaleDateString("sv-SE");
  const monthKey = (d) => d.slice(0, 7);
  const shiftMonth = (m, n) => { const d = new Date(m + "-15T12:00:00"); d.setMonth(d.getMonth() + n); return dayKey(d).slice(0, 7); };
  const monthName = (m) => new Date(m + "-15T12:00:00").toLocaleDateString("nl-NL", { month: "long", year: "numeric" });
  const num = (v) => { const n = parseFloat(String(v ?? "").replace(/\s|€/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")); return isFinite(n) ? n : NaN; };

  // ---------- categorieën ----------
  const CATS = {
    out: [
      ["boodschappen", "Boodschappen", "🛒"], ["eten", "Eten & drinken", "🍔"], ["vervoer", "Vervoer", "🚆"],
      ["abo", "Abonnementen", "📱"], ["gaming", "Gaming & tech", "🎮"], ["kleding", "Kleding", "👕"],
      ["uitgaan", "Uitgaan", "🎉"], ["wonen", "Huur & wonen", "🏠"], ["school", "School", "📚"],
      ["zorg", "Zorg & verzekering", "💊"], ["overig", "Overig", "📦"],
    ],
    in: [
      ["salaris", "Salaris", "💼"], ["youtube", "YouTube", "▶️"], ["zakgeld", "Zakgeld", "👛"], ["cadeau", "Cadeau", "🎁"],
      ["verkoop", "Verkocht", "🏷️"], ["terug", "Terugbetaald", "↩️"], ["overig_in", "Overig", "💰"],
    ],
    save: [["zweden", "Spaarpot Zweden", "🏡"]],
    withdraw: [["zweden", "Spaarpot Zweden", "🏡"]],
  };
  const catInfo = (t, id) => (CATS[t] || []).find((c) => c[0] === id) || CATS[t]?.at(-1) || ["overig", "Overig", "📦"];
  const RULES_OUT = [
    [/albert heijn|\bah to go|\bah\b|jumbo|lidl|aldi|\bplus\b|dirk|\bcoop\b|\bspar\b|vomar|hoogvliet|ekoplaza|picnic|flink/i, "boodschappen"],
    [/thuisbezorgd|uber ?eats|deliveroo|mcdonald|burger king|kfc|subway|domino|starbucks|febo|pizza|restaurant|\bcafe\b|snack|kebab|sushi|bakker/i, "eten"],
    [/\bns\b|ns groep|ov-?chip|translink|\bgvb\b|\bret\b|\bhtm\b|arriva|connexxion|qbuzz|shell|esso|\bbp\b|tango|tinq|swapfiets|parkeer|uber/i, "vervoer"],
    [/spotify|netflix|disney|videoland|youtube ?premium|apple\.com|icloud|google ?(one|play)|vodafone|\bkpn\b|odido|t-mobile|simyo|lebara|hollandsnieuwe|prime video|chatgpt|openai|adobe|patreon/i, "abo"],
    [/steam|playstation|sony|xbox|microsoft|nintendo|epic games|coolblue|mediamarkt|bol\.com|alternate|megekko|amazon/i, "gaming"],
    [/zara|h&m|primark|nike|adidas|zalando|jd sports|snipes|bershka|pull ?& ?bear|uniqlo|vinted|footlocker/i, "kleding"],
    [/huur|woning|vesteda|energie|eneco|vattenfall|essent|greenchoice|waternet|gemeente|belasting/i, "wonen"],
    [/\bduo\b|school|boekhandel|bruna|studystore|college/i, "school"],
    [/zorgverzekering|zilveren kruis|\bcz\b|vgz|menzis|apotheek|tandarts|huisarts|kruidvat|etos/i, "zorg"],
    [/club|bioscoop|pathe|path[eé]|vue|kinepolis|ticketmaster|festival|\bbar\b/i, "uitgaan"],
  ];
  const RULES_IN = [[/salaris|loon|salary|payroll|werkgever/i, "salaris"], [/google|youtube|adsense/i, "youtube"], [/tikkie|terug|refund|retour/i, "terug"], [/vinted|marktplaats/i, "verkoop"]];
  const SAVINGS = /spaarrekening|oranje spaar|spaardoel|savings/i;

  // ---------- state ----------
  const KEY = "fav_bank_v1";
  const defaults = () => ({ start: 0, potStart: 0, tx: [], bal: null, rules: {}, reached: [], pot: { name: "Huisje in Zweden", target: 200000, monthly: 0 } });
  let B;
  try { B = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { B = defaults(); }
  B.pot = Object.assign(defaults().pot, B.pot);
  const save = () => localStorage.setItem(KEY, JSON.stringify(B));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  let month = monthKey(dayKey()), filter = "all";

  const guessCat = (t, text) => {
    const key = (text || "").toLowerCase().trim();
    if (B.rules[t + "|" + key]) return B.rules[t + "|" + key];
    for (const [re, c] of t === "in" ? RULES_IN : RULES_OUT) if (re.test(text)) return c;
    return t === "in" ? "overig_in" : t === "out" ? "overig" : "zweden";
  };
  const flow = (x) => x.t === "in" || x.t === "withdraw" ? x.amt : -x.amt; // effect op betaalrekening

  // ---------- berekeningen ----------
  function balance() {
    if (B.bal) return B.bal.amt + B.tx.filter((x) => x.src === "hand" && x.d > B.bal.d).reduce((a, x) => a + flow(x), 0);
    return B.start + B.tx.reduce((a, x) => a + flow(x), 0);
  }
  const potBalance = () => B.potStart + B.tx.reduce((a, x) => a + (x.t === "save" ? x.amt : x.t === "withdraw" ? -x.amt : 0), 0);
  function monthSums(m) {
    const r = { in: 0, out: 0, save: 0, nIn: 0, nOut: 0, cats: {} };
    for (const x of B.tx) {
      if (monthKey(x.d) !== m) continue;
      if (x.t === "in") { r.in += x.amt; r.nIn++; }
      else if (x.t === "out") { r.out += x.amt; r.nOut++; r.cats[x.cat] = (r.cats[x.cat] || 0) + x.amt; }
      else if (x.t === "save") r.save += x.amt;
      else if (x.t === "withdraw") r.save -= x.amt;
    }
    return r;
  }

  // ---------- render ----------
  function render() {
    const bal = balance(), pot = potBalance();
    $("#bkBalance").textContent = eur(bal);
    $("#bkBalance").classList.toggle("neg", bal < 0);
    $("#bkBalNote").textContent = B.bal ? `volgens ING op ${fmtDay(B.bal.d)}` + (B.tx.some((x) => x.src === "hand" && x.d > B.bal.d) ? " + wat je daarna invoerde" : "")
      : B.tx.length ? "berekend uit je transacties" : "importeer je ING-transacties of tik op + om te beginnen";
    $("#bkPotMiniAmt").textContent = eur0(pot);

    $("#bkMonth").textContent = monthName(month);
    $("#bkNext").disabled = month >= monthKey(dayKey());
    const s = monthSums(month), net = s.in - s.out;
    $("#bkIn").textContent = eur0(s.in); $("#bkInN").textContent = `${s.nIn} keer`;
    $("#bkOut").textContent = eur0(s.out); $("#bkOutN").textContent = `${s.nOut} keer`;
    $("#bkNet").textContent = (net > 0 ? "+" : "") + eur0(net);
    $("#bkNet").className = net >= 0 ? "in" : "out";
    $("#bkNetNote").textContent = net >= 0 ? "goed bezig" : "meer uit dan in";
    $("#bkSaved").textContent = eur0(s.save);
    $("#bkSavedNote").textContent = B.pot.monthly ? `doel ${eur0(B.pot.monthly)}` + (s.save >= B.pot.monthly ? " ✓" : "") : "deze maand";

    // categorieën
    const cats = Object.entries(s.cats).sort((a, b) => b[1] - a[1]);
    const max = cats[0]?.[1] || 1;
    $("#bkCats").innerHTML = cats.length ? cats.map(([c, v]) => {
      const [, name, e] = catInfo("out", c);
      return `<li><span class="cb-l">${e} ${esc(name)}</span><b>${eur0(v)}</b><div class="cb-bar"><div style="width:${(v / max) * 100}%"></div></div><small>${Math.round((v / s.out) * 100)}%</small></li>`;
    }).join("") : `<li class="muted small">Nog geen uitgaven in ${monthName(month)}.</li>`;

    // grafiek 6 maanden
    const ms = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5)).map((m) => ({ m, ...monthSums(m) }));
    const top = Math.max(1, ...ms.flatMap((x) => [x.in, x.out, Math.max(0, x.save)]));
    $("#bkChart").innerHTML = ms.map((x) => `<div class="io-col${x.m === month ? " cur" : ""}" data-m="${x.m}">
      <div class="io-bars"><i class="in" style="height:${(x.in / top) * 100}%"></i><i class="out" style="height:${(x.out / top) * 100}%"></i><i class="save" style="height:${(Math.max(0, x.save) / top) * 100}%"></i></div>
      <span>${new Date(x.m + "-15T12:00:00").toLocaleDateString("nl-NL", { month: "short" }).replace(".", "")}</span></div>`).join("");

    renderPot(pot);
    renderTx();
  }
  const fmtDay = (d) => new Date(d + "T12:00:00").toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" });

  function renderPot(pot) {
    const p = B.pot, pct = p.target > 0 ? Math.max(0, Math.min(100, (pot / p.target) * 100)) : 0;
    $("#bkPotName").textContent = p.name;
    $("#bkPotAmt").textContent = eur0(pot);
    $("#bkPotTarget").textContent = "/ " + eur0(p.target);
    $("#bkPotPct").textContent = pct.toFixed(pct < 10 ? 1 : 0).replace(".", ",") + "%";
    $("#bkPotBar").style.width = Math.max(pct, 0.6) + "%";
    // tempo: gemiddelde van deze en de vorige 2 maanden
    const now = monthKey(dayKey());
    const avg = [0, 1, 2].map((i) => monthSums(shiftMonth(now, -i)).save).reduce((a, b) => a + b, 0) / 3;
    const rate = B.pot.monthly || avg, left = Math.max(0, p.target - pot);
    let info = left <= 0 ? "Doel gehaald. Zweden, here we come. 🇸🇪" : `Nog ${eur0(left)} te gaan.`;
    if (left > 0 && rate > 0) {
      const months = Math.ceil(left / rate), when = new Date(); when.setMonth(when.getMonth() + months);
      info += ` Met ${eur0(rate)} per maand${B.pot.monthly ? "" : " (je gemiddelde)"} ben je er in ${when.toLocaleDateString("nl-NL", { month: "long", year: "numeric" })}.`;
    } else if (left > 0) info += " Zet je eerste euro erin en ik reken uit wanneer je er bent.";
    $("#bkPotInfo").textContent = info;
    $("#bkPotNameIn").value = p.name; $("#bkPotTargetIn").value = p.target;
    $("#bkPotMonthlyIn").value = p.monthly || ""; $("#bkPotStartIn").value = B.potStart || "";
    $("#bkStartIn").value = B.start || "";
  }

  function renderTx() {
    const list = B.tx.filter((x) => monthKey(x.d) === month && (filter === "all" || (filter === "in" ? x.t === "in" || x.t === "withdraw" : x.t === "out" || x.t === "save")))
      .sort((a, b) => b.d.localeCompare(a.d) || (b.n || 0) - (a.n || 0));
    if (!list.length) { $("#bkTx").innerHTML = `<li class="muted small">Geen transacties in ${monthName(month)}.</li>`; return; }
    let last = "";
    $("#bkTx").innerHTML = list.map((x) => {
      const [, name, e] = catInfo(x.t, x.cat), plus = x.t === "in" || x.t === "withdraw";
      const head = x.d !== last ? `<li class="tx-day">${fmtDay(x.d)}</li>` : ""; last = x.d;
      return head + `<li class="tx" data-id="${x.id}"><span class="tx-ic">${e}</span><span class="tx-main"><b>${esc(x.note || name)}</b><small>${esc(name)}${x.src === "ing" ? " · ING" : ""}</small></span>
        <b class="tx-amt ${x.t}">${plus ? "+" : "−"}${eur(x.amt)}</b></li>`;
    }).join("");
  }

  // ---------- spaarpot mijlpalen ----------
  function checkPot() {
    const pot = potBalance(), t = B.pot.target;
    for (const pct of [1, 5, 10, 25, 50, 75, 100]) {
      if (pot >= (t * pct) / 100 && !B.reached.includes(pct)) {
        B.reached.push(pct); save();
        fx().celebrate("spaarpot", pct === 100 ? "HET HUISJE IS BINNEN" : `${pct}% van ${B.pot.name}`, `${eur0(pot)} gespaard. Elke euro is een plank van je huisje.`);
      }
    }
  }

  // ---------- transactie-scherm ----------
  let editing = null, sheetType = "out", sheetCat = "boodschappen";
  function openSheet(tx, type) {
    editing = tx || null;
    sheetType = tx ? tx.t : type || "out";
    sheetCat = tx ? tx.cat : CATS[sheetType][0][0];
    $("#bkSheetTitle").textContent = tx ? "Transactie aanpassen" : "Nieuwe transactie";
    $("#bkAmt").value = tx ? String(tx.amt).replace(".", ",") : "";
    $("#bkNote").value = tx ? tx.note || "" : "";
    $("#bkDate").value = tx ? tx.d : dayKey();
    $("#bkDel").classList.toggle("hidden", !tx);
    // bedrag en datum van ING-transacties niet aanpassen, alleen categorie
    $("#bkAmt").disabled = $("#bkDate").disabled = !!(tx && tx.src === "ing");
    paintSheet();
    $("#bkSheet").classList.remove("hidden");
    if (!tx) setTimeout(() => $("#bkAmt").focus(), 250);
  }
  function paintSheet() {
    $$("#bkType button").forEach((b) => b.classList.toggle("active", b.dataset.t === sheetType));
    $$("#bkType button").forEach((b) => (b.disabled = !!(editing && editing.src === "ing" && (b.dataset.t === "in" || b.dataset.t === "withdraw") !== (editing.t === "in" || editing.t === "withdraw"))));
    $("#bkCatChips").innerHTML = CATS[sheetType].map(([id, n, e]) => `<button class="chip${id === sheetCat ? " active" : ""}" data-c="${id}">${e} ${esc(n)}</button>`).join("");
  }
  const closeSheet = () => { $("#bkSheet").classList.add("hidden"); editing = null; };
  $("#bkType").onclick = (e) => {
    const t = e.target.closest("button")?.dataset.t; if (!t || e.target.closest("button").disabled) return;
    sheetType = t; sheetCat = CATS[t][0][0];
    if ((t === "out" || t === "in") && $("#bkNote").value) sheetCat = guessCat(t, $("#bkNote").value);
    paintSheet(); fx().sfx.tick();
  };
  $("#bkCatChips").onclick = (e) => { const c = e.target.closest("button")?.dataset.c; if (!c) return; sheetCat = c; paintSheet(); };
  $("#bkNote").oninput = () => { if (!editing && (sheetType === "out" || sheetType === "in")) { sheetCat = guessCat(sheetType, $("#bkNote").value); paintSheet(); } };
  $("#bkCancel").onclick = closeSheet;
  $("#bkSheet").onclick = (e) => { if (e.target.id === "bkSheet") closeSheet(); };
  $("#bkSave").onclick = () => {
    const amt = Math.abs(num($("#bkAmt").value));
    if (!amt) { fx().toast("Vul een bedrag in"); return; }
    const note = $("#bkNote").value.trim(), d = $("#bkDate").value || dayKey();
    if (editing) {
      const catChanged = editing.cat !== sheetCat;
      Object.assign(editing, { t: sheetType, cat: sheetCat, note: editing.src === "ing" ? editing.note : note });
      if (editing.src !== "ing") Object.assign(editing, { amt, d });
      // onthoud de categorie voor deze naam, ook voor alle andere transacties met dezelfde naam
      if (catChanged && editing.note && (sheetType === "in" || sheetType === "out")) {
        const k = sheetType + "|" + editing.note.toLowerCase().trim();
        B.rules[k] = sheetCat;
        B.tx.forEach((x) => { if (x.t === sheetType && (x.note || "").toLowerCase().trim() === k.slice(sheetType.length + 1)) x.cat = sheetCat; });
      }
      fx().toast("Aangepast");
    } else {
      B.tx.push({ id: uid(), d, amt, t: sheetType, cat: sheetCat, note, src: "hand", n: Date.now() });
      fx().sfx.done(sheetType === "save" ? 4 : 0);
      fx().toast(sheetType === "save" ? `+${eur0(amt)} richting Zweden 🇸🇪` : "Opgeslagen");
    }
    save(); closeSheet(); month = monthKey(d); render(); checkPot();
  };
  $("#bkDel").onclick = () => {
    if (!editing) return;
    if ($("#bkDel").dataset.sure !== "1") { $("#bkDel").dataset.sure = "1"; $("#bkDel").textContent = "Zeker weten?"; setTimeout(() => { $("#bkDel").dataset.sure = ""; $("#bkDel").textContent = "Verwijderen"; }, 2500); return; }
    B.tx = B.tx.filter((x) => x !== editing); save(); closeSheet(); render(); fx().sfx.undo(); fx().toast("Verwijderd");
    $("#bkDel").dataset.sure = ""; $("#bkDel").textContent = "Verwijderen";
  };

  $("#bkAdd").onclick = () => openSheet(null, "out");
  $("#bkPotIn").onclick = () => openSheet(null, "save");
  $("#bkPotOut").onclick = () => openSheet(null, "withdraw");
  $("#bkPotMini").onclick = () => $("#bkPotCard").scrollIntoView({ behavior: "smooth", block: "start" });
  $("#bkTx").onclick = (e) => { const id = e.target.closest(".tx")?.dataset.id; const tx = B.tx.find((x) => x.id === id); if (tx) openSheet(tx); };
  $("#bkFilter").onclick = (e) => { const f = e.target.closest("button")?.dataset.f; if (!f) return; filter = f; $$("#bkFilter .chip").forEach((c) => c.classList.toggle("active", c.dataset.f === f)); renderTx(); };
  $("#bkPrev").onclick = () => { month = shiftMonth(month, -1); render(); fx().sfx.tick(); };
  $("#bkNext").onclick = () => { if (month < monthKey(dayKey())) { month = shiftMonth(month, 1); render(); fx().sfx.tick(); } };
  $("#bkChart").onclick = (e) => { const m = e.target.closest(".io-col")?.dataset.m; if (m) { month = m; render(); } };

  $("#bkPotSave").onclick = () => {
    B.pot.name = $("#bkPotNameIn").value.trim() || "Huisje in Zweden";
    B.pot.target = Math.max(0, num($("#bkPotTargetIn").value) || 0) || 200000;
    B.pot.monthly = Math.max(0, num($("#bkPotMonthlyIn").value) || 0);
    B.potStart = num($("#bkPotStartIn").value) || 0;
    save(); render(); checkPot(); fx().toast("Spaarpot opgeslagen"); $(".pot-set").open = false;
  };
  $("#bkStartSave").onclick = () => { B.start = num($("#bkStartIn").value) || 0; save(); render(); fx().toast("Opgeslagen"); };

  // ---------- ING CSV import ----------
  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, "");
    const first = text.split(/\r?\n/)[0] || "";
    const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ";" : ",";
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === sep) { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim()));
  }
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

  function importING(text) {
    const rows = parseCSV(text);
    if (rows.length < 2) throw new Error("leeg bestand");
    const H = rows[0].map((h) => h.trim().toLowerCase());
    const col = (...names) => H.findIndex((h) => names.some((n) => h.startsWith(n)));
    const iDate = col("datum", "date"), iName = col("naam", "name"), iCode = col("code"), iDir = col("af bij", "debit/credit", "af/bij"),
      iAmt = col("bedrag", "amount"), iType = col("mutatiesoort", "transaction type"), iMsg = col("mededelingen", "notifications", "description"),
      iSaldo = col("saldo na", "resulting balance", "balance after"), iCounter = col("tegenrekening", "counterparty");
    if (iDate < 0 || iAmt < 0 || iDir < 0) throw new Error("dit lijkt geen ING-bestand (kolommen Datum, Af Bij, Bedrag niet gevonden)");
    const have = new Set(B.tx.map((x) => x.id));
    let added = 0, skipped = 0, latest = null;
    rows.slice(1).forEach((r, idx) => {
      const raw = (r[iDate] || "").trim();
      const d = /^\d{8}$/.test(raw) ? `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`
        : /^\d{2}-\d{2}-\d{4}$/.test(raw) ? `${raw.slice(6)}-${raw.slice(3, 5)}-${raw.slice(0, 2)}` : /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : null;
      const amt = Math.abs(num(r[iAmt]));
      if (!d || !amt) return;
      const dir = (r[iDir] || "").trim().toLowerCase();
      const isOut = dir === "af" || dir.startsWith("debit");
      const name = (r[iName] || "").trim(), msg = (r[iMsg] || "").trim(), counter = iCounter >= 0 ? (r[iCounter] || "").trim() : "";
      const saldo = iSaldo >= 0 ? num(r[iSaldo]) : NaN;
      if (isFinite(saldo) && (!latest || d > latest.d)) latest = { d, amt: saldo };
      const id = "ing_" + hash([d, name, amt, dir, msg, iSaldo >= 0 ? r[iSaldo] : idx].join("|"));
      if (have.has(id)) { skipped++; return; }
      const text = `${name} ${msg}`;
      // ING-spaarrekeningen hebben een tegenrekening die met een letter begint (bv. V123-45678) of "spaarrekening" in de tekst
      const isSaving = SAVINGS.test(text) || /^[A-Z]\d{3}/.test(counter.replace(/\s/g, ""));
      const t = isSaving ? (isOut ? "save" : "withdraw") : isOut ? "out" : "in";
      B.tx.push({ id, d, amt, t, cat: t === "save" || t === "withdraw" ? "zweden" : guessCat(t, name || msg), note: name || msg.slice(0, 40), src: "ing", n: rows.length - idx,
        info: [iType >= 0 ? r[iType] : "", iCode >= 0 ? r[iCode] : "", msg].filter(Boolean).join(" · ").slice(0, 200) });
      have.add(id); added++;
    });
    if (latest && (!B.bal || latest.d >= B.bal.d)) B.bal = latest;
    save();
    return { added, skipped };
  }
  $("#bkImport").onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try {
      const { added, skipped } = importING(await f.text());
      $("#bkImportNote").textContent = `${added} nieuwe transacties toegevoegd${skipped ? `, ${skipped} had je al` : ""}.`;
      const newest = B.tx.filter((x) => x.src === "ing").map((x) => x.d).sort().at(-1);
      if (newest) month = monthKey(newest);
      render(); checkPot();
      if (added) { fx().sfx.done(3); fx().rain(60); fx().toast(`${added} transacties binnen 💶`); } else fx().toast("Niets nieuws in dit bestand");
    } catch (err) { $("#bkImportNote").textContent = "Importeren lukte niet: " + err.message; fx().toast("Importeren mislukt"); }
  };

  // ---------- backup ----------
  $("#bkExport").onclick = () => {
    const b = new Blob([JSON.stringify(B, null, 1)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `geld-backup-${dayKey()}.json`; a.click();
  };
  $("#bkRestore").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const j = JSON.parse(await f.text()); if (!Array.isArray(j.tx)) throw 0; B = Object.assign(defaults(), j); save(); render(); fx().toast("Backup teruggezet"); }
    catch { fx().toast("Dat is geen geldige geld-backup"); }
  };


  // ---------- ING automatisch (Enable Banking via GitHub Actions) ----------
  const REPO = location.hostname.endsWith(".github.io") ? `${location.hostname.split(".")[0]}/${location.pathname.split("/")[1]}` : "meatchannels-spec/fav";
  const SK = "fav_bank_sync"; // sleutel + token apart, gaan niet mee in de geld-backup
  const SY = Object.assign({ key: "", pat: "", last: 0 }, JSON.parse(localStorage.getItem(SK) || "{}"));
  const saveSY = () => localStorage.setItem(SK, JSON.stringify(SY));
  const u8 = (b64) => Uint8Array.from(atob(b64.trim()), (c) => c.charCodeAt(0));
  const toB64 = (a) => btoa(String.fromCharCode(...a));
  const aesKey = () => crypto.subtle.importKey("raw", u8(SY.key), "AES-GCM", false, ["encrypt", "decrypt"]);
  async function encrypt(obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(), new TextEncoder().encode(JSON.stringify(obj))));
    const all = new Uint8Array(12 + ct.length); all.set(iv); all.set(ct, 12); return toB64(all);
  }
  async function decrypt(str) {
    const all = u8(str);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: all.subarray(0, 12) }, await aesKey(), all.subarray(12))));
  }
  async function getFile(f) {
    const r = SY.pat
      ? await fetch(`https://api.github.com/repos/${REPO}/contents/${f}?ref=bank-data&t=${Date.now()}`, { headers: { Authorization: "Bearer " + SY.pat, Accept: "application/vnd.github.raw" }, cache: "no-store" })
      : await fetch(`https://raw.githubusercontent.com/${REPO}/bank-data/${f}?t=${Date.now()}`, { cache: "no-store" });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error("GitHub " + r.status);
    return decrypt(await r.text());
  }
  async function dispatch(mode, payload = "") {
    if (!SY.pat) throw new Error("vul eerst je GitHub token in");
    const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/bank.yml/dispatches`, {
      method: "POST", headers: { Authorization: "Bearer " + SY.pat, Accept: "application/vnd.github+json" },
      body: JSON.stringify({ ref: "main", inputs: { mode, payload } }),
    });
    if (!r.ok) throw new Error(r.status === 401 || r.status === 403 || r.status === 404 ? "GitHub token klopt niet of mist Actions-rechten" : "GitHub " + r.status);
  }
  const status = (t) => ($("#bkSyncStatus").textContent = t);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function poll(f, since, max = 180000) {
    const end = Date.now() + max;
    while (Date.now() < end) { await wait(5000); try { const d = await getFile(f); if (d && (d.t || d.updated || d.errorAt || 0) > since) return d; } catch {} }
    return null;
  }

  function mergeSync(data) {
    const own = new Map(data.accounts.map((a) => [(a.iban || "").replace(/\s/g, ""), a]));
    const isSav = (a) => a && (a.type === "SVGS" || SAVINGS.test(a.name + " " + a.product));
    const checking = data.accounts.filter((a) => !isSav(a));
    const checkIds = new Set(checking.map((a) => a.uid));
    const have = new Map(B.tx.map((x) => [x.id, x]));
    let added = 0;
    for (const t of data.tx) {
      if (!checkIds.has(t.acc)) continue; // alleen betaalrekening(en); spaarrekening zelf niet dubbel tellen
      const id = "eb_" + t.id; if (have.has(id)) continue;
      const otherOwn = own.get((t.iban || "").replace(/\s/g, ""));
      const out = t.amt < 0, text = `${t.name} ${t.desc}`;
      let type = out ? "out" : "in";
      if (otherOwn && checkIds.has(otherOwn.uid)) continue; // tussen eigen betaalrekeningen: geen in/uit
      if ((otherOwn && isSav(otherOwn)) || SAVINGS.test(text)) type = out ? "save" : "withdraw";
      const x = { id, d: t.d, amt: Math.abs(t.amt), t: type, cat: type === "save" || type === "withdraw" ? "zweden" : guessCat(type, t.name || t.desc), note: t.name || t.desc.slice(0, 40), src: "ing", info: t.desc };
      B.tx.push(x); have.set(id, x); added++;
    }
    const bals = checking.filter((a) => a.balance != null);
    if (bals.length) B.bal = { amt: bals.reduce((s, a) => s + a.balance, 0), d: dayKey() };
    save();
    return added;
  }
  function syncLine(data) {
    if (!data) return SY.key ? "Gekoppeld? Tik op Koppel ING om te beginnen." : "Nog niet gekoppeld. Zie LEESMIJ stap E (eenmalig, ±10 min).";
    if (data.error === "expired") return "⚠️ ING-koppeling verlopen. Tik op Koppel ING.";
    const when = new Date(data.updated).toLocaleString("nl-NL", { weekday: "short", hour: "2-digit", minute: "2-digit" });
    const till = data.valid_until ? ` · koppeling geldig tot ${new Date(data.valid_until).toLocaleDateString("nl-NL", { day: "numeric", month: "short" })}` : "";
    return `✓ Laatst opgehaald bij ING: ${when}${till}${data.error ? " · laatste poging mislukt" : ""}`;
  }
  async function pull(showToast) {
    if (!SY.key) { status(syncLine(null)); return; }
    try {
      const data = await getFile("bank.enc");
      status(syncLine(data));
      if (!data) return;
      const n = mergeSync(data); SY.last = Date.now(); saveSY();
      if (n) { const newest = B.tx.filter((x) => x.src === "ing").map((x) => x.d).sort().at(-1); if (newest) month = monthKey(newest); }
      render(); if (n || showToast) fx().toast(n ? `${n} nieuwe transacties van ING 💶` : "Alles is bij");
    } catch (e) { status("Ophalen mislukt: " + (e.name === "OperationError" ? "bank-sleutel klopt niet" : e.message)); }
  }

  $("#bkGenKey").onclick = () => { if (SY.key && !confirmKey()) return; $("#bkKey").value = toB64(crypto.getRandomValues(new Uint8Array(32))); fx().toast("Sleutel gemaakt. Kopieer hem naar GitHub (BANK_KEY) en tik Opslaan"); };
  const confirmKey = () => { fx().toast("Je hebt al een sleutel. Wis het veld eerst als je echt een nieuwe wilt."); return false; };
  $("#bkCopyKey").onclick = async () => { try { await navigator.clipboard.writeText($("#bkKey").value); fx().toast("Gekopieerd"); } catch { $("#bkKey").select(); } };
  $("#bkKeySave").onclick = () => {
    const k = $("#bkKey").value.trim();
    if (k && u8(k).length !== 32) { fx().toast("Die sleutel klopt niet"); return; }
    SY.key = k; SY.pat = $("#bkPat").value.trim(); saveSY(); fx().toast("Opgeslagen"); pull(true);
  };
  $("#bkSync").onclick = async () => {
    if (!SY.key) { fx().toast("Eerst de sleutels invullen"); return; }
    if (!SY.pat) { pull(true); return; }
    try {
      const t0 = Date.now(); await dispatch("sync"); status("ING wordt opgehaald... (± 1 minuut)");
      const d = await poll("bank.enc", t0); if (d) pull(true); else status("Duurt lang. Kijk later nog eens (of in GitHub > Actions).");
    } catch (e) { status(e.message); }
  };
  $("#bkLink").onclick = async () => {
    if (!SY.key || !SY.pat) { fx().toast("Eerst de sleutels invullen (zie LEESMIJ stap E)"); $("#bkIngCard details").open = true; return; }
    try {
      const t0 = Date.now(); await dispatch("link"); status("Inloglink wordt gemaakt... (± 30 sec)");
      const l = await poll("link.enc", t0, 150000);
      if (!l) { status("Geen inloglink gekregen. Check GitHub > Actions > bank."); return; }
      if (l.error) { status("Mislukt: " + l.error); return; }
      localStorage.setItem("fav_bank_state", l.state);
      location.href = l.url;
    } catch (e) { status(e.message); }
  };
  // terug van ING met ?code=...&state=...
  async function handleReturn() {
    const q = new URLSearchParams(location.search);
    if (!q.get("code") || !q.get("state") || q.get("state") !== localStorage.getItem("fav_bank_state")) {
      if (q.get("error") && localStorage.getItem("fav_bank_state")) { status("Inloggen bij ING afgebroken."); history.replaceState(null, "", location.pathname); }
      return;
    }
    const code = q.get("code"), state = q.get("state");
    history.replaceState(null, "", location.pathname);
    localStorage.removeItem("fav_bank_state");
    $("#start")?.classList.add("hidden"); $("#app")?.classList.remove("hidden");
    try {
      const t0 = Date.now(); await dispatch("code", await encrypt({ code, state }));
      status("Gekoppeld! Transacties worden opgehaald... (± 1 minuut)"); fx().toast("ING gekoppeld 🎉");
      const d = await poll("bank.enc", t0, 240000); if (d) { pull(true); fx().rain(100); } else status("Duurt lang. Tik straks op Nu ophalen.");
    } catch (e) { status(e.message); }
  }
  $("#bkKey").value = SY.key; $("#bkPat").value = SY.pat;
  status(syncLine(null));
  handleReturn();
  if (Date.now() - SY.last > 10 * 6e4) pull(false);

  // her-render als de bank-tab geopend wordt of de dag wisselt
  document.querySelector('.tabbtn[data-tab="bank"]')?.addEventListener("click", render);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") return; render(); if (Date.now() - SY.last > 10 * 6e4) pull(false); });
  window.Bank = { render, importING, _state: () => B };
  render();
})();
