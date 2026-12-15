const matricola = getParam('id');
function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
let uView = 'home', tView = 'home', flash = '', fotoTmp = [], sigData = null, sigDirty = false, lastKey = null, lastBtn = null;
// Errori di compilazione mostrati accanto al pulsante premuto, invece di un popup che blocca la pagina.
function fail(msg) {
  const b = lastBtn && document.body.contains(lastBtn) ? lastBtn : null;
  if (!b) { window.alert(msg); return; }
  const host = b.parentElement.style.display === 'flex' ? b.parentElement : b;
  let e = host.previousElementSibling && host.previousElementSibling.classList.contains('form-err') ? host.previousElementSibling : null;
  if (!e) { e = document.createElement('div'); e.className = 'form-err'; e.setAttribute('role', 'alert'); host.parentElement.insertBefore(e, host); }
  e.textContent = window.tr ? window.tr(msg) : msg;
  e.scrollIntoView({ block: 'center' });
}
document.addEventListener('click', e => { const b = e.target.closest('button, a.btn'); if (b) lastBtn = b; }, true);
const uCtx = {};
const db = getDb();
const staff = currentStaff();
const mode = staff ? 'tecnico' : 'utente';
renderAuthBox(document.getElementById('authBox'));
function currentTecnico() { return staff; }
function aggiornaBtnOffline() {
  const b = document.getElementById('submitPrimaAccensione'); if (b) b.textContent = isOffline() ? 'Salva bozza firmata (offline)' : 'Conferma prima accensione';
  const n = document.getElementById('offNote'); if (n) n.style.display = isOffline() ? 'block' : 'none';
}
window.addEventListener('online', aggiornaBtnOffline); window.addEventListener('offline', aggiornaBtnOffline);

// --- render -----------------------------------------------------------
function render() {
  const content = document.getElementById('content');
  if (!matricola) { content.innerHTML = `<div class="card empty-state">Nessuna matricola indicata nell'URL.<br>Torna allo <a href="index.html">scanner</a>.</div>`; return; }
  const caldaia = getCaldaia(matricola);
  const banner = '';
  if (!caldaia) {
    content.innerHTML = banner + `<div class="card wide"><span class="chip warn">Matricola non riconosciuta</span><h1 style="margin-top:12px">Codice <span class="matricola">${esc(matricola)}</span></h1><p class="lede">Non risulta nessuna caldaia con questo codice. Controlla di aver inquadrato il QR giusto o di aver digitato correttamente la matricola. Se l'etichetta è rovinata o non si legge, contatta il servizio assistenza:</p><div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px"><a class="btn btn-primary" style="flex:1" href="tel:${CONTATTO.tel}">Numero verde ${CONTATTO.tel}</a><a class="btn btn-secondary" style="flex:1" href="mailto:${CONTATTO.mail}">${CONTATTO.mail}</a></div><a class="btn btn-secondary btn-block" href="index.html">Torna allo scanner</a></div>`;
    return;
  }
  content.innerHTML = banner + (mode === 'utente' ? renderUtente(caldaia) : renderTecnico(caldaia));
  attachHandlers(caldaia);
  // dopo un cambio di vista porta l'utente su ciò che è cambiato
  const key = uView + '|' + tView, fl = content.querySelector('.flash');
  if (fl) fl.scrollIntoView({ block: 'start' });
  else if (key !== lastKey && lastKey !== null) { const f = tView !== 'home' && mode === 'tecnico' ? [...content.querySelectorAll('.card.wide')].pop() : null; if (f) f.scrollIntoView({ block: 'start' }); else window.scrollTo(0, 0); }
  lastKey = key;
}

