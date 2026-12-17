// Draait in GitHub Actions. Kijkt of je app vandaag "done" heeft gemeld,
// en zo niet: stuurt een steeds strengere herinnering naar je telefoon.
// Pas de tijden en teksten hieronder gerust aan.
const TOPIC = process.env.NTFY_TOPIC, APP = process.env.APP_URL || "";
const TZ = "Europe/Amsterdam";

// uur -> [titel, tekst, prioriteit 1-5]
const NAGS = {
  7:  ["Nieuwe dag", "Je MOET-doelen staan klaar. Eerst school, dan bouwen.", 3],
  16: ["Na school", "Nog {n} MOET-doel(en) open: {list}", 3],
  19: ["Tijd om te bouwen", "Nog {n} MOET-doel(en). Telefoon weg, Premiere open.", 4],
  21: ["Streak in gevaar", "Nog {n} open. Je hebt nog 2 uur.", 5],
  22: ["LAATSTE KANS", "Doe er nu nog één. Zweden wacht niet.", 5],
};

(async () => {
  if (!TOPIC) return console.log("Geen NTFY_TOPIC ingesteld");
  const now = new Date();
  const hour = +new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false }).format(now);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(now);
  const nag = NAGS[hour];
  if (!nag) return console.log("Geen melding om", hour, "uur");

  // laatste status van vandaag ophalen (de app stuurt "done DATUM" of "open DATUM n lijst")
  const r = await fetch(`https://ntfy.sh/${TOPIC}-status/json?poll=1&since=24h`);
  const msgs = (await r.text()).trim().split("\n").filter(Boolean).map((l) => JSON.parse(l))
    .filter((m) => m.event === "message" && (m.message || "").includes(today));
  const last = msgs.length ? msgs[msgs.length - 1].message : "";
  if (last.startsWith("done")) return console.log("Vandaag al klaar, geen melding");

  const parts = last.split(" ");
  const n = parts[2] || "je";
  const list = parts.slice(3).join(" ") || "open de app";
  const [title, text, prio] = nag;
  const headers = { Title: title, Priority: String(prio), Tags: prio >= 5 ? "rotating_light" : "fire" };
  if (APP) headers.Click = APP;
  await fetch(`https://ntfy.sh/${TOPIC}`, { method: "POST", headers,
    body: text.replace("{n}", n).replace("{list}", list) });
  console.log("Verstuurd:", title);
})();
