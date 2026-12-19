// API-Client. Spricht das Backend (backend/server.js) an.
// Ist kein Server erreichbar (z. B. dist/dental-app.html direkt im Browser), werden
// Termine und Profil lokal im Browser gespeichert.
//
// Für native Apps (Capacitor) die Adresse des Backends setzen, z. B. in index.html:
//   window.DENTAL_API_BASE = 'https://api.example.org';  (vor api.js setzen)

const DENTAL_API_BASE = window.DENTAL_API_BASE || '';
const TOKEN_KEY = 'dental-app.token';

class SitzungAbgelaufen extends Error {}
class Offline extends Error {}

const Api = (() => {
  const lokal = {
    lese(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    schreibe(k, v) { localStorage.setItem(k, JSON.stringify(v)); },
  };

  async function anfrage(methode, pfad, body) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (token) headers.Authorization = 'Bearer ' + token;
    let res;
    try {
      res = await fetch(DENTAL_API_BASE + pfad, {
        method: methode, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch { throw new Offline(); }
    if (res.status === 401) throw new SitzungAbgelaufen('Sitzung abgelaufen.');
    const daten = res.status === 204 ? {} : await res.json().catch(() => null);
    if (daten === null && res.status === 404) throw new Offline(); // kein Backend unter dieser Adresse
    if (daten === null) throw new Error('Der Server hat eine ungültige Antwort gesendet.');
    if (!res.ok) throw new Error(daten.fehler || 'Die Anfrage ist fehlgeschlagen.');
    return daten;
  }

  // Führt die Serveranfrage aus, fällt bei fehlendem Server auf lokale Daten zurück
  async function mitFallback(remote, local) {
    try { return await remote(); } catch (e) {
      if (e instanceof Offline) return local();
      throw e;
    }
  }

  // ---- Anmeldung ----
  async function demoLogin() {
    return mitFallback(async () => {
      const d = await anfrage('POST', '/api/auth/demo-login', {});
      sessionStorage.setItem(TOKEN_KEY, d.token);
      return d.identity;
    }, () => {
      sessionStorage.removeItem(TOKEN_KEY);
      return DEMO_IDENTITY;
    });
  }

  function setzeToken(token) { sessionStorage.setItem(TOKEN_KEY, token); }

  function abmelden() {
    const token = sessionStorage.getItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    if (token) anfrage('POST', '/api/auth/logout', {}).catch(() => {});
  }

  // ---- Termine ----
  const TERMIN_SEED_KOPIE = () => TERMINE_SEED.map((t) => ({ ...t }));

  function lokaleTermine() {
    let t = lokal.lese('dental-app.termine', null);
    if (!Array.isArray(t)) { t = TERMIN_SEED_KOPIE(); lokal.schreibe('dental-app.termine', t); }
    return t;
  }

  // Liefert null wenn gültig, sonst die Fehlermeldung
  function terminPruefung(t, alle) {
    if (!t.datum) return 'Bitte ein Datum wählen.';
    const tag = new Date(`${t.datum}T12:00:00`).getDay();
    if (tag === 0 || tag === 6) return 'Am Wochenende sind keine Termine möglich.';
    if (new Date(`${t.datum}T${t.uhrzeit}:00`) < new Date()) return 'Der gewählte Zeitpunkt liegt in der Vergangenheit.';
    const belegt = alle.some((x) => x.status !== 'storniert' && x.status !== 'erledigt' &&
      x.praxis === t.praxis && x.datum === t.datum && x.uhrzeit === t.uhrzeit);
    return belegt ? 'Dieser Termin ist in dieser Praxis bereits belegt.' : null;
  }

  async function termine() {
    return mitFallback(async () => (await anfrage('GET', '/api/termine')).termine, () => lokaleTermine());
  }

  async function terminAnfragen(t) {
    return mitFallback(async () => (await anfrage('POST', '/api/termine', t)).termin, () => {
      const liste = lokaleTermine();
      const problem = terminPruefung(t, liste);
      if (problem) throw new Error(problem);
      const neu = { ...t, id: 't' + Date.now(), status: 'angefragt' };
      liste.push(neu);
      lokal.schreibe('dental-app.termine', liste);
      return neu;
    });
  }

  async function terminStornieren(id) {
    return mitFallback(async () => (await anfrage('POST', `/api/termine/${id}/storno`, {})).termin, () => {
      const liste = lokaleTermine();
      const t = liste.find((x) => x.id === id);
      if (!t) throw new Error('Termin nicht gefunden.');
      t.status = 'storniert';
      lokal.schreibe('dental-app.termine', liste);
      return t;
    });
  }

  // ---- Profil ----
  async function profil() {
    return mitFallback(async () => (await anfrage('GET', '/api/profil')).profil,
      () => ({ ...PROFIL_STANDARD, ...lokal.lese('dental-app.profil', {}) }));
  }

  async function profilSpeichern(p) {
    return mitFallback(async () => (await anfrage('PUT', '/api/profil', p)).profil, () => {
      lokal.schreibe('dental-app.profil', p);
      return p;
    });
  }

  async function profilZuruecksetzen() {
    sessionStorage.removeItem('dental-app.profil-cache');
    localStorage.removeItem('dental-app.profil');
    localStorage.removeItem('dental-app.termine');
    return mitFallback(async () => { await anfrage('PUT', '/api/profil', { ...PROFIL_STANDARD }); }, () => {});
  }

  // ---- Kostenplan (Entscheidungen: angenommen | abgelehnt | offen) ----
  async function planEntscheidungen() {
    return mitFallback(async () => (await anfrage('GET', '/api/plan')).entscheidungen,
      () => lokal.lese('dental-app.plan', {}));
  }

  async function planSetzen(id, entscheidung) {
    return mitFallback(async () => (await anfrage('PUT', `/api/plan/${encodeURIComponent(id)}`, { entscheidung })).entscheidung, () => {
      const map = lokal.lese('dental-app.plan', {});
      map[id] = entscheidung;
      lokal.schreibe('dental-app.plan', map);
      return entscheidung;
    });
  }

  // ---- Freigaben (Zweitmeinung): nur mit Verbindung zum Server ----
  async function mitServer(fn) {
    try { return await fn(); } catch (e) {
      if (e instanceof Offline) throw new Error('Freigaben benötigen eine Verbindung zum Server.');
      throw e;
    }
  }

  const freigabenLaden = () => mitServer(async () => (await anfrage('GET', '/api/freigaben')).freigaben);
  const freigabeErstellen = (f) => mitServer(() => anfrage('POST', '/api/freigaben', f));
  const freigabeWiderrufen = (id) => mitServer(async () =>
    (await anfrage('POST', `/api/freigaben/${encodeURIComponent(id)}/widerruf`, {})).freigabe);
  // Öffentlich abrufbar über den Link, ohne Anmeldung
  const geteilt = (token) => mitServer(() => anfrage('GET', `/api/geteilt/${encodeURIComponent(token)}`));

  return {
    demoLogin, setzeToken, abmelden,
    termine, terminAnfragen, terminStornieren, terminPruefung,
    profil, profilSpeichern, profilZuruecksetzen,
    planEntscheidungen, planSetzen,
    freigabenLaden, freigabeErstellen, freigabeWiderrufen, geteilt,
    SitzungAbgelaufen,
  };
})();
