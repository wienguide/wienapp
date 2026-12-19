// Zusatzfunktionen: Sprache und Barrierefreiheit, Zeitachse pro Zahn, Vorsorge-Erinnerungen,
// Kostenplan, Freigaben (Zweitmeinung), CSV-Export und Offline-Betrieb.
// Die Funktionen werden von app.js aufgerufen.

// ---------- Herunterladen ----------

function herunterladen(inhalt, mime, dateiname) {
  const blob = new Blob([inhalt], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: dateiname });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- Sprache und Barrierefreiheit ----------

const SPRACHEN = { 'de-AT': 'Deutsch', 'en-GB': 'English', 'hr-HR': 'Hrvatski', 'sr-RS': 'Srpski', 'tr-TR': 'Türkçe' };
const SPRACH_STANDARD = { sprache: 'de-AT', schrift: 'normal', kontrast: false };

// Übersetzt werden Navigation, Startseite und Schaltflächen. Befunde bleiben auf Deutsch.
const I18N_SCHLUESSEL = [
  'nav_uebersicht', 'nav_verlauf', 'nav_termine', 'nav_roentgen', 'nav_plan', 'nav_freigaben', 'nav_profil', 'nav_zugriff',
  'abmelden', 'hallo', 'verlauf_oeffnen', 'h_termin', 'h_zahnstatus', 'h_schritte', 'h_kosten', 'h_letzte', 'h_erinnerung', 'vorlesen', 'mehr',
];
const I18N_WERTE = {
  'de-AT': ['Übersicht', 'Verlauf', 'Termine', 'Röntgen', 'Kostenplan', 'Freigaben', 'Profil', 'Zugriff',
    'Abmelden', 'Hallo', 'Gesamten Verlauf ansehen', 'Nächster Termin', 'Ihr Zahnstatus', 'Nächste Schritte', 'Kosten', 'Letzte Einträge', 'Vorsorge-Erinnerungen', 'Vorlesen', 'Mehr'],
  'en-GB': ['Overview', 'History', 'Appointments', 'X-rays', 'Cost plan', 'Sharing', 'Profile', 'Access log',
    'Log out', 'Hello', 'View full history', 'Next appointment', 'Your tooth status', 'Next steps', 'Costs', 'Recent entries', 'Check-up reminders', 'Read aloud', 'More'],
  'hr-HR': ['Pregled', 'Povijest', 'Termini', 'Rendgen', 'Plan troškova', 'Dijeljenje', 'Profil', 'Pristup i evidencija',
    'Odjava', 'Pozdrav', 'Pogledaj cijelu povijest', 'Sljedeći termin', 'Stanje vaših zuba', 'Sljedeći koraci', 'Troškovi', 'Posljednji unosi', 'Podsjetnici za preglede', 'Čitaj naglas', 'Više'],
  'sr-RS': ['Pregled', 'Istorija', 'Termini', 'Rendgen', 'Plan troškova', 'Deljenje', 'Profil', 'Pristup i evidencija',
    'Odjava', 'Zdravo', 'Pogledaj celu istoriju', 'Sledeći termin', 'Stanje vaših zuba', 'Sledeći koraci', 'Troškovi', 'Poslednji unosi', 'Podsetnici za preglede', 'Pročitaj naglas', 'Više'],
  'tr-TR': ['Genel Bakış', 'Geçmiş', 'Randevular', 'Röntgen', 'Tedavi Planı', 'Paylaşım', 'Profil', 'Erişim Kaydı',
    'Çıkış', 'Merhaba', 'Tüm geçmişi görüntüle', 'Sonraki randevu', 'Diş durumunuz', 'Sonraki adımlar', 'Maliyetler', 'Son kayıtlar', 'Kontrol hatırlatmaları', 'Sesli oku', 'Daha'],
};
const I18N = Object.fromEntries(Object.entries(I18N_WERTE).map(([sprache, werte]) =>
  [sprache, Object.fromEntries(I18N_SCHLUESSEL.map((k, i) => [k, werte[i]]))]));

