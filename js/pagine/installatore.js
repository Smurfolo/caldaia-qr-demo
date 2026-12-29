/* Area installatore: Luna Team, richieste di primo avviamento per conto del cliente, centri e installazioni. */
conAccesso(currentInstaller, io => {
  const out = $('out'), centri = io.centri.map(getCentro);
  /** Chi lavora per un appalto o un Centro Servizi può scrivere solo ai centri a cui è collegato. */
  const limitato = ['appalto', 'centro-servizi'].includes(io.tipo);
  const card = (titolo, corpo) => `<div class="card"><h2>${titolo}</h2>${corpo}</div>`;
  const vociCentri = l => opzioni(l.map(c => [c.id, `${c.nome} — ${c.comune}`]));

  function lunaTeamHtml(punti) {
    const livello = LIVELLI.filter(([, soglia]) => punti.totale >= soglia).length - 1, [nome, da] = LIVELLI[livello], prossimo = LIVELLI[livello + 1];
    const progresso = prossimo ? Math.round((punti.totale - da) / (prossimo[1] - da) * 100) : 100;
    return card('Luna Team', `<p class="count-hint m-0">I tuoi punti</p><div class="points">${punti.totale} punti</div>${chip('ok', 'Livello ' + nome)}
      <div class="bar mt-12 mb-6"><i style="width:${progresso}%"></i></div><div class="count-hint m-0 mb-4">${prossimo ? `Mancano ${prossimo[1] - punti.totale} punti al livello ${prossimo[0]}` : 'Livello massimo raggiunto'}</div><div class="count-hint m-0">${punti.anno} punti quest'anno</div>
      <h3>Ultimi movimenti</h3>${punti.movimenti.slice(0, 4).map(m => voce(esc(m.testo), `<span class="data">${formatData(m.data)} · +${m.punti} punti</span>`)).join('') || '<p class="count-hint m-0">—</p>'}
      <p class="count-hint">Punti dimostrativi: i dati reali arriveranno dal programma fedeltà.</p><a class="btn btn-primary btn-block" href="https://www.lunateam.it" target="_blank" rel="noopener">Vai a Luna Team</a>`);
  }
  function richiestaHtml() {
    return card('Nuova richiesta di primo avviamento', `<p class="lede">Invia una richiesta per conto del cliente finale a uno dei tuoi centri assistenza collegati.</p>
      <label for="rqCentro">Centro assistenza</label><select id="rqCentro"><option value="">— Scegli il centro —</option><optgroup label="I tuoi centri">${vociCentri(centri)}</optgroup></select>
      ${limitato ? '<div class="count-hint">Come installatore collegato a un appalto o a un Centro Servizi puoi inviare richieste solo ai centri a cui sei collegato.</div>' : `<label for="rqCap">Cerca altri centri per CAP</label>${affiancati('<input type="text" id="rqCap" maxlength="5" inputmode="numeric">', secondario('cerca', 'Cerca'))}`}
      ${campo('rqMat', 'Matricola caldaia', { esempio: 'es. CH-2023-0044' })}${campo('rqCp', 'Codice prodotto', { esempio: 'es. PRD-71001' })}
      <h3>Dati del cliente</h3>${campo('rqNome', 'Nome e cognome *')}${affiancati(campoTel('rqTel', 'Telefono *'), campoEmail('rqMail', 'Email *'))}${campo('rqInd', "Indirizzo dell'impianto")}${campo('rqNote', 'Note')}
      ${gruppo([spuntaPrivacy('rqPriv', 'Il cliente', 'dati'), spunta('rqMkt', 'Comunicazioni commerciali (facoltativo)')], 'mt-14')}
      <p class="count-hint">Il cliente riceverà una email di conferma all'indirizzo inserito.</p>${pulsante('invia', 'Invia richiesta')}<div class="count-hint" id="rqMsg" role="status"></div>`);
  }
  const centroHtml = c => `<div class="plan"><strong>${esc(c.nome)}</strong><div class="count-hint mt-2 mb-8">${esc(c.comune)}</div>${azioni([`<a class="btn btn-primary" href="${urlTel(c.telefono)}">Chiama</a>`, `<a class="btn btn-secondary" href="mailto:${esc(c.email)}">Scrivi</a>`])}</div>`;
  function disegna() {
    const mie = Object.values(getDb().caldaie).filter(c => c.prima_accensione?.installatore.piva === io.piva).sort((a, b) => b.data_avviamento.localeCompare(a.data_avviamento));
    out.innerHTML =
      `<div class="card"><h1>${esc(io.referente)}</h1><p class="lede m-0">${esc(io.ragione)}</p><p class="m-0 mt-10">${chip('ok', TIPI_INSTALLATORE[io.tipo || 'libero'])}</p><p class="count-hint">I dati dell'installatore vengono presi in automatico quando un centro assistenza fa la prima accensione di una caldaia da lui installata.</p></div>` +
      lunaTeamHtml(io.punti || { totale: 0, anno: 0, movimenti: [] }) + richiestaHtml() +
      card('Centri che puoi contattare', `${centri.map(centroHtml).join('') || '<p class="lede">Nessun centro.</p>'}<p class="count-hint">Puoi contattare solo i centri che hanno fatto la prima accensione di tue installazioni.</p>`) +
      card('Le tue installazioni', mie.map(c => voceConData(`<strong>${esc(c.tipo)}</strong> <span class="matricola">${esc(c.matricola)}</span><br><small>Accesa da ${esc(getCentro(c.centro_id).nome)}</small>`, c.data_avviamento)).join('') || vuoto('Nessuna caldaia collegata a te per ora.'));
  }

  function cerca() {
    const trovati = centriPerCap(valore('rqCap')).filter(c => c.tipo === 'CAT' && !io.centri.includes(c.id)).slice(0, 5);
    $('rqCentro').querySelector('[data-ricerca]')?.remove();
    $('rqCentro').insertAdjacentHTML('beforeend', `<optgroup label="Risultati della ricerca" data-ricerca>${trovati.length ? vociCentri(trovati) : opzioni([['', 'Nessun centro trovato.']])}</optgroup>`);
  }
  function invia() {
    const matricola = normMatricola(valore('rqMat')), codice = normMatricola(valore('rqCp')), centroId = valore('rqCentro');
    richiedi(centroId, 'Scegli un centro assistenza.');
    richiedi(matricola && valore('rqNome') && valore('rqTel'), 'Compila matricola, nome e cognome e telefono del cliente.');
    richiedi(emailValida(valore('rqMail')), 'Inserisci un indirizzo email valido.');
    richiedi(spuntato('rqPriv'), 'Serve il consenso del cliente al trattamento dei dati.');
    const c = getCaldaia(matricola), aperta = richiestaPerMatricola(matricola);
    richiedi(c, 'La matricola non è stata riconosciuta.');
    richiedi(!c.centro_id && c.stato !== 'rottamata', 'Questa caldaia risulta già collegata a un centro o rottamata.');
    richiedi(!codice || !c.codice_prodotto || normMatricola(c.codice_prodotto) === codice, 'Il codice prodotto non corrisponde alla matricola.');
    richiedi(!['in attesa', 'accettata'].includes(aperta?.stato), 'Esiste già una richiesta per questa matricola.');
    creaRichiestaAvvio({
      matricola, centro_id: centroId, nome: valore('rqNome'), telefono: valore('rqTel'), email: valore('rqMail'), indirizzo: valore('rqInd'), note: valore('rqNote'),
      codice_prodotto: codice, privacy: true, marketing: spuntato('rqMkt'), da_installatore: { id: io.id, ragione: io.ragione, referente: io.referente }
    });
    disegna();
    messaggio(`Richiesta inviata a ${getCentro(centroId).nome}. Il cliente riceverà una email di conferma all'indirizzo inserito (demo).`, 'riuscito');
  }
  function messaggio(testo, cls) { $('rqMsg').className = 'count-hint ' + cls; $('rqMsg').textContent = testo; }

  out.addEventListener('click', e => {
    const act = e.target.dataset.act;
    if (act === 'cerca') cerca();
    if (act === 'invia') conErrori(invia, m => messaggio(m, 'errore'));
  });
  disegna();
});
