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
let aktuelleTreffer = [];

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

async function viewUebersicht() {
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
    <section class="kopf hero">
      <div>
        <h1><span data-i18n="hallo">Hallo</span>, ${esc(s.identity.name.split(' ')[0])}</h1>
        <p class="meta">${esc(PATIENT.name)} · geb. ${fmtDatum(PATIENT.geburtsdatum)} · SV-Nr. ${esc(PATIENT.svnr_maskiert)}</p>
      </div>
      <a class="btn" href="#/verlauf" data-i18n="verlauf_oeffnen">Gesamten Verlauf ansehen</a>
    </section>

    <div class="raster">
      ${naechsterTerminKarte(await Api.termine())}
      <article class="card schema-card">
        <h2 data-i18n="h_zahnstatus">Ihr Zahnstatus</h2>
        ${zahnschemaHtml()}
        ${legendeHtml()}
      </article>

      <article class="card">
        <h2 data-i18n="h_schritte">Nächste Schritte</h2>
        <ul class="aufgaben">
          <li><strong>Nächste Vorsorge:</strong> ca. ${fmtDatum(naechsteIso)}<br><span class="meta">Richtwert: 6 Monate nach letzter Prophylaxe</span></li>
          ${geplant.map((e) => `<li><strong>Geplant:</strong> ${esc(e.titel)}<br><span class="meta">Zahn ${e.zaehne.join(', ')} · ${esc(e.behandler.praxis)}</span></li>`).join('') || '<li>Keine offenen Behandlungen.</li>'}
        </ul>
      </article>

      ${await erinnerungKarteHtml(naechsteIso)}

      <article class="card">
        <h2><span data-i18n="h_kosten">Kosten</span> ${jahresJetzt}</h2>
        <dl class="kosten">
          <dt>Behandlungskosten</dt><dd>${fmtEuro(gesamt)}</dd>
          <dt>Kassenanteil</dt><dd>${fmtEuro(kasse)}</dd>
          <dt>Eigenanteil</dt><dd>${fmtEuro(gesamt - kasse)}</dd>
        </dl>
        <p class="meta">Testdaten. Die tatsächlichen Erstattungen hängen von Ihrem Versicherungsvertrag ab.</p>
      </article>

      <article class="card breit">
        <h2 data-i18n="h_letzte">Letzte Einträge</h2>
        <ul class="liste">${letzte.map(eintragKarte).join('')}</ul>
      </article>
    </div>`;
  bindeErinnerungen();
  wendeEinstellungenAn();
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
    <p><button class="btn ghost small" type="button" id="csv-btn">Als CSV exportieren</button></p>
    <ol class="liste verlauf" id="liste"></ol>`;

  const form = document.getElementById('filter-form');
  const aktualisieren = () => {
    const fd = new FormData(form);
    filter = { typ: fd.get('typ'), jahr: fd.get('jahr'), zahn: fd.get('zahn').trim(), suche: fd.get('suche').trim().toLowerCase() };
    renderListe();
  };
  form.addEventListener('input', aktualisieren);
  form.addEventListener('reset', () => { setTimeout(() => { filter = { typ: 'alle', jahr: 'alle', zahn: '', suche: '' }; renderListe(); }); });
  document.getElementById('csv-btn').addEventListener('click', () => {
    herunterladen(verlaufAlsCsv(aktuelleTreffer), 'text/csv;charset=utf-8', 'dental-app-verlauf.csv');
  });
  renderListe();
}

