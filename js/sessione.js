/* Sessione. DEMO: login finto, si sceglie chi impersonare. In produzione va sostituito con l'autenticazione
   aziendale e i permessi vanno applicati lato server. */

const SESSION_KEY = 'caldaia_session';
function getSession() { try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { return null; } }
function setSession(s) { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); }
function logout() { localStorage.removeItem(SESSION_KEY); }

function utenteSessione(tipo, elenco) {
  const s = getSession();
  return s && s.tipo === tipo ? getDb()[elenco].find(x => x.id === s.id) || null : null;
}
function currentStaff() { return utenteSessione('staff', 'tecnici'); }
function currentInstaller() { return utenteSessione('installer', 'installatori'); }
/** Chi sta agendo, per lo storico. I clienti non hanno login. */
function attore() { return currentStaff() || { nome: '—' }; }

/** Avvia la pagina solo per chi ha l'accesso richiesto, altrimenti manda al login. */
function conAccesso(chi, avvia) {
  const utente = chi();
  if (!utente) { location.replace('login.html?next=' + paginaCorrente()); return; }
  renderAuthBox();
  avvia(utente);
}
function paginaCorrente() { return location.pathname.split('/').pop() || 'index.html'; }
/** Accetta solo pagine di questo sito come destinazione dopo il login. */
function paginaSicura(url) { return /^[A-Za-z0-9-]+\.html(\?[A-Za-z0-9=&%._-]*)?$/.test(url || '') ? url : ''; }

function renderAuthBox() {
  const box = $('authBox'), staff = currentStaff(), installatore = currentInstaller(), qui = paginaCorrente();
  const [pagina, nome] = staff ? ['staff.html', staff.nome] : installatore ? ['installatore.html', installatore.referente] : [];
  if (!nome) { box.innerHTML = `<a href="login.html?next=${encodeURIComponent(qui + location.search)}">Accesso tecnici</a>`; return; }
  box.innerHTML = `<a href="${pagina}">${esc(nome)}</a> · ${staff ? '<a href="profilo.html">Profilo</a> · ' : ''}<a href="#" id="logoutLink">Esci</a>`;
  $('logoutLink').addEventListener('click', e => {
    e.preventDefault();
    logout();
    if (['index.html', 'caldaia.html'].includes(qui)) location.reload(); else location.href = 'index.html';
  });
}
