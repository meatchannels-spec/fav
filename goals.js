// ================================================================
//  JOUW CODES (staan in de Doel-tab). Pas aan wanneer je wilt.
// ================================================================
window.CODES = [
  "Negeer de meningen van iedereen, ook de mensen dichtbij.",
  "Vertel het tegen niemand.",
  "Negeer elk bericht of mail die naar mij toekomt.",
  "De doelen moeten gehaald worden.",
  "Geen Shorts.",
  "Niet teveel nadenken.",
];

// ================================================================
//  MIJLPALEN (de weg van boven naar beneden)
//  Alleen lange video's: monetization = 1.000 abonnees + 4.000 kijkuren (12 mnd).
//  type: subs | hours | monetized | money | phase | final
// ================================================================
window.MILESTONES = [
  { type: "phase", title: "Fase 1: Kijkuren halen" },
  { type: "subs", target: 1000, title: "1.000 abonnees", sub: "Al ruim binnen: je zit op 600K+." },
  { type: "hours", target: 100, title: "100 kijkuren", sub: "Laatste 12 maanden, openbare lange video's. Shorts-views tellen hier niet mee." },
  { type: "hours", target: 250, title: "250 kijkuren" },
  { type: "hours", target: 500, title: "500 kijkuren" },
  { type: "hours", target: 1000, title: "1.000 kijkuren", sub: "Een kwart." },
  { type: "hours", target: 1500, title: "1.500 kijkuren" },
  { type: "hours", target: 2000, title: "2.000 kijkuren", sub: "Halverwege." },
  { type: "hours", target: 2500, title: "2.500 kijkuren" },
  { type: "hours", target: 3000, title: "3.000 kijkuren", sub: "Fan funding (memberships, Super Thanks) kan al vanaf hier." },
  { type: "hours", target: 3500, title: "3.500 kijkuren" },
  { type: "hours", target: 4000, title: "4.000 kijkuren", sub: "De laatste eis." },
  { type: "monetized", title: "MONETIZED", sub: "1.000 abonnees + 4.000 kijkuren. Aanvragen in YouTube Studio > Verdienen." },

  { type: "phase", title: "Fase 2: Eerste geld" },
  { type: "money", target: 1, title: "Eerste euro", sub: "Bewijs dat het werkt." },
  { type: "money", target: 50, title: "€50", sub: "Een avond uit, betaald door je kanaal." },
  { type: "money", target: 100, title: "€100", sub: "Drie cijfers." },
  { type: "subs", target: 650000, title: "650K abonnees" },
  { type: "money", target: 250, title: "€250", sub: "Een treinkaartje naar Zweden." },
  { type: "money", target: 500, title: "€500", sub: "Een week in een stuga huren." },
  { type: "subs", target: 700000, title: "700K abonnees" },
  { type: "money", target: 1000, title: "€1.000", sub: "Het eerste duizendje." },
  { type: "money", target: 2500, title: "€2.500", sub: "Een complete kas (zelfbouw)." },
  { type: "subs", target: 750000, title: "750K abonnees" },
  { type: "money", target: 5000, title: "€5.000", sub: "Een jaar leefgeld bij een studie in Zweden (collegegeld is gratis voor EU-burgers)." },

  { type: "phase", title: "Fase 3: Het fonds bouwen" },
  { type: "money", target: 10000, title: "€10.000", sub: "5% van het doel." },
  { type: "subs", target: 800000, title: "800K abonnees" },
  { type: "money", target: 20000, title: "€20.000", sub: "10%. Dubbele cijfers." },
  { type: "money", target: 30000, title: "€30.000" },
  { type: "money", target: 40000, title: "€40.000", sub: "Een aanbetaling op een stuga." },
  { type: "subs", target: 900000, title: "900K abonnees" },
  { type: "money", target: 50000, title: "€50.000", sub: "Een KWART van het doel." },
  { type: "money", target: 60000, title: "€60.000" },
  { type: "money", target: 70000, title: "€70.000" },
  { type: "money", target: 80000, title: "€80.000" },
  { type: "money", target: 90000, title: "€90.000" },
  { type: "subs", target: 1000000, title: "1 MILJOEN abonnees", sub: "Gold Play Button." },
  { type: "money", target: 100000, title: "€100.000", sub: "HALVERWEGE." },

  { type: "phase", title: "Fase 4: Zweden in zicht" },
  { type: "money", target: 110000, title: "€110.000" },
  { type: "money", target: 120000, title: "€120.000" },
  { type: "money", target: 130000, title: "€130.000" },
  { type: "money", target: 140000, title: "€140.000" },
  { type: "money", target: 150000, title: "€150.000", sub: "Driekwart." },
  { type: "money", target: 160000, title: "€160.000" },
  { type: "money", target: 170000, title: "€170.000" },
  { type: "money", target: 180000, title: "€180.000" },
  { type: "money", target: 190000, title: "€190.000", sub: "Nog één stap." },
  { type: "final", target: 200000, title: "Huisje in Zweden", sub: "€200.000. Met een kas. Vrij om te studeren." },
];