function renderListe() {
  const treffer = sortiereNeuFirst(EINTRAEGE).filter((e) =>
    (filter.typ === 'alle' || e.typ === filter.typ) &&
    (filter.jahr === 'alle' || jahr(e.datum) === filter.jahr) &&
    (!filter.zahn || e.zaehne.some((z) => String(z) === filter.zahn)) &&
    (!filter.suche || [e.titel, e.text, e.behandler.name, e.behandler.praxis, e.material || ''].join(' ').toLowerCase().includes(filter.suche)));
  aktuelleTreffer = treffer;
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
    ${verlauf.length ? zeitachseHtml(verlauf, n) : '<p class="leer">Für diesen Zahn gibt es keine Einträge.</p>'}`;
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
        <button class="btn ghost" type="button" id="vorlesen-btn" data-i18n="vorlesen">Vorlesen</button>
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
  bindeVorlesen(e);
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

// ---------- Termine ----------

const TERMIN_STATUS = { bestaetigt: 'Bestätigt', angefragt: 'Angefragt', erledigt: 'Erledigt', storniert: 'Storniert' };
let terminHinweis = '';

const pad2 = (n) => String(n).padStart(2, '0');
const isoLokal = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const terminStart = (t) => new Date(`${t.datum}T${t.uhrzeit}:00`);

// Kommende Termine (bestätigt oder angefragt, noch nicht vorbei), aufsteigend sortiert
function kommendeAus(liste) {
  const jetzt = new Date();
  return liste
    .filter((t) => t.status === 'bestaetigt' || t.status === 'angefragt')
    .filter((t) => terminStart(t) >= jetzt)
    .sort((a, b) => terminStart(a) - terminStart(b));
}

function naechsterTerminKarte(liste) {
  const next = kommendeAus(liste)[0];
  return `
    <article class="card">
      <h2>Nächster Termin</h2>
      ${next ? `
        <p><strong>${fmtDatum(next.datum)}, ${next.uhrzeit} Uhr</strong></p>
        <p class="meta">${esc(PRAXEN[next.praxis].praxis)} · ${esc(next.grund)}</p>
        <p><span class="badge ${next.status === 'angefragt' ? 'geplant' : ''}">${TERMIN_STATUS[next.status]}</span></p>
      ` : '<p class="meta">Kein Termin geplant.</p>'}
      <a class="btn ghost small" href="#/termine">Terminplanung öffnen</a>
    </article>`;
}

function terminKarte(t, kommend) {
  return `
    <li class="eintrag termin">
      <div class="termin-kopf">
        <time class="datum" datetime="${t.datum}T${t.uhrzeit}">${fmtDatum(t.datum)}<br>${t.uhrzeit} Uhr</time>
        <div class="inhalt">
          <span class="badge ${t.status === 'angefragt' ? 'geplant' : ''}">${TERMIN_STATUS[t.status]}</span>
          <h3>${esc(t.grund)}</h3>
          <p class="meta">${esc(PRAXEN[t.praxis].name)} · ${esc(PRAXEN[t.praxis].praxis)}</p>
          ${t.notiz ? `<p class="meta">Notiz: ${esc(t.notiz)}</p>` : ''}
        </div>
      </div>
      ${kommend ? `<div class="termin-aktion"><button class="btn ghost small" type="button" data-storno="${t.id}">Stornieren</button></div>` : ''}
    </li>`;
}

async function viewTermine() {
  setzeTitel('Termine');
  const alle = await Api.termine();
  const kommend = kommendeAus(alle);
  const kommendIds = new Set(kommend.map((t) => t.id));
  const vergangen = alle
    .filter((t) => !kommendIds.has(t.id))
    .sort((a, b) => terminStart(b) - terminStart(a));
  $app.innerHTML = `
    <section class="kopf">
      <h1>Termine</h1>
      <button class="btn" id="neu-btn" type="button">Neuen Termin anfragen</button>
    </section>
    ${terminHinweis ? `<p class="erfolg" role="status">${esc(terminHinweis)}</p>` : ''}
    <div id="formular-bereich"></div>
    <h2>Kommende Termine</h2>
    <ul class="liste">${kommend.map((t) => terminKarte(t, true)).join('') || '<li class="leer">Keine kommenden Termine.</li>'}</ul>
    <h2>Vergangene Termine</h2>
    <ul class="liste">${vergangen.map((t) => terminKarte(t, false)).join('') || '<li class="leer">Keine vergangenen Termine.</li>'}</ul>`;
  terminHinweis = '';

  document.getElementById('neu-btn').addEventListener('click', () => terminFormular());
  document.querySelectorAll('[data-storno]').forEach((btn) => btn.addEventListener('click', async () => {
    if (!confirm('Diesen Termin wirklich stornieren?')) return;
    try {
      await Api.terminStornieren(btn.dataset.storno);
      terminHinweis = 'Termin storniert.';
    } catch (e) {
      terminHinweis = e.message;
    }
    viewTermine();
  }));
}

function terminFormular() {
  const heute = isoLokal(new Date());
  const bereich = document.getElementById('formular-bereich');
  bereich.innerHTML = `
    <form class="card formular" id="termin-form" novalidate>
      <h2>Neuen Termin anfragen</h2>
      <p class="fehler" id="termin-fehler" role="alert" hidden></p>
      <div class="feld-raster">
        <label>Praxis
          <select name="praxis" required>
            ${Object.entries(PRAXEN).map(([k, v]) => `<option value="${k}">${esc(v.name)} · ${esc(v.praxis)}</option>`).join('')}
          </select>
        </label>
        <label>Grund
          <select name="grund" required>
            ${TERMIN_GRUENDE.map((g) => `<option>${esc(g)}</option>`).join('')}
          </select>
        </label>
        <label>Datum
          <input type="date" name="datum" min="${heute}" required>
        </label>
        <label>Uhrzeit
          <select name="uhrzeit" required>
            ${TERMIN_ZEITEN.map((z) => `<option>${z}</option>`).join('')}
          </select>
        </label>
      </div>
      <label class="voll">Notiz (optional)
        <textarea name="notiz" rows="3" maxlength="300" placeholder="z. B. Beschwerden an Zahn 26"></textarea>
      </label>
      <p class="meta">Termine sind Montag bis Freitag möglich. Die Praxis bestätigt Ihre Anfrage.</p>
      <div class="aktionen">
        <button class="btn" type="submit">Anfrage senden</button>
        <button class="btn ghost" type="button" id="termin-abbrechen">Abbrechen</button>
      </div>
    </form>`;
  bereich.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const form = document.getElementById('termin-form');
  const fehler = document.getElementById('termin-fehler');
  document.getElementById('termin-abbrechen').addEventListener('click', () => { bereich.innerHTML = ''; });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const fd = new FormData(form);
    const t = {
      praxis: fd.get('praxis'),
      grund: fd.get('grund'),
      datum: fd.get('datum'),
      uhrzeit: fd.get('uhrzeit'),
      notiz: fd.get('notiz').trim(),
    };
    // Schnelle Prüfung im Formular, der Server prüft verbindlich
    const problem = Api.terminPruefung(t, await Api.termine());
    if (problem) { fehler.textContent = problem; fehler.hidden = false; return; }
    try {
      await Api.terminAnfragen(t);
      terminHinweis = 'Ihre Terminanfrage wurde gesendet.';
      viewTermine();
    } catch (e) {
      fehler.textContent = e.message;
      fehler.hidden = false;
    }
  });
}

// ---------- Profil ----------

const PROFIL_STANDARD = {
  email: '', telefon: '', adresse: '', hausarzt: '', notfallkontakt: '',
  bevorzugtePraxis: 'beispiel', terminerinnerung: true,
};

async function viewProfil() {
  setzeTitel('Profil');
  const s = Auth.getSession();
  const p = await Api.profil();
  $app.innerHTML = `
    <h1>Profil</h1>

    <section class="card">
      <h2>Persönliche Daten</h2>
      <p class="meta">Diese Angaben stammen aus Ihrer Anmeldung${s.identity.quelle ? ` (${esc(s.identity.quelle)})` : ''} und können hier nicht geändert werden.</p>
      <dl class="fakten">
        <dt>Name</dt><dd>${esc(s.identity.name)}</dd>
        <dt>Geburtsdatum</dt><dd>${fmtDatum(s.identity.geburtsdatum)}</dd>
        <dt>SV-Nummer</dt><dd>${esc(PATIENT.svnr_maskiert)}</dd>
        <dt>Versicherung</dt><dd>${esc(PATIENT.versicherung)}</dd>
      </dl>
    </section>

    <form class="card formular" id="profil-form" novalidate>
      <h2>Kontakt und Präferenzen</h2>
      <p class="fehler" id="profil-fehler" role="alert" hidden></p>
      <div class="feld-raster">
        <label>E-Mail
          <input type="email" name="email" autocomplete="email" value="${esc(p.email)}">
        </label>
        <label>Telefon
          <input type="tel" name="telefon" autocomplete="tel" value="${esc(p.telefon)}">
        </label>
        <label class="voll">Adresse
          <input type="text" name="adresse" autocomplete="street-address" value="${esc(p.adresse)}">
        </label>
        <label>Hausärztin oder Hausarzt
          <input type="text" name="hausarzt" value="${esc(p.hausarzt)}">
        </label>
        <label>Notfallkontakt
          <input type="text" name="notfallkontakt" value="${esc(p.notfallkontakt)}">
        </label>
        <label>Bevorzugte Praxis
          <select name="bevorzugtePraxis">
            ${Object.entries(PRAXEN).map(([k, v]) => `<option value="${k}" ${p.bevorzugtePraxis === k ? 'selected' : ''}>${esc(v.name)} · ${esc(v.praxis)}</option>`).join('')}
          </select>
        </label>
      </div>
      <label class="schalter">
        <input type="checkbox" name="terminerinnerung" ${p.terminerinnerung ? 'checked' : ''}>
        <span>Erinnerung vor Terminen per E-Mail</span>
      </label>
      <div class="aktionen">
        <button class="btn" type="submit">Speichern</button>
        <span id="profil-status" role="status" class="meta"></span>
      </div>
    </form>

    ${einstellungenHtml()}

    <section class="card">
      <h2>Konto</h2>
      <div class="aktionen">
        <button class="btn ghost" type="button" id="profil-abmelden">Abmelden</button>
        <button class="btn ghost" type="button" id="profil-reset">Eigene Angaben und Termin-Anfragen zurücksetzen</button>
      </div>
    </section>`;

  const form = document.getElementById('profil-form');
  const fehler = document.getElementById('profil-fehler');
  const status = document.getElementById('profil-status');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const fd = new FormData(form);
    const neu = {
      email: fd.get('email').trim(),
      telefon: fd.get('telefon').trim(),
      adresse: fd.get('adresse').trim(),
      hausarzt: fd.get('hausarzt').trim(),
      notfallkontakt: fd.get('notfallkontakt').trim(),
      bevorzugtePraxis: fd.get('bevorzugtePraxis'),
      terminerinnerung: fd.get('terminerinnerung') === 'on',
    };
    if (neu.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(neu.email)) {
      fehler.textContent = 'Bitte eine gültige E-Mail-Adresse eingeben.';
      fehler.hidden = false;
      return;
    }
    fehler.hidden = true;
    try {
      await Api.profilSpeichern(neu);
      status.textContent = 'Gespeichert.';
    } catch (e) {
      fehler.textContent = e.message;
      fehler.hidden = false;
      status.textContent = '';
    }
  });
  bindeEinstellungen();
  document.getElementById('profil-abmelden').addEventListener('click', () => {
    Auth.logout();
    location.hash = '#/login';
    route();
  });
  document.getElementById('profil-reset').addEventListener('click', async () => {
    if (!confirm('Ihre Kontaktangaben und die Termin-Anfragen werden gelöscht. Fortfahren?')) return;
    await Api.profilZuruecksetzen();
    viewProfil();
  });
}

// ---------- Routing ----------

async function routeIntern() {
  const pfad = location.hash.replace(/^#/, '') || '/';
  // Geteilte Freigaben sind ohne Anmeldung abrufbar
  const geteiltPfad = pfad.match(/^\/geteilt\/([\w-]{20,})$/);
  if (geteiltPfad) return viewGeteilt(geteiltPfad[1]);
  const s = Auth.getSession();
  setChrome(!!s);
  if (!s) return viewLogin();
  Auth.touch();
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('aktiv', a.getAttribute('href') === '#' + pfad));

  let m;
  if (pfad === '/' || pfad === '/login' || pfad === '/uebersicht') return viewUebersicht();
  if (pfad === '/verlauf') return viewVerlauf();
  if (pfad === '/roentgen') return viewRoentgen();
  if (pfad === '/plan') return viewPlan();
  if (pfad === '/freigaben') return viewFreigaben();
  if (pfad === '/termine') return viewTermine();
  if (pfad === '/profil') return viewProfil();
  if ((m = pfad.match(/^\/zahn\/(\d{2})$/))) return viewZahn(m[1]);
  if ((m = pfad.match(/^\/eintrag\/([\w-]+)$/))) return viewEintrag(m[1]);
  if (pfad === '/zugriff') return viewZugriff();
  return notFound();
}

async function route() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  menueOffen(false);
  try {
    await routeIntern();
  } catch (e) {
    if (e instanceof Api.SitzungAbgelaufen) {
      Auth.logout();
      loginFehler = 'Sie wurden aus Sicherheitsgründen abgemeldet. Bitte erneut anmelden.';
      location.hash = '#/login';
      await routeIntern();
    } else {
      $app.innerHTML = `<section class="card"><h1>Fehler</h1><p class="fehler" role="alert">${esc(e.message)}</p><p><a href="#/uebersicht">Zur Übersicht</a></p></section>`;
    }
  }
  wendeEinstellungenAn();
  markiereMenue();
}

$logout.addEventListener('click', () => {
  Auth.logout();
  location.hash = '#/login';
  route();
});

(async function init() {
  registriereOffline();
  bindeMenue();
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
    if (!Auth.getSession() && !$app.querySelector('.login') && !location.hash.startsWith('#/geteilt/')) {
      loginFehler = 'Sie wurden aus Sicherheitsgründen abgemeldet. Bitte erneut anmelden.';
      location.hash = '#/login';
      route();
    }
  }, 30000);
})();
