# Dental App – Zahnverlauf mit ID Austria

Prototyp einer ELGA-ähnlichen Anwendung, die nur den **Zahnverlauf** zeigt. Patientinnen und Patienten melden sich mit **ID Austria** an und sehen ihren gesamten Verlauf: Zahnschema, Befunde, Behandlungen, Röntgenaufnahmen, Überweisungen, Kosten und das Zugriffsprotokoll.

> Dieser Stand ist ein **Prototyp mit fiktiven Testdaten**. Er ist nicht für echte Gesundheitsdaten freigegeben.

## Starten

Die App ist ein Web-Projekt im Ordner `www/`. Mit Capacitor läuft sie zusätzlich als App auf Android und iOS.

### Im Browser (Web)

```bash
cd dental-app
npm run web
```

Dann `http://localhost:8000` öffnen und auf **Mit ID Austria anmelden** klicken. Im Demo-Modus wird die Anmeldung simuliert.

### Als Android- und iOS-App (lokal)

Voraussetzung: Node.js 22. Für Android zusätzlich Android Studio, für iOS ein Mac mit Xcode.

```bash
cd dental-app
npm run setup      # einmalig: Abhängigkeiten, android/ und ios/ erzeugen
npm run android    # öffnet Android Studio, dort "Run"
npm run ios        # öffnet Xcode (nur auf dem Mac), dort Simulator wählen und "Run"
```

Nach Änderungen an `www/` genügt `npm run sync`.

### Als fertige Builds von GitHub

Die Action `.github/workflows/dental-app-build.yml` baut bei jedem Push auf `dental-app/**`:

- **Android:** Debug-APK, als Artefakt `dental-app-android-debug` im Actions-Lauf herunterladbar. Auf dem Android-Gerät installieren (Installation aus unbekannten Quellen erlauben).
- **iOS:** Build für den Simulator ohne Signatur. Ein Installieren auf dem iPhone braucht einen Apple-Developer-Account und Signatur.

## Funktionen

| Bereich | Inhalt |
|---|---|
| Übersicht | Zahnschema (FDI-Zählweise 11–48), Status je Zahn, nächste Vorsorge, geplante Behandlungen, Kosten des laufenden Jahres |
| Verlauf | Alle Einträge, filterbar nach Art, Jahr, Zahn und Stichwort |
| Zahn-Detail | Aktueller Zustand und kompletter Verlauf eines Zahns |
| Eintrag | Befund, Material, Behandelnde, Kosten, Kassen- und Eigenanteil, Drucken, Export als JSON |
| Zugriff und Protokoll | Wer hat wann zugegriffen, Freigabe für Zahnordinationen, Gesamtexport aller Daten |
| Zeitachse pro Zahn | Jeder Befund eines Zahns in zeitlicher Reihenfolge, mit dem Zustand danach |
| Vorsorge-Erinnerungen | Termine als Kalenderdatei (.ics) mit Erinnerung 7 Tage vorher |
| Kostenplan | Vorab-Kosten je Behandlung, Entscheidung annehmen, ablehnen oder offen lassen. Abgelehnte Positionen zählen nicht zur Summe |
| Freigaben (Zweitmeinung) | Ausgewählte Einträge für 1 bis 90 Tage per Link teilen. Der Link ist ohne Anmeldung nur lesbar, lässt sich widerrufen und jeder Abruf wird protokolliert. Braucht den Server |
| Verlauf als CSV | Gefilterte Einträge als CSV (Semikolon, UTF-8 mit BOM) für Tabellenkalkulationen |
| Sprache und Barrierefreiheit | Deutsch, Englisch, Kroatisch, Serbisch, Türkisch für Navigation und Startseite. Schriftgröße, hoher Kontrast, Vorlesen des Befunds. Befunde bleiben auf Deutsch |
| Offline | Service Worker und Manifest: die Oberfläche startet auch ohne Verbindung und lässt sich auf den Startbildschirm legen. Personenbezogene Daten werden nicht zwischengespeichert |

Die Sitzung endet nach 15 Minuten Inaktivität (`ID_AUSTRIA_CONFIG.sessionMinuten`).

## Dateien

```
dental-app/
├── www/
│   ├── index.html   Oberfläche und Einstiegspunkt
│   ├── styles.css   Layout, Zahnschema-Farben, Druckansicht, Mobil-Navigation
│   ├── app.js       Routing, Ansichten, Filter, Export
│   ├── auth.js      ID-Austria-Anmeldung (OIDC, Authorization Code mit PKCE)
│   ├── data.js      Testdaten (fiktive Person, Praxen, Einträge, Zugriffsprotokoll)
│   └── roentgen.js  Röntgen-Testbilder (SVG, schematisch)
├── capacitor.config.json   App-Name und Web-Ordner für Android und iOS
├── package.json            Scripts und Capacitor-Abhängigkeiten
└── README.md
```