// ================================================================
//  HET PLAN (naast school en werk). Sprints van 13 weken.
//  videos = lange video's per week (MOET)
// ================================================================
window.SPRINTS = [
  { from: 1, to: 4, name: "Sprint 1: Ritme", videos: 1,
    focus: "Elke week 1 lange video online. Elke dag één stap van de productielijn, ook op je drukste dag." },
  { from: 5, to: 8, name: "Sprint 2: Beter maken", videos: 1,
    focus: "Nog steeds 1 per week, maar elke video 3 thumbnails en 10 titels. Maak vervolgen op wat werkte." },
  { from: 9, to: 13, name: "Sprint 3: Opschalen", videos: 2,
    focus: "2 lange video's per week. Meer uploads = meer kijkuren richting de 4.000." },
];

// Soorten dagen. Stel per weekdag in welke het is (Plan-tab).
// "long" = de volgende stap van je video (zie VIDEO_STAGES)
window.DAY_TYPES = {
  zwaar: { label: "School + werk", time: "30 min", must: ["light", "school"], bonus: ["engage"] },
  school: { label: "Alleen school", time: "1 à 1,5 uur", must: ["long", "engage", "school"], bonus: ["package", "learn"] },
  werk: { label: "Alleen werk", time: "1 à 1,5 uur", must: ["long", "engage"], bonus: ["package", "learn"] },
  vrij: { label: "Vrij (bouwdag)", time: "3 à 4 uur", must: ["long", "long", "package"], bonus: ["engage", "learn"] },
};
window.DEFAULT_WEEK = ["school", "school", "zwaar", "school", "school", "werk", "vrij"]; // ma t/m zo

window.SCHOOL_GOAL = { id: "school", slot: "school", title: "Huiswerk en leren voor morgen af, vóór je gaat editen",
  why: "Het jaar halen is niet onderhandelbaar. Eerst dit, dan YouTube.", xp: 40 };

// De productielijn van één lange video. Elke stap is één MOET-doel.
// Op een bouwdag doe je er twee. De laatste stap telt als 1 video online.
window.VIDEO_STAGES = [
  { title: "Video: kies het onderwerp en schrijf 3 titels die je zelf zou aanklikken", why: "Eerst weten wat je maakt, dan pas opnemen.", xp: 60 },
  { title: "Video: neem alle gameplay en reacties op in één blok", why: "In één keer opnemen scheelt uren later.", xp: 100 },
  { title: "Video: edit de eerste 60 seconden helemaal af", why: "Hier haken de meeste kijkers af. Strakke intro = meer kijkuren.", xp: 100 },
  { title: "Video: edit de eerste helft", why: "Knip alles wat saai is. Twijfel = eruit.", xp: 100 },
  { title: "Video: edit de tweede helft + sterk einde", why: "Een goed einde stuurt mensen naar je volgende video.", xp: 100 },
  { title: "Video: maak 3 thumbnails en kies de definitieve titel", why: "Zet de thumbnails in 'Test & compare'.", xp: 80 },
  { title: "Video: exporteren, uploaden en inplannen", why: "Online = kijkuren richting de 4.000.", xp: 150, counts: "long" },
];
window.LIGHT_GOAL = { id: "light", slot: "light", title: "30 minuten: werk aan de huidige stap van je video", why: "Drukste dag, maar de video komt dichterbij. Geen uitzonderingen.", xp: 50 };

