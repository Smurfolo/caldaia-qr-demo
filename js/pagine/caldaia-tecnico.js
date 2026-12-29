/* Scheda caldaia vista da tecnici e master del centro.
   Stato usato (s): staff, vista, messaggio (HTML), relazione (indice della segnalazione da chiudere), ricambi, foto, firma. */

const SchedaTecnico = (() => {
  const MAX_FOTO = 6, FUORI_LISTA = '__altro';
  /** Azioni permesse anche quando i dati del cliente non sono ancora confermati. */
  const SENZA_CONFERMA = ['conferma-cliente', 'invia-bozza', 'elimina-bozza', 'prima-accensione'];
  const CERTIFICATO = 'Il certificato è stato inviato via mail al cliente e al centro assistenza (demo).';
  const card = (titolo, corpo, cls = '') => `<div class="card ${cls}"><h2>${titolo}</h2>${corpo}</div>`;
  const vociInstallatori = centroId => installatoriDelCentro(centroId).map(i => [i.id, `${i.referente} — ${i.ragione}`]);
  const spuntaMarketing = id => spunta(id, 'Comunicazioni commerciali (facoltativo)');
  /** Richiesta di avviamento accettata da questo centro: i suoi dati precompilano la prima accensione. */
  function richiestaAccettata(s) {
    const r = richiestaPerMatricola(s.matricola);
    return r && r.centro_id === s.staff.centro_id && r.stato === 'accettata' ? r : {};
  }

  function firmaTecnicoHtml() {
    const t = currentStaff();
    return '<h3>Firma del tecnico</h3>' + (t.firma
      ? `<div class="sig-saved"><img src="${esc(t.firma)}" alt="Firma del tecnico"><span>${esc(t.nome)}<br><small>Dal tuo profilo · <a href="profilo.html">cambia</a></small></span></div>`
      : '<div class="alert warn m-0">Non hai ancora registrato la tua firma. <a href="profilo.html">Registrala nel profilo</a>: verrà aggiunta automaticamente a relazioni e certificati.</div>');
  }
  function popupPdf(titolo, cosa, email) {
    popup({ titolo, testo: `Il PDF con ${cosa}, i dati della caldaia e le firme di cliente e tecnico è stato inviato a ${email || "l'indirizzo del cliente"}.`, nota: 'Demo: il PDF non viene creato né inviato.' });
  }
  const popupCertificato = email => popupPdf('Certificato di prima accensione inviato', 'il certificato di prima accensione', email);

  // --- riquadri ------------------------------------------------------------
  function segnalazioniAperteHtml(c) {
    const aperte = segnalazioniAperte(c);
    if (!aperte.length) return '';
    const coperta = inGaranzia(c);
    return card('Segnalazione guasto aperta', aperte.map(({ g, ix }) => {
      const attr = `data-ix="${ix}"`;
      return `<div class="plan"><div class="data-row"><strong>${esc(g.codice || 'Senza codice')}</strong>${chip('warn', esc(g.stato))}</div><div class="count-hint m-0 mb-8">${dettagliSegnalazione(g)}</div>` +
        (g.stato === STATI_SEGNALAZIONE.inviata ? secondario('sg-presa', 'Prendi in carico', { cls: 'btn-block mb-8', attr }) : '') +
        (coperta ? `<div class="alert info m-0 mb-8">Caldaia in garanzia: per chiudere serve la relazione di intervento (ricambi e codici SCMA).</div>${pulsante('sg-relazione', 'Chiudi con relazione di intervento', { attr })}`
          : `<div class="alert warn m-0 mb-8">Caldaia non coperta da garanzia: chiusura semplice.</div>${pulsante('sg-semplice', 'Chiusura semplice', { attr })}`) + '</div>';
    }).join(''), 'sg-open');
  }
  function bozzeHtml(centroId) {
    const bozze = bozzeDelCentro(centroId);
    if (!bozze.length) return '';
    return card('Bozze offline firmate', `<p class="count-hint m-0 mb-12">Firmate dal cliente: non sono modificabili. Inviale quando c'è rete.</p>` + bozze.map(({ id, matricola, payload: p }) => {
      const attr = `data-id="${id}"`;
      return `<div class="plan"><div class="data-row"><strong>${esc(matricola)}</strong>${chip('warn', 'Da inviare · bloccata')}</div><div class="count-hint m-0 mb-8">${esc(p.nomeCliente)} · avviamento ${formatData(p.dataAvviamento)} · ${p.foto.length} foto · installatore ${esc(p.installatore.ragione)}${p.garanziaBaxi ? ' · Copertura ricambi estesa' : ''} · firma <img class="sig-thumb" src="${esc(p.firma)}" alt="firma"></div>${azioni([pulsante('invia-bozza', 'Invia', { cls: '', attr }), secondario('elimina-bozza', 'Elimina', { cls: '', attr })])}</div>`;
    }).join(''));
  }
  function avvisoPiano(c) {
    if (c.piano_attivo) return '';
    return c.richiesta_piano ? '<div class="alert info"><strong>Piano di manutenzione richiesto dal cliente:</strong> in attesa di conferma.</div>' : '<div class="alert warn"><strong>Nessun piano di manutenzione attivo</strong> su questa matricola.</div>';
  }
  function installazioneHtml(c) {
    const installatore = c.prima_accensione?.installatore;
    return card('Dati installazione', riga('Cliente', esc(c.utente.nome)) + riga('Indirizzo', esc(c.utente.posizione)) + riga('Email', esc(c.utente.email || '—')) +
      riga('Modello', esc(c.tipo)) + riga('Codice prodotto', esc(c.codice_prodotto || '—')) + riga('Installazione', formatData(c.data_installazione)) + riga('Avviamento', formatData(c.data_avviamento)) +
      (installatore ? riga('Installatore', esc(installatore.ragione)) : '') +
      (c.cliente_confermato ? `<p class="m-0 mt-12">${chip('ok', 'Dati cliente confermati')}</p>`
        : `<div class="alert warn"><strong>Dati cliente da confermare.</strong> Finché non vengono confermati le altre operazioni sono bloccate.${pulsante('conferma-cliente', 'Conferma dati cliente', { cls: 'btn-block mt-10' })}</div>`));
  }
  function garanziaHtml(c) {
    const baxi = c.garanzia_baxi, id = idoneitaGaranziaBaxi(c), titolo = 'Copertura ricambi estesa';
    if (baxi) return card(titolo, riga('Copertura', `${formatData(baxi.inizio)} → ${formatData(baxi.fine)}`) + riga('Attivata', baxi.canale === 'contratto' ? 'Con il contratto · coupon ' + esc(baxi.coupon) : 'Alla prima accensione'));
    if (!id.ok) return card(titolo, `<p class="count-hint m-0">${id.motivo}</p>`);
    if (!c.piano_attivo) return card(titolo, `<p class="count-hint m-0">Non attiva. Si attiva con un contratto di manutenzione, scegliendo uno dei coupon del centro, entro il ${formatData(id.entro)}.</p>`);
    return card(titolo, (c.richiesta_gb ? `<div class="alert info m-0 mb-8"><strong>Il cliente ha richiesto l'attivazione</strong> il ${formatData(c.richiesta_gb.data)}.</div>` : '') +
      `<p class="count-hint m-0">Non attiva. Attivabile entro il ${formatData(id.entro)} scegliendo uno dei coupon del centro.</p>${menuCoupon(c.centro_id, 'gbCouponT')}` +
      (couponLiberi(c.centro_id).length ? pulsante('gb-attiva', 'Attiva Copertura ricambi estesa', { cls: 'btn-block mt-12' }) : ''));
  }
  function interventiHtml(c) {
    const voceIntervento = i => voceConData(`${esc(i.tipo)} — ${esc(i.tecnico)}` +
      (i.ricambi?.length ? `<br><small>Ricambi: ${esc(ricambiTesto(i.ricambi))}</small>` : '') + (i.richiesta_straordinaria ? ' ' + chip('warn', 'Richiesta straordinaria') : '') +
      (i.note ? `<br><small>Note: ${esc(i.note)}</small>` : '') + (i.in_garanzia ? ' ' + chip('ok', 'In garanzia') : '') +
      (i.firma ? ' ' + chip('ok', i.firma_tecnico ? 'Firmato da cliente e tecnico' : 'Firmato dal cliente') : ''), i.data);
    return card('Interventi', `<div>${c.interventi.map(voceIntervento).join('') || vuoto('Nessun intervento registrato.')}</div>${secondario('int-open', '+ Registra intervento', { cls: 'btn-block mt-14' })}`);
  }
  function pianoHtml(c, centro) {
    const rq = c.richiesta_piano, contratto = c.piano_attivo, titolo = 'Piano di manutenzione';
    if (contratto) {
      const p = contratto.piano, cambiato = centro.piani_pubblicati && !centro.piani.some(x => x.id === p.id && stessoPiano(x, p));
      return card(titolo, `<p class="m-0 mb-8">${chip('ok', `${esc(p.nome)} attivo`)}</p>` + riga('Prezzo', prezzoPiano(p)) + (contratto.dal ? riga('In vigore dal', formatData(contratto.dal)) : '') + elenco([...descrPiano(p), ...p.servizi]) +
        (cambiato ? '<div class="alert info">Il centro ha modificato o ritirato questo piano. Il cliente mantiene le condizioni originali finché non firma un nuovo contratto.</div>' : '') +
        (pianiAlternativi(p, centro).length ? secondario('piano-cambia', 'Aggiorna il piano', { cls: 'btn-block mt-12' }) : ''));
    }
    if (!rq) return card(titolo, '<p class="lede m-0">Nessun piano attivo né richieste in attesa.</p>');
    const garanzia = !idoneitaGaranziaBaxi(c).ok ? '' :
      (rq.gb ? '<div class="alert info">Il cliente ha chiesto anche la <strong>Copertura ricambi estesa</strong>: scegli il coupon da usare.</div>' : '') +
      gruppo([spunta('gbAdd', 'Aggiungi la Copertura ricambi estesa al contratto', { attiva: rq.gb, attr: 'data-cambia="garanzia"' })], 'mt-12') + `<div id="gbBox"${rq.gb ? '' : ' hidden'}>${menuCoupon(c.centro_id, 'gbCoupon')}</div>`;
    return card(titolo, chip('warn', `Richiesta "${esc(rq.piano.nome)}" del ${formatData(rq.data)}`) + preferenzeHtml(rq.prefs) + garanzia +
      azioni([pulsante('conferma-piano', 'Conferma attivazione', { cls: '' }), secondario('rifiuta-piano', 'Rifiuta', { cls: '' })], 'mt-12'));
  }
  function segnalazioniHtml(c) {
    const voceSegnalazione = g => voceConData(`${esc(g.codice || 'Senza codice')} — ${esc(g.stato)}` + (g.descrizione ? `<br><small>${esc(g.descrizione)}</small>` : '') + (g.contatto ? `<br><small>Tel. ${esc(g.contatto)}</small>` : '') +
      (g.nome ? `<br><small>${esc(g.nome)} · ${esc(g.email)}</small>` : '') + (g.diverso ? '<br><small class="mail-warn">Richiedente diverso dal proprietario</small>' : ''), g.data);
    return card('Segnalazioni guasto', [...c.segnalazioni].reverse().map(voceSegnalazione).join('') || vuoto('Nessuna segnalazione.'));
  }

  // --- moduli ----------------------------------------------------------------
  function primaAccensioneHtml(c, s, centro) {
    const r = richiestaAccettata(s), cat = centro.tipo === 'CAT', attr = cat ? '' : 'readonly';
    return card('Prima accensione', `<p class="lede">Questa matricola non risulta ancora in gestione. Compila i dati per prenderla in carico con ${esc(centro.nome)}.${r.nome ? ' Dati del cliente precompilati dalla sua richiesta.' : ''}</p>
      <h3>Cliente</h3>${campo('fNome', 'Nome cliente', { valore: r.nome })}${campo('fPosizione', 'Indirizzo installazione', { valore: r.indirizzo })}${campoEmail('fMail', 'Email cliente *', { valore: r.email, nota: 'Qui verrà inviato il certificato di prima accensione.' })}
      <h3>Impianto</h3>${campo('fTipo', 'Modello caldaia', { esempio: 'es. Baxi Luna Classic 24 kW', valore: c.tipo })}${campo('fCodP', 'Codice prodotto', { valore: parametro('cp') || c.codice_prodotto || r.codice_prodotto })}
      ${affiancati(campo('fInstall', 'Data installazione', { tipo: 'date' }), campo('fAvvio', 'Data avviamento', { tipo: 'date' }))}
      <h3>Installatore</h3>${menu('iSel', 'Scegli dalla tua lista', [['', cat ? '— Nuovo installatore —' : "— Scegli l'installatore —"], ...vociInstallatori(centro.id)], { attr: 'data-cambia="installatore"' })}
      ${cat ? '' : '<div class="count-hint">Per questo tipo di centro gli installatori sono quelli collegati da Baxi: non si possono aggiungere.</div>'}
      ${campo('iRag', 'Ragione sociale', { attr })}${affiancati(campo('iRef', 'Referente', { attr }), campo('iPiva', 'Partita IVA', { attr }))}${affiancati(campoTel('iTel', 'Telefono', { attr }), campoEmail('iMail', 'Email', { attr }))}
      <h3>Conformità</h3>${gruppo([spunta('cConf', "Dichiaro che l'impianto è stato realizzato in conformità alla normativa vigente (dichiarazione di conformità, D.M. 37/08) *")])}
      <h3>Foto</h3><input type="file" id="fFoto" accept="image/*" multiple aria-label="Foto" data-cambia="foto"><div class="foto-grid" id="fotoPrev"></div><div class="count-hint">Fino a 6 foto (targhetta, installazione, scarichi…).</div>
      ${r.privacy ? '' : `<h3>Consenso del cliente</h3>${gruppo([spuntaPrivacy('cPrivT', 'Il cliente', 'dati'), spuntaMarketing('cMktT')])}`}
      <h3>Copertura ricambi estesa</h3>${gruppo([spunta('cGB', `Attiva la Copertura ricambi estesa: ricambi gratuiti fino a ${GARANZIA_BAXI_ANNI} anni dall'avviamento, con la manutenzione annuale`)])}<div class="count-hint">Se non la attivi ora, il cliente potrà richiederla con il contratto di manutenzione entro la fine del secondo anno: la attiverà il centro con uno dei suoi coupon.</div>
      <h3>Firma del cliente</h3>${firmaHtml()}${firmaTecnicoHtml()}
      <div class="hint" id="offNote" hidden>Sei offline: la prima accensione verrà salvata come bozza firmata sul dispositivo. Dopo la firma non sarà più modificabile e potrai inviarla quando torna la rete.</div>
      ${pulsante('prima-accensione', 'Conferma prima accensione', { cls: 'btn-block mt-16', attr: 'id="submitPrimaAccensione"' })}`, 'wide');
  }
  function interventoHtml(c, s) {
    const g = s.relazione !== null ? c.segnalazioni[s.relazione] : null;
    return card(g ? 'Relazione di intervento' : 'Registra intervento', (g ? `<div class="alert warn m-0 mb-12">Chiusura della segnalazione ${esc(g.codice || 'senza codice')} (${formatData(g.data)})</div>` : '') +
      `<div class="alert info m-0 mb-4">${riga('Modello', esc(c.tipo))}${riga('Matricola', esc(c.matricola))}${riga('Codice prodotto', esc(c.codice_prodotto || '—'))}${riga('Cliente', esc(c.utente.nome))}</div>
      ${menu('intTipo', 'Tipo di intervento', TIPI_INTERVENTO.map(t => [t, t]), { selezionata: g ? 'Riparazione' : MANUTENZIONE })}
      <div class="count-hint">Registra tutte le manutenzioni: se la manutenzione obbligatoria del primo anno non viene fatta, decade anche la garanzia convenzionale.</div>
      ${campo('intData', 'Data intervento', { tipo: 'date', valore: oggi() })}
      <h3>Ricambi utilizzati</h3><div class="count-hint m-0">Aggiungi i ricambi uno alla volta dal catalogo (dimostrativo).${inGaranzia(c) ? ' Intervento in garanzia: ogni ricambio ha i suoi codici SCMA.' : ''}</div><div id="ricList"></div>
      ${menu('ricSel', 'Ricambio', [['', '— Scegli dal catalogo —'], ...RICAMBI.map(([k, t]) => [k, `${k} — ${t}`]), [FUORI_LISTA, 'Ricambio non in lista (richiesta straordinaria)']], { attr: 'data-cambia="ricambio"' })}
      <div id="ricAltroBox" hidden>${campo('ricAltro', 'Descrizione del ricambio non in lista *', { esempio: 'es. Raccordo mandata 3/4"', nota: 'Verrà inviato come richiesta straordinaria.' })}</div>
      ${campo('ricQta', 'Quantità', { tipo: 'number', valore: 1, attr: 'min="1" class="corto"' })}${secondario('ric-add', '+ Aggiungi ricambio', { cls: 'btn-block mt-10' })}
      ${areaTesto('intNote', 'Note', 'rows="3"')}
      <h3>Firma del cliente</h3><div class="count-hint m-0">Il cliente firma per presa visione dell'intervento e dei ricambi utilizzati.</div>${firmaHtml()}
      ${firmaTecnicoHtml()}
      ${azioni([pulsante('int-save', 'Salva intervento', { cls: '' }), secondario('annulla', 'Annulla', { cls: '' })], 'mt-16')}`, 'wide');
  }
  function rigaRicambioHtml(r, ix, componente, coperta) {
    const scma = (k, def) => `<label>${SCMA_ETICHETTE[k]}</label><select data-scma="${k}" aria-label="${SCMA_ETICHETTE[k]}">${opzioni([['', '— Scegli —'], ...SCMA[k].map(([v, t]) => [v, `${v} — ${t}`])], def)}</select>`;
    return `<div class="plan" data-ricambio="${ix}"><div class="data-row"><strong>${r.qta} × ${r.codice ? r.codice + ' — ' : ''}${esc(r.descrizione)}</strong>${secondario('ric-del', 'Rimuovi', { cls: 'btn-piccolo' })}</div>${r.straordinario ? chip('warn', 'Richiesta straordinaria') : ''}` +
      (coperta ? `<div class="count-hint mt-8">Codici SCMA del ricambio</div>${scma('S')}${scma('C', componente)}${scma('M')}${scma('A', r.straordinario ? '' : SCMA_SOSTITUITO)}` : '') + '</div>';
  }
  const rottamaHtml = (c, s) => card('Rottamazione caldaia', `<p class="lede">Cosa è stato installato al posto di questa caldaia?</p>
    ${scelte('rTipo', [['baxi', 'Nuova caldaia Baxi'], ['altro', 'Altra marca / altro impianto'], ['nessuna', 'Niente / non so']], { nessuna: true })}
    ${campo('rMat', 'Matricola nuova caldaia Baxi', { esempio: 'es. CH-2026-0001' })}${campo('rDesc', 'Marca e modello', { esempio: 'es. Vaillant ecoTEC Plus 24 kW', nota: 'Esempio: Vaillant ecoTEC Plus 24 kW' })}
    ${menu('rInst', 'Installatore (dalla tua lista)', [['', '— Nessuno / non so —'], ...vociInstallatori(s.staff.centro_id)])}
    ${azioni([pulsante('rottama-conferma', 'Conferma rottamazione', { cls: '' }), secondario('annulla', 'Annulla', { cls: '' })], 'mt-16')}`, 'wide');
  const proprietarioHtml = c => card('Cambio proprietario', `<p class="lede">Solo il centro assistenza può registrare il cambio proprietario: raccogli i dati e i consensi del nuovo proprietario.</p>
    <div class="alert warn"><strong>Cosa succede</strong>${elenco([
      'Cambia il riferimento del centro assistenza: da ora contatterai, e sarai contattato da, il nuovo proprietario.',
      'I contatti del precedente proprietario non vengono più usati e restano solo nello storico interno del centro.',
      'La pagina della caldaia (QR) non cambia: chiunque la apra vede le stesse informazioni tecniche, senza dati personali.',
      'Lo storico tecnico (interventi, Copertura ricambi estesa) resta alla caldaia.',
      'Le richieste aperte sono annullate; le segnalazioni passate restano senza dati di contatto.',
      'Il piano di manutenzione resta solo se lo confermi qui sotto.',
      'Il nuovo proprietario riceve una mail con i riferimenti del centro; il precedente viene avvisato (demo).'])}</div>
    <h3>Nuovo proprietario</h3>${campo('pNome', 'Nome e cognome *')}${affiancati(campoTel('pTel', 'Telefono *'), campoEmail('pMail', 'Email'))}
    ${campo('pInd', "Indirizzo dell'impianto", { valore: c.utente.posizione })}${campo('pData', 'Data del passaggio *', { tipo: 'date', valore: oggi() })}
    ${gruppo([spunta('pVer', 'Ho verificato il passaggio di proprietà (atto, contratto o dichiarazione firmata) *'), spuntaPrivacy('pPriv', 'Il nuovo proprietario', 'dati'), spuntaMarketing('pMkt'), spunta('pTieni', 'Mantieni attivo il piano di manutenzione')], 'mt-14')}
    ${azioni([pulsante('prop-conferma', 'Registra il cambio', { cls: '' }), secondario('annulla', 'Annulla', { cls: '' })], 'mt-16')}`, 'wide');
  const aggiornaPianoHtml = (c, s, centro) => card('Aggiorna il piano di manutenzione', `<p class="lede">Le condizioni attuali restano valide finché non confermi che il cliente ha firmato il nuovo contratto.</p>
    <label>Nuovo piano</label>${scelte('nuovoPiano', pianiAlternativi(c.piano_attivo.piano, centro).map(p => [p.id, `<strong>${esc(p.nome)}</strong><br>${[prezzoPiano(p), ...descrPiano(p), ...p.servizi].map(t => `<small>${t}</small>`).join('<br>')}`]), { nessuna: true })}
    ${gruppo([spunta('pianoFirmato', 'Confermo che il cliente ha firmato il nuovo contratto *')], 'mt-14')}
    ${azioni([pulsante('piano-aggiorna', 'Aggiorna il piano', { cls: '' }), secondario('annulla', 'Annulla', { cls: '' })], 'mt-16')}`, 'wide');
  const VISTE = {
    home: () => secondario('prop-open', 'Cambio proprietario') + secondario('rottama-open', 'Segnala rottamazione', { cls: 'btn-block mt-10' }),
    intervento: interventoHtml, rottama: rottamaHtml, proprietario: proprietarioHtml, piano: aggiornaPianoHtml
  };

  // --- azioni ------------------------------------------------------------------
  function leggiPrimaAccensione(s) {
    const cat = getCentro(s.staff.centro_id).tipo === 'CAT', r = richiestaAccettata(s);
    richiedi(['fNome', 'fPosizione', 'fTipo', 'fInstall', 'fAvvio'].every(valore), "Compila i dati del cliente e dell'impianto.");
    richiedi(cat || valore('iSel'), "Scegli l'installatore dalla lista.");
    richiedi(valore('fCodP'), 'Indica il codice prodotto della caldaia.');
    richiedi(emailValida(valore('fMail')), 'Inserisci un indirizzo email valido del cliente: gli verrà inviato il certificato.');
    richiedi(['iRag', 'iRef', 'iTel', 'iPiva'].every(valore), "Compila i dati dell'installatore (ragione sociale, referente, telefono, partita IVA).");
    richiedi(spuntato('cConf'), 'Per procedere serve la dichiarazione di conformità.');
    richiedi(r.privacy || spuntato('cPrivT'), 'Il cliente non ha ancora dato il consenso al trattamento dei dati: va richiesto prima di procedere.');
    const firma = s.firma();
    richiedi(firma, 'Serve la firma del cliente.');
    const tecnico = currentStaff();
    richiedi(tecnico.firma, 'Registra prima la tua firma nel profilo: verrà aggiunta al certificato.');
    return {
      nomeCliente: valore('fNome'), posizione: valore('fPosizione'), emailCliente: valore('fMail'), tipo: valore('fTipo'), codiceProdotto: valore('fCodP'),
      dataInstallazione: valore('fInstall'), dataAvviamento: valore('fAvvio'), centro_id: s.staff.centro_id,
      installatore: { ragione: valore('iRag'), referente: valore('iRef'), email: valore('iMail'), telefono: valore('iTel'), piva: valore('iPiva') },
      foto: s.foto, firma, firmaTecnico: tecnico.firma, tecnico: tecnico.nome, marketing: r.privacy ? !!r.marketing : spuntato('cMktT'), garanziaBaxi: spuntato('cGB')
    };
  }
  function leggiRicambi(s, coperta) {
    return [...document.querySelectorAll('[data-ricambio]')].map(el => {
      const codiceScma = k => el.querySelector(`[data-scma=${k}]`).value;
      return { ...s.ricambi[el.dataset.ricambio], scma: coperta ? { S: codiceScma('S'), C: codiceScma('C'), M: codiceScma('M'), A: codiceScma('A') } : null };
    });
  }

  const AZIONI = {
    annulla: s => { s.relazione = null; s.vista = 'home'; },
    'conferma-cliente': s => { confermaCliente(s.matricola); s.messaggio = 'Dati cliente confermati.'; },

    'prima-accensione': s => {
      const p = leggiPrimaAccensione(s);
      if (p.garanziaBaxi && !confirm("Confermi l'attivazione della Copertura ricambi estesa per questa caldaia? Il cliente riceverà la conferma insieme al certificato di prima accensione.")) return RESTA;
      if (isOffline()) {
        salvaBozza(s.matricola, p);
        s.messaggio = 'Bozza firmata salvata sul dispositivo. Non è più modificabile: inviala quando torni online.';
      } else {
        registraPrimaAccensione(s.matricola, p);
        s.messaggio = `Prima accensione registrata${p.garanziaBaxi ? ' e Copertura ricambi estesa attivata' : ''}. ${CERTIFICATO}`;
        popupCertificato(p.emailCliente);
      }
    },
    'invia-bozza': (s, btn) => {
      const { matricola, payload } = inviaBozza(btn.dataset.id);
      popupCertificato(payload.emailCliente);
      s.messaggio = `Bozza ${esc(matricola)} inviata. Il certificato di prima accensione è stato inviato via mail al cliente e al centro assistenza (demo).`;
    },
    'elimina-bozza': (s, btn) => {
      if (!confirm('Eliminare la bozza? La firma del cliente andrà persa.')) return RESTA;
      eliminaBozza(btn.dataset.id);
    },

    'conferma-piano': s => {
      const conGaranzia = spuntato('gbAdd');
      confermaPiano(s.matricola, conGaranzia ? valore('gbCoupon') : null);
      s.messaggio = `Piano di manutenzione confermato${conGaranzia ? ' e Copertura ricambi estesa attivata' : ''}.`;
    },
    'rifiuta-piano': s => { rifiutaPiano(s.matricola); s.messaggio = 'Richiesta del piano rifiutata.'; },
    'piano-cambia': s => { s.vista = 'piano'; },
    'piano-aggiorna': s => {
      const nuovo = scelto('nuovoPiano');
      richiedi(nuovo, 'Scegli il nuovo piano.');
      richiedi(spuntato('pianoFirmato'), 'Per aggiornare il piano serve la firma del cliente sul nuovo contratto.');
      aggiornaPiano(s.matricola, nuovo);
      s.messaggio = 'Piano di manutenzione aggiornato: da ora valgono le condizioni del nuovo contratto.';
      s.vista = 'home';
    },
    'gb-attiva': s => {
      const coupon = valore('gbCouponT');
      attivaGaranziaConCoupon(s.matricola, coupon);
      s.messaggio = `Copertura ricambi estesa attivata con il coupon ${esc(coupon)}.`;
    },

    'sg-presa': (s, btn) => prendiInCarico(s.matricola, +btn.dataset.ix),
    'sg-semplice': (s, btn) => { chiudiSegnalazione(s.matricola, +btn.dataset.ix, 'Chiusura semplice'); s.messaggio = 'Segnalazione chiusa.'; },
    'sg-relazione': (s, btn) => { s.relazione = +btn.dataset.ix; s.vista = 'intervento'; },

    'int-open': s => { s.relazione = null; s.vista = 'intervento'; },
    'ric-add': s => {
      const scelta = valore('ricSel'), qta = Math.max(1, parseInt(valore('ricQta'), 10) || 1);
      richiedi(scelta, 'Scegli un ricambio dal catalogo oppure "Ricambio non in lista".');
      const straordinario = scelta === FUORI_LISTA;
      richiedi(!straordinario || valore('ricAltro'), 'Descrivi il ricambio non in lista.');
      const [codice, descrizione, componente] = straordinario ? ['', valore('ricAltro'), ''] : RICAMBI.find(([k]) => k === scelta);
      const r = { codice, descrizione, qta, straordinario };
      $('ricList').insertAdjacentHTML('beforeend', rigaRicambioHtml(r, s.ricambi.push(r) - 1, componente, inGaranzia(getCaldaia(s.matricola))));
      Object.entries({ ricSel: '', ricAltro: '', ricQta: 1 }).forEach(([id, v]) => { $(id).value = v; });
      $('ricAltroBox').hidden = true;
      return RESTA;
    },
    'ric-del': (s, btn) => { btn.closest('[data-ricambio]').remove(); return RESTA; },
    'int-save': s => {
      const coperta = inGaranzia(getCaldaia(s.matricola)), tipo = valore('intTipo'), note = valore('intNote'), ricambi = leggiRicambi(s, coperta);
      richiedi(tipo !== 'Sostituzione ricambi' || ricambi.length, 'Aggiungi i ricambi utilizzati.');
      richiedi(!coperta || tipo !== 'Riparazione' || ricambi.length, 'Per un intervento in garanzia aggiungi almeno un ricambio con i suoi codici SCMA.');
      const incompleto = ricambi.find(r => r.scma && !Object.values(r.scma).every(Boolean));
      richiedi(!incompleto, `Completa i quattro codici SCMA del ricambio "${incompleto?.descrizione}".`);
      const firma = s.firma(), tecnico = currentStaff();
      richiedi(firma, 'Serve la firma del cliente.');
      richiedi(tecnico.firma, 'Registra prima la tua firma nel profilo: verrà aggiunta a ogni relazione.');
      const straordinari = ricambi.filter(r => r.straordinario).length;
      registraIntervento(s.matricola, { data: valore('intData') || oggi(), tipo, tecnico: tecnico.nome, ricambi, note, in_garanzia: coperta, richiesta_straordinaria: straordinari > 0, firma, firma_tecnico: tecnico.firma }, s.relazione);
      if (coperta) popupPdf('Relazione di intervento inviata', "la relazione dell'intervento in garanzia", getCaldaia(s.matricola).utente.email);
      s.messaggio = (s.relazione !== null ? 'Intervento registrato e segnalazione chiusa.' : 'Intervento registrato nello storico della caldaia.') +
        (straordinari ? ` Inviata richiesta straordinaria per ${straordinari === 1 ? '1 ricambio non in lista' : straordinari + ' ricambi non in lista'}.` : '');
      s.relazione = null;
      s.vista = 'home';
    },

    'prop-open': s => { s.vista = 'proprietario'; },
    'prop-conferma': s => {
      richiedi(['pNome', 'pTel', 'pData'].every(valore), 'Nome, telefono e data del passaggio sono obbligatori.');
      richiedi(spuntato('pVer'), 'Verifica il passaggio di proprietà (atto, contratto o dichiarazione firmata) prima di procedere.');
      richiedi(spuntato('pPriv'), 'Serve il consenso del nuovo proprietario al trattamento dei dati.');
      cambioProprietario(s.matricola, { nome: valore('pNome'), telefono: valore('pTel'), email: valore('pMail'), posizione: valore('pInd'), data: valore('pData'), marketing: spuntato('pMkt'), mantieniPiano: spuntato('pTieni'), operatore: s.staff.nome });
      s.messaggio = 'Cambio proprietario registrato: da ora il riferimento del centro per questa caldaia è il nuovo proprietario. Mail inviata al nuovo proprietario con i riferimenti del centro e al precedente per informarlo (demo).';
      s.vista = 'home';
    },

    'rottama-open': s => { s.vista = 'rottama'; },
    'rottama-conferma': s => {
      const tipo = scelto('rTipo'), nuova = normMatricola(valore('rMat')), descrizione = valore('rDesc');
      richiedi(tipo, 'Seleziona cosa è successo dopo la rottamazione.');
      richiedi(tipo !== 'baxi' || nuova, 'Indica la matricola della nuova caldaia Baxi.');
      richiedi(tipo !== 'baxi' || nuova !== s.matricola, 'La nuova caldaia deve avere una matricola diversa da quella rottamata.');
      richiedi(tipo !== 'altro' || descrizione, 'Indica cosa è stato installato.');
      const i = installatoriDelCentro(s.staff.centro_id).find(x => x.id === valore('rInst'));
      rottama(s.matricola, { tipo, matricola: tipo === 'baxi' ? nuova : null, descrizione: tipo === 'altro' ? descrizione : null, installatore: i ? { ragione: i.ragione, referente: i.referente, piva: i.piva } : null });
      s.messaggio = tipo === 'baxi' ? `Caldaia rottamata. Nuova caldaia Baxi ${esc(nuova)} censita: <a href="${urlScheda(nuova)}">apri la scheda per la prima accensione</a>.` : 'Caldaia segnata come rottamata.';
      s.vista = 'home';
    }
  };
  // Finché i dati del cliente non sono confermati tutte le altre operazioni sono bloccate.
  for (const [nome, azione] of Object.entries(AZIONI)) {
    if (SENZA_CONFERMA.includes(nome)) continue;
    AZIONI[nome] = (s, btn) => {
      richiedi(getCaldaia(s.matricola).cliente_confermato, 'Conferma prima i dati del cliente: finché non sono confermati le altre operazioni sono bloccate.');
      return azione(s, btn);
    };
  }

  function aggiornaOffline() {
    const invio = $('submitPrimaAccensione');
    if (!invio) return;
    invio.textContent = isOffline() ? 'Salva bozza firmata (offline)' : 'Conferma prima accensione';
    $('offNote').hidden = !isOffline();
  }
  /** Reazioni ai campi: nessuna ridisegna la pagina, per non perdere i dati già inseriti. */
  const CAMBI = {
    offline: (s, casella) => { simulaOffline(casella.checked); aggiornaOffline(); return RESTA; },
    garanzia: (s, casella) => { $('gbBox').hidden = !casella.checked; if (casella.checked) $('gbCoupon')?.focus(); return RESTA; },
    ricambio: (s, scelta) => { $('ricAltroBox').hidden = scelta.value !== FUORI_LISTA; if (!$('ricAltroBox').hidden) $('ricAltro').focus(); return RESTA; },
    installatore: (s, scelta) => {
      const i = installatoriDelCentro(s.staff.centro_id).find(x => x.id === scelta.value);
      if (i) Object.entries({ iRag: i.ragione, iRef: i.referente, iTel: i.telefono, iMail: i.email, iPiva: i.piva }).forEach(([id, v]) => { $(id).value = v || ''; });
      return RESTA;
    },
    foto: (s, scelta) => { caricaFoto(s, scelta); return RESTA; }
  };
  async function caricaFoto(s, scelta) {
    const file = [...scelta.files], foto = s.foto;
    scelta.value = '';
    try {
      for (const f of file) {
        richiedi(foto.length < MAX_FOTO, 'Massimo 6 foto.');
        foto.push(await comprimiFoto(f));
      }
    } catch (e) { conErrori(() => { throw e; }, m => mostraErrore(scelta, m)); }
    if ($('fotoPrev')) $('fotoPrev').innerHTML = foto.map(src => `<img src="${src}" alt="foto">`).join('');
  }

  // --- pagina ----------------------------------------------------------------------
  function corpoHtml(c, s, centro) {
    if (c.stato === 'rottamata') return rottamataHtml(c);
    if (!c.centro_id) return getBozze().some(b => b.matricola === c.matricola) ? `<div class="card"><p class="lede m-0">Per questa matricola c'è già una prima accensione firmata in bozza: inviala dall'elenco qui sopra.</p></div>` : primaAccensioneHtml(c, s, centro);
    if (c.centro_id !== centro.id) return '<div class="card empty-state">Questa caldaia è già in gestione da un altro centro assistenza.<br>Dati cliente non visibili.</div>';
    const base = semaforoHtml(c) + avvisoPiano(c) + installazioneHtml(c);
    if (!c.cliente_confermato) return base;
    return base + scadenzeHtml(c) + garanziaHtml(c) + interventiHtml(c) + pianoHtml(c, centro) + segnalazioniHtml(c) + VISTE[s.vista](c, s, centro);
  }
  function html(c, s) {
    const centro = getCentro(s.staff.centro_id), gestita = c.centro_id === centro.id && c.stato !== 'rottamata';
    const messaggio = s.messaggio ? `<div class="card flash" role="status">${chip('ok', 'Fatto')}<p class="testo">${s.messaggio}</p></div>` : '';
    s.messaggio = '';
    return `<div class="card"><h1>Caldaia <span class="matricola">${esc(c.matricola)}</span></h1><p class="lede m-0 mt-6">Accesso come <strong>${esc(s.staff.nome)}</strong> — ${esc(centro.nome)}</p>${gruppo([spunta('simOffline', 'Simula assenza di rete (demo bozze offline)', { attiva: offlineSimulato(), attr: 'data-cambia="offline"' })], 'mt-10')}</div>` +
      messaggio + (gestita ? segnalazioniAperteHtml(c) : '') +
      (vistaMaster(s.staff) ? card('Area master', '<a class="btn btn-secondary btn-block" href="configuratore.html">Configuratore, richieste e team →</a>') : '') +
      bozzeHtml(centro.id) + corpoHtml(c, s, centro);
  }
  function collega(s) {
    if (!$('sigPad')) return;
    Object.assign(s, { firma: collegaFirma(), foto: [], ricambi: [] });
    aggiornaOffline();
  }
  addEventListener('online', aggiornaOffline);
  addEventListener('offline', aggiornaOffline);

  return { html, azioni: AZIONI, cambi: CAMBI, collega };
})();
