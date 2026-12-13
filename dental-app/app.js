// Dental App – Oberfläche und Routing (kein Framework, keine Abhängigkeiten)

const $app = document.getElementById('app');
const $nav = document.getElementById('nav');
const $logout = document.getElementById('logout-btn');

const TYP = {
  untersuchung: 'Untersuchung',
  prophylaxe: 'Prophylaxe',
  befund: 'Befund',
  behandlung: 'Behandlung',
  roentgen: 'Röntgen',
  ueberweisung: 'Überweisung',
};

const ZUSTAND = {
  gesund: 'Gesund',
  karies: 'Karies',
  fuellung: 'Füllung',
  krone: 'Krone',
  wurzelbehandlung: 'Wurzelbehandlung',
  implantat: 'Implantat',
  retiniert: 'Retiniert',
  fehlt: 'Fehlt / entfernt',
};

const ZAHNTYP = { 1: 'Schneidezahn', 2: 'Schneidezahn', 3: 'Eckzahn', 4: 'Prämolar', 5: 'Prämolar', 6: 'Molar', 7: 'Molar', 8: 'Weisheitszahn' };
const QUADRANT = { 1: 'Oberkiefer rechts', 2: 'Oberkiefer links', 3: 'Unterkiefer links', 4: 'Unterkiefer rechts' };

let loginFehler = '';
let filter = { typ: 'alle', jahr: 'alle', zahn: '', suche: '' };

// ---------- Hilfsfunktionen ----------

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDatum = (iso) => { const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; };
const fmtEuro = (n) => n.toLocaleString('de-AT', { style: 'currency', currency: 'EUR' });
const jahr = (iso) => iso.slice(0, 4);
const sortiereNeuFirst = (arr) => [...arr].sort((a, b) => b.datum.localeCompare(a.datum));

// Zahnschema: jeweils der jüngste Eintrag mit Zustand bestimmt den Status eines Zahns
function zustandProZahn() {
  const map = {};
  [...EINTRAEGE].sort((a, b) => a.datum.localeCompare(b.datum)).forEach((e) => {
    if (e.zustand) e.zaehne.forEach((z) => { map[z] = { zustand: e.zustand, geplant: e.status === 'geplant' }; });
  });
  return map;
}

// FDI-Zählweise: 18→11, 21→28 (oben), 48→41, 31→38 (unten)
const bereich = (a, b) => { const r = []; const s = a <= b ? 1 : -1; for (let i = a; s > 0 ? i <= b : i >= b; i += s) r.push(i); return r; };

function zahnschemaHtml(linkBasis = '#/zahn/') {
  const zust = zustandProZahn();
  const knopf = (n) => {
    const z = zust[n] || { zustand: 'gesund' };
    const cls = `zahn z-${z.zustand}${z.geplant ? ' geplant' : ''}`;
    return `<a class="${cls}" href="${linkBasis}${n}" title="${n}: ${ZUSTAND[z.zustand]}${z.geplant ? ' (Behandlung geplant)' : ''}" aria-label="Zahn ${n}, ${ZUSTAND[z.zustand]}"><span>${n}</span></a>`;
  };
  const reihe = (nums) => nums.map(knopf).join('');
  return `
    <div class="schema" role="group" aria-label="Zahnschema">
      <div class="kiefer">
        <div class="reihe">${reihe(bereich(18, 11))}<span class="mitte"></span>${reihe(bereich(21, 28))}</div>
        <div class="reihe">${reihe(bereich(48, 41))}<span class="mitte"></span>${reihe(bereich(31, 38))}</div>
      </div>
      <p class="schema-hinweis">Oben Oberkiefer, unten Unterkiefer. Zahn anklicken für den Verlauf.</p>
    </div>`;
}

function legendeHtml() {
  return `<ul class="legende">${Object.entries(ZUSTAND).map(([k, v]) =>
    `<li><span class="zahn-mini z-${k}"></span>${esc(v)}</li>`).join('')}</ul>`;
}

function eintragKarte(e) {
  return `
    <li class="eintrag typ-${e.typ}">
      <a href="#/eintrag/${e.id}">
        <time class="datum" datetime="${e.datum}">${fmtDatum(e.datum)}</time>
        <div class="inhalt">
          <span class="badge">${esc(TYP[e.typ])}</span>
          ${e.status === 'geplant' ? '<span class="badge geplant">geplant</span>' : ''}
          <h3>${esc(e.titel)}</h3>
          <p class="meta">${esc(e.behandler.name)} · ${esc(e.behandler.praxis)}</p>
          ${e.zaehne.length ? `<p class="zaehne">Zahn ${e.zaehne.join(', ')}</p>` : ''}
        </div>
      </a>
    </li>`;
}

