'use strict';
// Dental App – Backend (Node.js 18+, ohne externe Abhängigkeiten)
//
// Liefert die Web-App aus www/ aus und stellt eine JSON-API bereit:
//   POST /api/auth/demo-login        Demo-Anmeldung (nur wenn DEMO_LOGIN nicht "false")
//   POST /api/auth/id-austria/callback  ID-Austria-Token-Austausch (noch nicht konfiguriert)
//   POST /api/auth/logout
//   GET  /api/session
//   GET  /api/termine,  POST /api/termine,  POST /api/termine/:id/storno
//   GET  /api/profil,   PUT  /api/profil
//   GET  /api/zugriffe                Zugriffsprotokoll des angemeldeten Benutzers
//
// Sitzungen laufen über "Authorization: Bearer <token>" (kein Cookie, daher auch für
// native Apps mit abweichender Herkunft geeignet). Daten liegen in backend/data/db.json.
// Achtung: Das ist ein Prototyp. Produktion braucht echte Datenbank, TLS, Rate-Limits und
// eine echte ID-Austria-Anbindung.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '127.0.0.1';
const WWW = path.resolve(__dirname, '..', 'www');
const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'data', 'db.json');
const DEMO_LOGIN = process.env.DEMO_LOGIN !== 'false';
const SESSION_MIN = 15;
// Freigaben enthalten Bilder als Data-URL, daher größere Obergrenze
const MAX_BODY = 3 * 1024 * 1024;
const CORS_ORIGINS = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
// Suchmaschinen fernhalten (Demo-/Testbetrieb). NOINDEX=false schaltet das ab.
const NOINDEX = process.env.NOINDEX !== 'false';

// ---- Stammdaten (Testdaten, wie in www/data.js) ----
const PRAXEN = {
  beispiel: { name: 'Dr. Anna Beispiel', praxis: 'Zahnordination Beispielgasse' },
  test: { name: 'Dr. Tom Test', praxis: 'Endodontie-Praxis Test' },
  roentgen: { name: 'Dr. Rita Rö', praxis: 'Röntgeninstitut Testplatz' },
};
const GRUENDE = [
  'Vorsorgeuntersuchung', 'Zahnreinigung', 'Schmerzen / akute Beschwerden',
  'Füllung oder Behandlungsplan', 'Kontrolle nach Behandlung', 'Sonstiges',
];
const ZEITEN = [];
for (let h = 8; h <= 16; h++) for (const m of [0, 30]) {
  if (h === 16 && m === 30) continue;
  ZEITEN.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
}
const DEMO_IDENTITY = {
  name: 'Maria Musterfrau',
  geburtsdatum: '1985-04-12',
  sub: 'demo-0001',
  quelle: 'ID Austria (Demo)',
};
const TERMINE_SEED = [
  { id: 't1', datum: '2026-12-18', uhrzeit: '09:00', praxis: 'beispiel', grund: 'Zahnreinigung', status: 'bestaetigt', notiz: '' },
  { id: 't2', datum: '2027-01-08', uhrzeit: '14:30', praxis: 'beispiel', grund: 'Füllung oder Behandlungsplan', status: 'angefragt', notiz: 'Karies an Zahn 26 besprechen' },
  { id: 't3', datum: '2026-09-15', uhrzeit: '08:30', praxis: 'roentgen', grund: 'Sonstiges', status: 'erledigt', notiz: 'Panorama-Röntgen' },
];
const PROFIL_STANDARD = {
  email: '', telefon: '', adresse: '', hausarzt: '', notfallkontakt: '',
  bevorzugtePraxis: 'beispiel', terminerinnerung: true,
};

// ---- Fehler und Hilfsfunktionen ----
class HttpFehler extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
};