function einstellungen() {
  try {
    return { ...SPRACH_STANDARD, ...JSON.parse(localStorage.getItem('dental-app.a11y') || '{}') };
  } catch {
    return { ...SPRACH_STANDARD };
  }
}

function speichereEinstellungen(neu) {
  localStorage.setItem('dental-app.a11y', JSON.stringify({ ...einstellungen(), ...neu }));
  wendeEinstellungenAn();
}

function t(schluessel) {
  const e = einstellungen();
  return (I18N[e.sprache] && I18N[e.sprache][schluessel]) || I18N['de-AT'][schluessel] || schluessel;
}

// Setzt Sprache, Schriftgröße und Kontrast und übersetzt alle Elemente mit data-i18n
function wendeEinstellungenAn() {
  const e = einstellungen();
  const html = document.documentElement;
  html.lang = e.sprache;
  html.classList.toggle('schrift-gross', e.schrift === 'gross');
  html.classList.toggle('kontrast-hoch', !!e.kontrast);
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
}

function einstellungenHtml() {
  const e = einstellungen();
  return `
    <form class="card formular" id="a11y-form">
      <h2>Sprache und Barrierefreiheit</h2>
      <p class="meta">Übersetzt werden Navigation, Startseite und wichtige Begriffe. Formulare, Befunde und medizinische Texte bleiben auf Deutsch.</p>
      <div class="feld-raster">
        <label>Sprache
          <select name="sprache">
            ${Object.entries(SPRACHEN).map(([k, v]) => `<option value="${k}" ${e.sprache === k ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
        </label>
        <label>Schriftgröße
          <select name="schrift">
            <option value="normal" ${e.schrift === 'normal' ? 'selected' : ''}>Normal</option>
            <option value="gross" ${e.schrift === 'gross' ? 'selected' : ''}>Groß</option>
          </select>
        </label>
      </div>
      <label class="schalter">
        <input type="checkbox" name="kontrast" ${e.kontrast ? 'checked' : ''}>
        <span>Hoher Kontrast</span>
      </label>
    </form>`;
}

function bindeEinstellungen() {
  const form = document.getElementById('a11y-form');
  if (!form) return;
  form.addEventListener('change', () => {
    const fd = new FormData(form);
    speichereEinstellungen({ sprache: fd.get('sprache'), schrift: fd.get('schrift'), kontrast: fd.get('kontrast') === 'on' });
  });
}

// Vorlesen des Befunds. Der Text ist deutsch, daher immer mit deutscher Stimme.
function bindeVorlesen(e) {
  const btn = document.getElementById('vorlesen-btn');
  if (!btn) return;
  if (!('speechSynthesis' in window)) { btn.hidden = true; return; }
  btn.addEventListener('click', () => {
    if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
    const u = new SpeechSynthesisUtterance(`${e.titel}. ${e.text}`);
    u.lang = 'de-AT';
    speechSynthesis.speak(u);
  });
}

// ---------- Zeitachse pro Zahn ----------

function zeitachseHtml(liste, zahn) {
  const reihe = [...liste].sort((a, b) => a.datum.localeCompare(b.datum));
  return `
    <ol class="zeitachse" aria-label="Zeitachse für Zahn ${zahn}">
      ${reihe.map((e) => `
        <li class="zeit-punkt${e.zustand ? ' z-' + e.zustand : ''}">
          <time datetime="${e.datum}">${fmtDatum(e.datum)}</time>
          <a href="#/eintrag/${e.id}"><strong>${esc(e.titel)}</strong></a>
          <span class="badge">${esc(TYP[e.typ])}</span>
          <p class="meta">${e.zustand ? 'Zustand danach: ' + esc(ZUSTAND[e.zustand]) : 'Keine Änderung am Zustand'}${e.status === 'geplant' ? ' · geplant' : ''}</p>
        </li>`).join('')}
    </ol>`;
}

// ---------- Vorsorge-Erinnerungen (Kalenderdatei) ----------

let letzteErinnerungen = {};

const tagNach = (iso, tage) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + tage); return isoLokal(d); };

// Ganztägige Erinnerung als .ics (iCalendar), mit Hinweis 7 Tage vorher
function kalenderDatei(titel, iso, beschreibung) {
  const maskiere = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const stempel = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dental App//DE', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${iso}-${Math.random().toString(36).slice(2, 10)}@dental-app`,
    `DTSTAMP:${stempel}`,
    `DTSTART;VALUE=DATE:${iso.replace(/-/g, '')}`,
    `DTEND;VALUE=DATE:${tagNach(iso, 1).replace(/-/g, '')}`,
    `SUMMARY:${maskiere(titel)}`,
    `DESCRIPTION:${maskiere(beschreibung)}`,
    'BEGIN:VALARM', 'TRIGGER:-P7D', 'ACTION:DISPLAY', 'DESCRIPTION:Erinnerung', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}

async function erinnerungKarteHtml(naechsteIso) {
  const entscheidungen = await Api.planEntscheidungen();
  const offen = PLAN_SEED.filter((p) => (entscheidungen[p.id] || 'offen') === 'offen');
  const liste = [{ id: 'vorsorge', titel: 'Vorsorgetermin', iso: naechsteIso, text: 'Richtwert: 6 Monate nach der letzten Prophylaxe.' }];
  if (offen.length) {
    liste.push({ id: 'plan', titel: 'Kostenplan entscheiden', iso: tagNach(isoLokal(new Date()), 14), text: `${offen.length} offene Position(en) im Kostenplan.` });
  }
  letzteErinnerungen = Object.fromEntries(liste.map((r) => [r.id, r]));
  return `
    <article class="card">
      <h2 data-i18n="h_erinnerung">Vorsorge-Erinnerungen</h2>
      <ul class="aufgaben">
        ${liste.map((r) => `
          <li>
            <strong>${esc(r.titel)}:</strong> ca. ${fmtDatum(r.iso)}<br>
            <span class="meta">${esc(r.text)}</span><br>
            <button class="btn ghost small" type="button" data-ics="${r.id}">Im Kalender speichern</button>
          </li>`).join('')}
      </ul>
    </article>`;
}

function bindeErinnerungen() {
  document.querySelectorAll('[data-ics]').forEach((btn) => btn.addEventListener('click', () => {
    const r = letzteErinnerungen[btn.dataset.ics];
    if (!r) return;
    herunterladen(kalenderDatei(`${r.titel} – Dental App`, r.iso, r.text), 'text/calendar;charset=utf-8', `dental-app-${r.id}.ics`);
  }));
}

// ---------- Verlauf als CSV ----------

// Zellen, die mit = + - @ beginnen, werden entschärft (Formeln in Tabellenkalkulationen)
function csvZelle(v) {
  let s = v === undefined || v === null ? '' : String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

const geldCsv = (n) => (n === undefined ? '' : Number(n).toFixed(2).replace('.', ','));

function verlaufAlsCsv(liste) {
  const kopf = ['Datum', 'Art', 'Titel', 'Zähne (FDI)', 'Behandelnde Person', 'Praxis', 'Material', 'Zustand danach', 'Kosten (EUR)', 'Kassenanteil (EUR)', 'Befund'];
  const zeilen = [...liste].sort((a, b) => a.datum.localeCompare(b.datum)).map((e) => [
    fmtDatum(e.datum), TYP[e.typ], e.titel, e.zaehne.join(', '), e.behandler.name, e.behandler.praxis,
    e.material || '', e.zustand ? ZUSTAND[e.zustand] : '', geldCsv(e.kosten), geldCsv(e.kassenanteil), e.text,
  ]);
  // BOM, damit Excel die Umlaute richtig liest; Semikolon als Trennzeichen (deutsche Tabellenkalkulationen)
  return '\uFEFF' + [kopf, ...zeilen].map((z) => z.map(csvZelle).join(';')).join('\r\n') + '\r\n';
}

// ---------- Kostenplan ----------

const PLAN_TEXT = { angenommen: 'Angenommen', abgelehnt: 'Abgelehnt', offen: 'Offen' };

function planKarte(p) {
  const e = p.entscheidung;
  return `
    <li class="card plan-karte ${e}">
      <div class="plan-kopf">
        <h2>${esc(p.titel)}</h2>
        <span class="badge ${e === 'offen' ? 'geplant' : ''}">${PLAN_TEXT[e]}</span>
      </div>
      <p>${esc(p.beschreibung)}</p>
      <p class="meta">Zähne: ${p.zaehne.length ? p.zaehne.join(', ') : '–'} · Kosten ${fmtEuro(p.kosten)} · Kassenanteil ${fmtEuro(p.kassenanteil)} · Eigenanteil ${fmtEuro(p.kosten - p.kassenanteil)}</p>
      <div class="aktionen">
        ${e !== 'angenommen' ? `<button class="btn small" type="button" data-plan="${p.id}" data-wert="angenommen">Annehmen</button>` : ''}
        ${e !== 'abgelehnt' ? `<button class="btn ghost small" type="button" data-plan="${p.id}" data-wert="abgelehnt">Ablehnen</button>` : ''}
        ${e !== 'offen' ? `<button class="btn ghost small" type="button" data-plan="${p.id}" data-wert="offen">Entscheidung zurücknehmen</button>` : ''}
      </div>
    </li>`;
}

async function viewPlan() {
  setzeTitel('Kostenplan');
  const entscheidungen = await Api.planEntscheidungen();
  const positionen = PLAN_SEED.map((p) => ({ ...p, entscheidung: entscheidungen[p.id] || 'offen' }));
  const zaehlt = positionen.filter((p) => p.entscheidung !== 'abgelehnt');
  const gesamt = zaehlt.reduce((a, p) => a + p.kosten, 0);
  const kasse = zaehlt.reduce((a, p) => a + p.kassenanteil, 0);
  $app.innerHTML = `
    <h1>Kostenplan</h1>
    <p class="meta">Vorab-Kostenplan Ihrer Zahnärztin oder Ihres Zahnarztes. Sie entscheiden, welche Behandlungen durchgeführt werden. Abgelehnte Positionen werden nicht berechnet.</p>
    <p class="meta" id="plan-hinweis" role="status"></p>
    <ul class="liste plan">${positionen.map(planKarte).join('')}</ul>
    <section class="card">
      <h2>Summe ohne abgelehnte Positionen</h2>
      <dl class="kosten">
        <dt>Behandlungskosten</dt><dd>${fmtEuro(gesamt)}</dd>
        <dt>Voraussichtlicher Kassenanteil</dt><dd>${fmtEuro(kasse)}</dd>
        <dt>Voraussichtlicher Eigenanteil</dt><dd>${fmtEuro(gesamt - kasse)}</dd>
      </dl>
      <p class="meta">Richtwerte ohne Gewähr. Die tatsächlichen Erstattungen hängen von Ihrem Versicherungsvertrag ab.</p>
    </section>`;

  $app.querySelectorAll('[data-plan]').forEach((btn) => btn.addEventListener('click', async () => {
    try {
      await Api.planSetzen(btn.dataset.plan, btn.dataset.wert);
      viewPlan();
    } catch (e) {
      document.getElementById('plan-hinweis').textContent = e.message;
    }
  }));
}

// ---------- Freigaben (Zweitmeinung) ----------

const FREIGABE_TAGE = [1, 7, 30, 90];
let freigabeHinweis = '';

const freigabeLink = (token) => `${location.href.split('#')[0]}#/geteilt/${token}`;

function freigabeListeHtml(liste) {
  if (!liste.length) return '<p class="leer">Noch keine Freigaben.</p>';
  const status = (f) => (f.widerrufen ? 'Widerrufen' : f.aktiv ? 'Aktiv' : 'Abgelaufen');
  return `
    <ul class="liste">
      ${liste.map((f) => `
        <li class="eintrag">
          <div class="inhalt">
            <span class="badge ${f.aktiv ? '' : 'geplant'}">${status(f)}</span>
            <h3>${esc(f.titel)}</h3>
            <p class="meta">${esc(f.empfaenger)} · ${f.anzahl} Eintrag${f.anzahl === 1 ? '' : 'e'} · gültig bis ${fmtDatum(f.ablauf.slice(0, 10))} · ${f.abrufe} Abruf${f.abrufe === 1 ? '' : 'e'}</p>
            ${f.aktiv ? `
              <div class="aktionen">
                <button class="btn ghost small" type="button" data-link="${f.token}">Link anzeigen</button>
                <button class="btn ghost small" type="button" data-widerruf="${f.id}">Widerrufen</button>
              </div>` : ''}
          </div>
        </li>`).join('')}
    </ul>`;
}

async function viewFreigaben() {
  setzeTitel('Freigaben');
  let liste = [];
  let fehler = '';
  try { liste = await Api.freigabenLaden(); } catch (e) { fehler = e.message; }
  const hinweis = freigabeHinweis;
  freigabeHinweis = '';

  $app.innerHTML = `
    <h1>Freigaben</h1>
    <p class="meta">Teilen Sie ausgewählte Einträge zeitlich begrenzt, zum Beispiel für eine Zweitmeinung. Der Link funktioniert nur bis zum Ablauf und lässt sich jederzeit widerrufen. Jeder Abruf wird protokolliert.</p>
    ${fehler ? `<p class="fehler" role="alert">${esc(fehler)}</p>` : `
    <form class="card formular" id="freigabe-form" novalidate>
      <h2>Neue Freigabe</h2>
      <p class="fehler" id="freigabe-fehler" role="alert" hidden></p>
      <div class="feld-raster">
        <label>Titel
          <input name="titel" maxlength="120" required placeholder="z. B. Zweitmeinung Zahn 26">
        </label>
        <label>Empfänger (Name oder Praxis)
          <input name="empfaenger" maxlength="120" required placeholder="z. B. Praxis Dr. Muster">
        </label>
        <label>Gültig für
          <select name="tage">
            ${FREIGABE_TAGE.map((t) => `<option value="${t}" ${t === 7 ? 'selected' : ''}>${t} ${t === 1 ? 'Tag' : 'Tage'}</option>`).join('')}
          </select>
        </label>
      </div>
      <fieldset class="auswahl">
        <legend>Einträge auswählen</legend>
        ${sortiereNeuFirst(EINTRAEGE).map((e) => `
          <label class="schalter">
            <input type="checkbox" name="eintrag" value="${e.id}">
            <span>${fmtDatum(e.datum)} · ${esc(e.titel)}${e.bilder ? ' (mit Röntgenbildern)' : ''}</span>
          </label>`).join('')}
      </fieldset>
      <label class="schalter">
        <input type="checkbox" name="bilder">
        <span>Röntgenbilder mitsenden</span>
      </label>
      <div class="aktionen"><button class="btn" type="submit">Freigabe erstellen</button></div>
    </form>`}

    ${hinweis ? `<section class="card" role="status"><h2>Link zur Freigabe</h2><p class="freigabe-link">${esc(hinweis)}</p><p class="meta">Den Link an die Empfängerin oder den Empfänger senden. Er ist nur bis zum Ablauf gültig.</p></section>` : ''}

    ${fehler ? '' : `
    <section class="card">
      <h2>Ihre Freigaben</h2>
      ${freigabeListeHtml(liste)}
    </section>`}`;

  const form = document.getElementById('freigabe-form');
  if (form) form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const fehlerEl = document.getElementById('freigabe-fehler');
    const fd = new FormData(form);
    const titel = fd.get('titel').trim();
    const empfaenger = fd.get('empfaenger').trim();
    const ids = fd.getAll('eintrag');
    let problem = '';
    if (!titel || !empfaenger) problem = 'Bitte Titel und Empfänger angeben.';
    else if (!ids.length) problem = 'Bitte mindestens einen Eintrag auswählen.';
    if (problem) { fehlerEl.textContent = problem; fehlerEl.hidden = false; return; }

    // Momentaufnahme der gewählten Einträge; Röntgenbilder nur auf Wunsch
    const mitBildern = fd.get('bilder') === 'on';
    const eintraege = EINTRAEGE.filter((e) => ids.includes(e.id)).map((e) => ({
      id: e.id, datum: e.datum, typ: e.typ, zaehne: e.zaehne, titel: e.titel, text: e.text,
      behandler: { name: e.behandler.name, praxis: e.behandler.praxis, fachrichtung: e.behandler.fachrichtung },
      material: e.material || '',
      ...(mitBildern && e.bilder ? { bilder: e.bilder } : {}),
    }));
    try {
      const { link } = await Api.freigabeErstellen({ titel, empfaenger, tage: Number(fd.get('tage')), eintraege });
      freigabeHinweis = freigabeLink(link.replace('#/geteilt/', ''));
      viewFreigaben();
    } catch (e) {
      fehlerEl.textContent = e.message;
      fehlerEl.hidden = false;
    }
  });

  $app.querySelectorAll('[data-link]').forEach((btn) => btn.addEventListener('click', () => {
    freigabeHinweis = freigabeLink(btn.dataset.link);
    viewFreigaben();
  }));
  $app.querySelectorAll('[data-widerruf]').forEach((btn) => btn.addEventListener('click', async () => {
    if (!confirm('Diese Freigabe wirklich widerrufen? Der Link funktioniert danach nicht mehr.')) return;
    try {
      await Api.freigabeWiderrufen(btn.dataset.widerruf);
    } catch (e) {
      freigabeHinweis = e.message;
    }
    viewFreigaben();
  }));
}