function setChrome(eingeloggt) {
  $nav.hidden = !eingeloggt;
  $logout.hidden = !eingeloggt;
}

function setzeTitel(t) {
  document.title = `${t} – Dental App`;
  $app.focus({ preventScroll: true });
}

// ---------- Ansichten ----------

function viewLogin() {
  setChrome(false);
  setzeTitel('Anmelden');
  const demo = ID_AUSTRIA_CONFIG.demoModus;
  $app.innerHTML = `
    <section class="login card">
      <h1>Dental App</h1>
      <p class="lead">Ihr gesamter Zahnverlauf an einem Ort: Befunde, Behandlungen, Röntgenbilder und Kosten, dokumentiert von Ihren Zahnärztinnen und Zahnärzten.</p>
      ${loginFehler ? `<p class="fehler" role="alert">${esc(loginFehler)}</p>` : ''}
      <button class="btn id-austria" id="login-btn" type="button">Mit ID Austria anmelden</button>
      ${demo ? '<p class="hinweis">Demo-Modus: Die Anmeldung wird simuliert. Es werden keine echten Daten geladen.</p>' : ''}
      <ul class="vertrauen">
        <li>Nur Sie entscheiden, wer Ihren Verlauf einsehen darf.</li>
        <li>Jeder Zugriff wird im Protokoll gespeichert.</li>
        <li>Automatische Abmeldung nach ${ID_AUSTRIA_CONFIG.sessionMinuten} Minuten Inaktivität.</li>
      </ul>
    </section>`;
  document.getElementById('login-btn').addEventListener('click', async () => {
    loginFehler = '';
    try { await Auth.login(); route(); } catch (e) { loginFehler = e.message; viewLogin(); }
  });
}

function viewUebersicht() {
  const s = Auth.getSession();
  setzeTitel('Übersicht');
  const vorsorge = sortiereNeuFirst(EINTRAEGE.filter((e) => e.typ === 'prophylaxe'))[0];
  const naechste = new Date(vorsorge.datum); naechste.setMonth(naechste.getMonth() + 6);
  const naechsteIso = naechste.toISOString().slice(0, 10);
  const geplant = sortiereNeuFirst(EINTRAEGE.filter((e) => e.status === 'geplant'));
  const letzte = sortiereNeuFirst(EINTRAEGE).slice(0, 4);
  const jahresJetzt = String(new Date().getFullYear());
  const kosten = EINTRAEGE.filter((e) => jahr(e.datum) === jahresJetzt);
  const gesamt = kosten.reduce((a, e) => a + (e.kosten || 0), 0);
  const kasse = kosten.reduce((a, e) => a + (e.kassenanteil || 0), 0);

  $app.innerHTML = `
    <section class="kopf">
      <div>
        <h1>Hallo, ${esc(s.identity.name.split(' ')[0])}</h1>
        <p class="meta">${esc(PATIENT.name)} · geb. ${fmtDatum(PATIENT.geburtsdatum)} · SV-Nr. ${esc(PATIENT.svnr_maskiert)}</p>
      </div>
      <a class="btn" href="#/verlauf">Gesamten Verlauf ansehen</a>
    </section>

    <div class="raster">
      <article class="card schema-card">
        <h2>Ihr Zahnstatus</h2>
        ${zahnschemaHtml()}
        ${legendeHtml()}
      </article>

      <article class="card">
        <h2>Nächste Schritte</h2>
        <ul class="aufgaben">
          <li><strong>Nächste Vorsorge:</strong> ca. ${fmtDatum(naechsteIso)}<br><span class="meta">Richtwert: 6 Monate nach letzter Prophylaxe</span></li>
          ${geplant.map((e) => `<li><strong>Geplant:</strong> ${esc(e.titel)}<br><span class="meta">Zahn ${e.zaehne.join(', ')} · ${esc(e.behandler.praxis)}</span></li>`).join('') || '<li>Keine offenen Behandlungen.</li>'}
        </ul>
      </article>

      <article class="card">
        <h2>Kosten ${jahresJetzt}</h2>
        <dl class="kosten">
          <dt>Behandlungskosten</dt><dd>${fmtEuro(gesamt)}</dd>
          <dt>Kassenanteil</dt><dd>${fmtEuro(kasse)}</dd>
          <dt>Eigenanteil</dt><dd>${fmtEuro(gesamt - kasse)}</dd>
        </dl>
        <p class="meta">Testdaten. Die tatsächlichen Erstattungen hängen von Ihrem Versicherungsvertrag ab.</p>
      </article>

      <article class="card breit">
        <h2>Letzte Einträge</h2>
        <ul class="liste">${letzte.map(eintragKarte).join('')}</ul>
      </article>
    </div>`;
}

