// Testdaten: fiktive Person, fiktive Praxen. Keine echten Gesundheitsdaten.
// In der Produktivversion kommen diese Daten aus dem Backend (ELGA-/FHIR-Anbindung),
// nicht aus dieser Datei.

const PATIENT = {
  name: 'Maria Musterfrau',
  geburtsdatum: '1985-04-12',
  svnr_maskiert: '•••• •• 120485',
  versicherung: 'ÖGK (Testdaten)',
};

const PRAXEN = {
  beispiel: { name: 'Dr. Anna Beispiel', praxis: 'Zahnordination Beispielgasse', fachrichtung: 'Zahnärztin' },
  test: { name: 'Dr. Tom Test', praxis: 'Endodontie-Praxis Test', fachrichtung: 'Zahnarzt (Endodontie)' },
  roentgen: { name: 'Dr. Rita Rö', praxis: 'Röntgeninstitut Testplatz', fachrichtung: 'Radiologie' },
};

// zustand: wird zum Zahnstatus des jeweiligen Zahns (der jüngste Eintrag gewinnt).
// status: 'final' oder 'geplant'
const EINTRAEGE = [
  {
    id: 'e1', datum: '2026-11-20', typ: 'befund', zaehne: [26], status: 'geplant',
    titel: 'Kariöse Läsion, Behandlungsplan erstellt',
    text: 'Approximale Karies distal an 26. Füllungstherapie empfohlen, Termin noch offen.',
    behandler: PRAXEN.beispiel, zustand: 'karies',
  },
  {
    id: 'e2', datum: '2026-11-20', typ: 'prophylaxe', zaehne: [], status: 'final',
    titel: 'Zahnsteinentfernung und Mundhygiene-Beratung',
    text: 'Professionelle Zahnreinigung, Parodontalstatus unauffällig (Sondierungstiefen ≤ 3 mm).',
    behandler: PRAXEN.beispiel, kosten: 120, kassenanteil: 60,
  },
  {
    id: 'e3', datum: '2026-09-15', typ: 'roentgen', zaehne: [], status: 'final',
    titel: 'Panorama-Röntgen (OPG)',
    text: 'Keine Auffälligkeiten an Kiefergelenken und Kieferhöhlen. Zahn 48 retiniert.',
    behandler: PRAXEN.roentgen, kosten: 0, kassenanteil: 0,
    bilder: [{ titel: 'Panorama (OPG)', alt: 'Testbild Panorama-Röntgen: Ober- und Unterkiefer, Zahn 48 retiniert', src: ROENTGEN_BILDER.opg() }],
  },
  {
    id: 'e4', datum: '2026-09-15', typ: 'befund', zaehne: [48], status: 'final',
    titel: 'Retinierter Weisheitszahn',
    text: 'Zahn 48 liegt verlagert im Knochen, keine Beschwerden. Kontrolle empfohlen.',
    behandler: PRAXEN.roentgen, zustand: 'retiniert',
  },
  {
    id: 'e5', datum: '2026-05-02', typ: 'behandlung', zaehne: [36], status: 'final',
    titel: 'Füllung Komposit (2-flächig)',
    text: 'Kariöse Läsion okklusal und mesial entfernt, mit Komposit versorgt.',
    behandler: PRAXEN.beispiel, material: 'Komposit', zustand: 'fuellung', kosten: 95, kassenanteil: 47.5,
  },
  {
    id: 'e6', datum: '2025-11-10', typ: 'behandlung', zaehne: [16], status: 'final',
    titel: 'Wurzelkanalbehandlung (3 Kanäle)',
    text: 'Pulpitis irreversibel, Wurzelkanäle aufbereitet und obturiert. Aufbaufüllung gesetzt.',
    behandler: PRAXEN.test, material: 'Guttapercha, Komposit', zustand: 'wurzelbehandlung', kosten: 480, kassenanteil: 180,
    bilder: [{ titel: 'Kontroll-Periapikal 16', alt: 'Testbild periapikal Zahn 16 nach Wurzelkanalfüllung', src: ROENTGEN_BILDER.periapikal() }],
  },
  {
    id: 'e7', datum: '2025-06-03', typ: 'prophylaxe', zaehne: [], status: 'final',
    titel: 'Vorsorgeuntersuchung und Zahnreinigung',
    text: 'Routinekontrolle, Gingiva gesund, keine Therapie notwendig.',
    behandler: PRAXEN.beispiel, kosten: 110, kassenanteil: 60,
  },
  {
    id: 'e8', datum: '2025-02-18', typ: 'behandlung', zaehne: [21], status: 'final',
    titel: 'Füllung Komposit (1-flächig)',
    text: 'Kleine Karies okklusal, Füllung gelegt.',
    behandler: PRAXEN.beispiel, material: 'Komposit', zustand: 'fuellung', kosten: 80, kassenanteil: 40,
  },
  {
    id: 'e9', datum: '2024-08-30', typ: 'behandlung', zaehne: [46], status: 'final',
    titel: 'Keramikkrone',
    text: 'Vollkeramische Krone nach Aufbau, Einsetzen mit adhäsivem Befestigungszement.',
    behandler: PRAXEN.beispiel, material: 'Vollkeramik', zustand: 'krone', kosten: 890, kassenanteil: 260,
  },
  {
    id: 'e10', datum: '2024-03-12', typ: 'ueberweisung', zaehne: [16], status: 'final',
    titel: 'Überweisung an Endodontie-Fachpraxis',
    text: 'Zahn 16 zur Wurzelkanalbehandlung an Fachpraxis überwiesen.',
    behandler: PRAXEN.beispiel,
  },
  {
    id: 'e11', datum: '2023-10-01', typ: 'behandlung', zaehne: [38], status: 'final',
    titel: 'Extraktion Zahn 38',
    text: 'Unauffällige Extraktion, Wundversorgung, Nachkontrolle nach 7 Tagen.',
    behandler: PRAXEN.test, zustand: 'fehlt', kosten: 150, kassenanteil: 70,
  },
  {
    id: 'e12', datum: '2023-10-01', typ: 'roentgen', zaehne: [], status: 'final',
    titel: 'Bissflügelaufnahmen',
    text: 'Vier Bissflügelaufnahmen, approximale Flächen ohne Läsion.',
    behandler: PRAXEN.roentgen, kosten: 0, kassenanteil: 0,
    bilder: [
      { titel: 'Bissflügel rechts 1', alt: 'Testbild Bissflügel, unauffällig', src: ROENTGEN_BILDER.bissfluegel('normal') },
      { titel: 'Bissflügel rechts 2', alt: 'Testbild Bissflügel mit Füllung', src: ROENTGEN_BILDER.bissfluegel('fuellung') },
      { titel: 'Bissflügel links 1', alt: 'Testbild Bissflügel mit Karies approximal', src: ROENTGEN_BILDER.bissfluegel('karies') },
      { titel: 'Bissflügel links 2', alt: 'Testbild Bissflügel, unauffällig', src: ROENTGEN_BILDER.bissfluegel('normal') },
    ],
  },
];