## ID Austria anbinden

Die Anmeldung ist als OpenID-Connect-Flow mit PKCE vorbereitet. Um sie produktiv zu nutzen, sind folgende Schritte nötig:

1. **Anbindung beantragen.** ID Austria stellt Client-Zugangsdaten nur für registrierte Anwendungen bereit. Die Registrierung und die offiziellen Endpunkte stehen in der Dokumentation des Anbieters. Diese Werte sind hier bewusst leer gelassen und dürfen nicht geraten werden.
2. **Konfiguration eintragen** in `auth.js`:
   ```js
   const ID_AUSTRIA_CONFIG = {
     demoModus: false,
     clientId: '<Client-ID aus der Registrierung>',
     authorizeUrl: '<Autorisierungsendpunkt laut Doku>',
     scope: 'openid profile',
     // ...
   };
   ```
3. **Backend für den Token-Austausch.** Der Code wird nicht im Browser gegen Tokens getauscht, weil dafür das Client-Secret nötig ist. Das Backend muss `POST /api/auth/id-austria/callback` bereitstellen:
   - Eingabe: `code`, `code_verifier`, `redirect_uri`
   - Ablauf: Token-Endpunkt aufrufen, ID-Token prüfen (Signatur, `iss`, `aud`, `exp`, `nonce`), Identität aufbauen.
   - Ausgabe: `{ "identity": { "name", "geburtsdatum", "sub", "quelle" } }`
   - Das Backend setzt die Sitzung als `HttpOnly`-, `Secure`- und `SameSite=Strict`-Cookie. Die Sitzung liegt dann nicht mehr im Browser-Speicher.
4. **State und Nonce** werden bei jeder Anmeldung neu erzeugt und serverseitig geprüft. Der aktuelle Code prüft den `state` im Browser.

## Was für den Echtbetrieb fehlt

Dieser Prototyp ersetzt weder ein Praxisverwaltungssystem noch die ELGA-Infrastruktur. Vor einem echten Einsatz sind mindestens folgende Punkte zu klären:

- **ELGA-Anbindung.** Zahnärztinnen und Zahnärzte schreiben ihre Einträge über das Praxissystem in ELGA. Dafür sind die ELGA-Vorgaben (ELGA-Gesundheitsdiensteanbieter, Schnittstellen, Dokumentenformate, z. B. CDA/HL7) und die Anbindung über das ELGA-Portal einzuhalten. Die Datenstruktur in `data.js` ist nur eine vereinfachte Darstellung.
- **Berechtigungen und Widerspruch.** Die Freigabe ist derzeit nur simuliert. Im Echtbetrieb braucht es eine serverseitige Prüfung jedes Zugriffs. Der ELGA-Widerspruch und Notfallzugriffe sind gesetzlich geregelt und müssen exakt umgesetzt werden.
- **Protokollierung.** Jeder lesende Zugriff muss serverseitig und unveränderbar protokolliert werden. Die Anzeige hier ist nur Testdaten.
- **Datenschutz (DSGVO).** Gesundheitsdaten sind besondere Kategorien (Art. 9 DSGVO). Nötig sind u. a. Verarbeitungsverzeichnis, Datenschutz-Folgenabschätzung, Auftragsverarbeitung, Speicherung in der EU bzw. in Österreich und eine Löschstrategie. Eine rechtliche Prüfung durch Fachleute ist unverzichtbar.
- **Sicherheit.** Transportverschlüsselung (TLS), Schutz vor XSS (eine Content-Security-Policy ist vorgesehen), CSRF-Schutz am Backend, Rate-Limits und Sicherheitsaudit. Die Einträge werden im Frontend bereits escaped (`esc()` in `app.js`), das reicht aber nicht als alleinige Maßnahme.
- **Barrierefreiheit.** Tastaturbedienung und Kontraste sind berücksichtigt. Vor dem Launch fehlt eine formale Prüfung (WCAG 2.1 AA) und ein Test mit Screenreadern.
- **Zahnschema.** Die Farben sind nur zur Orientierung gedacht. Die Zustände müssen fachlich mit Zahnärztinnen und Zahnärzten abgestimmt werden.

## Datenmodell (vereinfacht)

```
Eintrag {
  id, datum, typ,            // typ: untersuchung | prophylaxe | befund | behandlung | roentgen | ueberweisung
  zaehne: [FDI-Nummern],     // z. B. [16]
  titel, text,
  behandler: { name, praxis, fachrichtung },
  status,                    // final | geplant
  zustand?,                  // setzt den Zahnstatus (karies, fuellung, krone, ...)
  material?, kosten?, kassenanteil?
}
```