function viewVerlauf() {
  setzeTitel('Verlauf');
  const jahre = [...new Set(EINTRAEGE.map((e) => jahr(e.datum)))].sort().reverse();
  $app.innerHTML = `
    <h1>Zahnverlauf</h1>
    <form class="filter card" id="filter-form" role="search">
      <label>Art
        <select name="typ">
          <option value="alle">Alle</option>
          ${Object.entries(TYP).map(([k, v]) => `<option value="${k}" ${filter.typ === k ? 'selected' : ''}>${v}</option>`).join('')}
        </select>
      </label>
      <label>Jahr
        <select name="jahr">
          <option value="alle">Alle</option>
          ${jahre.map((j) => `<option value="${j}" ${filter.jahr === j ? 'selected' : ''}>${j}</option>`).join('')}
        </select>
      </label>
      <label>Zahn (FDI)
        <input name="zahn" inputmode="numeric" maxlength="2" placeholder="z. B. 16" value="${esc(filter.zahn)}">
      </label>
      <label>Suche
        <input name="suche" type="search" placeholder="Stichwort" value="${esc(filter.suche)}">
      </label>
      <button class="btn ghost" type="reset">Zurücksetzen</button>
    </form>
    <p id="trefferzahl" class="meta" aria-live="polite"></p>
    <ol class="liste verlauf" id="liste"></ol>`;

  const form = document.getElementById('filter-form');
  const aktualisieren = () => {
    const fd = new FormData(form);
    filter = { typ: fd.get('typ'), jahr: fd.get('jahr'), zahn: fd.get('zahn').trim(), suche: fd.get('suche').trim().toLowerCase() };
    renderListe();
  };
  form.addEventListener('input', aktualisieren);
  form.addEventListener('reset', () => { setTimeout(() => { filter = { typ: 'alle', jahr: 'alle', zahn: '', suche: '' }; renderListe(); }); });
  renderListe();
}

function renderListe() {
  const treffer = sortiereNeuFirst(EINTRAEGE).filter((e) =>
    (filter.typ === 'alle' || e.typ === filter.typ) &&
    (filter.jahr === 'alle' || jahr(e.datum) === filter.jahr) &&
    (!filter.zahn || e.zaehne.some((z) => String(z) === filter.zahn)) &&
    (!filter.suche || [e.titel, e.text, e.behandler.name, e.behandler.praxis, e.material || ''].join(' ').toLowerCase().includes(filter.suche)));
  document.getElementById('liste').innerHTML = treffer.map(eintragKarte).join('') || '<li class="leer">Keine Einträge für diese Auswahl.</li>';
  document.getElementById('trefferzahl').textContent = `${treffer.length} von ${EINTRAEGE.length} Einträgen`;
}

function viewZahn(nr) {
  const n = Number(nr);
  const quadrant = Math.floor(n / 10);
  const typ = n % 10;
  if (!QUADRANT[quadrant] || typ < 1 || typ > 8) return notFound();
  setzeTitel(`Zahn ${n}`);
  const zust = zustandProZahn()[n] || { zustand: 'gesund' };
  const verlauf = sortiereNeuFirst(EINTRAEGE.filter((e) => e.zaehne.includes(n)));
  $app.innerHTML = `
    <p><a href="#/uebersicht">← Übersicht</a></p>
    <section class="card kopf-zahn">
      <div class="zahn-gross z-${zust.zustand}" aria-hidden="true">${n}</div>
      <div>
        <h1>Zahn ${n}</h1>
        <p class="meta">${esc(ZAHNTYP[typ])} · ${esc(QUADRANT[quadrant])}</p>
        <p><strong>Aktueller Zustand:</strong> ${esc(ZUSTAND[zust.zustand])}${zust.geplant ? ' (Behandlung geplant)' : ''}</p>
      </div>
    </section>
    <h2>Verlauf dieses Zahns</h2>
    ${verlauf.length ? `<ol class="liste verlauf">${verlauf.map(eintragKarte).join('')}</ol>` : '<p class="leer">Für diesen Zahn gibt es keine Einträge.</p>'}`;
}

