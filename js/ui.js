/* Componenti HTML condivisi. Restituiscono stringhe: i valori dinamici vanno passati già protetti con esc(),
   tranne dove indicato. I testi restano in italiano: la traduzione avviene a runtime (i18n.js). */

// --- contenuti ---
function chip(cls, testo) { return `<span class="chip ${cls}">${testo}</span>`; }
function riga(etichetta, valore) { return `<div class="data-row"><span class="k">${etichetta}</span><span class="v">${valore}</span></div>`; }
function voce(testo, lato) { return `<div class="intervento"><span>${testo}</span>${lato}</div>`; }
function voceConData(testo, iso) { return voce(testo, `<span class="data">${formatData(iso)}</span>`); }
function elenco(voci, cls = 'plain') { return `<ul class="${cls}">${voci.map(v => `<li>${v}</li>`).join('')}</ul>`; }
function vuoto(testo) { return `<div class="empty-state compatto">${testo}</div>`; }
function linkScheda(matricola) { return `<a href="${urlScheda(matricola)}">${esc(matricola)}</a>`; }
function stelleTesto(n) { return '★'.repeat(n) + '☆'.repeat(5 - n); }
/** Un decimale, con la virgola in italiano e il punto in inglese. */
function decimale(n) { return n.toLocaleString(window.LANG === 'en' ? 'en-GB' : 'it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
/** Data, descrizione e contatti di una segnalazione. */
function dettagliSegnalazione(g) {
  return [
    formatData(g.data), esc(g.descrizione), g.nome && `${esc(g.nome)} · ${esc(g.email)}`, g.contatto && `Tel. ${esc(g.contatto)}`,
    g.diverso && '<span class="mail-warn">Richiedente diverso dal proprietario</span>'
  ].filter(Boolean).join('<br>');
}

// --- pulsanti ---
function pulsante(act, testo, { stile = 'primary', cls = 'btn-block', attr = '' } = {}) {
  return `<button class="btn btn-${stile} ${cls}" data-act="${act}" ${attr}>${testo}</button>`;
}
function secondario(act, testo, opz = {}) { return pulsante(act, testo, { stile: 'secondary', ...opz }); }
/** Pulsanti affiancati, di pari larghezza. */
function azioni(pulsanti, cls = '') { return `<div class="azioni ${cls}">${pulsanti.join('')}</div>`; }

// --- campi (opz.valore e i testi delle opzioni vengono protetti qui) ---
function campo(id, etichetta, { valore = '', esempio = '', tipo = 'text', attr = '', nota = '' } = {}) {
  return `<label for="${id}">${etichetta}</label><input type="${tipo}" id="${id}" value="${esc(valore)}"${esempio ? ` placeholder="${esc(esempio)}"` : ''} ${attr}>${nota ? `<div class="count-hint">${nota}</div>` : ''}`;
}
function campoEmail(id, etichetta, opz = {}) { return campo(id, etichetta, { ...opz, attr: 'inputmode="email" ' + (opz.attr || '') }); }
function campoTel(id, etichetta, opz = {}) { return campo(id, etichetta, { ...opz, attr: 'inputmode="tel" ' + (opz.attr || '') }); }
function areaTesto(id, etichetta, attr) { return `<label for="${id}">${etichetta}</label><textarea id="${id}" ${attr}></textarea>`; }
function affiancati(...campi) { return `<div class="field-row">${campi.map(c => `<div>${c}</div>`).join('')}</div>`; }
/** voci: [valore, testo] */
function opzioni(voci, selezionata) { return voci.map(([v, t]) => `<option value="${esc(v)}"${v === selezionata ? ' selected' : ''}>${esc(t)}</option>`).join(''); }
function menu(id, etichetta, voci, { selezionata, attr = '' } = {}) { return `<label for="${id}">${etichetta}</label><select id="${id}" ${attr}>${opzioni(voci, selezionata)}</select>`; }
function spunta(id, testo, { attiva = false, attr = '' } = {}) { return `<label><input type="checkbox" id="${id}"${attiva ? ' checked' : ''} ${attr}><span>${testo}</span></label>`; }
/** voci: [valore, testo]; la prima è già selezionata, salvo opz.nessuna */
function scelte(nome, voci, { nessuna = false } = {}) {
  return gruppo(voci.map(([v, t], i) => `<label><input type="radio" name="${nome}" value="${v}"${i === 0 && !nessuna ? ' checked' : ''}><span>${t}</span></label>`));
}
function gruppo(voci, cls = '') { return `<div class="svc-grid ${cls}">${voci.join('')}</div>`; }
function spuntaPrivacy(id, chi, finalita) { return spunta(id, `${chi === 'cliente' ? "Ho letto l'" : `${chi} ha letto l'`}<a href="#">informativa privacy</a> e ${chi === 'cliente' ? 'acconsento' : 'acconsente'} al trattamento dei ${finalita} *`); }

/** Scelta del coupon fra quelli liberi del centro. */
function menuCoupon(centroId, id) {
  const liberi = couponLiberi(centroId);
  if (!liberi.length) return '<div class="alert warn">Nessun coupon disponibile: chiedi al master del centro di richiederne altri a Baxi.</div>';
  return menu(id, 'Coupon *', [['', '— Scegli un coupon —'], ...liberi.map(x => [x.codice, x.codice])]) +
    `<div class="count-hint">${liberi.length === 1 ? '1 coupon disponibile' : liberi.length + ' coupon disponibili'}. Il coupon usato viene tolto dall'elenco.</div>`;
}

// --- errori di compilazione, mostrati accanto al pulsante premuto ---
function mostraErrore(elemento, messaggio) {
  const vicino = elemento.closest('.azioni') || elemento;
  let box = vicino.previousElementSibling;
  if (!box || !box.classList.contains('form-err')) {
    box = document.createElement('div');
    box.className = 'form-err';
    box.setAttribute('role', 'alert');
    vicino.before(box);
  }
  box.textContent = traduci(messaggio);
  box.scrollIntoView({ block: 'center' });
}
/** Esegue un'azione mostrando gli ErroreUtente; gli altri errori sono bug e restano in console. */
function conErrori(azione, mostra) {
  try { return azione(); }
  catch (e) { if (!(e instanceof ErroreUtente)) throw e; mostra(e.message); return false; }
}

// --- firma su canvas ---
function firmaHtml(etichetta = 'Spazio per la firma del cliente') {
  return `<canvas class="sig" id="sigPad" width="600" height="180" aria-label="${etichetta}"></canvas><button class="btn btn-secondary mt-8" id="sigClear">Cancella firma</button>`;
}
/** Collega il riquadro della firma. Restituisce una funzione che dà l'immagine PNG, o null se non c'è un tratto. */
function collegaFirma() {
  const pad = $('sigPad'), ctx = pad.getContext('2d');
  let attivo = false, firmato = false;
  Object.assign(ctx, { lineWidth: 2.5, lineCap: 'round', strokeStyle: '#0B2545' });
  const punto = e => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * pad.width / r.width, (e.clientY - r.top) * pad.height / r.height]; };
  pad.addEventListener('pointerdown', e => { attivo = true; pad.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.moveTo(...punto(e)); });
  pad.addEventListener('pointermove', e => { if (!attivo) return; ctx.lineTo(...punto(e)); ctx.stroke(); firmato = true; });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => pad.addEventListener(t, () => { attivo = false; }));
  $('sigClear').addEventListener('click', () => { ctx.clearRect(0, 0, pad.width, pad.height); firmato = false; });
  return () => (firmato ? pad.toDataURL('image/png') : null);
}

// --- messaggio in primo piano; azione (facoltativa): { testo, esegui } ---
function popup({ titolo, testo, nota, azione }) {
  const sfondo = document.createElement('div');
  sfondo.className = 'modal-bg';
  sfondo.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="popupTitolo"><div class="modal-ico" aria-hidden="true">✉</div><h2 id="popupTitolo">${titolo}</h2><p>${esc(testo)}</p><p class="count-hint">${nota}</p>` +
    (azione ? `<button class="btn btn-secondary btn-block mb-10" id="popupAzione">${azione.testo}</button>` : '') + '<button class="btn btn-primary btn-block" id="popupOk">OK</button></div>';
  const tasti = e => { if (e.key === 'Escape') chiudi(); }, chiudi = () => { sfondo.remove(); document.removeEventListener('keydown', tasti); };
  document.body.append(sfondo);
  document.addEventListener('keydown', tasti);
  $('popupOk').addEventListener('click', chiudi);
  if (azione) $('popupAzione').addEventListener('click', () => { chiudi(); azione.esegui(); });
  $('popupOk').focus();
}

// --- foto: ridotte a 720 px per stare nella memoria del browser ---
async function comprimiFoto(file) {
  const img = await createImageBitmap(file).catch(() => { throw new ErroreUtente('Una foto non è leggibile: usa un file JPG o PNG.'); });
  const k = Math.min(1, 720 / Math.max(img.width, img.height)), canvas = document.createElement('canvas');
  canvas.width = img.width * k;
  canvas.height = img.height * k;
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.6);
}
