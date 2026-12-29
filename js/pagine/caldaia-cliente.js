/* Scheda caldaia vista dal cliente: nessun login e nessun dato personale in pagina.
   Stato usato (s): vista, centroScelto, risposte, pianoScelto, allarme, codice (null = senza codice), nodo, mail, oggetto,
   recensione (stato di quella appena inviata). */

const SchedaCliente = (() => {
  // Alberi di risoluzione DEMO per i modelli senza tabelle allarmi (vedi allarmi.js).
  // Un nodo porta a un altro nodo oppure a: ok = risolto, tec = serve un tecnico, gas = emergenza.
  const ALBERI = {
    E10: { nome: 'Pressione acqua bassa', start: 'q1', nodi: {
      q1: { t: 'Il manometro indica meno di 0,8 bar?', si: 'q2', no: 'tec' },
      q2: { t: 'Hai un rubinetto di carico accessibile sotto la caldaia?', si: 'a1', no: 'tec' },
      a1: { t: 'Apri lentamente il rubinetto fino a 1–1,5 bar (a freddo), richiudilo e premi reset. Il codice è sparito?', si: 'ok', no: 'tec' } } },
    E01: { nome: 'Mancata accensione / blocco', start: 'q0', nodi: {
      q0: { t: 'Senti odore di gas?', si: 'gas', no: 'q1' },
      q1: { t: 'Il rubinetto del gas è aperto (leva parallela al tubo)?', si: 'q2', no: 'a0' },
      a0: { t: 'Aprilo, poi premi reset una volta. La caldaia riparte?', si: 'ok', no: 'tec' },
      q2: { t: 'Premi reset una volta e attendi 2 minuti. La caldaia riparte?', si: 'ok', no: 'tec' } } },
    E02: { nome: 'Sovratemperatura', start: 'q1', nodi: {
      q1: { t: 'Alcuni radiatori sono aperti (valvole non tutte chiuse)?', si: 'a2', no: 'a1' },
      a1: { t: 'Apri alcune valvole, attendi che la caldaia si raffreddi e premi reset. Riparte?', si: 'ok', no: 'tec' },
      a2: { t: 'Attendi 10 minuti che si raffreddi e premi reset. Riparte?', si: 'ok', no: 'tec' } } }
  };
  const ESITI = { ok: 'risolto', tec: 'invia-guasto', gas: 'gas' };

  const INDIETRO = secondario('home', 'Indietro', { cls: 'btn-block mt-10' });
  const INFO = `<button class="info-btn" data-act="info" title="Come funziona">?</button><div class="hint" id="infoBox" hidden>Scegli il centro assistenza più vicino e lascia i tuoi dati. La richiesta arriva al centro, che la valuta e, una volta accettato il lavoro, ti ricontatta per fissare il primo avviamento. Nella demo i dati restano solo in questo browser.</div>`;
  const privacyRichiesta = id => gruppo([spuntaPrivacy(id, 'cliente', 'miei dati per gestire la richiesta')], 'mt-14');
  const card = (titolo, corpo, cls = '') => `<div class="card ${cls}"><h2>${titolo}</h2>${corpo}</div>`;
  const esito = (cls, titolo, corpo) => `<div class="card">${chip(cls, titolo)}${corpo}</div>`;
  const centroDi = (c, s) => (c.centro_id || s.centroScelto ? getCentro(c.centro_id || s.centroScelto) : null);

  function mailHtml(m) {
    return `<div class="mailbox"><div class="mail-h"><strong>A:</strong> ${esc(m.a)}</div><div class="mail-h"><strong>Oggetto:</strong> ${esc(m.oggetto)}</div><hr>${m.righe.map(([tipo, testo]) => `<p class="${tipo === 'avviso' ? 'mail-warn' : ''}">${esc(testo)}</p>`).join('')}</div><p class="count-hint">✉ Email inviata al centro assistenza (demo).</p>`;
  }
  function pianoHtml(p, centro, voto, migliore) {
    return `<div class="plan ${migliore ? 'best' : ''}">${migliore ? '<div class="badge">★ Più vicino alle tue richieste</div>' : ''}<div class="data-row"><strong>${esc(p.nome)}</strong><span class="v">${prezzoPiano(p, centro.mostra_prezzi)}</span></div>${elenco([...descrPiano(p), ...p.servizi], '')}${voto ? `<div class="count-hint m-0 mb-8">Soddisfa ${voto.ok} richieste su 4${voto.mancanti.length ? ' · non include: ' + voto.mancanti.join(', ') : ''}</div>` : ''}${pulsante('piano', 'Richiedi attivazione', { stile: migliore ? 'primary' : 'secondary', attr: `data-id="${p.id}"` })}</div>`;
  }

  // --- pagina iniziale ---------------------------------------------------
  function avviamentoHtml(c) {
    const r = richiestaPerMatricola(c.matricola), centro = r && getCentro(r.centro_id);
    if (r && r.stato !== 'rifiutata') {
      const [cls, testo] = {
        'in attesa': ['warn', `In attesa di risposta da ${esc(centro.nome)}`],
        accettata: ['ok', `Accettata: ${esc(centro.nome)} ti contatterà per fissare il primo avviamento`],
        completata: ['ok', 'Primo avviamento eseguito']
      }[r.stato];
      const passo = (t, fatto) => `<div class="step ${fatto ? 'on' : ''}">${t}</div>`;
      return card('Richiesta di primo avviamento', `${chip(cls, testo)}<div class="steps">${passo('Inviata', true)}${passo('Accettata', r.stato !== 'in attesa')}${passo('Avviata', r.stato === 'completata')}</div><p class="count-hint">Inviata il ${formatData(r.data)} a ${esc(centro.nome)}</p>`);
    }
    return (r ? esito('warn', `Richiesta rifiutata da ${esc(centro.nome)}`, '<p class="lede m-0 mt-10">Puoi sceglierne un altro.</p>') : '') +
      card(`Primo avviamento ${INFO}`, `<p class="lede">Questa caldaia non è ancora collegata a un centro assistenza.</p>${pulsante('avvio', 'Richiedi primo avviamento')}`);
  }
  function garanziaHtml(c) {
    const baxi = c.garanzia_baxi, id = idoneitaGaranziaBaxi(c), titolo = 'Copertura ricambi estesa', copertura = `Ricambi gratuiti fino a ${GARANZIA_BAXI_ANNI} anni dall'avviamento, con la manutenzione annuale.`;
    if (baxi) {
      const stato = garanziaBaxiInCorso(c) ? chip('ok', 'Attiva fino al ' + formatData(baxi.fine)) : chip('warn', 'Terminata il ' + formatData(baxi.fine));
      return card(titolo, `<p class="m-0 mb-8">${stato}</p><p class="count-hint m-0">${baxi.canale === 'contratto' ? 'Attivata con il contratto di manutenzione' : 'Attivata alla prima accensione'}. Resta valida solo con la manutenzione annuale.</p>`);
    }
    if (!id.ok) return card(titolo, `<p class="count-hint m-0">${id.motivo}</p>`);
    if (c.richiesta_gb) return card(titolo, `<p class="m-0">${chip('warn', 'Richiesta inviata il ' + formatData(c.richiesta_gb.data))}</p><p class="count-hint m-0 mt-8">Il centro assistenza la attiverà a breve.</p>`);
    if (c.piano_attivo) return card(titolo, `<p class="lede m-0 mb-12">${copertura} Puoi richiederla entro il ${formatData(id.entro)}: la attiva il tuo centro assistenza.</p>${pulsante('gb-richiedi', "Richiedi l'attivazione")}`);
    if (c.richiesta_piano?.gb) return card(titolo, `<p class="m-0">${chip('warn', 'Richiesta con il piano di manutenzione')}</p><p class="count-hint m-0 mt-8">Si attiva quando il centro conferma il contratto.</p>`);
    return card(titolo, `<p class="lede m-0">${copertura} Puoi richiederla quando scegli un piano di manutenzione, entro il ${formatData(id.entro)}.</p>`);
  }
  function pianiHtml(c, centro) {
    const attivo = c.piano_attivo?.piano, rq = c.richiesta_piano;
    if (attivo) return card('Il tuo piano di manutenzione', chip('ok', `${esc(attivo.nome)} attivo`) + elenco([...descrPiano(attivo), ...attivo.servizi]));
    if (rq) return card('Piano di manutenzione', `${chip('warn', `Richiesta "${esc(rq.piano.nome)}" in attesa di conferma`)}${rq.gb ? '<p class="count-hint">Con Copertura ricambi estesa richiesta</p>' : ''}${preferenzeHtml(rq.prefs)}<p class="count-hint">✉ La mail è stata inviata a te e al centro assistenza (demo).</p>`);
    if (!centro.piani.length || !centro.piani_pubblicati) return '';
    return card('Piani di manutenzione', pulsante('quiz', 'Scopri il piano più adatto alle tue esigenze', { cls: 'btn-block mb-12' }) + centro.piani.map(p => pianoHtml(p, centro)).join(''));
  }
  function homeHtml(c, s, centro) {
    if (!c.centro_id) return avviamentoHtml(c);
    const esitoRecensione = {
      non_verificata: `Il tuo feedback è arrivato a ${esc(centro.nome)}. Non verrà pubblicato tra le recensioni perché l'email non è quella registrata per questa caldaia.`,
      da_confermare: 'Conferma la recensione dal link che ti abbiamo inviato via email: poi verrà pubblicata.',
      confermata: 'Recensione confermata e pubblicata.'
    }[s.recensione];
    const grazie = esitoRecensione ? `<div class="card flash" role="status">${chip('ok', 'Grazie')}<p class="testo">${esitoRecensione}</p></div>` : '';
    s.recensione = null;
    const contatti = `<div class="count-hint mt-14">Per prenotare la manutenzione:</div>${azioni([secondario('scrivi-man', 'Scrivi', { cls: '' }), `<a class="btn btn-primary" href="${urlTel(centro.telefono)}">Chiama</a>`], 'mt-6')}`;
    return grazie +
      card('Il tuo centro assistenza', riga('Centro', esc(centro.nome)) + riga('Zona', esc(centro.comune)) + pulsante('guasto', 'Segnala un guasto', { cls: 'btn-block mt-16' }) + secondario('feedback', 'Lascia un feedback', { cls: 'btn-block mt-10' })) +
      semaforoHtml(c) + scadenzeHtml(c, contatti) + garanziaHtml(c) + pianiHtml(c, centro);
  }

  // --- guasti ------------------------------------------------------------
  const SENZA_CODICE = `<h3>La caldaia non mostra allarmi?</h3><p class="count-hint m-0 mb-12">Display spento, rumori, acqua calda che non arriva, perdite, radiatori freddi: descrivi il problema e il centro assistenza ti ricontatta.</p>${secondario('senza-codice', 'Richiedi un intervento senza codice')}`;
  function allarmiHtml(modello, s) {
    const x = s.allarme && modello.byCode[s.allarme];
    let h = card('Segnala un guasto', `<p class="lede">Seleziona il codice mostrato sul display: il messaggio di riferimento compare subito.</p><div class="alm-menus">` +
      ['H', 'E', 'A'].map(l => `<div class="alm-menu alm-${l}">${menu('alm' + l, modello.nomi[l], [['', 'Scegli il codice…'], ...codiciPerLettera(modello, l).map(k => [k.c, `${k.c} — ${k.d}`])], { selezionata: s.allarme, attr: 'data-cambia="allarme"' })}</div>`).join('') + `</div>${SENZA_CODICE}${INDIETRO}`, 'wide');
    if (!x) return h;
    const m = modello.msg[x.t], g = x.guida;
    h += `<div class="alert ${m.cls} alm-msg"><strong>${m.titolo}</strong>${m.testo.map(p => `<p>${p}</p>`).join('')}</div>`;
    h += `<div class="card"><span class="alm-code alm-${x.t}">${x.c}</span><p class="m-0 mt-10">${esc(x.d)}</p></div>`;
    if (!g) return h + `<div class="card">${pulsante('al-persiste', 'Contatta il centro assistenza')}</div>`;
    const video = g.video.map(v => `<div class="video-ph"><span>▶</span><div><strong>${v}</strong><div>${modello.video[v]}</div><small>Video dimostrativo (segnaposto)</small></div></div>`).join('');
    return h + card('Procedura guidata', `<h3>Verifica</h3><p class="testo m-0">${esc(g.verifica || 'Nessuna verifica richiesta')}</p><h3>Cosa fare</h3><ol class="steps-list">${g.azione.map(a => `<li>${esc(a)}</li>`).join('')}</ol>${video ? `<h3>Video</h3>${video}` : ''}<h3>Esito</h3><p class="testo m-0 mb-14">${g.esito}</p>` +
      azioni([pulsante('al-risolto', 'Il problema è risolto', { cls: '' }), secondario('al-persiste', 'Il problema persiste', { cls: '' })]));
  }
  function guastoHtml(c, s) {
    const modello = modelloAllarmi(c);
    if (modello) return allarmiHtml(modello, s);
    return card('Segnala un guasto', `<p class="lede mb-12">Che codice errore vedi sul display?</p>
      ${Object.entries(ALBERI).map(([k, v]) => secondario('codice', `${k} — ${v.nome}`, { cls: 'btn-block mb-8', attr: `data-code="${k}"` })).join('')}
      ${campo('codiceAltro', 'Altro codice', { esempio: 'es. E05' })}${pulsante('codice-altro', 'Continua', { cls: 'btn-block mt-12' })}${SENZA_CODICE}
      <p class="count-hint">Codici e procedure dimostrativi, da sostituire con quelli ufficiali del costruttore.</p>${INDIETRO}`);
  }
  const alberoHtml = (c, s) => card(`${s.codice} — ${ALBERI[s.codice].nome}`, `<p class="testo mt-16 mb-16">${ALBERI[s.codice].nodi[s.nodo].t}</p>${azioni([pulsante('rispondi', 'Sì', { cls: '', attr: 'data-risposta="si"' }), secondario('rispondi', 'No', { cls: '', attr: 'data-risposta="no"' })])}${INDIETRO}`);

  // --- altre viste ---------------------------------------------------------
  function stelle(id, etichetta) {
    return `<fieldset class="stars-f"><legend>${etichetta} *</legend><div class="stars">${[5, 4, 3, 2, 1].map(n => `<input type="radio" name="${id}" id="${id}${n}" value="${n}" data-cambia="stelle"><label for="${id}${n}"><span class="sr">${n} su 5</span><span aria-hidden="true">★</span></label>`).join('')}</div><div class="count-hint stars-lbl" id="${id}Lbl">Tocca le stelle per votare</div></fieldset>`;
  }
  function quizHtml() {
    const uguali = voci => voci.map(v => [v, v]), SI_NO = [['si', 'Sì'], ['no', 'No']];
    return card('La tua assistenza ideale', `
      <label>La manutenzione ordinaria la preferisci…</label>${scelte('qMan', [['ufficio', "In orari d'ufficio"], ['libera', "All'ora che vuoi tu"]])}
      <label>Il tuo giorno e orario ideale (se scegli l'orario libero)</label>${affiancati(`<select id="qGiorno" aria-label="Giorno">${opzioni(uguali(GIORNI))}</select>`, `<select id="qFascia" aria-label="Orario">${opzioni(uguali(FASCE))}</select>`)}
      <label>In caso di urgenza (senza acqua calda o riscaldamento) come immagini il servizio?</label>${scelte('qUrg', [['giorno', 'Il più rapido possibile (il giorno stesso)'], ['48h', 'Ho altre fonti alternative (entro 48 ore)']])}
      <label>Se hai alternative, quali? (anche più di una)</label>${gruppo(ALTERNATIVE.map(a => `<label><input type="checkbox" name="qAlt" value="${esc(a)}"><span>${esc(a)}</span></label>`))}
      <label>In caso di urgenza vorresti l'assistenza anche di domenica (nei mesi invernali)?</label>${scelte('qDom', SI_NO)}
      <label>Vorresti tutti i ricambi gratuiti anche dopo la garanzia?</label>${scelte('qRic', SI_NO)}
      ${pulsante('quiz-go', 'Mostra la mia assistenza ideale', { cls: 'btn-block mt-16' })}${INDIETRO}`, 'wide');
  }
  function pianoConfermaHtml(c, s, centro) {
    const p = centro.piani.find(x => x.id === s.pianoScelto), id = idoneitaGaranziaBaxi(c);
    return card(`Richiedi il piano ${esc(p.nome)}`, `<p class="lede">${esc(centro.nome)} · ${prezzoPiano(p, centro.mostra_prezzi)}</p>${elenco(descrPiano(p))}` +
      (id.ok ? `<h3>Copertura ricambi estesa</h3>${gruppo([spunta('gbAdd', `Richiedi anche la Copertura ricambi estesa: ricambi gratuiti fino a ${GARANZIA_BAXI_ANNI} anni dall'avviamento`)])}<div class="count-hint">La attiva il centro assistenza quando conferma il contratto. Richiedibile fino al ${formatData(id.entro)}.</div>` : '') +
      `<p class="count-hint m-0 mt-14">Il centro assistenza riceve la richiesta e la conferma. Riceverai una email con l'esito (demo).</p>${pulsante('piano-invia', 'Invia richiesta', { cls: 'btn-block mt-14' })}${INDIETRO}`, 'wide');
  }

  /** Ogni vista riceve (caldaia, stato, centro). */
  const VISTE = {
    home: homeHtml,
    'avvio-centri': () => card(`Scegli il centro assistenza ${INFO}`, `${campo('capInput', 'Il tuo CAP', { esempio: 'es. 36061', attr: 'maxlength="5" inputmode="numeric"' })}
      ${secondario('cerca-cap', 'Cerca per CAP', { cls: 'btn-block mt-12' })}${secondario('usa-posizione', 'Usa la mia posizione', { cls: 'btn-block mt-8' })}<div id="risultatiCentri" class="mt-16"></div>${INDIETRO}`),
    'avvio-form': (c, s, centro) => card(`Richiesta primo avviamento ${INFO}`, `<p class="lede mb-6">Centro: <strong>${esc(centro.nome)}</strong> — ${esc(centro.comune)}</p>
      ${campo('uNome', 'Nome e cognome *')}${campoTel('uTel', 'Telefono *')}${campoEmail('uMail', 'Email *')}${campo('uInd', "Indirizzo dell'impianto")}${campo('uNote', 'Note', { esempio: 'es. orari preferiti' })}
      ${gruppo([spuntaPrivacy('cPriv', 'cliente', 'miei dati per gestire la richiesta'), spunta('cMkt', 'Acconsento a ricevere comunicazioni commerciali (facoltativo)')], 'mt-14')}
      <p class="count-hint m-0 mt-14">Una volta inviata la richiesta riceverai anche una email di conferma all'indirizzo inserito.</p>${pulsante('invia-avvio', 'Invia richiesta', { cls: 'btn-block mt-16' })}${INDIETRO}`, 'wide'),
    'avvio-ok': (c, s, centro) => esito('ok', 'Richiesta inviata', `<p class="lede mt-12">${esc(centro.nome)} riceverà i tuoi dati e ti ricontatterà dopo aver accettato il lavoro. Puoi seguire lo stato da questa pagina. <em>(Demo: dati salvati solo in questo browser.)</em></p><p class="lede">✉ Una email di conferma è stata inviata all'indirizzo inserito (demo).</p>${INDIETRO}`),
    guasto: guastoHtml,
    albero: alberoHtml,
    risolto: () => esito('ok', 'Risolto', `<p class="lede mt-12">Ottimo, non serve chiamare il tecnico. Se il codice ricompare, segnalalo di nuovo.</p>${pulsante('risolto-fine', 'Chiudi')}`),
    gas: () => esito('warn', 'Emergenza gas', `<p class="testo mt-12 mb-16">Chiudi il rubinetto del gas, apri le finestre, non usare interruttori né fiamme, esci dall'abitazione e chiama il pronto intervento del distributore (sulla bolletta) o il 112.</p>${INDIETRO}`),
    'invia-guasto': (c, s, centro) => card(s.codice ? 'Serve un tecnico' : 'Richiesta di intervento', (!s.codice
      ? `<p class="lede mb-12">Nessun codice sul display: descrivi il problema e ${esc(centro.nome)} ti ricontatta per fissare l'intervento.</p><div class="alert info m-0 mb-16">Se il display è spento, controlla prima che in casa ci sia corrente e che l'interruttore della caldaia sia acceso.</div>`
      : `<p class="lede">Codice ${esc(s.codice)}: non risolvibile in autonomia. Contatta ${esc(centro.nome)} o lascia una segnalazione.</p>`) + `
      <a class="btn btn-primary btn-block mb-12" href="${urlTel(centro.telefono)}">Chiama</a>
      ${campo('gNome', 'Nome e cognome *')}${campoEmail('gMail', 'Email *')}${s.codice ? campo('gDesc', 'Descrizione') : areaTesto('gDesc', 'Descrivi il problema *', 'rows="4" placeholder="es. display spento, niente acqua calda"')}${campoTel('gTel', 'Telefono per essere richiamato')}
      ${privacyRichiesta('gPriv')}${pulsante('invia-guasto', 'Invia segnalazione', { cls: 'btn-block mt-14' })}${INDIETRO}`),
    'guasto-ok': (c, s, centro) => esito('ok', 'Segnalazione inviata', `<p class="lede mt-12">${esc(centro.nome)} è stato avvisato.</p>${mailHtml(s.mail)}${INDIETRO}`),
    scrivi: (c, s) => card('Scrivi al centro assistenza', `<p class="lede">Oggetto: <strong>${esc(s.oggetto)}</strong></p>${campo('sNome', 'Nome e cognome *')}${campoEmail('sMail', 'Email *')}${areaTesto('sTesto', 'Richiesta *', 'rows="4"')}${privacyRichiesta('sPriv')}${pulsante('scrivi-invia', 'Invia', { cls: 'btn-block mt-14' })}${INDIETRO}`, 'wide'),
    'scrivi-ok': (c, s, centro) => esito('ok', 'Richiesta inviata', `<p class="lede m-0 mt-12">${esc(centro.nome)} è stato avvisato.</p>${mailHtml(s.mail)}${INDIETRO}`),
    quiz: quizHtml,
    'quiz-ris': (c, s, centro) => card('Le offerte, in base alle tue richieste', preferenzeHtml(s.risposte) + ordinaPiani(centro.piani, s.risposte).map((x, i) => pianoHtml(x.piano, centro, x.voto, i === 0)).join('') + INDIETRO),
    'piano-conferma': pianoConfermaHtml,
    feedback: () => card('Il tuo feedback', `<p class="lede">Raccontaci com'è andata con i tecnici e come funziona la tua caldaia. Il centro assistenza legge ogni feedback.</p>
      ${stelle('fbProd', 'Il prodotto: la tua caldaia')}${stelle('fbServ', 'Il servizio: centro assistenza e tecnici')}
      <label>Di cosa vuoi parlarci?</label>${scelte('fbTema', Object.entries(TEMI_FEEDBACK))}
      ${areaTesto('fbTesto', 'Commento (facoltativo)', 'rows="4" maxlength="500"')}${campo('fbNome', 'Nome e cognome *', { attr: 'autocomplete="name"' })}${campoEmail('fbMail', 'Email *', { attr: 'autocomplete="email"' })}
      ${gruppo([spuntaPrivacy('fbPriv', 'cliente', 'dati per gestire il feedback')], 'mt-14')}${pulsante('feedback-invia', 'Invia feedback', { cls: 'btn-block mt-14' })}${INDIETRO}`, 'wide')
  };

  // --- azioni --------------------------------------------------------------
  const CONSENSO = 'Per inviare la richiesta devi acconsentire al trattamento dei dati.';
  /** Controlli comuni ai moduli del cliente. */
  function leggiRichiedente(idNome, idMail) {
    richiedi(nomeValido(valore(idNome)), 'Inserisci nome e cognome.');
    richiedi(emailValida(valore(idMail)), 'Inserisci un indirizzo email valido.');
    return { nome: valore(idNome), email: valore(idMail) };
  }
  /** Media del servizio e ultimi commenti pubblicati di un centro. */
  function recensioniHtml(centroId) {
    const pubblicate = feedbackDelCentro(centroId).filter(recensionePubblicata), media = mediaVoti(pubblicate, 'servizio');
    if (media === null) return '<div class="rev count-hint">Nessuna recensione ancora</div>';
    const commenti = pubblicate.filter(f => f.commento).slice(0, 2).map(f => `<blockquote class="rev-q">“<span>${esc(f.commento)}</span>”<br><small>${esc(nomeBreve(f.nome))} · ${formatData(f.data)}</small></blockquote>`);
    return `<div class="rev"><div class="rev-sum"><span class="fb-stars" aria-hidden="true">${stelleTesto(Math.round(media))}</span> <strong>${decimale(media)}</strong> <span class="count-hint m-0">${pubblicate.length === 1 ? '1 recensione' : pubblicate.length + ' recensioni'}</span></div>${commenti.join('')}</div>`;
  }
  function mostraCentri(centri) {
    $('risultatiCentri').innerHTML = centri.slice(0, 3).map(c => `<div class="card rilievo">${riga(esc(c.nome), esc(c.comune))}${recensioniHtml(c.id)}${pulsante('scegli-centro', 'Scegli questo centro', { cls: 'btn-block mt-10', attr: `data-centro="${c.id}"` })}</div>`).join('');
    return RESTA;
  }
  function apriCodice(s, codice) {
    s.codice = codice;
    s.nodo = ALBERI[codice]?.start;
    s.vista = s.nodo ? 'albero' : 'invia-guasto';
  }

  const AZIONI = {
    home: s => { Object.assign(s, { vista: 'home', allarme: null, mail: null }); },
    info: () => { $('infoBox').hidden = !$('infoBox').hidden; return RESTA; },

    avvio: s => { s.vista = 'avvio-centri'; },
    'cerca-cap': () => mostraCentri(centriPerCap(valore('capInput'))),
    'usa-posizione': (s, btn) => {
      richiedi(navigator.geolocation, 'Geolocalizzazione non disponibile su questo dispositivo.');
      const ripristina = () => { btn.textContent = 'Usa la mia posizione'; };
      btn.textContent = 'Localizzazione…';
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => { ripristina(); mostraCentri(centriPerPosizione(coords.latitude, coords.longitude)); },
        () => { ripristina(); mostraErrore(btn, 'Posizione non disponibile, prova con il CAP.'); });
      return RESTA;
    },
    'scegli-centro': (s, btn) => { s.centroScelto = btn.dataset.centro; s.vista = 'avvio-form'; },
    'invia-avvio': s => {
      richiedi(valore('uNome') && valore('uTel'), 'Nome e telefono sono obbligatori.');
      richiedi(emailValida(valore('uMail')), 'Inserisci un indirizzo email valido: ti invieremo la conferma della richiesta.');
      richiedi(spuntato('cPriv'), CONSENSO);
      creaRichiestaAvvio({ matricola: s.matricola, centro_id: s.centroScelto, nome: valore('uNome'), telefono: valore('uTel'), email: valore('uMail'), indirizzo: valore('uInd'), note: valore('uNote'), privacy: true, marketing: spuntato('cMkt') });
      s.vista = 'avvio-ok';
    },

    guasto: s => { s.vista = 'guasto'; },
    'al-risolto': s => { segnalaRisolta(s.matricola, s.allarme); s.allarme = null; s.vista = 'home'; },
    'al-persiste': s => { s.codice = s.allarme; s.vista = 'invia-guasto'; },
    codice: (s, btn) => apriCodice(s, btn.dataset.code),
    'codice-altro': s => {
      richiedi(valore('codiceAltro'), 'Scrivi il codice oppure scegli "Richiedi un intervento senza codice".');
      apriCodice(s, valore('codiceAltro').toUpperCase());
    },
    'senza-codice': s => { s.codice = null; s.vista = 'invia-guasto'; },
    rispondi: (s, btn) => {
      const prossimo = ALBERI[s.codice].nodi[s.nodo][btn.dataset.risposta];
      if (ESITI[prossimo]) s.vista = ESITI[prossimo]; else s.nodo = prossimo;
    },
    'risolto-fine': s => { segnalaRisolta(s.matricola, s.codice); s.vista = 'home'; },
    'invia-guasto': s => {
      const chi = leggiRichiedente('gNome', 'gMail');
      richiedi(s.codice || valore('gDesc').length >= 10, 'Descrivi il problema in qualche parola: aiuta il tecnico a prepararsi.');
      richiedi(spuntato('gPriv'), CONSENSO);
      s.mail = inviaRichiesta(s.matricola, { ...chi, tipo: 'guasto', codice: s.codice, oggetto: `${s.codice ? 'Segnalazione guasto ' + s.codice : 'Richiesta di intervento senza codice errore'} — matricola ${s.matricola}`, testo: valore('gDesc'), telefono: valore('gTel') });
      s.vista = 'guasto-ok';
    },
    'scrivi-man': s => { s.oggetto = `Prenotazione manutenzione — matricola ${s.matricola}`; s.vista = 'scrivi'; },
    'scrivi-invia': s => {
      const chi = leggiRichiedente('sNome', 'sMail');
      richiedi(valore('sTesto'), 'Scrivi la tua richiesta.');
      richiedi(spuntato('sPriv'), CONSENSO);
      s.mail = inviaRichiesta(s.matricola, { ...chi, tipo: 'richiesta', oggetto: s.oggetto, testo: valore('sTesto') });
      s.vista = 'scrivi-ok';
    },

    quiz: s => { s.vista = 'quiz'; },
    'quiz-go': s => {
      const urg = scelto('qUrg');
      s.risposte = {
        man: scelto('qMan'), giorno: valore('qGiorno'), fascia: valore('qFascia'), urg,
        alt: urg === '48h' ? [...document.querySelectorAll('input[name=qAlt]:checked')].map(x => x.value) : [],
        dom: scelto('qDom') === 'si', ricambi: scelto('qRic') === 'si'
      };
      s.vista = 'quiz-ris';
    },
    piano: (s, btn) => { s.pianoScelto = btn.dataset.id; s.vista = 'piano-conferma'; },
    'piano-invia': s => { richiediPiano(s.matricola, s.pianoScelto, s.risposte || null, spuntato('gbAdd')); s.vista = 'home'; },
    'gb-richiedi': s => richiediGaranziaBaxi(s.matricola),

    feedback: s => { s.vista = 'feedback'; },
    'feedback-invia': s => {
      const prodotto = +scelto('fbProd'), servizio = +scelto('fbServ');
      richiedi(prodotto && servizio, 'Dai un voto da 1 a 5 stelle sia al prodotto sia al servizio.');
      const chi = leggiRichiedente('fbNome', 'fbMail');
      richiedi(spuntato('fbPriv'), 'Per inviare il feedback devi acconsentire al trattamento dei dati.');
      const { id, stato } = inviaFeedback(s.matricola, { ...chi, prodotto, servizio, tema: scelto('fbTema'), commento: valore('fbTesto') });
      s.recensione = stato;
      s.vista = 'home';
      if (stato === 'da_confermare') {
        popup({
          titolo: 'Conferma la tua recensione', nota: 'Demo: nessuna email viene inviata.',
          testo: `Ti abbiamo inviato una email a ${chi.email}. Apri il messaggio e premi «Conferma recensione»: solo dopo verrà pubblicata tra le recensioni del centro.`,
          azione: { testo: 'Simula la conferma dalla email', esegui: () => { confermaFeedback(s.matricola, id); s.recensione = 'confermata'; s.ridisegna(); } }
        });
      }
    }
  };

  const CAMBI = {
    allarme: (s, menuCodici) => { s.allarme = menuCodici.value || null; },
    stelle: (s, stella) => { $(stella.name + 'Lbl').textContent = `${traduci(VOTI[stella.value - 1])} · ${stella.value}/5`; return RESTA; }
  };

  function html(c, s) {
    const testata = `<div class="card"><h1>Caldaia <span class="matricola">${esc(c.matricola)}</span></h1>${c.centro_id ? chip('ok', 'Centro assistenza collegato') : chip('warn', 'Nessun centro collegato')}</div>`;
    return testata + (c.stato === 'rottamata' ? rottamataHtml(c) : VISTE[s.vista](c, s, centroDi(c, s)));
  }
  return { html, azioni: AZIONI, cambi: CAMBI, collega() {} };
})();