In der Produktion sollte das Format an FHIR-Ressourcen (z. B. `Procedure`, `Observation`, `DiagnosticReport`) bzw. die ELGA-Dokumenttypen angelehnt werden.

## Backend

Das Backend (`backend/server.js`) braucht keine externen Pakete. Es liefert die Web-App aus `www/` aus und stellt die API bereit.

```bash
cd dental-app
npm start                      # http://127.0.0.1:8080
PORT=8000 npm start            # anderer Port
DEMO_LOGIN=false npm start     # Demo-Anmeldung abschalten
```

Die Demo-Anmeldung auf dem Startbildschirm läuft dann über `POST /api/auth/demo-login`. Die Daten landen in `backend/data/db.json` (wird nicht ins Repo übernommen).

| Methode | Pfad | Zweck |
|---|---|---|
| POST | `/api/auth/demo-login` | Demo-Anmeldung, liefert Token |
| POST | `/api/auth/id-austria/callback` | ID-Austria-Token-Austausch (noch nicht konfiguriert, Antwort 501) |
| POST | `/api/auth/logout` | Sitzung beenden |
| GET | `/api/session` | aktuelle Identität |
| GET / POST | `/api/termine` | Termine abrufen, Anfrage senden (Wochentage, keine Vergangenheit, keine Doppelbelegung) |
| POST | `/api/termine/:id/storno` | Termin stornieren |
| GET / PUT | `/api/profil` | Kontakt- und Präferenzdaten |
| GET | `/api/zugriffe` | Zugriffsprotokoll des Benutzers |
| GET / PUT | `/api/plan`, `/api/plan/:id` | Entscheidungen zum Kostenplan (`angenommen`, `abgelehnt`, `offen`) |
| GET / POST | `/api/freigaben` | Freigaben auflisten bzw. anlegen (Titel, Empfänger, Gültigkeit 1–90 Tage, 1–50 Einträge als Momentaufnahme) |
| POST | `/api/freigaben/:id/widerruf` | Freigabe widerrufen |
| GET | `/api/geteilt/:token` | Öffentlich, ohne Anmeldung: geteilte Einträge. 404 unbekannt, 410 abgelaufen oder widerrufen |

**Sicherheit im Prototyp:** Sitzungen liegen im Speicher und laufen nach 15 Minuten Inaktivität ab. Schreibende Anfragen brauchen `Content-Type: application/json`. Eingaben werden serverseitig geprüft. Ausgelieferte Dateien haben eine Content-Security-Policy. Für den Echtbetrieb fehlen echte Datenbank, TLS, Rate-Limits und die ID-Austria-Anbindung.

**Native Apps:** Für iOS und Android die Backend-Adresse vor `api.js` setzen, z. B. `window.DENTAL_API_BASE = 'https://api.example.org';`. Erlaubte Herkünfte gibt `CORS_ORIGINS` an (kommagetrennt).

**Offline:** Ist kein Server erreichbar, etwa bei `dist/dental-app.html` direkt im Browser, speichert die App Termine und Profil lokal.

## Deployment: dental-app.wienapp.at

Die Vorlage für den Betrieb liegt bei: `Dockerfile` und `render.yaml` (Render-Blueprint). Der Dienst läuft als ein Container, der Backend und Web-App ausliefert.

**Schritte**

1. **Repository verbinden:** Bei Render über *New → Blueprint* das Repository `wienguide/wienapp` wählen. Die Datei `dental-app/render.yaml` wird erkannt.
2. **Eigene Domain:** Beim Dienst *Settings → Custom Domains* `dental-app.wienapp.at` eintragen.
3. **DNS:** Beim Anbieter von `wienapp.at` einen CNAME-Eintrag `dental-app` auf die von Render angezeigte Adresse setzen. Die TLS-Zertifikate stellt Render danach automatisch aus.
4. **Prüfen:** `https://dental-app.wienapp.at/api/health` liefert `{"ok":true,...}`. Die Startseite trägt `noindex`, und `robots.txt` sperrt Suchmaschinen aus.

**Wichtig vor dem Live-Betrieb**

- `DEMO_LOGIN` auf `false` setzen, sobald eine echte Anmeldung existiert.
- Die Daten liegen auf dem Disk unter `/data/db.json`. Vor Änderungen am Dienst ein Backup ziehen.
- Den Starter-Plan wählen, weil persistente Disks in Render nur in bezahlten Plänen verfügbar sind.

**Native Apps gegen das Backend**

In `www/index.html` vor `api.js` setzen:

```html
<script>window.DENTAL_API_BASE = 'https://dental-app.wienapp.at';</script>
```

Dann `npm run sync` ausführen und die App neu bauen. Die erlaubten Herkünfte für iOS und Android stehen bereits in `render.yaml` (`CORS_ORIGINS`).