function viewEintrag(id) {
  const e = EINTRAEGE.find((x) => x.id === id);
  if (!e) return notFound();
  setzeTitel(e.titel);
  const eigen = (e.kosten || 0) - (e.kassenanteil || 0);
  $app.innerHTML = `
    <p class="nicht-drucken"><a href="#/verlauf">← Verlauf</a></p>
    <article class="card eintrag-detail">
      <header>
        <span class="badge">${esc(TYP[e.typ])}</span>
        ${e.status === 'geplant' ? '<span class="badge geplant">geplant</span>' : ''}
        <h1>${esc(e.titel)}</h1>
        <p class="meta">${fmtDatum(e.datum)}</p>
      </header>
      <dl class="fakten">
        <dt>Behandelnde Person</dt><dd>${esc(e.behandler.name)}, ${esc(e.behandler.fachrichtung)}</dd>
        <dt>Praxis</dt><dd>${esc(e.behandler.praxis)}</dd>
        ${e.zaehne.length ? `<dt>Zähne (FDI)</dt><dd>${e.zaehne.join(', ')}</dd>` : ''}
        ${e.material ? `<dt>Material</dt><dd>${esc(e.material)}</dd>` : ''}
        ${e.kosten !== undefined ? `<dt>Kosten</dt><dd>${fmtEuro(e.kosten)}</dd>
        <dt>Kassenanteil</dt><dd>${fmtEuro(e.kassenanteil || 0)}</dd>
        <dt>Eigenanteil</dt><dd>${fmtEuro(eigen)}</dd>` : ''}
      </dl>
      <h2>Befund und Beschreibung</h2>
      <p>${esc(e.text)}</p>
      ${e.bilder ? `<h2>Röntgenbilder</h2>${galerieHtml(e.bilder)}` : ''}
      <div class="aktionen nicht-drucken">
        <button class="btn ghost" type="button" id="print-btn">Drucken</button>
        <button class="btn ghost" type="button" id="json-btn">Als Datei exportieren</button>
      </div>
    </article>
    <dialog id="bild-dialog" class="bild-dialog" aria-label="Röntgenbild vergrößert">
      <button type="button" class="btn ghost small" id="bild-schliessen">Schließen</button>
      <img id="bild-gross" alt="">
    </dialog>`;
  document.getElementById('print-btn').addEventListener('click', () => window.print());
  document.getElementById('json-btn').addEventListener('click', () => {
    exportiere({ schema: 'dental-app-eintrag-v1', eintrag: ohneBilderdaten(e) }, `dental-app-${e.id}.json`);
  });
  bindeGalerie();
}

// Galerie für Röntgenbilder (Klick öffnet das Bild groß im Dialog)
function galerieHtml(bilder) {
  return `<div class="galerie">${bilder.map((b, i) => `
    <figure>
      <button type="button" class="bild-btn" data-bild="${i}" aria-label="${esc(b.alt)} vergrößern">
        <img src="${b.src}" alt="${esc(b.alt)}" loading="lazy">
      </button>
      <figcaption>${esc(b.titel)}</figcaption>
    </figure>`).join('')}</div>`;
}

function bindeGalerie() {
  const dialog = document.getElementById('bild-dialog');
  if (!dialog) return;
  const bilder = [...document.querySelectorAll('.bild-btn')].map((btn) => btn.querySelector('img'));
  document.querySelectorAll('.bild-btn').forEach((btn) => btn.addEventListener('click', () => {
    const img = bilder[Number(btn.dataset.bild)];
    const gross = document.getElementById('bild-gross');
    gross.src = img.src;
    gross.alt = img.alt;
    dialog.showModal();
  }));
  document.getElementById('bild-schliessen').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (ev) => { if (ev.target === dialog) dialog.close(); });
}

// Bildinhalte (große Data-URLs) nicht in den JSON-Export übernehmen
function ohneBilderdaten(e) {
  const { bilder, ...rest } = e;
  return bilder ? { ...rest, bilder: bilder.map(({ titel, alt }) => ({ titel, alt })) } : rest;
}

// Alle Röntgenbilder im Überblick
function viewRoentgen() {
  setzeTitel('Röntgen');
  const eintraege = sortiereNeuFirst(EINTRAEGE.filter((e) => e.bilder));
  const anzahl = eintraege.reduce((a, e) => a + e.bilder.length, 0);
  $app.innerHTML = `
    <h1>Röntgenbilder</h1>
    <p class="meta">${anzahl} Bilder aus ${eintraege.length} Terminen. Testbilder, nur zur Demonstration.</p>
    ${eintraege.map((e) => `
      <section class="card">
        <h2><a href="#/eintrag/${e.id}">${fmtDatum(e.datum)} · ${esc(e.titel)}</a></h2>
        <p class="meta">${esc(e.behandler.name)} · ${esc(e.behandler.praxis)}</p>
        ${galerieHtml(e.bilder)}
      </section>`).join('')}
    <div class="nicht-drucken">${eintraege.length ? '' : '<p class="leer">Keine Röntgenbilder vorhanden.</p>'}</div>`;
  bindeGalerie();
}

