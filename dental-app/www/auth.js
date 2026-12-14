// ID-Austria-Anmeldung (OpenID Connect, Authorization Code Flow mit PKCE).
//
// WICHTIG:
// - Solange demoModus = true ist, wird die Anmeldung nur simuliert.
// - Echte Zugangsdaten (Client-ID, Endpunkte) bekommt man nur über die offizielle
//   ID-Austria-Anbindung. Die Endpunkte hier NICHT raten, sondern aus der Dokumentation übernehmen.
// - Der Austausch des Codes gegen Tokens darf NICHT im Browser passieren (Client-Secret).
//   Dafür ist der Endpunkt /api/auth/id-austria/callback vorgesehen (Backend, siehe README).

const ID_AUSTRIA_CONFIG = {
  demoModus: true,
  clientId: '',                 // aus der ID-Austria-Registrierung
  authorizeUrl: '',             // Autorisierungsendpunkt laut ID-Austria-Doku
  scope: 'openid profile',
  redirectUri: window.location.origin + window.location.pathname,
  sessionMinuten: 15,           // automatische Abmeldung bei Inaktivität
};

const DEMO_IDENTITY = {
  name: 'Maria Musterfrau',
  geburtsdatum: '1985-04-12',
  sub: 'demo-0001',             // in der Produktion: pseudonyme Kennung aus ID Austria
  quelle: 'ID Austria (Demo)',
};

const Auth = (() => {
  const SESSION_KEY = 'dental-app.session';
  const PKCE_KEY = 'dental-app.pkce';

  const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const zufall = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));
  const challenge = async (verifier) =>
    b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));

  function startSession(identity) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      identity,
      ablauf: Date.now() + ID_AUSTRIA_CONFIG.sessionMinuten * 60000,
    }));
  }

  function getSession() {
    try {
      const s = JSON.parse(sessionStorage.getItem(SESSION_KEY));
      if (!s) return null;
      if (Date.now() > s.ablauf) { logout(); return null; }
      return s;
    } catch { return null; }
  }

  // Jede Navigation verlängert die Sitzung (Inaktivitäts-Timeout)
  function touch() {
    const s = getSession();
    if (s) startSession(s.identity);
  }

  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(PKCE_KEY);
    Api.abmelden();
  }

  async function login() {
    if (ID_AUSTRIA_CONFIG.demoModus) {
      startSession(await Api.demoLogin());
      return;
    }
    const verifier = zufall(48);
    const state = zufall(16);
    sessionStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state }));
    const url = new URL(ID_AUSTRIA_CONFIG.authorizeUrl);
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: ID_AUSTRIA_CONFIG.clientId,
      redirect_uri: ID_AUSTRIA_CONFIG.redirectUri,
      scope: ID_AUSTRIA_CONFIG.scope,
      state,
      code_challenge: await challenge(verifier),
      code_challenge_method: 'S256',
    }).toString();
    window.location.assign(url.toString());
  }

  // Wird beim Seitenstart aufgerufen, wenn ?code=…&state=… in der URL steht.
  // Gibt true zurück, wenn ein Callback verarbeitet wurde.
  async function handleCallback() {
    const p = new URLSearchParams(window.location.search);
    if (!p.get('code')) return false;
    const gespeichert = JSON.parse(sessionStorage.getItem(PKCE_KEY) || 'null');
    sessionStorage.removeItem(PKCE_KEY);
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    if (!gespeichert || gespeichert.state !== p.get('state')) {
      throw new Error('Anmeldung abgebrochen (ungültiger state).');
    }
    const res = await fetch('/api/auth/id-austria/callback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: p.get('code'),
        code_verifier: gespeichert.verifier,
        redirect_uri: ID_AUSTRIA_CONFIG.redirectUri,
      }),
    });
    if (!res.ok) throw new Error('Anmeldung bei ID Austria fehlgeschlagen.');
    const { identity, token } = await res.json();
    Api.setzeToken(token);
    startSession(identity);
    return true;
  }

  return { login, logout, getSession, touch, handleCallback };
})();