// ================================================================
//  OVERIGE DAGDOELEN (slot: engage | package | learn)
//  count: tik meerdere keren (bv. 20 comments in stappen van 5)
// ================================================================
window.GOAL_POOL = [
  // ENGAGE
  { id: "e1", slot: "engage", title: "Beantwoord 20 comments op je eigen video's", why: "Reacties houden de video actief en maken kijkers abonnees.", xp: 50, count: 20, step: 5 },
  { id: "e2", slot: "engage", title: "Pin een comment met een vraag onder je nieuwste video", why: "Een vraag lokt reacties uit, en reacties pushen de video.", xp: 30 },
  { id: "e3", slot: "engage", title: "Zet een poll in je community tab over je volgende video", why: "Laat je kijkers kiezen, dan komen ze kijken.", xp: 40 },
  { id: "e4", slot: "engage", title: "Laat 10 slimme comments achter onder verse video's van grotere Fortnite-creators", why: "Een top-comment bij een grote video stuurt mensen naar jouw kanaal.", xp: 50, count: 10, step: 2 },
  { id: "e5", slot: "engage", title: "Geef een hartje aan elke comment van de afgelopen 24 uur", why: "Snel, gratis, en mensen komen terug.", xp: 25 },
  { id: "e6", slot: "engage", title: "Voeg een eindscherm en een kaart toe aan je 3 laatste video's", why: "Langer op je kanaal = meer kijkuren.", xp: 40, count: 3 },

  // PACKAGE (titel + thumbnail)
  { id: "p1", slot: "package", title: "Maak 3 thumbnail-varianten voor je volgende video", why: "Zet ze in Studio in 'Test & compare' en laat YouTube de winnaar kiezen.", xp: 70, count: 3 },
  { id: "p2", slot: "package", title: "Schrijf 10 titels voor je volgende video en kies de beste", why: "De eerste titel is bijna nooit de beste.", xp: 50, count: 10, step: 2 },
  { id: "p3", slot: "package", title: "Geef je slechtst bekeken video van de laatste maand een nieuwe titel en thumbnail", why: "Oude video's kunnen een tweede leven krijgen.", xp: 60 },
  { id: "p4", slot: "package", title: "Zet al je video's in afspeellijsten per onderwerp", why: "Afspeellijsten laten kijkers doorkijken = kijkuren.", xp: 40 },

  // LEARN (kijken en noteren, altijd met een concreet resultaat)
  { id: "l1", slot: "learn", title: "Bekijk de eerste 60 sec van 3 grote Fortnite-video's van deze week en schrijf op hoe ze je vasthouden", why: "Steel de structuur, niet de content.", xp: 40, count: 3 },
  { id: "l2", slot: "learn", title: "Zet de CTR en gemiddelde kijkduur van je laatste video in je dagboek", why: "Studio > Analytics > Bereik. Wat je meet, verbeter je.", xp: 30 },
  { id: "l3", slot: "learn", title: "Zet 3 nieuwe video-ideeën op je lijst op basis van wat nu trending is", why: "Nooit meer een lege lijst.", xp: 40, count: 3 },
  { id: "l4", slot: "learn", title: "Maak 1 Premiere Pro preset of template (ondertitels, zoom, sfx) die je editen versnelt", why: "Sneller editen = meer video's.", xp: 60 },
  { id: "l5", slot: "learn", title: "Zoek in Studio > Kijkersbehoud het grootste afhaakmoment van je laatste video en schrijf op waarom", why: "Die fout maak je in de volgende video niet meer.", xp: 50 },
];