function viewZugriff() {
  setzeTitel('Zugriff und Protokoll');
  const freigabe = JSON.parse(localStorage.getItem('dental-app.freigabe') || '{"zahnordinationen":true}');
  $app.innerHTML = `
    <h1>Zugriff und Protokoll</h1>

    <section class="card">
      <h2>Freigaben</h2>
      <label class="schalter">
        <input type="checkbox" id="freigabe-zahn" ${freigabe.zahnordinationen ? 'checked' : ''}>
        <span>Zahnordinationen dürfen meinen Verlauf einsehen</span>
      </label>
      <p class="meta">In dieser Demo nur simuliert. In der Produktion wird die Freigabe im Backend gespeichert und bei jedem Zugriff geprüft. Notfallzugriffe sind gesetzlich geregelt und werden immer protokolliert.</p>
    </section>

    <section class="card">
      <h2>Zugriffsprotokoll</h2>
      <div class="tabelle-wrap">
        <table>
          <thead><tr><th scope="col">Zeitpunkt</th><th scope="col">Wer</th><th scope="col">Zweck</th></tr></thead>
          <tbody>
            ${ZUGRIFFE.map((z) => `<tr><td>${esc(z.zeit)}</td><td>${esc(z.wer)}</td><td>${esc(z.zweck)}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    </section>

    <section class="card">
      <h2>Meine Daten</h2>
      <p>Sie können Ihren gesamten Zahnverlauf jederzeit als Datei herunterladen (Datenübertragbarkeit, DSGVO Art. 20).</p>
      <button class="btn" type="button" id="export-btn">Gesamten Verlauf exportieren</button>
    </section>`;

  document.getElementById('freigabe-zahn').addEventListener('change', (ev) => {
    localStorage.setItem('dental-app.freigabe', JSON.stringify({ zahnordinationen: ev.target.checked }));
  });
  document.getElementById('export-btn').addEventListener('click', () => {
    exportiere({
      schema: 'dental-app-export-v1',
      exportiert_am: new Date().toISOString(),
      patient: { name: PATIENT.name, geburtsdatum: PATIENT.geburtsdatum },
      eintraege: sortiereNeuFirst(EINTRAEGE).map(ohneBilderdaten),
      zugriffsprotokoll: ZUGRIFFE,
    }, 'dental-app-verlauf.json');
  });
}

function notFound() {
  setzeTitel('Nicht gefunden');
  $app.innerHTML = `<section class="card"><h1>Seite nicht gefunden</h1><p><a href="#/uebersicht">Zur Übersicht</a></p></section>`;
}

function exportiere(obj, dateiname) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: dateiname });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- Routing ----------

function route() {
  const pfad = location.hash.replace(/^#/, '') || '/';
  const s = Auth.getSession();
  setChrome(!!s);
  if (!s) return viewLogin();
  Auth.touch();
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('aktiv', a.getAttribute('href') === '#' + pfad));

  let m;
  if (pfad === '/' || pfad === '/login' || pfad === '/uebersicht') return viewUebersicht();
  if (pfad === '/verlauf') return viewVerlauf();
  if (pfad === '/roentgen') return viewRoentgen();
  if ((m = pfad.match(/^\/zahn\/(\d{2})$/))) return viewZahn(m[1]);
  if ((m = pfad.match(/^\/eintrag\/([\w-]+)$/))) return viewEintrag(m[1]);
  if (pfad === '/zugriff') return viewZugriff();
  return notFound();
}

$logout.addEventListener('click', () => {
  Auth.logout();
  location.hash = '#/login';
  route();
});

(async function init() {
  try {
    if (await Auth.handleCallback()) location.hash = '#/uebersicht';
  } catch (e) {
    loginFehler = e.message;
  }
  window.addEventListener('hashchange', route);
  if (!location.hash) location.hash = Auth.getSession() ? '#/uebersicht' : '#/login';
  route();

  // Sitzungsablauf: Wenn die Sitzung abläuft, zurück zur Anmeldung
  setInterval(() => {
    if (!Auth.getSession() && !$app.querySelector('.login')) {
      loginFehler = 'Sie wurden aus Sicherheitsgründen abgemeldet. Bitte erneut anmelden.';
      location.hash = '#/login';
      route();
    }
  }, 30000);
})();
