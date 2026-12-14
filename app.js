const content = document.getElementById("view-content");
const backButton = document.getElementById("back-button");
const dialog = document.getElementById("appointment-dialog");
let activeView = "home";

const state = {
  appointments: [
    { day: "18", month: "Sep", title: "Kontrolluntersuchung", practice: "Dr. Lisa Bauer", time: "10:30 Uhr" },
  ],
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
  })[char]);
}

function icon(name) {
  const icons = {
    calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18"/></svg>',
    document: '<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6Z"/><path d="M14 3v5h5M9 12h6M9 16h6"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3 5 6v5c0 5 2.8 8.5 7 10 4.2-1.5 7-5 7-10V6Z"/><path d="m9 12 2 2 4-4"/></svg>',
  };
  return icons[name] || "";
}

function setActiveNav(view) {
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.view === view);
  });
  document.querySelectorAll(".desktop-nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.view === view);
  });
}

function renderHome() {
  content.innerHTML = `
    <div class="overview-heading">
      <div><h1>Hallo, Marie</h1><p>Maria Musterfrau · geb. 12.04.1985 · SV-Nr. •••• •••• 120485</p></div>
      <button class="dark-button" data-view="appointments">Gesamten Verlauf ansehen</button>
    </div>
    <div class="overview-grid">
      <section class="tooth-status card">
        <h2>Ihr Zahnstatus</h2>
        ${toothChart()}
        <p class="tooth-caption">Oben Oberkiefer, unten Unterkiefer. Zahn anklicken für den Verlauf.</p>
        <div class="legend">
          <span><i class="legend-dot healthy"></i>Gesund</span><span><i class="legend-dot caries"></i>Karies</span>
          <span><i class="legend-dot filling"></i>Füllung</span><span><i class="legend-dot crown"></i>Krone</span>
          <span><i class="legend-dot root"></i>Wurzelbehandlung</span><span><i class="legend-dot implant"></i>Implantat</span>
          <span><i class="legend-dot retired"></i>Retiniert</span><span><i class="legend-dot missing"></i>Fehlt / entfernt</span>
        </div>
      </section>
      <aside class="steps-card card">
        <h2>Nächste Schritte</h2>
        <div class="next-step"><h3>Nächste Vorsorge: ca. 20.05.2027</h3><p>Richtwert: 6 Monate nach letzter<br>Prophylaxe</p></div>
        <div class="next-step"><h3>Geplant: Kariöse Läsion,<br>Behandlungsplan erstellt</h3><p>Zahn 26 · Zahnrordination Beispielgasse</p></div>
      </aside>
    </div>
    <div class="costs-card card">
      <h2>Kosten 2026</h2>
      <dl>
        <div><dt>Behandlungskosten</dt><dd>€ 215,00</dd></div>
        <div><dt>Kassenanteil</dt><dd>€ 107,50</dd></div>
        <div><dt>Eigenanteil</dt><dd>€ 107,50</dd></div>
      </dl>
      <p>Testdaten. Die tatsächlichen Erstattungen hängen von Ihrem Versicherungsvertrag ab.</p>
    </div>
    <section class="entries-card card">
      <h2>Letzte Einträge</h2>
      <article class="entry-row"><time>20.11.2026</time><span class="entry-badge blue">BEFUND</span><span class="entry-badge gray">GEPLANT</span><span>Zahn 26 · Kariöse Läsion · Zahnrordination Beispielgasse</span></article>
    </section>
  `;
}

function toothChart() {
  const top = ["18","17","16","15","14","13","12","11","21","22","23","24","25","26","27","28"];
  const bottom = ["48","47","46","45","44","43","42","41","31","32","33","34","35","36","37","38"];
  const special = { 26: "healthy selected", 18: "crown", 15: "implant", 11: "filling", 21: "crown", 48: "root", 47: "caries", 46: "filling", 45: "crown", 32: "implant", 36: "implant", 37: "retired" };
  const renderRow = (teeth) => teeth.map((tooth) => `<button class="tooth ${special[tooth] || "healthy"}" aria-label="Zahn ${tooth}">${tooth}</button>`).join("");
  return `<div class="tooth-grid"><div class="tooth-row">${renderRow(top)}</div><div class="tooth-row">${renderRow(bottom)}</div></div>`;
}