function sende(req, res, status, obj) {
  const origin = req.headers.origin;
  const head = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
  if (NOINDEX) head['X-Robots-Tag'] = 'noindex, nofollow';
  if (origin && CORS_ORIGINS.includes(origin)) {
    head['Access-Control-Allow-Origin'] = origin;
    head['Vary'] = 'Origin';
    head['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
    head['Access-Control-Allow-Methods'] = 'GET, POST, PUT, OPTIONS';
  }
  if (status === 204) { res.writeHead(204, head); return res.end(); }
  res.writeHead(status, head);
  res.end(JSON.stringify(obj));
}

function pruefeJson(req) {
  if (!/^application\/json\b/.test(req.headers['content-type'] || '')) {
    throw new HttpFehler(415, 'Content-Type muss application/json sein.');
  }
}

function lesen(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let groesse = 0;
    req.on('data', (c) => {
      groesse += c.length;
      if (groesse > MAX_BODY) { req.destroy(); reject(new HttpFehler(413, 'Anfrage ist zu groß.')); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text) return resolve({});
      try { resolve(JSON.parse(text)); } catch { reject(new HttpFehler(400, 'Ungültiges JSON.')); }
    });
    req.on('error', reject);
  });
}

// ---- Datenhaltung (JSON-Datei, atomar geschrieben) ----
let db = { users: {} };

function ladeDb() {
  try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { db = { users: {} }; }
  if (!db.users) db.users = {};
}