// Öffentliche Ansicht einer Freigabe, ohne Anmeldung (nur lesen)
async function viewGeteilt(token) {
  setChrome(false);
  setzeTitel('Geteilte Einträge');
  try {
    const f = await Api.geteilt(token);
    $app.innerHTML = `
      <section class="card">
        <p class="meta">Geteilt über die Dental App · gültig bis ${fmtDatum(f.ablauf.slice(0, 10))}</p>
        <h1>${esc(f.titel)}</h1>
        <p>Für: <strong>${esc(f.empfaenger)}</strong><br>Patientin bzw. Patient: ${esc(f.patient)}</p>
        <p class="hinweis">Diese Ansicht dient nur zum Lesen. Der Abruf wird bei der Patientin bzw. beim Patienten protokolliert.</p>
      </section>
      ${f.eintraege.map((e) => `
        <article class="card eintrag-detail">
          <header>
            <span class="badge">${esc(TYP[e.typ])}</span>
            <h2>${esc(e.titel)}</h2>
            <p class="meta">${fmtDatum(e.datum)} · ${esc(e.behandler.name)}${e.behandler.praxis ? ' · ' + esc(e.behandler.praxis) : ''}</p>
          </header>
          ${e.zaehne.length ? `<p><strong>Zähne (FDI):</strong> ${e.zaehne.join(', ')}</p>` : ''}
          ${e.material ? `<p><strong>Material:</strong> ${esc(e.material)}</p>` : ''}
          <p>${esc(e.text)}</p>
          ${e.bilder ? galerieHtml(e.bilder) : ''}
        </article>`).join('')}`;
    bindeGalerie();
  } catch (e) {
    $app.innerHTML = `<section class="card"><h1>Freigabe nicht verfügbar</h1><p class="fehler" role="alert">${esc(e.message)}</p></section>`;
  }
}

// ---------- Offline-Betrieb ----------

function registriereOffline() {
  // Auf Capacitor (eigenes Schema) und in Dateien gibt es keinen Service Worker
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// ---------- Navigation ----------

// Auf dem Smartphone: Menü "Mehr" mit den weiteren Seiten ein- und ausklappen
function menueOffen(offen) {
  const nav = document.getElementById('nav');
  const btn = document.getElementById('mehr-btn');
  if (!nav || !btn) return;
  nav.classList.toggle('offen', offen);
  btn.setAttribute('aria-expanded', String(offen));
}

// Markiert "Mehr", wenn eine der weiteren Seiten gerade geöffnet ist
function markiereMenue() {
  const btn = document.getElementById('mehr-btn');
  if (btn) btn.classList.toggle('aktiv', !!document.querySelector('#mehr-panel a.aktiv'));
}

function bindeMenue() {
  const btn = document.getElementById('mehr-btn');
  if (!btn) return;
  btn.addEventListener('click', () => menueOffen(!document.getElementById('nav').classList.contains('offen')));
  document.addEventListener('click', (ev) => { if (!ev.target.closest('#nav')) menueOffen(false); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') menueOffen(false); });
}