const INFO = `<button class="info-btn" data-act="info" title="Come funziona">?</button><div class="hint" id="infoBox" style="display:none">Scegli il centro assistenza più vicino e lascia i tuoi dati. La richiesta arriva al centro, che la valuta e, una volta accettato il lavoro, ti ricontatta per fissare il primo avviamento. Nella demo i dati restano solo in questo browser.</div>`;
let showPrezzi = true;
const euro = p => (showPrezzi && p) ? `€ ${p}/anno` : 'su richiesta';
function prefsHtml(p) {
  if (!p) return ''; const parts = [];
  if (p.man === 'libera') { const g = p.giorno && p.giorno !== 'Indifferente', f = p.fascia && p.fascia !== 'Indifferente'; parts.push(g || f ? 'Orario preferito: ' + [g ? esc(p.giorno) : null, f ? esc(p.fascia) : null].filter(Boolean).join(', ') : 'Giorno e ora indifferenti'); }
  if (p.alt && p.alt.length) parts.push('Alternative in caso di urgenza: ' + p.alt.map(esc).join(', '));
  return parts.length ? `<p class="count-hint">${parts.join('<br>')}</p>` : '';
}
const privHtml = id => `<div class="svc-grid" style="margin-top:14px"><label><input type="checkbox" id="${id}"><span>Ho letto l'<a href="#">informativa privacy</a> e acconsento al trattamento dei miei dati per gestire la richiesta *</span></label></div>`;
const MAILMSG = `<p class="count-hint">✉ La mail è stata inviata a te e al centro assistenza (demo).</p>`;
function mailHtml(m) {
  if (!m) return '';
  return `<div class="mailbox"><div class="mail-h"><strong>A:</strong> ${esc(m.a)}</div><div class="mail-h"><strong>Oggetto:</strong> ${esc(m.oggetto)}</div><hr>${m.righe.map(([k, t]) => `<p class="${k === 'avviso' ? 'mail-warn' : ''}">${esc(t)}</p>`).join('')}</div><p class="count-hint">✉ Email inviata al centro assistenza (demo).</p>`;
}
function segnalazioniAperteCard(c, cid) {
  if (!c.centro_id || c.centro_id !== cid || c.stato === 'rottamata') return '';
  const ap = segnalazioniAperte(c); if (!ap.length) return '';
  const gar = inGaranzia(c);
  return `<div class="card sg-open"><h2>Segnalazione guasto aperta</h2>` + ap.map(({ g, i }) => `<div class="plan"><div class="data-row"><strong>${esc(g.codice || 'Senza codice')}</strong><span class="chip warn">${esc(g.stato)}</span></div><div class="count-hint" style="margin:0 0 8px">${formatData(g.data)}${g.descrizione ? '<br>' + esc(g.descrizione) : ''}${g.nome ? '<br>' + esc(g.nome) + ' · ' + esc(g.email || '') : ''}${g.contatto ? '<br>Tel. ' + esc(g.contatto) : ''}${g.diverso ? '<br><span class="mail-warn">Richiedente diverso dal proprietario</span>' : ''}</div>` +
    (g.stato === 'inviata al centro' ? `<button class="btn btn-secondary btn-block" data-act="sg-presa" data-ix="${i}" style="margin-bottom:8px">Prendi in carico</button>` : '') +
    (gar ? `<div class="alert info" style="margin:0 0 8px">Caldaia in garanzia: per chiudere serve la relazione di intervento (ricambi e codici SCMA).</div><button class="btn btn-primary btn-block" data-act="sg-relazione" data-ix="${i}">Chiudi con relazione di intervento</button>`
      : `<div class="alert warn" style="margin:0 0 8px">Caldaia non coperta da garanzia: chiusura semplice.</div><button class="btn btn-primary btn-block" data-act="sg-semplice" data-ix="${i}">Chiusura semplice</button>`) + `</div>`).join('') + `</div>`;
}
function pianoAlertHtml(c) {
  if (c.piano_attivo) return '';
  return c.richiesta_piano ? '<div class="alert info"><strong>Piano di manutenzione richiesto dal cliente:</strong> in attesa di conferma.</div>' : '<div class="alert warn"><strong>Nessun piano di manutenzione attivo</strong> su questa matricola.</div>';
}
function interventoForm(c) {
  const gar = inGaranzia(c), rel = uCtx.rel != null ? (c.segnalazioni || [])[uCtx.rel] : null;
  return `<div class="card wide"><h2>${rel ? 'Relazione di intervento' : 'Registra intervento'}</h2>${rel ? `<div class="alert warn" style="margin:0 0 12px">Chiusura della segnalazione ${esc(rel.codice || 'senza codice')} (${formatData(rel.data)})</div>` : ''}<div class="alert info" style="margin:0 0 4px"><div class="data-row"><span class="k">Modello</span><span class="v">${esc(c.tipo)}</span></div><div class="data-row"><span class="k">Matricola</span><span class="v">${esc(c.matricola)}</span></div><div class="data-row"><span class="k">Codice prodotto</span><span class="v">${esc(c.codice_prodotto || '—')}</span></div><div class="data-row"><span class="k">Cliente</span><span class="v">${esc(c.utente.nome)}</span></div></div>
    <label for="intTipo">Tipo di intervento</label><select id="intTipo"><option value="Manutenzione ordinaria">Manutenzione ordinaria</option><option value="Controllo fumi">Controllo fumi</option><option value="Riparazione" ${rel ? 'selected' : ''}>Riparazione</option><option value="Sostituzione ricambi">Sostituzione ricambi</option><option value="Altro">Altro</option></select>
    <div class="count-hint">Registra tutte le manutenzioni: se la manutenzione obbligatoria del primo anno non viene fatta, decade anche la garanzia convenzionale.</div>
    <label for="intData">Data intervento</label><input type="date" id="intData" value="${isoOff(0)}">
    <h3>Ricambi utilizzati</h3><div class="count-hint" style="margin-top:0">Aggiungi i ricambi uno alla volta dal catalogo (dimostrativo).${gar ? ' Intervento in garanzia: ogni ricambio ha i suoi codici SCMA.' : ''}</div>
    <div id="ricList"></div>
    <label for="ricSel">Ricambio</label><select id="ricSel"><option value="">— Scegli dal catalogo —</option>${RICAMBI_DEMO.map(([k, t]) => `<option value="${k}">${k} — ${esc(t)}</option>`).join('')}<option value="__altro">Ricambio non in lista (richiesta straordinaria)</option></select>
    <div id="ricAltroBox" style="display:none"><label for="ricAltro">Descrizione del ricambio non in lista *</label><input type="text" id="ricAltro" placeholder="es. Raccordo mandata 3/4&quot;"><div class="count-hint">Verrà inviato come richiesta straordinaria.</div></div>
    <label for="ricQta">Quantità</label><input type="number" id="ricQta" min="1" value="1" style="max-width:120px">
    <button class="btn btn-secondary btn-block" data-act="ric-add" style="margin-top:10px">+ Aggiungi ricambio</button>
    <label for="intNote">Note</label><textarea id="intNote" rows="3"></textarea>
    <h3>Firma del cliente</h3><div class="count-hint" style="margin-top:0">Il cliente firma per presa visione dell'intervento e dei ricambi utilizzati.</div>
    <canvas class="sig" id="sigPad" width="600" height="180" aria-label="Spazio per la firma del cliente"></canvas><button class="btn btn-secondary" id="sigClear" style="margin-top:8px">Cancella firma</button>
    ${firmaTecnicoHtml()}
    <div style="display:flex;gap:10px;margin-top:16px"><button class="btn btn-primary" style="flex:1" data-act="int-save">Salva intervento</button><button class="btn btn-secondary" style="flex:1" data-act="int-annulla">Annulla</button></div></div>`;
}
const SCMA_LBL = { S: 'S — Symptom', C: 'C — Componenti', M: 'M — Mode', A: 'A — Action' };
function ricRigaHtml(r, gar) {
  const sel = (k, def) => `<label>${SCMA_LBL[k]}</label><select data-scma="${k}"><option value="">— Scegli —</option>${SCMA[k].map(([v, t]) => `<option value="${v}"${v === def ? ' selected' : ''}>${v} — ${esc(t)}</option>`).join('')}</select>`;
  return `<div class="plan ric-row" data-cod="${esc(r.codice)}" data-desc="${esc(r.descrizione)}" data-qta="${r.qta}" data-str="${r.straordinario ? 1 : 0}"><div class="data-row"><strong>${r.qta} × ${r.codice ? esc(r.codice) + ' — ' : ''}${esc(r.descrizione)}</strong><button class="btn btn-secondary" data-act="ric-del" style="padding:4px 10px">Rimuovi</button></div>${r.straordinario ? '<span class="chip warn">Richiesta straordinaria</span>' : ''}${gar ? `<div class="count-hint" style="margin-top:8px">Codici SCMA del ricambio</div>${sel('S', '')}${sel('C', r.comp || '')}${sel('M', '')}${sel('A', r.straordinario ? '' : 'A02')}` : ''}</div>`;
}
function rottamataHtml(c) {
  const r = c.rottamazione || {}, s = r.tipo === 'baxi' ? `Sostituita con una nuova caldaia Baxi (${esc(r.matricola)})` : r.tipo === 'altro' ? `Sostituita con: ${esc(r.descrizione)}` : 'Nessuna sostituzione indicata';
  return `<div class="card wide"><span class="chip warn">Caldaia rottamata</span><p class="lede" style="margin:12px 0 0">Rottamata il ${formatData(r.data)}. ${s}.</p></div>`;
}
const pianoCard = (p, o = {}) => `<div class="plan ${o.best ? 'best' : ''}">${o.best ? '<div class="badge">★ Più vicino alle tue richieste</div>' : ''}<div class="data-row"><strong>${esc(p.nome)}</strong><span class="v">${euro(p.prezzo)}</span></div><ul>${descrPiano(p).map(x => `<li>${x}</li>`).join('')}${p.servizi.map(x => `<li>${x}</li>`).join('')}</ul>${o.v ? `<div class="count-hint" style="margin:0 0 8px">Soddisfa ${o.v.ok} richieste su 4${o.v.mancanti.length ? ' · non include: ' + o.v.mancanti.join(', ') : ''}</div>` : ''}<button class="btn ${o.best ? 'btn-primary' : 'btn-secondary'} btn-block" data-act="piano" data-id="${p.id}">Richiedi attivazione</button></div>`;
const VOTI = ['Pessimo', 'Scarso', 'Sufficiente', 'Buono', 'Ottimo'];
function stelleInput(id, label) {
  return `<fieldset class="stars-f"><legend>${label} *</legend><div class="stars">${[5, 4, 3, 2, 1].map(n => `<input type="radio" name="${id}" id="${id}${n}" value="${n}"><label for="${id}${n}"><span class="sr">${n} su 5</span><span aria-hidden="true">★</span></label>`).join('')}</div><div class="count-hint stars-lbl" id="${id}Lbl">Tocca le stelle per votare</div></fieldset>`;
}
function feedbackView(back) {
  return `<div class="card wide"><h2>Il tuo feedback</h2><p class="lede">Raccontaci com'è andata con i tecnici e come funziona la tua caldaia. Il centro assistenza legge ogni feedback.</p>
    ${stelleInput('fbProd', 'Il prodotto: la tua caldaia')}${stelleInput('fbServ', 'Il servizio: centro assistenza e tecnici')}
    <label>Di cosa vuoi parlarci?</label><div class="svc-grid">${Object.entries(TEMI_FEEDBACK).map(([k, t], i) => `<label><input type="radio" name="fbTema" value="${k}"${i === 0 ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>
    <label for="fbTesto">Commento (facoltativo)</label><textarea id="fbTesto" rows="4" maxlength="500"></textarea>
    <label for="fbNome">Nome e cognome *</label><input type="text" id="fbNome" autocomplete="name"><label for="fbMail">Email *</label><input type="text" id="fbMail" autocomplete="email" inputmode="email">
    <div class="svc-grid" style="margin-top:14px"><label><input type="checkbox" id="fbPriv"><span>Ho letto l'<a href="#">informativa privacy</a> e acconsento al trattamento dei dati per gestire il feedback *</span></label></div>
    <button class="btn btn-primary btn-block" data-act="feedback-invia" style="margin-top:14px">Invia feedback</button>${back}</div>`;
}
function garanziaUtenteHtml(c, centro) {
  const gb = c.garanzia_baxi;
  if (gb) { const s = statoScadenza(gb.fine), att = giorniA(gb.fine) >= 0;
    return `<div class="card"><h2>Copertura ricambi estesa</h2><p style="margin:0 0 8px"><span class="chip ${att ? 'ok' : 'warn'}">${att ? 'Attiva fino al ' + formatData(gb.fine) : 'Terminata il ' + formatData(gb.fine)}</span></p><p class="count-hint" style="margin:0">${gb.canale === 'contratto' ? 'Attivata con il contratto di manutenzione' : 'Attivata alla prima accensione'}. Resta valida solo con la manutenzione annuale.</p></div>`; }
  const id = idoneitaGaranziaBaxi(c);
  if (id.ok && c.richiesta_gb) return `<div class="card"><h2>Copertura ricambi estesa</h2><p style="margin:0"><span class="chip warn">Richiesta inviata il ${formatData(c.richiesta_gb.data)}</span></p><p class="count-hint" style="margin:8px 0 0">Il centro assistenza la attiverà a breve.</p></div>`;
  if (id.ok && c.piano_attivo) return `<div class="card"><h2>Copertura ricambi estesa</h2><p class="lede" style="margin:0 0 12px">Ricambi gratuiti fino a ${GARANZIA_BAXI.mesi / 12} anni dall'avviamento, con la manutenzione annuale. Puoi richiederla entro il ${formatData(id.entro)}: la attiva il tuo centro assistenza.</p><button class="btn btn-primary btn-block" data-act="gb-richiedi">Richiedi l'attivazione</button></div>`;
  if (id.ok && c.richiesta_piano && (c.richiesta_piano.gb || c.richiesta_piano.coupon)) return `<div class="card"><h2>Copertura ricambi estesa</h2><p style="margin:0"><span class="chip warn">Richiesta con il piano di manutenzione</span></p><p class="count-hint" style="margin:8px 0 0">Si attiva quando il centro conferma il contratto.</p></div>`;
  if (!id.ok) return id.entro ? `<div class="card"><h2>Copertura ricambi estesa</h2><p class="count-hint" style="margin:0">${id.motivo}</p></div>` : '';
  return `<div class="card"><h2>Copertura ricambi estesa</h2><p class="lede" style="margin:0">Ricambi gratuiti fino a ${GARANZIA_BAXI.mesi / 12} anni dall'avviamento, con la manutenzione annuale. Puoi richiederla quando scegli un piano di manutenzione, entro il ${formatData(id.entro)}.</p></div>`;
}
function pianoConfermaView(c, centro, back) {
  const p = (centro.piani || []).find(x => x.id === uCtx.pianoSel); if (!p) return back;
  const id = idoneitaGaranziaBaxi(c);
  return `<div class="card wide"><h2>Richiedi il piano ${esc(p.nome)}</h2><p class="lede">${esc(centro.nome)} · ${euro(p.prezzo)}</p><ul class="plain">${descrPiano(p).map(x => `<li>${x}</li>`).join('')}</ul>` +
    (id.ok ? `<h3>Copertura ricambi estesa</h3><div class="svc-grid"><label><input type="checkbox" id="gbAdd"><span>Richiedi anche la Copertura ricambi estesa: ricambi gratuiti fino a ${GARANZIA_BAXI.mesi / 12} anni dall'avviamento</span></label></div>
      <div class="count-hint">La attiva il centro assistenza quando conferma il contratto. Richiedibile fino al ${formatData(id.entro)}.</div>` : '') +
    `<p class="count-hint" style="margin:14px 0 0">Il centro assistenza riceve la richiesta e la conferma. Riceverai una email con l'esito (demo).</p>
    <button class="btn btn-primary btn-block" data-act="piano-invia" style="margin-top:14px">Invia richiesta</button>${back}</div>`;
}
function allarmiView(caldaia, back) {
  const M = modelloAllarmi(caldaia), al = uCtx.al, x = al && M.byCode[al.code], nome = M.nomi;
  let h = `<div class="card wide"><h2>Segnala un guasto</h2><p class="lede">Seleziona il codice mostrato sul display: il messaggio di riferimento compare subito.</p><div class="alm-menus">` +
    ['H', 'E', 'A'].map(l => `<div class="alm-menu alm-${l}"><label for="alm${l}">${nome[l]}</label><select id="alm${l}" data-alm="${l}"><option value="">Scegli il codice…</option>${codiciPerLettera(M, l).map(c => `<option value="${c.c}" ${al && al.code === c.c ? 'selected' : ''}>${c.c} — ${esc(c.d)}</option>`).join('')}</select></div>`).join('') +
    `</div><div class="no-alm"><h3>La caldaia non mostra allarmi?</h3><p class="count-hint" style="margin-top:0">Rumori, acqua calda che non arriva, perdite, radiatori freddi: descrivi il problema e il centro assistenza ti ricontatta.</p><button class="btn btn-secondary btn-block" data-act="no-allarme">Richiedi un intervento senza codice</button></div>${back}</div>`;
  if (!x) return h;
  const m = M.msg[x.t], g = x.guida;
  h += `<div class="alert ${m.cls} alm-msg"><strong>${m.titolo}</strong>${m.testo.map(p => `<p>${p}</p>`).join('')}</div>`;
  h += `<div class="card"><span class="alm-code alm-${x.t}">${x.c}</span><p style="margin:10px 0 0">${esc(x.d)}</p></div>`;
  if (g) h += `<div class="card"><h2>Procedura guidata</h2><h3>Verifica</h3><p style="margin:0;line-height:1.5">${g.verifica ? esc(g.verifica) : 'Nessuna verifica richiesta'}</p><h3>Cosa fare</h3><ol class="steps-list">${g.azione.map(a => `<li>${esc(a)}</li>`).join('')}</ol>` +
    (g.video.length ? `<h3>Video</h3>${g.video.map(v => `<div class="video-ph"><span>▶</span><div><strong>${v}</strong><div>${M.video[v]}</div><small>Video dimostrativo (segnaposto)</small></div></div>`).join('')}` : '') +
    `<h3>Esito</h3><p style="margin:0 0 14px;line-height:1.5">${g.esito}</p><div style="display:flex;gap:10px"><button class="btn btn-primary" style="flex:1" data-act="al-risolto">Il problema è risolto</button><button class="btn btn-secondary" style="flex:1" data-act="al-persiste">Il problema persiste</button></div></div>`;
  else h += `<div class="card"><button class="btn btn-primary btn-block" data-act="al-persiste">Contatta il centro assistenza</button></div>`;
  return h;
}
function renderUtente(caldaia) {
  const linked = !!caldaia.centro_id;
  const head = `<div class="card"><h1>Caldaia <span class="matricola">${esc(matricola)}</span></h1>${linked ? '<span class="chip ok">Centro assistenza collegato</span>' : '<span class="chip warn">Nessun centro collegato</span>'}</div>`;
  const back = `<button class="btn btn-secondary btn-block" data-act="home" style="margin-top:10px">Indietro</button>`;
  const centro = linked ? getCentro(caldaia.centro_id) : (uCtx.centro ? getCentro(uCtx.centro) : null);
  showPrezzi = !centro || centro.mostra_prezzi !== false;
  if (caldaia.stato === 'rottamata') return head + rottamataHtml(caldaia);
  if (uView === 'avvio-centri') return head + `<div class="card"><h2>Scegli il centro assistenza ${INFO}</h2>
    <label for="capInput">Il tuo CAP</label><input type="text" id="capInput" placeholder="es. 36061" maxlength="5">
    <button class="btn btn-secondary btn-block" id="cercaCapBtn" style="margin-top:12px">Cerca per CAP</button>
    <button class="btn btn-secondary btn-block" id="usaPosizioneBtn" style="margin-top:8px">Usa la mia posizione</button>
    <div id="risultatiCentri" style="margin-top:16px"></div>${back}</div>`;
  if (uView === 'avvio-form') return head + `<div class="card wide"><h2>Richiesta primo avviamento ${INFO}</h2>
    <p class="lede" style="margin-bottom:6px">Centro: <strong>${centro.nome}</strong> — ${centro.comune}</p>
    <label for="uNome">Nome e cognome *</label><input type="text" id="uNome">
    <label for="uTel">Telefono *</label><input type="text" id="uTel">
    <label for="uMail">Email *</label><input type="text" id="uMail">
    <label for="uInd">Indirizzo dell'impianto</label><input type="text" id="uInd">
    <label for="uNote">Note</label><input type="text" id="uNote" placeholder="es. orari preferiti">
    <div class="svc-grid" style="margin-top:14px"><label><input type="checkbox" id="cPriv"><span>Ho letto l'<a href="#">informativa privacy</a> e acconsento al trattamento dei miei dati per gestire la richiesta *</span></label><label><input type="checkbox" id="cMkt"><span>Acconsento a ricevere comunicazioni commerciali (facoltativo)</span></label></div>
    <p class="count-hint" style="margin:14px 0 0">Una volta inviata la richiesta riceverai anche una email di conferma all'indirizzo inserito.</p>
    <button class="btn btn-primary btn-block" data-act="invia-avvio" style="margin-top:16px">Invia richiesta</button>${back}</div>`;
  if (uView === 'avvio-ok') return head + `<div class="card"><span class="chip ok">Richiesta inviata</span><p class="lede" style="margin-top:12px">${centro.nome} riceverà i tuoi dati e ti ricontatterà dopo aver accettato il lavoro. Puoi seguire lo stato da questa pagina. <em>(Demo: dati salvati solo in questo browser.)</em></p><p class="lede" style="margin-top:0">✉ Una email di conferma è stata inviata all'indirizzo inserito (demo).</p>${back}</div>`;
  if (uView === 'guasto' && modelloAllarmi(caldaia)) return head + allarmiView(caldaia, back);
  if (uView === 'guasto') return head + `<div class="card"><h2>Segnala un guasto</h2><p class="lede" style="margin-bottom:12px">Che codice errore vedi sul display?</p>
    ${Object.entries(ALBERI).map(([k, v]) => `<button class="btn btn-secondary btn-block" data-act="codice" data-code="${k}" style="margin-bottom:8px">${k} — ${v.nome}</button>`).join('')}
    <label for="codiceAltro">Altro codice o nessun codice</label><input type="text" id="codiceAltro" placeholder="es. E05">
    <button class="btn btn-primary btn-block" data-act="codice-altro" style="margin-top:12px">Continua</button>
    <p class="count-hint">Codici e procedure dimostrativi, da sostituire con quelli ufficiali del costruttore.</p>${back}</div>`;
  if (uView === 'albero') { const n = ALBERI[uCtx.code].n[uCtx.node];
    return head + `<div class="card"><h2>${uCtx.code} — ${ALBERI[uCtx.code].nome}</h2><p style="line-height:1.5">${n.t}</p>
    <div style="display:flex;gap:10px"><button class="btn btn-primary" style="flex:1" data-act="si">Sì</button><button class="btn btn-secondary" style="flex:1" data-act="no">No</button></div>${back}</div>`; }
  if (uView === 'risolto') return head + `<div class="card"><span class="chip ok">Risolto</span><p class="lede" style="margin-top:12px">Ottimo, non serve chiamare il tecnico. Se il codice ricompare, segnalalo di nuovo.</p><button class="btn btn-primary btn-block" data-act="risolto-fine">Chiudi</button></div>`;
  if (uView === 'gas') return head + `<div class="card"><span class="chip warn">Emergenza gas</span><p style="line-height:1.5;margin-top:12px">Chiudi il rubinetto del gas, apri le finestre, non usare interruttori né fiamme, esci dall'abitazione e chiama il pronto intervento del distributore (sulla bolletta) o il 112.</p>${back}</div>`;
  if (uView === 'invia-guasto') return head + `<div class="card">${uCtx.code ? `<h2>Serve un tecnico</h2><p class="lede">Codice ${esc(uCtx.code)}: non risolvibile in autonomia. Contatta ${centro.nome} o lascia una segnalazione.</p>` : `<h2>Richiesta di intervento</h2><p class="lede">Nessun codice sul display: descrivi il problema e ${centro.nome} ti ricontatta per fissare l'intervento.</p>`}
    <a class="btn btn-primary btn-block" style="margin-bottom:12px" href="tel:${centro.telefono.replace(/\s/g, '')}">Chiama</a>
    <label for="gNome">Nome e cognome *</label><input type="text" id="gNome"><label for="gMail">Email *</label><input type="text" id="gMail">
    ${uCtx.code ? '<label for="gDesc">Descrizione</label><input type="text" id="gDesc">' : '<label for="gDesc">Descrivi il problema *</label><textarea id="gDesc" rows="4" placeholder="es. la caldaia fa rumore all\'accensione"></textarea>'}<label for="gTel">Telefono per essere richiamato</label><input type="text" id="gTel">
    ${privHtml('gPriv')}<button class="btn btn-primary btn-block" data-act="invia-guasto" style="margin-top:14px">Invia segnalazione</button>${back}</div>`;
  if (uView === 'guasto-ok') return head + `<div class="card"><span class="chip ok">Segnalazione inviata</span><p class="lede" style="margin-top:12px">${centro.nome} è stato avvisato.</p>${mailHtml(uCtx.mail)}${back}</div>`;
  if (uView === 'scrivi') { const s = uCtx.sc; return head + (s.mail ? `<div class="card"><span class="chip ok">Richiesta inviata</span><p class="lede" style="margin:12px 0 0">${centro.nome} è stato avvisato.</p>${mailHtml(s.mail)}${back}</div>` : `<div class="card wide"><h2>Scrivi al centro assistenza</h2><p class="lede">Oggetto: <strong>${esc(s.oggetto)}</strong></p><label for="sNome">Nome e cognome *</label><input type="text" id="sNome"><label for="sMail">Email *</label><input type="text" id="sMail"><label for="sTesto">Richiesta *</label><textarea id="sTesto" rows="4"></textarea>${privHtml('sPriv')}<button class="btn btn-primary btn-block" data-act="scrivi-invia" style="margin-top:14px">Invia</button>${back}</div>`); }
  if (uView === 'quiz') return head + `<div class="card wide"><h2>La tua assistenza ideale</h2>
    <label>La manutenzione ordinaria la preferisci…</label><div class="svc-grid"><label><input type="radio" name="qMan" value="ufficio" checked><span>In orari d'ufficio</span></label><label><input type="radio" name="qMan" value="libera"><span>All'ora che vuoi tu</span></label></div>
    <label>Il tuo giorno e orario ideale (se scegli l'orario libero)</label><div class="field-row"><div><select id="qGiorno"><option value="Indifferente">Indifferente</option><option value="Lunedì">Lunedì</option><option value="Martedì">Martedì</option><option value="Mercoledì">Mercoledì</option><option value="Giovedì">Giovedì</option><option value="Venerdì">Venerdì</option><option value="Sabato">Sabato</option></select></div><div><select id="qFascia"><option value="Indifferente">Indifferente</option><option value="Mattina (8-12)">Mattina (8-12)</option><option value="Pomeriggio (14-18)">Pomeriggio (14-18)</option><option value="Sera (18-20)">Sera (18-20)</option></select></div></div>
    <label>In caso di urgenza (senza acqua calda o riscaldamento) come immagini il servizio?</label><div class="svc-grid"><label><input type="radio" name="qUrg" value="giorno" checked><span>Il più rapido possibile (il giorno stesso)</span></label><label><input type="radio" name="qUrg" value="48h"><span>Ho altre fonti alternative (entro 48 ore)</span></label></div>
    <label>Se hai alternative, quali? (anche più di una)</label><div class="svc-grid">${ALTERNATIVE.map(a => `<label><input type="checkbox" name="qAlt" value="${esc(a)}"><span>${esc(a)}</span></label>`).join('')}</div>
    <label>In caso di urgenza vorresti l'assistenza anche di domenica (nei mesi invernali)?</label><div class="svc-grid"><label><input type="radio" name="qDom" value="si" checked><span>Sì</span></label><label><input type="radio" name="qDom" value="no"><span>No</span></label></div>
    <label>Vorresti tutti i ricambi gratuiti anche dopo la garanzia?</label><div class="svc-grid"><label><input type="radio" name="qRic" value="si" checked><span>Sì</span></label><label><input type="radio" name="qRic" value="no"><span>No</span></label></div>
    <button class="btn btn-primary btn-block" data-act="quiz-go" style="margin-top:16px">Mostra la mia assistenza ideale</button>${back}</div>`;
  if (uView === 'feedback') return head + feedbackView(back);
  if (uView === 'piano-conferma') return head + pianoConfermaView(caldaia, centro, back);
  if (uView === 'quiz-ris') { const o = ordinaPiani(centro.piani || [], uCtx.q);
    return head + `<div class="card"><h2>Le offerte, in base alle tue richieste</h2>${prefsHtml(uCtx.q)}${o.map((x, i) => pianoCard(x.p, { best: i === 0, v: x.v })).join('')}${back}</div>`; }
  // home
  if (!linked) {
    const rq = richiestaPerMatricola(matricola), rc = rq && getCentro(rq.centro_id);
    if (rq && rq.stato !== 'rifiutata') {
      const st = { 'in attesa': ['warn', `In attesa di risposta da ${rc.nome}`], accettata: ['ok', `Accettata: ${rc.nome} ti contatterà per fissare il primo avviamento`], completata: ['ok', 'Primo avviamento eseguito'] }[rq.stato];
      const step = (t, on) => `<div class="step ${on ? 'on' : ''}">${t}</div>`;
      return head + `<div class="card"><h2>Richiesta di primo avviamento</h2><span class="chip ${st[0]}">${st[1]}</span><div class="steps">${step('Inviata', true)}${step('Accettata', rq.stato !== 'in attesa')}${step('Avviata', rq.stato === 'completata')}</div><p class="count-hint">Inviata il ${formatData(rq.data)} a ${rc.nome}</p></div>`;
    }
    return head + (rq ? `<div class="card"><span class="chip warn">Richiesta rifiutata da ${rc.nome}</span><p class="lede" style="margin:10px 0 0">Puoi sceglierne un altro.</p></div>` : '') + `<div class="card"><h2>Primo avviamento ${INFO}</h2><p class="lede">Questa caldaia non è ancora collegata a un centro assistenza.</p><button class="btn btn-primary btn-block" data-act="avvio">Richiedi primo avviamento</button></div>`;
  }
  let html = head + `<div class="card"><h2>Il tuo centro assistenza</h2>
    <div class="data-row"><span class="k">Centro</span><span class="v">${centro.nome}</span></div>
    <div class="data-row"><span class="k">Zona</span><span class="v">${centro.comune}</span></div>
    <button class="btn btn-primary btn-block" data-act="guasto" style="margin-top:16px">Segnala un guasto</button>
    <button class="btn btn-secondary btn-block" data-act="feedback" style="margin-top:10px">Lascia un feedback</button></div>`;
  if (uCtx.fbOk) {
    const testo = uCtx.fbOk === 'non_verificata' ? `Il tuo feedback è arrivato a ${esc(centro.nome)}. Non verrà pubblicato tra le recensioni perché l'email non è quella registrata per questa caldaia.`
      : uCtx.fbOk === 'confermata' ? 'Recensione confermata e pubblicata.' : 'Conferma la recensione dal link che ti abbiamo inviato via email: poi verrà pubblicata.';
    html = head + `<div class="card flash" role="status"><span class="chip ok">Grazie</span><p style="margin:10px 0 0;line-height:1.5">${testo}</p></div>` + html.slice(head.length); uCtx.fbOk = false;
  }
  html += semaforoHtml(caldaia) + scadenzeHtml(caldaia, centro) + garanziaUtenteHtml(caldaia, centro);
  const piani = centro.piani || [], pa = piani.find(p => p.id === caldaia.piano_attivo), rqp = caldaia.richiesta_piano, pr = rqp && piani.find(p => p.id === rqp.piano_id);
  if (pa) html += `<div class="card"><h2>Il tuo piano di manutenzione</h2><span class="chip ok">${esc(pa.nome)} attivo</span><ul class="plain">${descrPiano(pa).map(x => `<li>${x}</li>`).join('')}</ul></div>`;
  else if (pr) html += `<div class="card"><h2>Piano di manutenzione</h2><span class="chip warn">Richiesta "${esc(pr.nome)}" in attesa di conferma</span>${rqp.gb || rqp.coupon ? '<p class="count-hint">Con Copertura ricambi estesa richiesta</p>' : ''}${prefsHtml(rqp.prefs)}${MAILMSG}</div>`;
  else if (piani.length && centro.piani_pubblicati) html += `<div class="card"><h2>Piani di manutenzione</h2><button class="btn btn-primary btn-block" data-act="quiz" style="margin-bottom:12px">Scopri il piano più adatto alle tue esigenze</button>${piani.map(p => pianoCard(p)).join('')}</div>`;
  return html;
}

function handleAct(act, b) {
  const val = id => (document.getElementById(id) || {}).value || '';
  const chk = n => { const x = document.querySelector(`input[name=${n}]:checked`); return x ? x.value : ''; };
  const A = uCtx.code && ALBERI[uCtx.code];
  const OPS = ['conferma-piano', 'rifiuta-piano', 'rottama-open', 'rottama-conferma', 'prop-open', 'prop-conferma', 'int-open', 'int-save', 'sg-presa', 'sg-semplice', 'sg-relazione', 'gb-attiva'];
  if (OPS.includes(act) && mode === 'tecnico') { const cc = getCaldaia(matricola); if (cc && cc.cliente_confermato === false) { fail('Conferma prima i dati del cliente: finché non sono confermati le altre operazioni sono bloccate.'); return; } }
  if (act === 'info') { const x = document.getElementById('infoBox'); x.style.display = x.style.display === 'none' ? 'block' : 'none'; return; }
  if (act === 'home') { uView = 'home'; uCtx.al = null; uCtx.sc = null; uCtx.mail = null; uCtx.rel = null; }
  else if (act === 'al-risolto') { aggiungiSegnalazione(matricola, { codice: uCtx.al.code, stato: 'risolta autonomamente' }); uCtx.al = null; uView = 'home'; }
  else if (act === 'no-allarme') { uCtx.code = null; uView = 'invia-guasto'; }
  else if (act === 'al-persiste') { uCtx.code = uCtx.al.code; uView = 'invia-guasto'; }
  else if (act === 'avvio') uView = 'avvio-centri';
  else if (act === 'invia-avvio') {
    if (!val('uNome').trim() || !val('uTel').trim()) { fail('Nome e telefono sono obbligatori.'); return; }
    if (!emailValida(val('uMail'))) { fail('Inserisci un indirizzo email valido: ti invieremo la conferma della richiesta.'); return; }
    if (!document.getElementById('cPriv').checked) { fail('Per inviare la richiesta devi acconsentire al trattamento dei dati.'); return; }
    creaRichiestaAvvio({ matricola, centro_id: uCtx.centro, nome: val('uNome').trim(), telefono: val('uTel').trim(), email: val('uMail').trim(), indirizzo: val('uInd').trim(), note: val('uNote').trim(), privacy: true, marketing: document.getElementById('cMkt').checked });
    uView = 'avvio-ok';
  }
  else if (act === 'quiz') uView = 'quiz';
  else if (act === 'quiz-go') { uCtx.q = { man: chk('qMan'), giorno: val('qGiorno'), fascia: val('qFascia'), urg: chk('qUrg'), alt: chk('qUrg') === '48h' ? [...document.querySelectorAll('input[name=qAlt]:checked')].map(x => x.value) : [], dom: chk('qDom') === 'si', ricambi: chk('qRic') === 'si' }; uView = 'quiz-ris'; }
  else if (act === 'piano') { uCtx.pianoSel = b.dataset.id; uView = 'piano-conferma'; }
  else if (act === 'piano-invia') {
    const gbReq = !!(document.getElementById('gbAdd') && document.getElementById('gbAdd').checked);
    richiediPiano(matricola, uCtx.pianoSel, uCtx.q || null, gbReq); uCtx.pianoSel = null; uView = 'home';
  }
  else if (act === 'conferma-piano') {
    const add = document.getElementById('gbAdd');
    let cp = null;
    if (add && add.checked) { const v = verificaCoupon(val('gbCoupon'), getCaldaia(matricola).centro_id); if (!v.ok) { fail(v.msg); return; } cp = v.code; }
    decidiPiano(matricola, true);
    if (cp) attivaGaranziaBaxi(matricola, 'contratto', cp);
    flash = cp ? 'Piano di manutenzione confermato e Copertura ricambi estesa attivata.' : 'Piano di manutenzione confermato.';
  }
  else if (act === 'gb-richiedi') richiediGaranziaBaxi(matricola);
  else if (act === 'gb-attiva') {
    const cc = getCaldaia(matricola), v = verificaCoupon(val('gbCouponT'), cc.centro_id);
    if (!v.ok) { fail(v.msg); return; }
    if (!attivaGaranziaBaxi(matricola, 'contratto', v.code)) { fail('Copertura ricambi estesa non attivabile su questa caldaia.'); return; }
    flash = `Copertura ricambi estesa attivata con il coupon ${v.code}.`;
  }
  else if (act === 'rifiuta-piano') { decidiPiano(matricola, false); flash = 'Richiesta del piano rifiutata.'; }
  else if (act === 'guasto') uView = 'guasto';
  else if (act === 'codice') { uCtx.code = b.dataset.code; uCtx.node = ALBERI[uCtx.code].start; uView = 'albero'; }
  else if (act === 'codice-altro') { uCtx.code = val('codiceAltro').trim().toUpperCase() || 'N/D'; if (ALBERI[uCtx.code]) { uCtx.node = ALBERI[uCtx.code].start; uView = 'albero'; } else uView = 'invia-guasto'; }
  else if (act === 'si' || act === 'no') { const nx = A.n[uCtx.node][act]; if (nx === 'ok') uView = 'risolto'; else if (nx === 'tec') uView = 'invia-guasto'; else if (nx === 'gas') uView = 'gas'; else uCtx.node = nx; }
  else if (act === 'risolto-fine') { aggiungiSegnalazione(matricola, { codice: uCtx.code, stato: 'risolta autonomamente' }); uView = 'home'; }
  else if (act === 'invia-guasto') {
    if (!nomeValido(val('gNome'))) { fail('Inserisci nome e cognome.'); return; }
    if (!emailValida(val('gMail'))) { fail('Inserisci un indirizzo email valido.'); return; }
    if (!uCtx.code && val('gDesc').trim().length < 10) { fail('Descrivi il problema in qualche parola: aiuta il tecnico a prepararsi.'); return; }
    if (!document.getElementById('gPriv').checked) { fail('Per inviare la richiesta devi acconsentire al trattamento dei dati.'); return; }
    uCtx.mail = inviaRichiesta(matricola, { tipo: 'guasto', codice: uCtx.code || null, oggetto: uCtx.code ? `Segnalazione guasto ${uCtx.code} — matricola ${matricola}` : `Richiesta di intervento senza codice errore — matricola ${matricola}`, nome: val('gNome').trim(), email: val('gMail').trim(), testo: val('gDesc').trim(), telefono: val('gTel').trim() });
    uView = 'guasto-ok';
  }
  else if (act === 'feedback') uView = 'feedback';
  else if (act === 'feedback-invia') {
    const p = chk('fbProd'), s = chk('fbServ');
    if (!p || !s) { fail('Dai un voto da 1 a 5 stelle sia al prodotto sia al servizio.'); return; }
    if (!nomeValido(val('fbNome'))) { fail('Inserisci nome e cognome.'); return; }
    if (!emailValida(val('fbMail'))) { fail('Inserisci un indirizzo email valido.'); return; }
    if (!document.getElementById('fbPriv').checked) { fail('Per inviare il feedback devi acconsentire al trattamento dei dati.'); return; }
    const r = inviaFeedback(matricola, { prodotto: +p, servizio: +s, tema: chk('fbTema') || 'altro', commento: val('fbTesto').trim(), nome: val('fbNome').trim(), email: val('fbMail').trim() });
    if (!r.ok) { fail(r.msg); return; }
    uCtx.fbOk = r.stato; uView = 'home';
    if (r.stato === 'da_confermare') popupMsg({ titolo: 'Conferma la tua recensione', testo: `Ti abbiamo inviato una email a ${val('fbMail').trim()}. Apri il messaggio e premi «Conferma recensione»: solo dopo verrà pubblicata tra le recensioni del centro.`, nota: 'Demo: nessuna email viene inviata.',
      azione: { label: 'Simula la conferma dalla email', fn: () => { confermaFeedback(matricola, r.id); uCtx.fbOk = 'confermata'; render(); } } });
  }
  else if (act === 'scrivi-man') { uCtx.sc = { oggetto: `Prenotazione manutenzione — matricola ${matricola}` }; uView = 'scrivi'; }
  else if (act === 'scrivi-invia') {
    if (!nomeValido(val('sNome'))) { fail('Inserisci nome e cognome.'); return; }
    if (!emailValida(val('sMail'))) { fail('Inserisci un indirizzo email valido.'); return; }
    if (!val('sTesto').trim()) { fail('Scrivi la tua richiesta.'); return; }
    if (!document.getElementById('sPriv').checked) { fail('Per inviare la richiesta devi acconsentire al trattamento dei dati.'); return; }
    uCtx.sc.mail = inviaRichiesta(matricola, { tipo: 'richiesta', oggetto: uCtx.sc.oggetto, nome: val('sNome').trim(), email: val('sMail').trim(), testo: val('sTesto').trim() });
  }
  else if (act === 'conferma-cliente') { confermaCliente(matricola); flash = 'Dati cliente confermati.'; }
  else if (act === 'int-open') { uCtx.rel = null; tView = 'intervento'; }
  else if (act === 'int-annulla') { uCtx.rel = null; tView = 'home'; }
  else if (act === 'sg-presa') aggiornaSegnalazione(matricola, +b.dataset.ix, 'in carico');
  else if (act === 'sg-semplice') { aggiornaSegnalazione(matricola, +b.dataset.ix, 'chiusa', 'Chiusura semplice'); flash = 'Segnalazione chiusa.'; }
  else if (act === 'sg-relazione') { uCtx.rel = +b.dataset.ix; tView = 'intervento'; }
  else if (act === 'ric-add') {
    const k = val('ricSel'), q = Math.max(1, parseInt(val('ricQta'), 10) || 1);
    let r;
    if (!k) { fail('Scegli un ricambio dal catalogo oppure "Ricambio non in lista".'); return; }
    if (k === '__altro') { const d = val('ricAltro').trim(); if (!d) { fail('Descrivi il ricambio non in lista.'); return; } r = { codice: '', descrizione: d, qta: q, straordinario: true }; }
    else { const x = RICAMBI_DEMO.find(z => z[0] === k); r = { codice: x[0], descrizione: x[1], comp: x[2], qta: q, straordinario: false }; }
    document.getElementById('ricList').insertAdjacentHTML('beforeend', ricRigaHtml(r, inGaranzia(getCaldaia(matricola))));
    document.getElementById('ricSel').value = ''; document.getElementById('ricAltro').value = ''; document.getElementById('ricQta').value = 1; document.getElementById('ricAltroBox').style.display = 'none';
    return;
  }
  else if (act === 'ric-del') { b.closest('.ric-row').remove(); return; }
  else if (act === 'int-save') {
    const cc = getCaldaia(matricola), gar = inGaranzia(cc), tipo = val('intTipo');
    const ric = [...document.querySelectorAll('#ricList .ric-row')].map(row => {
      const s = k => row.querySelector(`[data-scma=${k}]`).value;
      return { codice: row.dataset.cod, descrizione: row.dataset.desc, qta: +row.dataset.qta, straordinario: row.dataset.str === '1', scma: gar ? { S: s('S'), C: s('C'), M: s('M'), A: s('A') } : null };
    });
    if (tipo === 'Sostituzione ricambi' && !ric.length) { fail('Aggiungi i ricambi utilizzati.'); return; }
    if (gar && (tipo === 'Riparazione' || tipo === 'Sostituzione ricambi') && !ric.length) { fail('Per un intervento in garanzia aggiungi almeno un ricambio con i suoi codici SCMA.'); return; }
    const inc = ric.find(r => r.scma && !(r.scma.S && r.scma.C && r.scma.M && r.scma.A));
    if (inc) { fail(`Completa i quattro codici SCMA del ricambio "${inc.descrizione}".`); return; }
    if (!sigData) { fail('Serve la firma del cliente.'); return; }
    const tec = currentTecnico();
    if (!tec.firma) { fail('Registra prima la tua firma nel profilo: verrà aggiunta a ogni relazione.'); return; }
    const str = ric.filter(r => r.straordinario);
    aggiungiIntervento(matricola, { data: val('intData') || isoOff(0), tipo, tecnico: currentTecnico().nome, ricambi: ric, note: val('intNote').trim(), in_garanzia: gar, richiesta_straordinaria: str.length > 0, firma: sigData, firma_tecnico: tec.firma });
    str.forEach(r => logAudit(cc.centro_id, 'Richiesta ricambio straordinario', `${r.qta} × ${r.descrizione}`, matricola));
    if (uCtx.rel != null) { aggiornaSegnalazione(matricola, uCtx.rel, 'chiusa', 'Relazione di intervento'); uCtx.rel = null; flash = 'Intervento registrato e segnalazione chiusa.'; }
    else flash = 'Intervento registrato nello storico della caldaia.';
    if (gar) popupInvio('Relazione di intervento inviata', cc.utente && cc.utente.email, "la relazione dell'intervento in garanzia");
    if (str.length) flash += ` Inviata richiesta straordinaria per ${str.length === 1 ? '1 ricambio non in lista' : str.length + ' ricambi non in lista'}.`;
    tView = 'home';
  }
  else if (act === 'prop-open') tView = 'proprietario';
  else if (act === 'prop-annulla') tView = 'home';
  else if (act === 'prop-conferma') {
    const g = id => document.getElementById(id);
    if (!val('pNome').trim() || !val('pTel').trim() || !val('pData')) { fail('Nome, telefono e data del passaggio sono obbligatori.'); return; }
    if (!g('pVer').checked) { fail('Verifica il passaggio di proprietà (atto, contratto o dichiarazione firmata) prima di procedere.'); return; }
    if (!g('pPriv').checked) { fail('Serve il consenso del nuovo proprietario al trattamento dei dati.'); return; }
    cambioProprietario(matricola, { nome: val('pNome').trim(), telefono: val('pTel').trim(), email: val('pMail').trim(), posizione: val('pInd').trim(), data: val('pData'), privacy: true, marketing: g('pMkt').checked, manteniContratti: g('pTieni').checked, operatore: currentTecnico().nome });
    flash = 'Cambio proprietario registrato: da ora il riferimento del centro per questa caldaia è il nuovo proprietario. Mail inviata al nuovo proprietario con i riferimenti del centro e al precedente per informarlo (demo).';
    tView = 'home';
  }
  else if (act === 'rottama-open') tView = 'rottama';
  else if (act === 'rottama-annulla') tView = 'home';
  else if (act === 'rottama-conferma') {
    const tipo = chk('rTipo'), mat = val('rMat').trim().toUpperCase(), desc = val('rDesc').trim();
    if (!tipo) { fail('Seleziona cosa è successo dopo la rottamazione.'); return; }
    if (tipo === 'baxi' && !mat) { fail('Indica la matricola della nuova caldaia Baxi.'); return; }
    if (tipo === 'altro' && !desc) { fail('Indica cosa è stato installato.'); return; }
    const ins = installatoriDelCentro(currentTecnico().centro_id).find(x => x.id === val('rInst')) || null;
    rottama(matricola, { tipo, matricola: tipo === 'baxi' ? mat : null, descrizione: tipo === 'altro' ? desc : null, installatore: ins ? { ragione: ins.ragione, referente: ins.referente, piva: ins.piva } : null });
    flash = tipo === 'baxi' ? `Caldaia rottamata. Nuova caldaia Baxi ${esc(mat)} censita: <a href="caldaia.html?id=${encodeURIComponent(mat)}">apri la scheda per la prima accensione</a>.` : 'Caldaia segnata come rottamata.';
    tView = 'home';
  }
  else if (act === 'invia-bozza') {
    if (isOffline()) { fail('Sei ancora offline: la bozza resta salvata sul dispositivo.'); return; }
    const l = getBozze(), bz = l.find(x => x.id === b.dataset.id), ex = bz && getCaldaia(bz.matricola);
    if (!bz) return;
    if (ex && ex.centro_id) { fail('Questa caldaia risulta già attivata: la bozza non può essere inviata.'); return; }
    completaPrimaAccensione(bz.matricola, bz.payload); saveBozze(l.filter(x => x.id !== bz.id));
    popupInvio('Certificato di prima accensione inviato', bz.payload.emailCliente, 'il certificato di prima accensione');
    flash = `Bozza ${esc(bz.matricola)} inviata. Il certificato di prima accensione è stato inviato via mail al cliente e al centro assistenza (demo).`;
  }
  else if (act === 'elimina-bozza') { if (!confirm('Eliminare la bozza? La firma del cliente andrà persa.')) return; saveBozze(getBozze().filter(x => x.id !== b.dataset.id)); }
  render();
}
document.getElementById('content').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) handleAct(b.dataset.act, b); });

