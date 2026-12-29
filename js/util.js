/* Funzioni di base senza dipendenze: testo, date, validazione, lettura dei form. */

/** Errore da mostrare all'utente così com'è (dato mancante, regola non rispettata). */
class ErroreUtente extends Error {}
function richiedi(condizione, messaggio) { if (!condizione) throw new ErroreUtente(messaggio); }

// --- testo ---
const ENTITA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Ogni valore che non è scritto nel codice deve passare da qui prima di finire nell'HTML. */
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ENTITA[c]); }
function normMatricola(s) { return String(s ?? '').trim().toUpperCase(); }
function traduci(s) { return window.tr ? window.tr(s) : s; }
function nuovoId(prefisso) { return prefisso + Date.now() + String(Math.floor(Math.random() * 1000)).padStart(3, '0'); }
function urlScheda(matricola) { return `caldaia.html?id=${encodeURIComponent(matricola)}`; }
function urlTel(numero) { return 'tel:' + String(numero ?? '').replace(/\s/g, ''); }
function parametro(nome) { return new URLSearchParams(location.search).get(nome); }

// --- date: stringhe ISO "AAAA-MM-GG", sempre riferite al giorno locale ---
const GIORNO_MS = 864e5;
function isoTra(giorni) {
  const d = new Date();
  d.setDate(d.getDate() + giorni);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}
function oggi() { return isoTra(0); }
function aggiungiMesi(iso, mesi) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + mesi);
  return d.toISOString().slice(0, 10);
}
/** Giorni da oggi alla data (negativo se è passata). */
function giorniA(iso) { return Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(oggi() + 'T00:00:00Z')) / GIORNO_MS); }
function formatData(iso) { return iso ? iso.split('-').reverse().join('/') : '—'; }

// --- validazione ---
function nomeValido(n) { return String(n ?? '').trim().split(/\s+/).length >= 2; }
function telefonoValido(t) { return String(t ?? '').replace(/\D/g, '').length >= 6; }
function emailValida(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e ?? '').trim()); }

/** "Mario Bianchi" -> "Mario B.", per le recensioni pubbliche. */
function nomeBreve(n) { const p = n.trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p.at(-1)[0]}.` : p[0]; }

// --- form ---
function $(id) { return document.getElementById(id); }
function valore(id) { const e = $(id); return e ? e.value.trim() : ''; }
function spuntato(id) { const e = $(id); return !!e && e.checked; }
function scelto(nome) { const e = document.querySelector(`input[name="${nome}"]:checked`); return e ? e.value : ''; }