function appointmentCard(item) {
  if (!item) return '<div class="empty-state card"><strong>Keine Termine</strong><span>Vereinbare deinen nächsten Termin.</span></div>';
  return `
    <article class="appointment-card card">
      <div class="date-box"><strong>${escapeHtml(item.day)}</strong><span>${escapeHtml(item.month)}</span></div>
      <div class="appointment-info"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.practice)}<br>${escapeHtml(item.time)}</p></div>
      <span class="status-dot" title="Bestätigt"></span>
    </article>
  `;
}

function renderAppointments() {
  content.innerHTML = `
    <h1 class="view-title">Meine Termine</h1>
    ${state.appointments.map(appointmentCard).join("")}
    <div class="section-head"><h2>Termin anfragen</h2></div>
    <button class="primary-button" id="open-appointment">Neue Anfrage</button>
  `;
  document.getElementById("open-appointment").addEventListener("click", openAppointmentDialog);
}

function renderDocuments() {
  content.innerHTML = `
    <h1 class="view-title">Unterlagen</h1>
    <div class="section-head"><h2>Neueste Befunde</h2></div>
    <div class="list-card card">
      <article class="list-row">
        <div class="row-icon">${icon("document")}</div>
        <div class="row-copy"><h3>Kontrollbefund</h3><p>Praxis Dr. Bauer · 12. Aug. 2026</p></div>
        <span class="chevron">›</span>
      </article>
      <article class="list-row">
        <div class="row-icon">${icon("shield")}</div>
        <div class="row-copy"><h3>Röntgenaufnahme</h3><p>Zahnzentrum Wien · 3. Juni 2026</p></div>
        <span class="chevron">›</span>
      </article>
      <article class="list-row">
        <div class="row-icon">${icon("document")}</div>
        <div class="row-copy"><h3>Behandlungsplan</h3><p>Praxis Dr. Bauer · 3. Juni 2026</p></div>
        <span class="chevron">›</span>
      </article>
    </div>
  `;
}

function renderProfile() {
  content.innerHTML = `
    <section class="profile-head">
      <div class="profile-avatar">MH</div>
      <h1>Marie Hoffmann</h1>
      <p>Versichert · 28.04.1994</p>
    </section>
    <div class="list-card card">
      <article class="list-row"><div class="row-icon">${icon("shield")}</div><div class="row-copy"><h3>Meine Daten</h3><p>Adresse, Versicherungsstatus und Kontakt</p></div><span class="chevron">›</span></article>
      <article class="list-row"><div class="row-icon">${icon("document")}</div><div class="row-copy"><h3>Einwilligungen</h3><p>Datennutzung verwalten</p></div><span class="chevron">›</span></article>
      <article class="list-row"><div class="row-icon">${icon("calendar")}</div><div class="row-copy"><h3>Benachrichtigungen</h3><p>Erinnerungen und Praxisnachrichten</p></div><span class="chevron">›</span></article>
    </div>
  `;
}

function render(view) {
  activeView = view;
  setActiveNav(view);
  if (view === "appointments") renderAppointments();
  else if (view === "documents") renderDocuments();
  else if (view === "profile") renderProfile();
  else renderHome();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openAppointmentDialog() {
  const dateInput = document.getElementById("date");
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  dateInput.min = new Date().toISOString().slice(0, 10);
  dateInput.value = tomorrow.toISOString().slice(0, 10);
  dialog.showModal();
}

document.addEventListener("click", (event) => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) render(viewButton.dataset.view);
});

document.getElementById("appointment-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const dateValue = document.getElementById("date").value;
  const date = new Date(`${dateValue}T12:00:00`);
  const practice = document.getElementById("practice").value;
  const reason = document.getElementById("reason").value;
  state.appointments.push({
    day: String(date.getDate()).padStart(2, "0"),
    month: date.toLocaleDateString("de-AT", { month: "short" }),
    title: reason,
    practice,
    time: "Anfrage ausstehend",
  });
  dialog.close();
  render("appointments");
});

render("home");