// --- area tecnico -------------------------------------------------------
function bozzeHtml(centroId) {
  const l = getBozze().filter(b => b.centro_id === centroId); if (!l.length) return '';
  return `<div class="card"><h2>Bozze offline firmate</h2><p class="count-hint" style="margin-top:0">Firmate dal cliente: non sono modificabili. Inviale quando c'è rete.</p>` + l.map(b => `<div class="plan"><div class="data-row"><strong>${esc(b.matricola)}</strong><span class="chip warn">Da inviare · bloccata</span></div><div class="count-hint" style="margin:0 0 8px">${esc(b.payload.nomeCliente)} · avviamento ${formatData(b.payload.dataAvviamento)} · ${b.payload.foto.length} foto · installatore ${esc(b.payload.installatore.ragione)}${b.payload.garanziaBaxi ? ' · Copertura ricambi estesa' : ''}${b.payload.firma ? ' · firma <img class="sig-thumb" src="' + b.payload.firma + '" alt="firma">' : ''}</div><div style="display:flex;gap:10px"><button class="btn btn-primary" style="flex:1" data-act="invia-bozza" data-id="${b.id}">Invia</button><button class="btn btn-secondary" style="flex:1" data-act="elimina-bozza" data-id="${b.id}">Elimina</button></div></div>`).join('') + `</div>`;
}
function primaAccensioneForm(centro, centroLoggato) {
  const r = richiestaPerMatricola(matricola), rqA = (r && r.centro_id === centroLoggato && r.stato === 'accettata') ? r : {}, c0 = getCaldaia(matricola) || {};
  const ro = centro.tipo === 'CAT' ? '' : ' readonly';
  return `<div class="card wide"><h2>Prima accensione</h2><p class="lede">Questa matricola non risulta ancora in gestione. Compila i dati per prenderla in carico con ${centro.nome}.${rqA.nome ? ' Dati del cliente precompilati dalla sua richiesta.' : ''}</p>
    <h3>Cliente</h3>
    <label for="fNome">Nome cliente</label><input type="text" id="fNome" value="${esc(rqA.nome)}">
    <label for="fPosizione">Indirizzo installazione</label><input type="text" id="fPosizione" value="${esc(rqA.indirizzo)}">
    <label for="fMail">Email cliente *</label><input type="text" id="fMail" value="${esc(rqA.email)}"><div class="count-hint">Qui verrà inviato il certificato di prima accensione.</div>
    <h3>Impianto</h3>
    <label for="fTipo">Modello caldaia</label><input type="text" id="fTipo" placeholder="es. Baxi Luna Classic 24 kW" value="${esc(c0.tipo)}">
    <label for="fCodP">Codice prodotto</label><input type="text" id="fCodP" value="${esc(getParam('cp') || c0.codice_prodotto || rqA.codice_prodotto)}">
    <div class="field-row"><div><label for="fInstall">Data installazione</label><input type="date" id="fInstall"></div><div><label for="fAvvio">Data avviamento</label><input type="date" id="fAvvio"></div></div>
    <h3>Installatore</h3>
    <label for="iSel">Scegli dalla tua lista</label><select id="iSel">${centro.tipo === 'CAT' ? '<option value="">— Nuovo installatore —</option>' : '<option value="">— Scegli l\'installatore —</option>'}${installatoriDelCentro(centroLoggato).map(i => `<option value="${i.id}">${esc(i.referente)} — ${esc(i.ragione)}</option>`).join('')}</select>${centro.tipo === 'CAT' ? '' : '<div class="count-hint">Per questo tipo di centro gli installatori sono quelli collegati da Baxi: non si possono aggiungere.</div>'}
    <label for="iRag">Ragione sociale</label><input type="text" id="iRag"${ro}>
    <div class="field-row"><div><label for="iRef">Referente</label><input type="text" id="iRef"${ro}></div><div><label for="iPiva">Partita IVA</label><input type="text" id="iPiva"${ro}></div></div>
    <div class="field-row"><div><label for="iTel">Telefono</label><input type="text" id="iTel"${ro}></div><div><label for="iMail">Email</label><input type="text" id="iMail"${ro}></div></div>
    <h3>Conformità</h3>
    <div class="svc-grid"><label><input type="checkbox" id="cConf"><span>Dichiaro che l'impianto è stato realizzato in conformità alla normativa vigente (dichiarazione di conformità, D.M. 37/08) *</span></label></div>
    <h3>Foto</h3>
    <input type="file" id="fFoto" accept="image/*" multiple><div class="foto-grid" id="fotoPrev"></div><div class="count-hint">Fino a 6 foto (targhetta, installazione, scarichi…).</div>
    ${rqA.privacy ? '' : `<h3>Consenso del cliente</h3><div class="svc-grid"><label><input type="checkbox" id="cPrivT"><span>Il cliente ha letto l'<a href="#">informativa privacy</a> e acconsente al trattamento dei dati *</span></label><label><input type="checkbox" id="cMktT"><span>Comunicazioni commerciali (facoltativo)</span></label></div>`}
    <h3>Copertura ricambi estesa</h3>
    <div class="svc-grid"><label><input type="checkbox" id="cGB"><span>Attiva la Copertura ricambi estesa: ricambi gratuiti fino a ${GARANZIA_BAXI.mesi / 12} anni dall'avviamento, con la manutenzione annuale</span></label></div><div class="count-hint">Se non la attivi ora, il cliente potrà richiederla con il contratto di manutenzione entro la fine del secondo anno: la attiverà il centro con uno dei suoi coupon.</div>
    <h3>Firma del cliente</h3>
    <canvas class="sig" id="sigPad" width="600" height="180"></canvas><button class="btn btn-secondary" id="sigClear" style="margin-top:8px">Cancella firma</button>
    ${firmaTecnicoHtml()}
    <div class="hint" id="offNote" style="display:none">Sei offline: la prima accensione verrà salvata come bozza firmata sul dispositivo. Dopo la firma non sarà più modificabile e potrai inviarla quando torna la rete.</div>
    <button class="btn btn-primary btn-block" id="submitPrimaAccensione" style="margin-top:16px">Conferma prima accensione</button></div>`;
}
function garanziaTecnicoHtml(c) {
  const gb = c.garanzia_baxi;
  if (gb) return `<div class="card"><h2>Copertura ricambi estesa</h2><div class="data-row"><span class="k">Copertura</span><span class="v">${formatData(gb.inizio)} → ${formatData(gb.fine)}</span></div><div class="data-row"><span class="k">Attivata</span><span class="v">${gb.canale === 'contratto' ? 'Con il contratto · coupon ' + esc(gb.coupon) : 'Alla prima accensione'}</span></div></div>`;
  const id = idoneitaGaranziaBaxi(c);
  if (id.ok && c.piano_attivo) return `<div class="card"><h2>Copertura ricambi estesa</h2>${c.richiesta_gb ? `<div class="alert info" style="margin:0 0 8px"><strong>Il cliente ha richiesto l'attivazione</strong> il ${formatData(c.richiesta_gb.data)}.</div>` : ''}<p class="count-hint" style="margin:0">Non attiva. Attivabile entro il ${formatData(id.entro)} scegliendo uno dei coupon del centro.</p>${couponSelectHtml(c.centro_id, 'gbCouponT')}${couponLiberi(c.centro_id).length ? '<button class="btn btn-primary btn-block" data-act="gb-attiva" style="margin-top:12px">Attiva Copertura ricambi estesa</button>' : ''}</div>`;
  return `<div class="card"><h2>Copertura ricambi estesa</h2><p class="count-hint" style="margin:0">${id.ok ? `Non attiva. Si attiva con un contratto di manutenzione, scegliendo uno dei coupon del centro, entro il ${formatData(id.entro)}.` : esc(id.motivo)}</p></div>`;
}
function couponSelectHtml(cid, id) {
  const l = couponLiberi(cid);
  if (!l.length) return '<div class="alert warn" style="margin:10px 0 0">Nessun coupon disponibile: chiedi al master del centro di richiederne altri a Baxi.</div>';
  return `<label for="${id}">Coupon *</label><select id="${id}"><option value="">— Scegli un coupon —</option>${l.map(x => `<option value="${esc(x.codice)}">${esc(x.codice)}</option>`).join('')}</select><div class="count-hint">${l.length === 1 ? '1 coupon disponibile' : l.length + ' coupon disponibili'}. Il coupon usato viene tolto dall'elenco.</div>`;
}
function renderTecnico(caldaia) {
  const tecnico = currentTecnico(), centroLoggato = tecnico.centro_id, centro = getCentro(centroLoggato);
  let html = `<div class="card"><h1>Caldaia <span class="matricola">${esc(matricola)}</span></h1><p class="lede" style="margin:6px 0 0">Accesso come <strong>${tecnico.nome}</strong> — ${centro.nome}</p><div class="svc-grid" style="margin-top:10px"><label><input type="checkbox" id="simOffline" ${sessionStorage.getItem('caldaia_sim_offline') === '1' ? 'checked' : ''}><span>Simula assenza di rete (demo bozze offline)</span></label></div></div>`;
  if (flash) { html += `<div class="card flash" role="status"><span class="chip ok">Fatto</span><p style="margin:10px 0 0;line-height:1.5">${flash}</p></div>`; flash = ''; }
  html += segnalazioniAperteCard(caldaia, centroLoggato);
  if (vistaMaster(tecnico)) html += `<div class="card"><h2>Area master</h2><a class="btn btn-secondary btn-block" href="configuratore.html">Configuratore, richieste e team →</a></div>`;
  html += bozzeHtml(centroLoggato);
  if (caldaia.stato === 'rottamata') return html + rottamataHtml(caldaia);
  if (!caldaia.centro_id) return html + (getBozze().some(b => b.matricola === matricola) ? `<div class="card"><p class="lede" style="margin:0">Per questa matricola c'è già una prima accensione firmata in bozza: inviala dall'elenco qui sopra.</p></div>` : primaAccensioneForm(centro, centroLoggato));
  if (caldaia.centro_id !== centroLoggato) return html + `<div class="card empty-state">Questa caldaia è già in gestione da un altro centro assistenza.<br>Dati cliente non visibili.</div>`;
  const pa0 = caldaia.prima_accensione, conf = caldaia.cliente_confermato !== false;
  html += semaforoHtml(caldaia) + pianoAlertHtml(caldaia) + `<div class="card"><h2>Dati installazione</h2>
    <div class="data-row"><span class="k">Cliente</span><span class="v">${esc(caldaia.utente.nome)}</span></div>
    <div class="data-row"><span class="k">Indirizzo</span><span class="v">${esc(caldaia.utente.posizione)}</span></div>
    <div class="data-row"><span class="k">Email</span><span class="v">${esc(caldaia.utente.email || '—')}</span></div>
    <div class="data-row"><span class="k">Modello</span><span class="v">${esc(caldaia.tipo)}</span></div>
    <div class="data-row"><span class="k">Codice prodotto</span><span class="v">${esc(caldaia.codice_prodotto || '—')}</span></div>
    <div class="data-row"><span class="k">Installazione</span><span class="v">${formatData(caldaia.data_installazione)}</span></div>
    <div class="data-row"><span class="k">Avviamento</span><span class="v">${formatData(caldaia.data_avviamento)}</span></div>
    ${pa0 && pa0.installatore ? `<div class="data-row"><span class="k">Installatore</span><span class="v">${esc(pa0.installatore.ragione)}</span></div>` : ''}${conf ? '<p style="margin:12px 0 0"><span class="chip ok">Dati cliente confermati</span></p>' : '<div class="alert warn"><strong>Dati cliente da confermare.</strong> Finché non vengono confermati le altre operazioni sono bloccate.<button class="btn btn-primary btn-block" data-act="conferma-cliente" style="margin-top:10px">Conferma dati cliente</button></div>'}</div>`;
  if (!conf) return html;
  html += scadenzeHtml(caldaia) + garanziaTecnicoHtml(caldaia);
  html += `<div class="card"><h2>Interventi</h2><div id="listaInterventi">${caldaia.interventi.length ? caldaia.interventi.map(i => `<div class="intervento"><span>${esc(i.tipo)} — ${esc(i.tecnico)}${i.ricambi && i.ricambi.length ? '<br><small>Ricambi: ' + esc(ricambiTesto(i.ricambi)) + '</small>' : ''}${i.richiesta_straordinaria ? ' <span class="chip warn">Richiesta straordinaria</span>' : ''}${i.note ? '<br><small>Note: ' + esc(i.note) + '</small>' : ''}${i.scma ? '<br><small>SCMA: ' + esc([i.scma.S, i.scma.C, i.scma.M, i.scma.A].join(' · ')) + '</small>' : ''}${i.in_garanzia ? ' <span class="chip ok">In garanzia</span>' : ''}${i.firma && i.firma_tecnico ? ' <span class="chip ok">Firmato da cliente e tecnico</span>' : i.firma ? ' <span class="chip ok">Firmato dal cliente</span>' : i.firma_assente ? ' <span class="chip warn">Senza firma: cliente assente</span>' : ''}</span><span class="data">${formatData(i.data)}</span></div>`).join('') : `<div class="empty-state" style="padding:12px 0">Nessun intervento registrato.</div>`}</div><button class="btn btn-secondary btn-block" data-act="int-open" style="margin-top:14px">+ Registra intervento</button></div>`;
  const piani = centro.piani || [], rq = caldaia.richiesta_piano, pa = piani.find(p => p.id === caldaia.piano_attivo), pr = rq && piani.find(p => p.id === rq.piano_id);
  html += `<div class="card"><h2>Piano di manutenzione</h2>` + (pa ? `<span class="chip ok">${esc(pa.nome)} attivo</span><ul class="plain">${descrPiano(pa).map(x => `<li>${x}</li>`).join('')}</ul>`
    : pr ? `<span class="chip warn">Richiesta "${esc(pr.nome)}" del ${formatData(rq.data)}</span>${prefsHtml(rq.prefs)}${idoneitaGaranziaBaxi(caldaia).ok ? `${rq.gb || rq.coupon ? '<div class="alert info">Il cliente ha chiesto anche la <strong>Copertura ricambi estesa</strong>: scegli il coupon da usare.</div>' : ''}<div class="svc-grid" style="margin-top:12px"><label><input type="checkbox" id="gbAdd"${rq.gb || rq.coupon ? ' checked' : ''}><span>Aggiungi la Copertura ricambi estesa al contratto</span></label></div><div id="gbBox" style="display:${rq.gb || rq.coupon ? 'block' : 'none'}">${couponSelectHtml(caldaia.centro_id, 'gbCoupon')}</div>` : ''}<div style="display:flex;gap:10px;margin-top:12px"><button class="btn btn-primary" style="flex:1" data-act="conferma-piano">Conferma attivazione</button><button class="btn btn-secondary" style="flex:1" data-act="rifiuta-piano">Rifiuta</button></div>`
    : `<p class="lede" style="margin:0">Nessun piano attivo né richieste in attesa.</p>`) + `</div>`;
  const seg = (caldaia.segnalazioni || []).slice().reverse();
  html += `<div class="card"><h2>Segnalazioni guasto</h2>` + (seg.length ? seg.map(g => `<div class="intervento"><span>${esc(g.codice)} — ${esc(g.stato)}${g.descrizione ? '<br><small>' + esc(g.descrizione) + '</small>' : ''}${g.contatto ? '<br><small>Tel. ' + esc(g.contatto) + '</small>' : ''}${g.nome ? '<br><small>' + esc(g.nome) + ' · ' + esc(g.email || '') + '</small>' : ''}${g.diverso ? '<br><small class="mail-warn">Richiedente diverso dal proprietario</small>' : ''}</span><span class="data">${formatData(g.data)}</span></div>`).join('') : `<div class="empty-state" style="padding:12px 0">Nessuna segnalazione.</div>`) + `</div>`;
  if (tView === 'intervento') html += interventoForm(caldaia);
  else if (tView === 'rottama') html += `<div class="card wide"><h2>Rottamazione caldaia</h2><p class="lede">Cosa è stato installato al posto di questa caldaia?</p>
    <div class="svc-grid"><label><input type="radio" name="rTipo" value="baxi"><span>Nuova caldaia Baxi</span></label><label><input type="radio" name="rTipo" value="altro"><span>Altra marca / altro impianto</span></label><label><input type="radio" name="rTipo" value="nessuna"><span>Niente / non so</span></label></div>
    <label for="rMat">Matricola nuova caldaia Baxi</label><input type="text" id="rMat" placeholder="es. CH-2026-0001">
    <label for="rDesc">Marca e modello</label><input type="text" id="rDesc" placeholder="es. Vaillant ecoTEC Plus 24 kW"><div class="count-hint">Esempio: Vaillant ecoTEC Plus 24 kW</div>
    <label for="rInst">Installatore (dalla tua lista)</label><select id="rInst"><option value="">— Nessuno / non so —</option>${installatoriDelCentro(centroLoggato).map(i => `<option value="${i.id}">${esc(i.referente)} — ${esc(i.ragione)}</option>`).join('')}</select>
    <div style="display:flex;gap:10px;margin-top:16px"><button class="btn btn-primary" style="flex:1" data-act="rottama-conferma">Conferma rottamazione</button><button class="btn btn-secondary" style="flex:1" data-act="rottama-annulla">Annulla</button></div></div>`;
  else if (tView === 'proprietario') html += `<div class="card wide"><h2>Cambio proprietario</h2><p class="lede">Solo il centro assistenza può registrare il cambio proprietario: raccogli i dati e i consensi del nuovo proprietario.</p>
    <div class="alert warn"><strong>Cosa succede</strong><ul class="plain"><li>Cambia il riferimento del centro assistenza: da ora contatterai, e sarai contattato da, il nuovo proprietario.</li><li>I contatti del precedente proprietario non vengono più usati e restano solo nello storico interno del centro.</li><li>La pagina della caldaia (QR) non cambia: chiunque la apra vede le stesse informazioni tecniche, senza dati personali.</li><li>Lo storico tecnico (interventi, Copertura ricambi estesa) resta alla caldaia.</li><li>Le richieste aperte sono annullate; le segnalazioni passate restano senza dati di contatto.</li><li>Il piano di manutenzione resta solo se lo confermi qui sotto.</li><li>Il nuovo proprietario riceve una mail con i riferimenti del centro; il precedente viene avvisato (demo).</li></ul></div>
    <h3>Nuovo proprietario</h3><label for="pNome">Nome e cognome *</label><input type="text" id="pNome"><div class="field-row"><div><label for="pTel">Telefono *</label><input type="text" id="pTel"></div><div><label for="pMail">Email</label><input type="text" id="pMail"></div></div>
    <label for="pInd">Indirizzo dell'impianto</label><input type="text" id="pInd" value="${esc(caldaia.utente && caldaia.utente.posizione)}"><label for="pData">Data del passaggio *</label><input type="date" id="pData" value="${isoOff(0)}">
    <div class="svc-grid" style="margin-top:14px"><label><input type="checkbox" id="pVer"><span>Ho verificato il passaggio di proprietà (atto, contratto o dichiarazione firmata) *</span></label><label><input type="checkbox" id="pPriv"><span>Il nuovo proprietario ha letto l'<a href="#">informativa privacy</a> e acconsente al trattamento dei dati *</span></label><label><input type="checkbox" id="pMkt"><span>Comunicazioni commerciali (facoltativo)</span></label><label><input type="checkbox" id="pTieni"><span>Mantieni attivo il piano di manutenzione</span></label></div>
    <div style="display:flex;gap:10px;margin-top:16px"><button class="btn btn-primary" style="flex:1" data-act="prop-conferma">Registra il cambio</button><button class="btn btn-secondary" style="flex:1" data-act="prop-annulla">Annulla</button></div></div>`;
  else html += `<button class="btn btn-secondary btn-block" data-act="prop-open">Cambio proprietario</button><button class="btn btn-secondary btn-block" style="margin-top:10px" data-act="rottama-open">Segnala rottamazione</button>`;
  return html;
}

