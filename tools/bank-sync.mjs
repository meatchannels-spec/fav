// ================================================================
//  ING-koppeling via Enable Banking (gratis voor je eigen rekeningen).
//  Draait in GitHub Actions (.github/workflows/bank.yml), nooit in de browser,
//  want de geheime sleutel mag niet op de openbare site staan.
//
//  Alles wat dit script opslaat wordt eerst versleuteld met BANK_KEY
//  (AES-256-GCM). Alleen je telefoon heeft die sleutel ook. De repo is
//  openbaar, dus de data gaat alleen naar je privé repo <naam>-data, en ook
//  daar alleen versleuteld. Er komen nooit bedragen of namen in de log.
//
//  MODE=link  -> maakt een ING-inloglink (link.enc) die de app opent
//  MODE=code  -> wisselt de code van ING in voor een sessie en haalt alles op
//  MODE=sync  -> haalt nieuwe transacties en saldo's op (4x per dag)
//
//  Leest bestaande bestanden uit ./data, schrijft alles naar ./out.
// ================================================================
import { createSign, randomUUID, webcrypto } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";

const { EB_APP_ID, EB_PRIVATE_KEY, BANK_KEY, MODE = "sync", PAYLOAD = "", REDIRECT_URL, ASPSP = "ING", COUNTRY = "NL" } = process.env;
const API = "https://api.enablebanking.com";
const IN = "data", OUT = "out";
const log = (...a) => console.log("[bank]", ...a); // nooit bedragen of namen loggen

if (!EB_APP_ID || !EB_PRIVATE_KEY || !BANK_KEY) {
  log("Nog niet ingesteld (EB_APP_ID, EB_PRIVATE_KEY of BANK_KEY ontbreekt). Zie LEESMIJ stap E. Niets gedaan.");
  process.exit(0);
}

// ---------- versleuteling (zelfde formaat als bank.js op je telefoon) ----------
const b64 = (u8) => Buffer.from(u8).toString("base64");
const keyP = webcrypto.subtle.importKey("raw", Buffer.from(BANK_KEY.trim(), "base64"), "AES-GCM", false, ["encrypt", "decrypt"]);
async function enc(obj) {
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await webcrypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyP, Buffer.from(JSON.stringify(obj))));
  const all = new Uint8Array(12 + ct.length); all.set(iv); all.set(ct, 12);
  return b64(all);
}
async function dec(str) {
  const all = Buffer.from(str.trim(), "base64");
  const pt = await webcrypto.subtle.decrypt({ name: "AES-GCM", iv: all.subarray(0, 12) }, await keyP, all.subarray(12));
  return JSON.parse(Buffer.from(pt).toString());
}
const read = async (f) => (existsSync(`${IN}/${f}`) ? dec(readFileSync(`${IN}/${f}`, "utf8")) : null);
const files = {};
const write = async (f, obj) => { files[f] = await enc(obj); };