function speichereDb() {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

function benutzer(sub) {
  if (!db.users[sub]) {
    db.users[sub] = {
      profil: { ...PROFIL_STANDARD },
      termine: TERMINE_SEED.map((t) => ({ ...t })),
      zugriffe: [],
      planEntscheidungen: {},
      freigaben: [],
    };
  }
  return db.users[sub];
}

function protokolliere(u, zweck, wer) {
  u.zugriffe.push({ zeit: new Date().toISOString(), wer, zweck });
  if (u.zugriffe.length > 500) u.zugriffe.splice(0, u.zugriffe.length - 500);
  speichereDb();
}

// ---- Sitzungen (im Speicher; ein Neustart meldet alle ab) ----
const sessions = new Map(); // token -> { sub, identity, ablauf }

function neueSitzung(identity) {
  const token = crypto.randomBytes(32).toString('base64url');
  sessions.set(token, { sub: identity.sub, identity, ablauf: Date.now() + SESSION_MIN * 60000 });
  return token;
}

function sitzungAus(req) {
  const m = /^Bearer ([A-Za-z0-9_-]{20,})$/.exec(req.headers.authorization || '');
  if (!m) return null;
  const s = sessions.get(m[1]);
  if (!s) return null;
  if (Date.now() > s.ablauf) { sessions.delete(m[1]); return null; }
  s.ablauf = Date.now() + SESSION_MIN * 60000; // Inaktivitäts-Timeout
  return { token: m[1], ...s };
}

// ---- Validierung ----
function terminPruefung(t, alle) {
  if (!PRAXEN[t.praxis]) return 'Unbekannte Praxis.';
  if (!GRUENDE.includes(t.grund)) return 'Unbekannter Grund.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t.datum)) return 'Ungültiges Datum.';
  if (!ZEITEN.includes(t.uhrzeit)) return 'Ungültige Uhrzeit.';
  const tag = new Date(`${t.datum}T12:00:00`).getDay();
  if (tag === 0 || tag === 6) return 'Am Wochenende sind keine Termine möglich.';
  if (new Date(`${t.datum}T${t.uhrzeit}:00`) < new Date()) return 'Der Zeitpunkt liegt in der Vergangenheit.';
  const belegt = alle.some((x) => x.status !== 'storniert' && x.status !== 'erledigt' &&
    x.praxis === t.praxis && x.datum === t.datum && x.uhrzeit === t.uhrzeit);
  if (belegt) return 'Dieser Termin ist in dieser Praxis bereits belegt.';
  return null;
}

function profilAusEingabe(b) {
  const text = (k, max) => {
    const v = b[k] === undefined || b[k] === null ? '' : String(b[k]).trim();
    if (v.length > max) throw new HttpFehler(422, `Das Feld „${k}“ ist zu lang.`);
    return v;
  };
  const email = text('email', 200);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpFehler(422, 'Ungültige E-Mail-Adresse.');
  const telefon = text('telefon', 30);
  if (telefon && !/^\+?[\d\s/-]{5,30}$/.test(telefon)) throw new HttpFehler(422, 'Ungültige Telefonnummer.');
  const praxis = b.bevorzugtePraxis === undefined ? 'beispiel' : String(b.bevorzugtePraxis);
  if (!PRAXEN[praxis]) throw new HttpFehler(422, 'Unbekannte Praxis.');
  return {
    email,
    telefon,
    adresse: text('adresse', 200),
    hausarzt: text('hausarzt', 100),
    notfallkontakt: text('notfallkontakt', 100),
    bevorzugtePraxis: praxis,
    terminerinnerung: b.terminerinnerung === true,
  };
}

// ---- Freigaben (Zweitmeinung) ----
const EINTRAG_TYPEN = ['untersuchung', 'prophylaxe', 'befund', 'behandlung', 'roentgen', 'ueberweisung'];
const PLAN_STATI = ['angenommen', 'abgelehnt', 'offen'];

function kurzText(v, max, name) {
  const t = v === undefined || v === null ? '' : String(v);
  if (t.length > max) throw new HttpFehler(422, `Das Feld „${name}“ ist zu lang.`);
  return t;
}

// Übernimmt nur bekannte Felder eines Eintrags in die Freigabe
function eintragKopie(e) {
  if (!e || typeof e !== 'object') throw new HttpFehler(422, 'Ungültiger Eintrag.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(e.datum))) throw new HttpFehler(422, 'Ungültiges Datum im Eintrag.');
  if (!EINTRAG_TYPEN.includes(e.typ)) throw new HttpFehler(422, 'Unbekannte Art im Eintrag.');
  const zaehne = Array.isArray(e.zaehne) ? e.zaehne.map(Number).filter((n) => Number.isInteger(n) && n >= 11 && n <= 48) : [];
  const b = e.behandler || {};
  const bilder = Array.isArray(e.bilder) ? e.bilder.slice(0, 10).map((x) => {
    const src = String(x.src || '');
    if (!/^data:image\/(svg\+xml|png|jpeg|webp);/.test(src)) throw new HttpFehler(422, 'Ungültiges Bildformat.');
    return { titel: kurzText(x.titel, 120, 'Bildtitel'), alt: kurzText(x.alt, 300, 'Bildbeschreibung'), src };
  }) : undefined;
  return {
    id: kurzText(e.id, 40, 'ID'),
    datum: e.datum,
    typ: e.typ,
    zaehne,
    titel: kurzText(e.titel, 200, 'Titel'),
    text: kurzText(e.text, 2000, 'Text'),
    behandler: {
      name: kurzText(b.name, 120, 'Behandler'),
      praxis: kurzText(b.praxis, 120, 'Praxis'),
      fachrichtung: kurzText(b.fachrichtung, 120, 'Fachrichtung'),
    },
    material: kurzText(e.material, 120, 'Material'),
    ...(bilder ? { bilder } : {}),
  };
}

function freigabeMeta(f) {
  const aktiv = !f.widerrufen && Date.now() < Date.parse(f.ablauf);
  return {
    id: f.id, titel: f.titel, empfaenger: f.empfaenger, erstellt: f.erstellt, ablauf: f.ablauf,
    widerrufen: f.widerrufen, abrufe: f.abrufe, anzahl: f.eintraege.length, aktiv,
    token: f.token,
  };
}

function freigabeZuToken(token) {
  for (const u of Object.values(db.users)) {
    const f = (u.freigaben || []).find((x) => x.token === token);
    if (f) return { u, f };
  }
  return null;
}

// ---- API-Routen ----
async function api(req, res, url) {
  const p = url.pathname;
  const m = req.method;

  if (p === '/api/health' && m === 'GET') return sende(req, res, 200, { ok: true, demo: DEMO_LOGIN });

  if (p === '/api/auth/demo-login' && m === 'POST') {
    if (!DEMO_LOGIN) throw new HttpFehler(404, 'Nicht gefunden.');
    pruefeJson(req); await lesen(req);
    benutzer(DEMO_IDENTITY.sub).name = DEMO_IDENTITY.name;
    const token = neueSitzung(DEMO_IDENTITY);
    return sende(req, res, 200, { token, identity: DEMO_IDENTITY });
  }

  if (p === '/api/auth/id-austria/callback' && m === 'POST') {
    throw new HttpFehler(501, 'Die ID-Austria-Anbindung ist auf diesem Server noch nicht konfiguriert.');
  }

  if (p === '/api/auth/logout' && m === 'POST') {
    const s = sitzungAus(req);
    if (s) sessions.delete(s.token);
    return sende(req, res, 204);
  }

  const geteilt = /^\/api\/geteilt\/([A-Za-z0-9_-]{20,})$/.exec(p);
  if (geteilt && m === 'GET') {
    const treffer = freigabeZuToken(geteilt[1]);
    if (!treffer) throw new HttpFehler(404, 'Diese Freigabe gibt es nicht.');
    const { u, f } = treffer;
    if (!freigabeMeta(f).aktiv) throw new HttpFehler(410, 'Diese Freigabe ist abgelaufen oder wurde widerrufen.');
    f.abrufe += 1;
    protokolliere(u, `Freigabe an „${f.empfaenger}“ abgerufen`, 'Empfänger der Freigabe');
    return sende(req, res, 200, {
      titel: f.titel, empfaenger: f.empfaenger, ablauf: f.ablauf,
      patient: u.name || '', eintraege: f.eintraege,
    });
  }

  // Ab hier ist eine gültige Sitzung nötig
  const s = sitzungAus(req);
  if (!s) throw new HttpFehler(401, 'Nicht angemeldet.');
  const u = benutzer(s.sub);
  const wer = s.identity.name;

  if (p === '/api/session' && m === 'GET') return sende(req, res, 200, { identity: s.identity });

  if (p === '/api/termine' && m === 'GET') {
    protokolliere(u, 'Terminliste abgerufen', wer);
    const termine = [...u.termine].sort((a, b) => (a.datum + a.uhrzeit).localeCompare(b.datum + b.uhrzeit));
    return sende(req, res, 200, { termine });
  }

  if (p === '/api/termine' && m === 'POST') {
    pruefeJson(req);
    const b = await lesen(req);
    const alle = Object.values(db.users).flatMap((x) => x.termine);
    const t = {
      id: 't' + crypto.randomBytes(6).toString('hex'),
      praxis: String(b.praxis || ''),
      grund: String(b.grund || ''),
      datum: String(b.datum || ''),
      uhrzeit: String(b.uhrzeit || ''),
      notiz: String(b.notiz || '').trim().slice(0, 300),
      status: 'angefragt',
    };
    const fehler = terminPruefung(t, alle);
    if (fehler) throw new HttpFehler(422, fehler);
    u.termine.push(t);
    protokolliere(u, 'Terminanfrage gesendet', wer);
    return sende(req, res, 201, { termin: t });
  }

  const storno = /^\/api\/termine\/(t[\w]+)\/storno$/.exec(p);
  if (storno && m === 'POST') {
    const t = u.termine.find((x) => x.id === storno[1]);
    if (!t) throw new HttpFehler(404, 'Termin nicht gefunden.');
    if (t.status === 'erledigt' || t.status === 'storniert') {
      throw new HttpFehler(422, 'Dieser Termin kann nicht mehr storniert werden.');
    }
    t.status = 'storniert';
    protokolliere(u, 'Termin storniert', wer);
    return sende(req, res, 200, { termin: t });
  }

  if (p === '/api/profil' && m === 'GET') {
    protokolliere(u, 'Profil abgerufen', wer);
    return sende(req, res, 200, { profil: u.profil });
  }

  if (p === '/api/profil' && m === 'PUT') {
    pruefeJson(req);
    const profil = profilAusEingabe(await lesen(req));
    u.profil = profil;
    protokolliere(u, 'Profil geändert', wer);
    return sende(req, res, 200, { profil });
  }

  if (p === '/api/plan' && m === 'GET') {
    return sende(req, res, 200, { entscheidungen: u.planEntscheidungen || {} });
  }

  const planPos = /^\/api\/plan\/([\w-]{1,40})$/.exec(p);
  if (planPos && m === 'PUT') {
    pruefeJson(req);
    const b = await lesen(req);
    if (!PLAN_STATI.includes(b.entscheidung)) throw new HttpFehler(422, 'Ungültige Entscheidung.');
    u.planEntscheidungen = u.planEntscheidungen || {};
    u.planEntscheidungen[planPos[1]] = b.entscheidung;
    protokolliere(u, `Behandlungsplan „${planPos[1]}“: ${b.entscheidung}`, wer);
    return sende(req, res, 200, { entscheidung: b.entscheidung });
  }

  if (p === '/api/freigaben' && m === 'GET') {
    return sende(req, res, 200, { freigaben: (u.freigaben || []).map(freigabeMeta).reverse() });
  }

  if (p === '/api/freigaben' && m === 'POST') {
    pruefeJson(req);
    const b = await lesen(req);
    const titel = kurzText(String(b.titel || '').trim(), 120, 'Titel');
    const empfaenger = kurzText(String(b.empfaenger || '').trim(), 120, 'Empfänger');
    if (!titel || !empfaenger) throw new HttpFehler(422, 'Titel und Empfänger sind Pflichtfelder.');
    const tage = Number(b.tage);
    if (!Number.isInteger(tage) || tage < 1 || tage > 90) throw new HttpFehler(422, 'Die Gültigkeit muss zwischen 1 und 90 Tagen liegen.');
    if (!Array.isArray(b.eintraege) || b.eintraege.length === 0 || b.eintraege.length > 50) {
      throw new HttpFehler(422, 'Wählen Sie zwischen 1 und 50 Einträge aus.');
    }
    const f = {
      id: 'f' + crypto.randomBytes(4).toString('hex'),
      token: crypto.randomBytes(24).toString('base64url'),
      titel, empfaenger,
      erstellt: new Date().toISOString(),
      ablauf: new Date(Date.now() + tage * 86400000).toISOString(),
      widerrufen: false,
      abrufe: 0,
      eintraege: b.eintraege.map(eintragKopie),
    };
    u.freigaben = u.freigaben || [];
    u.freigaben.push(f);
    protokolliere(u, `Freigabe an „${empfaenger}“ erstellt (${tage} Tage)`, wer);
    return sende(req, res, 201, { freigabe: freigabeMeta(f), link: '#/geteilt/' + f.token });
  }

  const widerruf = /^\/api\/freigaben\/(f[0-9a-f]{8})\/widerruf$/.exec(p);
  if (widerruf && m === 'POST') {
    const f = (u.freigaben || []).find((x) => x.id === widerruf[1]);
    if (!f) throw new HttpFehler(404, 'Freigabe nicht gefunden.');
    f.widerrufen = true;
    protokolliere(u, `Freigabe an „${f.empfaenger}“ widerrufen`, wer);
    return sende(req, res, 200, { freigabe: freigabeMeta(f) });
  }

  if (p === '/api/zugriffe' && m === 'GET') {
    return sende(req, res, 200, { zugriffe: u.zugriffe.slice(-100).reverse() });
  }

  throw new HttpFehler(404, 'Nicht gefunden.');
}

// ---- Statische Dateien aus www/ ----
function statisch(req, res, pfad) {
  let rel = decodeURIComponent(pfad);
  if (rel === '/' || rel === '') rel = '/index.html';
  const datei = path.normalize(path.join(WWW, rel));
  if (datei !== WWW && !datei.startsWith(WWW + path.sep)) throw new HttpFehler(403, 'Verboten.');
  fs.readFile(datei, (err, inhalt) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Nicht gefunden');
    }
    res.writeHead(200, {
      ...(NOINDEX ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}),
      'Content-Type': MIME[path.extname(datei)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'",
    });
    res.end(req.method === 'HEAD' ? undefined : inhalt);
  });
}

// ---- Server ----
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'OPTIONS') return sende(req, res, 204);
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (url.pathname === '/robots.txt' && NOINDEX) {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('User-agent: *\nDisallow: /\n');
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpFehler(405, 'Methode nicht erlaubt.');
    return statisch(req, res, url.pathname);
  } catch (e) {
    const status = e instanceof HttpFehler ? e.status : 500;
    if (status === 500) console.error(e);
    sende(req, res, status, { fehler: status === 500 ? 'Interner Fehler.' : e.message });
  }
});

ladeDb();
server.listen(PORT, HOST, () => {
  console.log(`Dental App läuft auf http://${HOST}:${PORT}  (Demo-Login: ${DEMO_LOGIN ? 'an' : 'aus'})`);
});