// Zugriffsprotokoll (wer hat wann auf den Verlauf zugegriffen)
const ZUGRIFFE = [
  { zeit: '2026-12-12 18:02', wer: 'Maria Musterfrau (Patientin, ID Austria)', zweck: 'Einsicht in eigenen Verlauf', art: 'Patient' },
  { zeit: '2026-11-20 09:14', wer: PRAXEN.beispiel.name + ' (' + PRAXEN.beispiel.praxis + ')', zweck: 'Behandlung: Prophylaxe und Befund', art: 'Behandler' },
  { zeit: '2026-09-15 08:40', wer: PRAXEN.roentgen.name + ' (' + PRAXEN.roentgen.praxis + ')', zweck: 'Befundung OPG', art: 'Behandler' },
  { zeit: '2026-05-02 10:05', wer: PRAXEN.beispiel.name + ' (' + PRAXEN.beispiel.praxis + ')', zweck: 'Behandlung: Füllung', art: 'Behandler' },
  { zeit: '2025-11-10 14:30', wer: PRAXEN.test.name + ' (' + PRAXEN.test.praxis + ')', zweck: 'Behandlung: Wurzelkanal', art: 'Behandler' },
];

// Terminplanung: Startdaten (Testdaten). Neue Anfragen werden im Browser gespeichert.
const TERMIN_GRUENDE = [
  'Vorsorgeuntersuchung',
  'Zahnreinigung',
  'Schmerzen / akute Beschwerden',
  'Füllung oder Behandlungsplan',
  'Kontrolle nach Behandlung',
  'Sonstiges',
];

const TERMIN_ZEITEN = (() => {
  const z = [];
  for (let h = 8; h <= 16; h++) for (const m of [0, 30]) {
    if (h === 16 && m === 30) continue;
    z.push(String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'));
  }
  return z;
})();

const TERMINE_SEED = [
  { id: 't1', datum: '2026-12-18', uhrzeit: '09:00', praxis: 'beispiel', grund: 'Zahnreinigung', status: 'bestaetigt', notiz: '' },
  { id: 't2', datum: '2027-01-08', uhrzeit: '14:30', praxis: 'beispiel', grund: 'Füllung oder Behandlungsplan', status: 'angefragt', notiz: 'Karies an Zahn 26 besprechen' },
  { id: 't3', datum: '2026-09-15', uhrzeit: '08:30', praxis: 'roentgen', grund: 'Sonstiges', status: 'erledigt', notiz: 'Panorama-Röntgen' },
];

// Kostenplan vorab (fiktive Testdaten). Entscheidungen speichert der Server bzw. der Browser.
const PLAN_SEED = [
  { id: 'p1', titel: 'Füllung Zahn 26', zaehne: [26], beschreibung: 'Kariöse Stelle entfernen und mit Komposit füllen.', kosten: 95, kassenanteil: 47.5 },
  { id: 'p2', titel: 'Professionelle Zahnreinigung', zaehne: [], beschreibung: 'Entfernung von Zahnstein und Verfärbungen, Mundhygiene-Beratung.', kosten: 120, kassenanteil: 60 },
  { id: 'p3', titel: 'Kontrolle Zahn 48 (Weisheitszahn)', zaehne: [48], beschreibung: 'Beobachtung des Weisheitszahns. Derzeit ist keine Behandlung nötig.', kosten: 0, kassenanteil: 0 },
];