// --- handler della vista corrente ---------------------------------------
function comprimi(file) {
  return new Promise(res => { const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const k = Math.min(1, 720 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.6)); }; img.src = r.result; }; r.readAsDataURL(file); });
}
function attachHandlers(caldaia) {
  const el = id => document.getElementById(id);
  document.querySelectorAll('.stars input').forEach(i => i.addEventListener('change', () => { const l = el(i.name + 'Lbl'); if (l) l.textContent = (window.tr || (x => x))(VOTI[i.value - 1]) + ' · ' + i.value + '/5'; }));
  if (el('gbAdd')) el('gbAdd').addEventListener('change', () => { if (el('gbBox')) el('gbBox').style.display = el('gbAdd').checked ? 'block' : 'none'; if (el('gbAdd').checked && el('gbCoupon')) el('gbCoupon').focus(); });
  if (el('ricSel')) el('ricSel').addEventListener('change', () => { const a = el('ricSel').value === '__altro'; el('ricAltroBox').style.display = a ? 'block' : 'none'; if (a) el('ricAltro').focus(); });
  if (el('simOffline')) el('simOffline').addEventListener('change', () => { sessionStorage.setItem('caldaia_sim_offline', el('simOffline').checked ? '1' : '0'); aggiornaBtnOffline(); });
  document.querySelectorAll('select[data-alm]').forEach(sel => sel.addEventListener('change', () => { uCtx.al = sel.value ? { tipo: sel.dataset.alm, code: sel.value } : null; render(); }));
  if (el('iSel')) el('iSel').addEventListener('change', () => { const i = installatoriDelCentro(currentTecnico().centro_id).find(x => x.id === el('iSel').value); if (i) { el('iRag').value = i.ragione; el('iRef').value = i.referente; el('iTel').value = i.telefono; el('iMail').value = i.email || ''; el('iPiva').value = i.piva; } });
  if (el('cercaCapBtn')) el('cercaCapBtn').addEventListener('click', () => mostraRisultatiCentri(elencoCentriOrdinatiPerVicinanza(el('capInput').value)));
  if (el('usaPosizioneBtn')) el('usaPosizioneBtn').addEventListener('click', () => {
    if (!navigator.geolocation) { fail('Geolocalizzazione non disponibile su questo dispositivo.'); return; }
    el('usaPosizioneBtn').textContent = 'Localizzazione…';
    navigator.geolocation.getCurrentPosition(pos => mostraRisultatiCentri(elencoCentriPerPosizione(pos.coords.latitude, pos.coords.longitude)), () => { fail('Posizione non disponibile, prova con il CAP.'); el('usaPosizioneBtn').textContent = 'Usa la mia posizione'; });
  });
  const pad = el('sigPad');
  if (pad) {
    fotoTmp = []; sigData = null; sigDirty = false;
    const ctx = pad.getContext && pad.getContext('2d');
    if (ctx) {
      ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.strokeStyle = '#0B2545'; let down = false;
      const pos = e => { const b = pad.getBoundingClientRect(); return [(e.clientX - b.left) * pad.width / b.width, (e.clientY - b.top) * pad.height / b.height]; };
      pad.addEventListener('pointerdown', e => { down = true; if (pad.setPointerCapture) pad.setPointerCapture(e.pointerId); const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); });
      pad.addEventListener('pointermove', e => { if (!down) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); sigDirty = true; });
      const end = () => { if (down) { down = false; sigData = pad.toDataURL('image/png'); } };
      pad.addEventListener('pointerup', end); pad.addEventListener('pointerleave', end);
      el('sigClear').addEventListener('click', () => { ctx.clearRect(0, 0, pad.width, pad.height); sigData = null; sigDirty = false; });
    }
    if (el('fFoto')) el('fFoto').addEventListener('change', async () => {
      for (const f of [...el('fFoto').files]) { if (fotoTmp.length >= 6) { fail('Massimo 6 foto.'); break; } fotoTmp.push(await comprimi(f)); }
      el('fFoto').value = ''; el('fotoPrev').innerHTML = fotoTmp.map(s => `<img src="${s}" alt="foto">`).join('');
    });
    if (el('fFoto')) aggiornaBtnOffline();
  }
  if (el('submitPrimaAccensione')) el('submitPrimaAccensione').addEventListener('click', () => {
    const v = id => (el(id) ? el(id).value.trim() : '');
    const centroLoggato = currentTecnico().centro_id, r = richiestaPerMatricola(matricola);
    const rqA = (r && r.centro_id === centroLoggato && r.stato === 'accettata') ? r : {};
    if (!v('fNome') || !v('fPosizione') || !v('fTipo') || !v('fInstall') || !v('fAvvio')) { fail('Compila i dati del cliente e dell\'impianto.'); return; }
    if (getCentro(currentTecnico().centro_id).tipo !== 'CAT' && !el('iSel').value) { fail('Scegli l\'installatore dalla lista.'); return; }
    if (!v('fCodP')) { fail('Indica il codice prodotto della caldaia.'); return; }
    if (!emailValida(v('fMail'))) { fail('Inserisci un indirizzo email valido del cliente: gli verrà inviato il certificato.'); return; }
    if (!v('iRag') || !v('iRef') || !v('iTel') || !v('iPiva')) { fail('Compila i dati dell\'installatore (ragione sociale, referente, telefono, partita IVA).'); return; }
    if (!el('cConf').checked) { fail('Per procedere serve la dichiarazione di conformità.'); return; }
    if (el('cPrivT') && !el('cPrivT').checked) { fail('Il cliente non ha ancora dato il consenso al trattamento dei dati: va richiesto prima di procedere.'); return; }
    if (!sigData) { fail('Serve la firma del cliente.'); return; }
    if (!currentTecnico().firma) { fail('Registra prima la tua firma nel profilo: verrà aggiunta al certificato.'); return; }
    const gbOn = el('cGB') && el('cGB').checked;
    if (gbOn && !confirm("Confermi l'attivazione della Copertura ricambi estesa per questa caldaia? Il cliente riceverà la conferma insieme al certificato di prima accensione.")) return;
    const p = { nomeCliente: v('fNome'), posizione: v('fPosizione'), tipo: v('fTipo'), dataInstallazione: v('fInstall'), dataAvviamento: v('fAvvio'), centro_id: centroLoggato, codiceProdotto: v('fCodP'), emailCliente: v('fMail'),
      installatore: { ragione: v('iRag'), referente: v('iRef'), email: v('iMail'), telefono: v('iTel'), piva: v('iPiva') }, foto: fotoTmp.slice(), firma: sigData, firmaTecnico: currentTecnico().firma, tecnico: currentTecnico().nome, marketing: el('cMktT') ? el('cMktT').checked : !!rqA.marketing, garanziaBaxi: gbOn };
    if (isOffline()) {
      const l = getBozze(); l.push({ id: 'b' + Date.now(), matricola, centro_id: centroLoggato, creata: new Date().toISOString(), locked: true, payload: p });
      if (!saveBozze(l)) { fail('Spazio esaurito sul dispositivo: riduci il numero di foto.'); return; }
      flash = 'Bozza firmata salvata sul dispositivo. Non è più modificabile: inviala quando torni online.';
    } else { completaPrimaAccensione(matricola, p); flash = gbOn ? 'Prima accensione registrata e Copertura ricambi estesa attivata. Il certificato è stato inviato via mail al cliente e al centro assistenza (demo).' : 'Prima accensione registrata. Il certificato è stato inviato via mail al cliente e al centro assistenza (demo).'; }
    if (!isOffline()) popupInvio('Certificato di prima accensione inviato', p.emailCliente, 'il certificato di prima accensione');
    render();
  });
}
// Firma del tecnico: registrata una volta nel profilo e aggiunta a relazioni e certificati
function firmaTecnicoHtml() {
  const t = currentTecnico();
  return `<h3>Firma del tecnico</h3>` + (t && t.firma
    ? `<div class="sig-saved"><img src="${t.firma}" alt="Firma di ${esc(t.nome)}"><span>${esc(t.nome)}<br><small>Dal tuo profilo · <a href="profilo.html">cambia</a></small></span></div>`
    : `<div class="alert warn">Non hai ancora registrato la tua firma. <a href="profilo.html">Registrala nel profilo</a>: verrà aggiunta automaticamente a relazioni e certificati.</div>`);
}
// Popup di conferma invio del PDF (demo: nessun PDF viene creato né inviato)
function popupMsg(o) {
  const t = window.tr || (x => x), old = document.getElementById('sendDlg'); if (old) old.remove();
  const d = document.createElement('div'); d.id = 'sendDlg'; d.className = 'modal-bg';
  d.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="sendDlgT"><div class="modal-ico" aria-hidden="true">✉</div><h2 id="sendDlgT"></h2><p></p><p class="count-hint"></p>${o.azione ? '<button class="btn btn-secondary btn-block" id="sendDlgAz" style="margin-bottom:10px"></button>' : ''}<button class="btn btn-primary btn-block" id="sendDlgOk">OK</button></div>`;
  d.querySelector('h2').textContent = t(o.titolo); d.querySelector('p').textContent = t(o.testo); d.querySelector('.count-hint').textContent = t(o.nota || '');
  document.body.appendChild(d);
  const close = () => { d.remove(); document.removeEventListener('keydown', k); }, k = e => { if (e.key === 'Escape') close(); };
  d.querySelector('#sendDlgOk').addEventListener('click', close); document.addEventListener('keydown', k);
  if (o.azione) { const a = d.querySelector('#sendDlgAz'); a.textContent = t(o.azione.label); a.addEventListener('click', () => { close(); o.azione.fn(); }); }
  d.querySelector('#sendDlgOk').focus();
}
function popupInvio(titolo, email, cosa) { popupMsg({ titolo, testo: `Il PDF con ${cosa}, i dati della caldaia e le firme di cliente e tecnico è stato inviato a ${email || "l'indirizzo del cliente"}.`, nota: 'Demo: il PDF non viene creato né inviato.' }); }
function recensioniHtml(cid) {
  const m = mediaFeedback(cid);
  if (!m.n) return `<div class="rev"><span class="count-hint" style="margin:0">Nessuna recensione ancora</span></div>`;
  const ultime = m.lista.filter(f => f.commento).slice(0, 2);
  return `<div class="rev"><div class="rev-sum"><span class="fb-stars" aria-hidden="true">${stelleTesto(Math.round(m.servizio))}</span> <strong>${m.servizio.toFixed(1).replace('.', localStorage.getItem('caldaia_lang') === 'en' ? '.' : ',')}</strong> <span class="count-hint" style="margin:0">${m.n === 1 ? '1 recensione' : m.n + ' recensioni'}</span></div>` +
    ultime.map(f => `<blockquote class="rev-q">“<span>${esc(f.commento)}</span>”<br><small>${esc(nomeBreve(f.nome))} · ${formatData(f.data)}</small></blockquote>`).join('') + `</div>`;
}
function mostraRisultatiCentri(centri) {
  const el = document.getElementById('risultatiCentri');
  el.innerHTML = centri.slice(0, 3).map(c => `<div class="card" style="background:var(--panel-raised); margin-bottom:10px"><div class="data-row"><span class="k">${c.nome}</span><span class="v">${c.comune}</span></div>${recensioniHtml(c.id)}<button class="btn btn-primary btn-block" style="margin-top:10px" data-centro="${c.id}">Scegli questo centro</button></div>`).join('');
  el.querySelectorAll('button[data-centro]').forEach(btn => btn.addEventListener('click', () => { uCtx.centro = btn.dataset.centro; uView = 'avvio-form'; render(); }));
}
render();