// ---------- Enable Banking API ----------
const b64url = (s) => Buffer.from(s).toString("base64url");
function jwt() {
  const iat = Math.floor(Date.now() / 1000);
  const data = b64url(JSON.stringify({ typ: "JWT", alg: "RS256", kid: EB_APP_ID.trim() })) + "." +
    b64url(JSON.stringify({ iss: "enablebanking.com", aud: "api.enablebanking.com", iat, exp: iat + 3600 }));
  const sig = createSign("RSA-SHA256").update(data).sign(EB_PRIVATE_KEY.replace(/\\n/g, "\n")).toString("base64url");
  return data + "." + sig;
}
async function api(method, path, body) {
  const r = await fetch(API + path, {
    method, headers: { Authorization: "Bearer " + jwt(), "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  if (!r.ok) { const e = new Error(`${method} ${path.split("?")[0]} -> ${r.status}`); e.status = r.status; e.body = text.slice(0, 300); throw e; }
  return text ? JSON.parse(text) : {};
}

// ---------- modes ----------
async function link() {
  const { aspsps = [] } = await api("GET", `/aspsps?country=${COUNTRY}&psu_type=personal`);
  const bank = aspsps.find((a) => a.name.toLowerCase() === ASPSP.toLowerCase()) || aspsps.find((a) => a.name.toLowerCase().startsWith(ASPSP.toLowerCase()));
  if (!bank) throw new Error(`Bank ${ASPSP} niet gevonden in ${COUNTRY}`);
  const maxSec = bank.maximum_consent_validity || 90 * 86400;
  const valid = new Date(Date.now() + Math.min(maxSec, 180 * 86400) * 1000 - 60000).toISOString();
  const state = randomUUID();
  const r = await api("POST", "/auth", { access: { valid_until: valid }, aspsp: { name: bank.name, country: COUNTRY }, state, redirect_url: REDIRECT_URL, psu_type: "personal" });
  await write("link.enc", { url: r.url, state, t: Date.now() });
  log("Inloglink klaar. Open de app om in te loggen bij", bank.name);
}

async function code() {
  const p = await dec(PAYLOAD);
  const l = await read("link.enc");
  if (!l || l.state !== p.state) throw new Error("state klopt niet, begin opnieuw met Koppel ING");
  const s = await api("POST", "/sessions", { code: p.code });
  const accounts = (s.accounts || []).map((a) => typeof a === "string" ? { uid: a } : {
    uid: a.uid, iban: a.account_id?.iban || "", name: a.name || a.product || "", type: a.cash_account_type || "", product: a.product || "",
  });
  await write("state.enc", { session_id: s.session_id, valid_until: s.access?.valid_until || null, accounts, linked: Date.now() });
  files["link.enc"] = null; // verbruikt
  log(`Gekoppeld: ${accounts.length} rekening(en).`);
  await sync(true);
}

const day = (d) => d.toISOString().slice(0, 10);
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

async function fetchTx(uid, from) {
  const out = []; let ck = null, pages = 0;
  do {
    const q = new URLSearchParams({ date_from: from }); if (ck) q.set("continuation_key", ck);
    const r = await api("GET", `/accounts/${uid}/transactions?${q}`);
    out.push(...(r.transactions || [])); ck = r.continuation_key; pages++;
  } while (ck && pages < 60);
  return out;
}
function norm(t, uid) {
  if (t.status && t.status !== "BOOK") return null; // alleen definitieve boekingen
  const sign = t.credit_debit_indicator === "DBIT" ? -1 : 1;
  const amt = Math.abs(parseFloat(t.transaction_amount?.amount)) * sign;
  if (!isFinite(amt) || !amt) return null;
  const other = sign < 0 ? t.creditor : t.debtor, otherAcc = sign < 0 ? t.creditor_account : t.debtor_account;
  const d = t.booking_date || t.value_date || t.transaction_date;
  const desc = (t.remittance_information || []).join(" ").trim();
  const name = (other?.name || "").trim();
  const id = t.entry_reference || t.transaction_id || hash([uid, d, amt, name, desc].join("|"));
  return { id: `${uid.slice(0, 8)}_${id}`, acc: uid, d, amt, name, iban: otherAcc?.iban || "", desc: desc.slice(0, 200) };
}
const BAL_ORDER = ["ITAV", "CLAV", "XPCD", "ITBD", "CLBD", "OPBD", "PRCD"];

async function sync(first = false) {
  const st = await read("state.enc");
  if (!st) { log("Nog niet gekoppeld. Tik in de app op Koppel ING."); return; }
  const old = (await read("bank.enc")) || { tx: [], accounts: [] };
  const byId = new Map(old.tx.map((t) => [t.id, t]));
  const accounts = [];
  try {
    for (const a of st.accounts) {
      const acc = { ...a, balance: null, balDate: null };
      try {
        const { balances = [] } = await api("GET", `/accounts/${a.uid}/balances`);
        const b = BAL_ORDER.map((ty) => balances.find((x) => x.balance_type === ty)).find(Boolean) || balances[0];
        if (b) { acc.balance = parseFloat(b.balance_amount.amount); acc.balDate = b.reference_date || day(new Date()); }
      } catch (e) { if (e.status === 401 || e.status === 403) throw e; log("saldo mislukt:", e.message); }
      const last = old.tx.filter((t) => t.acc === a.uid).map((t) => t.d).sort().at(-1);
      const from = last ? day(new Date(new Date(last).getTime() - 7 * 864e5)) : day(new Date(Date.now() - (first ? 730 : 89) * 864e5));
      let list;
      try { list = await fetchTx(a.uid, from); }
      catch (e) {
        if (e.status === 401 || e.status === 403) throw e;
        log("transacties vanaf", from, "mislukt, probeer 89 dagen:", e.message);
        list = await fetchTx(a.uid, day(new Date(Date.now() - 89 * 864e5)));
      }
      let n = 0;
      for (const t of list) { const x = norm(t, a.uid); if (x && !byId.has(x.id)) { byId.set(x.id, x); n++; } }
      log(`rekening ${accounts.length + 1}: ${n} nieuwe transacties`);
      accounts.push(acc);
    }
    await write("bank.enc", { updated: Date.now(), valid_until: st.valid_until, error: null, accounts, tx: [...byId.values()].sort((a, b) => b.d.localeCompare(a.d)) });
  } catch (e) {
    const expired = e.status === 401 || e.status === 403 || /expired|revoked|session/i.test(e.body || "");
    log("Ophalen mislukt:", e.message, expired ? "(koppeling verlopen, opnieuw koppelen in de app)" : "");
    await write("bank.enc", { ...old, error: expired ? "expired" : "failed", errorAt: Date.now() });
  }
}

// ---------- start ----------
try {
  if (MODE === "link") await link();
  else if (MODE === "code") await code();
  else await sync();
} catch (e) {
  log("Fout:", e.message, e.body ? `(${e.body.replace(/\s+/g, " ")})` : "");
  if (MODE === "link" || MODE === "code") await write("link.enc", { error: e.message, t: Date.now() });
}

// alles (bestaande + nieuwe) versleutelde bestanden naar ./out
mkdirSync(OUT, { recursive: true });
for (const f of ["state.enc", "bank.enc", "link.enc"]) {
  if (f in files) { if (files[f]) writeFileSync(`${OUT}/${f}`, files[f]); }
  else if (existsSync(`${IN}/${f}`)) writeFileSync(`${OUT}/${f}`, readFileSync(`${IN}/${f}`));
}
writeFileSync(`${OUT}/README.md`, "Versleutelde bankdata voor de app (AES-256-GCM). Zonder BANK_KEY onleesbaar.\n");
