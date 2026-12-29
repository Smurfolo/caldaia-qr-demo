/* Area master. Ogni sezione ha il suo riquadro e si ridisegna da sola, così non si perde ciò che si sta scrivendo nelle altre. */
conAccesso(currentStaff, io => {
  const pagina = $('sezioni');
  if (!vistaMaster(io)) { pagina.innerHTML = '<div class="card empty-state">Il configuratore è riservato ai master del centro.</div>'; return; }

  const centroId = io.centro_id, centro = () => getCentro(centroId);
  let piani = centro().piani;      // piani in modifica: salvati solo con "Salva bozza" o "Pubblica"
  let inChiusura = null;           // segnalazione di cui si sta indicando il motivo: { matricola, ix }
  let daSegnalare = null;          // recensione di cui si sta indicando il motivo della segnalazione a Baxi
  let daSostituire = null;         // proposta Baxi in attesa di sapere quale piano sostituire

  const card = (titolo, corpo) => `<div class="card"><h2>${titolo}</h2>${corpo}</div>`;
  const nota = (testo, cls = 'm-0 mb-12') => `<p class="count-hint ${cls}">${testo}</p>`;
  const statistica = (valore, testo) => `<div><b>${valore}</b><span>${testo}</span></div>`;
  const conCliente = (testo, c) => testo + (c.utente ? `<br><small>${esc(c.utente.nome)}</small>` : '');
  const attive = () => caldaieDelCentro(centroId).filter(c => c.stato !== 'rottamata');

  // --- sezioni, nell'ordine in cui compaiono ---------------------------------
  const SEZIONI = {
    richieste() {
      const daInstallatore = r => !!r.da_installatore && r.stato === 'in attesa';
      const richieste = richiesteDelCentro(centroId).reverse().sort((a, b) => daInstallatore(b) - daInstallatore(a)), n = richieste.filter(daInstallatore).length;
      const html = r => {
        const attr = `data-id="${r.id}"`;
        return `<div class="plan${daInstallatore(r) ? ' hl' : ''}"><div class="data-row"><strong>${esc(r.nome)}</strong>${chip(['accettata', 'completata'].includes(r.stato) ? 'ok' : 'warn', r.stato)}</div>` +
          (r.da_installatore ? `<div class="mb-8">${chip('ok', 'Da installatore')} <small>${esc(r.da_installatore.ragione)} — ${esc(r.da_installatore.referente)}</small></div>` : '') +
          `<div class="count-hint m-0 mb-8">${esc(r.matricola)} · ${formatData(r.data)}<br>${esc(r.telefono)}${r.email ? ' · ' + esc(r.email) : ''}${r.indirizzo ? '<br>' + esc(r.indirizzo) : ''}${r.note ? `<br><em>${esc(r.note)}</em>` : ''}<br>Consenso marketing: ${r.marketing ? 'sì' : 'no'}</div>` +
          (r.stato === 'in attesa' ? azioni([pulsante('richiesta-accetta', 'Accetta', { cls: '', attr }), secondario('richiesta-rifiuta', 'Rifiuta', { cls: '', attr })]) : '') + '</div>';
      };
      return card('Richieste di primo avviamento', (n ? `<p class="m-0 mb-12">${chip('warn', `${n} richieste da installatori in attesa`)}</p>` : '') + (richieste.map(html).join('') || vuoto('Nessuna richiesta.')));
    },
    pianiRichiesti() {
      const html = c => {
        const r = c.richiesta_piano;
        return `<div class="plan"><div class="data-row">${linkScheda(c.matricola)}${chip('warn', esc(r.piano.nome))}</div><div class="count-hint m-0">${c.utente ? esc(c.utente.nome) + ' · ' : ''}${formatData(r.data)}${r.gb ? '<br>Con Copertura ricambi estesa richiesta' : ''}</div></div>`;
      };
      return card('Piani di manutenzione da confermare', nota('Richieste dei clienti. Si confermano dalla scheda della caldaia, dove si può aggiungere la Copertura ricambi estesa scegliendo uno dei coupon del centro.') +
        (caldaieDelCentro(centroId).filter(c => c.richiesta_piano).map(html).join('') || vuoto('Nessuna richiesta in attesa.')));
    },
    coupon() {
      const tutti = couponDelCentro(centroId), liberi = tutti.filter(x => !x.matricola).length, usati = tutti.filter(x => x.matricola).sort((a, b) => b.data.localeCompare(a.data));
      const attivazioni = caldaieDelCentro(centroId).filter(c => c.richiesta_gb && !c.garanzia_baxi), richieste = richiesteCoupon(centroId).reverse();
      const richiestaHtml = r => voceConData(`${r.qta} coupon · ${esc(r.da)}<br>` + (r.stato === 'evasa' ? chip('ok', 'Assegnati il ' + formatData(r.evasa))
        : `${chip('warn', 'In attesa di Baxi')}<br>${secondario('coupon-evadi', 'Simula assegnazione da Baxi (demo)', { cls: 'btn-piccolo mt-6', attr: `data-id="${r.id}"` })}`), r.data);
      return card('Coupon per la Copertura ricambi estesa', `<div class="stat-grid">${statistica(liberi, 'coupon disponibili')}${statistica(usati.length, 'coupon associati')}</div>` +
        (liberi <= 2 ? `<div class="alert warn">${liberi ? 'Stanno finendo i coupon disponibili.' : 'Nessun coupon disponibile: i tecnici non possono attivare la Copertura ricambi estesa.'}</div>` : '') +
        (attivazioni.length ? '<h3>Attivazioni richieste dai clienti</h3>' + attivazioni.map(c => voceConData(conCliente(linkScheda(c.matricola), c), c.richiesta_gb.data)).join('') : '') +
        '<h3>Coupon associati</h3>' + (usati.map(x => voceConData(`<strong>${esc(x.codice)}</strong> — ${linkScheda(x.matricola)}<br><small>${esc(x.da)}</small>`, x.data)).join('') || vuoto('Nessun coupon ancora associato.')) +
        (richieste.length ? '<h3>Richieste a Baxi</h3>' + richieste.map(richiestaHtml).join('') : '') +
        `<div class="field-row in-basso mt-14"><div>${menu('cpQta', 'Quantità', ['5', '10', '20', '50'].map(q => [q, q]), { selezionata: '10' })}</div><div>${pulsante('coupon-richiedi', 'Richiedi altri coupon a Baxi')}</div></div><p class="count-hint" id="cpMsg" role="status"></p>`);
    },
    segnalazioni() {
      const righe = caldaieDelCentro(centroId).flatMap(c => c.segnalazioni.map((g, ix) => ({ m: c.matricola, g, ix }))).filter(({ g }) => g.stato !== STATI_SEGNALAZIONE.autonoma).sort((a, b) => b.g.data.localeCompare(a.g.data));
      const comandi = ({ m, g, ix }) => {
        const attr = `data-m="${esc(m)}" data-ix="${ix}"`;
        if (inChiusura && inChiusura.matricola === m && inChiusura.ix === ix) {
          return menu('motivoSel', 'Motivo della chiusura', MOTIVI_CHIUSURA.map(x => [x, x])) + campo('motivoNote', 'Note', { nota: 'Il motivo viene registrato nello storico e non è mostrato al cliente.' }) +
            azioni([pulsante('segnalazione-chiudi', 'Conferma chiusura', { cls: '' }), secondario('segnalazione-annulla', 'Annulla', { cls: '' })], 'mt-10');
        }
        if (g.stato === STATI_SEGNALAZIONE.chiusa) return '';
        return (g.stato === STATI_SEGNALAZIONE.inviata ? secondario('segnalazione-prendi', 'Prendi in carico', { cls: 'btn-block mb-8', attr }) : '') + pulsante('segnalazione-motivo', 'Chiudi segnalazione', { attr });
      };
      return card('Segnalazioni guasto', righe.map(r => `<div class="plan"><div class="data-row"><span>${linkScheda(r.m)} — ${esc(r.g.codice || 'Senza codice')}</span>${chip(r.g.stato === STATI_SEGNALAZIONE.chiusa ? 'ok' : 'warn', esc(r.g.stato))}</div><div class="count-hint m-0 mb-8">${dettagliSegnalazione(r.g)}</div>${comandi(r)}</div>`).join('') || vuoto('Nessuna segnalazione.'));
    },
    scadenze() {
      const righe = caldaieDelCentro(centroId).flatMap(c => [
        c.data_avviamento && { c, tipo: 'Manutenzione', s: statoScadenza(prossimaManutenzione(c)) },
        garanziaBaxiInCorso(c) && { c, tipo: 'Copertura ricambi estesa', s: statoScadenza(c.garanzia_baxi.fine) }
      ]).filter(r => r && r.s.giorni <= GIORNI_PREAVVISO).sort((a, b) => a.s.giorni - b.s.giorni);
      return card('Scadenze nei prossimi 60 giorni', righe.map(({ c, tipo, s }) => voce(conCliente(`${linkScheda(c.matricola)} — ${tipo}`, c), chip(s.cls, s.testo))).join('') || vuoto('Nessuna scadenza imminente.'));
    },
    caldaie() {
      const COPERTURA = { ok: 'Ricambi gratuiti', warn: 'A rischio', bad: 'A pagamento', none: 'Non attiva' }, mie = attive();
      const html = c => { const { cls } = coperturaRicambi(c); return voce(conCliente(`${linkScheda(c.matricola)} — ${esc(c.tipo || '—')}${c.codice_prodotto ? ' · ' + esc(c.codice_prodotto) : ''}`, c), chip(cls === 'ok' ? 'ok' : 'warn', COPERTURA[cls])); };
      return card('Le caldaie del centro', nota(mie.length === 1 ? '1 caldaia in gestione' : mie.length + ' caldaie in gestione') + (mie.map(html).join('') || vuoto('Nessuna caldaia in gestione.')) +
        secondario('excel', 'Scarica in Excel (.xlsx)', { cls: 'btn-block mt-12' }) + '<div class="count-hint" id="xlsxMsg" role="status"></div>');
    },
    statistiche() {
      const mie = attive(), segnalazioni = mie.flatMap(c => c.segnalazioni), autonome = segnalazioni.filter(g => g.stato === STATI_SEGNALAZIONE.autonoma).length;
      const richieste = richiesteDelCentro(centroId), accettate = richieste.filter(r => ['accettata', 'completata'].includes(r.stato)).length;
      const ritardi = mie.filter(c => c.data_avviamento && giorniA(prossimaManutenzione(c)) < 0).length;
      const conta = valori => valori.reduce((n, v) => ({ ...n, [v]: (n[v] || 0) + 1 }), {}), perc = (n, su) => (su ? Math.round(n / su * 100) : 0);
      const codici = Object.entries(conta(segnalazioni.map(g => g.codice).filter(Boolean))).sort((a, b) => b[1] - a[1]).slice(0, 5), coperture = conta(mie.map(c => coperturaRicambi(c).cls));
      const barra = (testo, n, max, cls = '') => `<div class="bar-row"><span>${testo}</span><div class="bar"><i class="${cls}" style="width:${perc(n, max)}%"></i></div><b>${n}</b></div>`;
      return card('Statistiche', `<div class="stat-grid">${statistica(perc(autonome, segnalazioni.length) + '%', `guasti risolti in autonomia (${autonome} su ${segnalazioni.length})`)}${statistica(mie.length, 'caldaie in gestione')}${statistica(ritardi, 'manutenzioni in ritardo')}${statistica(perc(accettate, richieste.length) + '%', `richieste di avviamento accettate (${accettate} su ${richieste.length})`)}</div>
        <h3>Codici errore più frequenti</h3>${codici.map(([k, n]) => barra(esc(k), n, codici[0][1])).join('') || nota('Nessuna segnalazione.', '')}
        <h3>Copertura ricambi delle caldaie</h3>${[['Gratuiti', 'ok'], ['A rischio', 'warn'], ['A pagamento', 'bad']].map(([t, k]) => barra(t, coperture[k] || 0, mie.length, k)).join('')}`);
    },
    feedback() {
      const recensioni = feedbackDelCentro(centroId), pubblicate = recensioni.filter(recensionePubblicata);
      const media = voto => { const m = mediaVoti(pubblicate, voto); return m === null ? '—' : decimale(m); };
      const stelle = (nome, n) => `<div class="fb-row"><span>${nome}</span><span class="fb-stars" role="img" aria-label="${n} su 5">${stelleTesto(n)}</span></div>`;
      const STATI = { confermata: ['ok', 'Pubblicata'], da_confermare: ['warn', 'In attesa di conferma via email'], non_verificata: ['warn', 'Non pubblicata: email diversa da quella registrata'] };
      const segnalazione = f => {
        if (f.segnalata) return `<div class="alert warn mt-8">Segnalata a Baxi il ${formatData(f.segnalata.data)}: esclusa dalla media fino alla verifica di Baxi.</div>`;
        if (!recensionePubblicata(f)) return '';
        if (daSegnalare !== f.id) return secondario('recensione-segnala', 'Segnala a Baxi', { cls: 'mt-8', attr: `data-id="${f.id}"` });
        return `<div class="mt-8">${menu('motivoRecensione', 'Motivo della segnalazione', MOTIVI_RECENSIONE.map(x => [x, x]))}${azioni([secondario('recensione-annulla', 'Annulla', { cls: '' }), pulsante('recensione-conferma', 'Conferma segnalazione', { cls: '' })], 'mt-8')}</div>`;
      };
      const html = f => `<div class="plan"><div class="data-row">${linkScheda(f.matricola)}<span class="data">${formatData(f.data)}</span></div>${stelle('Prodotto', f.prodotto)}${stelle('Servizio', f.servizio)}<div class="count-hint mt-4">${TEMI_FEEDBACK[f.tema]} · ${esc(f.nome)}</div><div class="mt-6">${f.segnalata ? chip('warn', 'Segnalata a Baxi') : chip(...STATI[f.stato])}</div>${f.commento ? `<p class="commento">${esc(f.commento)}</p>` : ''}${segnalazione(f)}</div>`;
      return card('Feedback dei clienti', recensioni.length ? `<div class="stat-grid">${statistica(media('prodotto'), 'prodotto (media su 5)')}${statistica(media('servizio'), 'servizio (media su 5)')}</div>${nota("Le medie contano solo le recensioni pubblicate: confermate dal cliente con l'email registrata e non segnalate a Baxi.")}${recensioni.slice(0, 8).map(html).join('')}` : vuoto('Nessun feedback ricevuto.'));
    },
    piani() {
      const c = centro(), pubblicati = c.piani_pubblicati;
      const testata = `<div class="card"><h1>Piani di manutenzione</h1><p class="lede m-0">${esc(c.nome)} — fino a 3 configurazioni, visibili agli utenti senza piano.</p><p class="m-0 mt-10">${pubblicati ? chip('ok', 'Pubblicati e bloccati') : chip('warn', 'Bozza: non visibile ai clienti')}</p></div>`;
      if (pubblicati) {
        const prezzo = p => (!c.mostra_prezzi ? 'Prezzo nascosto ai clienti (su richiesta)' : p.prezzo ? prezzoPiano(p) : 'Prezzo su richiesta');
        return testata + piani.map(p => card(esc(p.nome), nota(prezzo(p)) + elenco([...descrPiano(p), ...p.servizi]))).join('') + secondario('piani-riapri', 'Riapri per modifiche');
      }
      const avviso = '<div class="alert info m-0 mb-16">Le modifiche valgono per i nuovi contratti: chi ha già un piano attivo o richiesto mantiene le condizioni originali. Per aggiornare un cliente apri la scheda della sua caldaia, dopo che ha firmato il nuovo contratto.</div>';
      return testata + avviso + piani.map(modificaPianoHtml).join('') + (piani.length < MAX_PIANI ? secondario('piano-aggiungi', '+ Aggiungi configurazione') : '') +
        `<div class="card">${gruppo([spunta('prezziToggle', 'Mostra i prezzi dei piani ai clienti. Se disattivato il cliente vede "su richiesta".', { attiva: c.mostra_prezzi })])}</div>` +
        secondario('piani-salva', 'Salva bozza', { cls: 'btn-block mt-10' }) + pulsante('piani-pubblica', 'Pubblica piani', { cls: 'btn-block mt-10' }) + '<div class="count-hint" id="msg" role="status"></div>';
    },
    baxi() {
      const bloccati = centro().piani_pubblicati;
      const html = (b, i) => `<div class="plan"><strong>${b.nome}</strong><div class="count-hint mt-2 mb-6">${b.descr}</div>${elenco(descrPiano(b), '')}${bloccati ? '<div class="count-hint">Riapri i piani per aggiungere proposte.</div>' : secondario('baxi-aggiungi', 'Aggiungi alle mie proposte', { attr: `data-i="${i}"` })}</div>`;
      const sostituzione = daSostituire && `<div class="alert warn"><strong>Hai già 3 proposte.</strong> Quale vuoi sostituire con "${esc(daSostituire.nome)}"?<div class="pulsanti mt-8">${piani.map((p, i) => secondario('baxi-sostituisci', `Proposta ${i + 1}: ${esc(p.nome)}`, { cls: '', attr: `data-i="${i}"` })).join('')}${secondario('baxi-annulla', 'Annulla', { cls: '' })}</div></div>`;
      return card('Baxi consiglia', nota('Proposte pensate da Baxi. Aggiungendole copi solo i parametri predefiniti (servizi, orari, urgenze, ricambi): il prezzo lo imposti tu e puoi modificarle liberamente.') + BAXI_CONSIGLIA.map(html).join('') + (sostituzione || '') + '<div class="count-hint" id="bxMsg" role="status"></div>');
    },
    installatori() {
      const { tipo } = centro(), html = i => `<div class="data-row"><span>${esc(i.ragione)}<br><small>${esc(i.referente)} · ${esc(i.telefono)}</small></span><span class="v">${esc(i.piva)}</span></div>`;
      const aggiunta = tipo === 'CAT' ? `<h3>Aggiungi un installatore</h3>${campo('nsRag', 'Ragione sociale')}${affiancati(campo('nsRef', 'Referente'), campo('nsPiva', 'Partita IVA'))}${affiancati(campoTel('nsTel', 'Telefono'), campoEmail('nsMail', 'Email'))}${secondario('installatore-aggiungi', 'Aggiungi installatore', { cls: 'btn-block mt-12' })}<div class="count-hint">Potrai sceglierlo nella prima accensione e nella rottamazione.</div>`
        : `<div class="count-hint">${tipo === 'Appalto' ? 'Come appalto commerciale puoi avere come installatore solo te stesso.' : 'Gli installatori sono quelli collegati da Baxi: non si possono aggiungere.'}</div>`;
      return card('I tuoi installatori', `<p class="m-0 mb-10">${chip('ok', tipo)}</p>${installatoriDelCentro(centroId).map(html).join('') || nota('Nessun installatore.', '')}${aggiunta}`);
    },
    team() {
      const RUOLI_AGGIUNGIBILI = ['tecnico', 'amministrativo'].map(r => [r, RUOLI[r]]), gestisce = io.ruolo === 'master';
      const html = t => {
        const modificabile = gestisce && t.ruolo !== 'master', attr = nome => `data-membro="${t.id}" data-contatto="${nome}"`;
        const ruolo = modificabile ? `<select data-ruolo="${t.id}" aria-label="Ruolo di ${esc(t.nome)}">${opzioni(RUOLI_AGGIUNGIBILI, t.ruolo)}</select>` : chip(t.ruolo === 'master' ? 'ok' : 'neutro', RUOLI[t.ruolo]);
        return `<div class="plan"><div class="data-row centrata"><strong>${esc(t.nome)}${t.id === io.id ? ' (tu)' : ''}</strong><span class="comandi">${ruolo}</span></div>` +
          (modificabile ? affiancati(campoEmail(`mail-${t.id}`, 'Email', { valore: t.email, attr: attr('email') }), campoTel(`tel-${t.id}`, 'Telefono', { valore: t.telefono, attr: attr('telefono') })) + secondario('membro-rimuovi', 'Rimuovi dal team', { cls: 'mt-8', attr: `data-id="${t.id}"` })
            : `<div class="count-hint mt-4">${esc(t.email || '—')} · ${esc(t.telefono || '—')}</div>`) + '</div>';
      };
      const aggiunta = `<h3>Nuovo membro</h3>${affiancati(campo('newName', 'Nome e cognome *'), menu('newRole', 'Ruolo *', RUOLI_AGGIUNGIBILI))}${affiancati(campoEmail('newMail', 'Email *'), campoTel('newTel', 'Telefono *'))}${pulsante('membro-aggiungi', 'Aggiungi al team', { cls: 'btn-block mt-12' })}<div class="count-hint">Il centro ha un solo master: riceve tutte le email del centro. L'impiegato amministrativo vede l'area master ma non gestisce il team.</div>`;
      return card('Team del centro', teamDelCentro(centroId).map(html).join('') + (gestisce ? aggiunta : nota('Solo il master può modificare il team.', '')));
    },
    storico() {
      const quando = t => new Date(t).toLocaleString(window.LANG === 'en' ? 'en-GB' : 'it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      const html = a => voce(`<strong>${esc(a.azione)}</strong>${[a.dettaglio, a.matricola, a.chi].filter(Boolean).map(x => `<br><small>${esc(x)}</small>`).join('')}`, `<span class="data">${quando(a.t)}</span>`);
      return card('Storico modifiche', nota('Visibile solo ai master.') + (auditDelCentro(centroId).slice(-40).reverse().map(html).join('') || vuoto('Nessuna modifica registrata.')));
    }
  };
  function modificaPianoHtml(p, i) {
    const SI_NO = [['no', 'No'], ['si', 'Sì']], siNo = v => (v ? 'si' : 'no'), id = c => `piano${i}-${c}`;
    const scelta = (c, etichetta, voci, selezionata) => menu(id(c), etichetta, voci, { selezionata, attr: `data-f="${c}"` });
    return `<div class="card" data-piano="${i}">${campo(id('nome'), 'Nome piano', { valore: p.nome, attr: 'data-f="nome"' })}
      <label>Servizi inclusi</label>${gruppo(SERVIZI.map(s => `<label><input type="checkbox" data-f="servizi" value="${s}"${p.servizi.includes(s) ? ' checked' : ''}>${s}</label>`))}
      ${scelta('man', 'Manutenzione ordinaria', [['ufficio', "In orari d'ufficio"], ['libera', "All'orario scelto dal cliente"]], p.man)}
      ${scelta('urg', 'Urgenze (senza acqua calda / riscaldamento)', [['giorno', 'Intervento in giornata'], ['48h', 'Entro 48 ore']], p.urg)}
      ${affiancati(scelta('dom', 'Anche di domenica (inverno)', SI_NO, siNo(p.dom)), scelta('ricambi', 'Ricambi gratis dopo garanzia', SI_NO, siNo(p.ricambi)))}
      ${campo(id('prezzo'), 'Prezzo €/anno (vuoto = su richiesta)', { valore: p.prezzo ?? '', attr: 'data-f="prezzo" inputmode="numeric"' })}
      ${secondario('piano-elimina', 'Elimina', { cls: 'btn-block mt-14', attr: `data-i="${i}"` })}</div>`;
  }

  const riquadri = Object.fromEntries(Object.keys(SEZIONI).map(nome => { const div = document.createElement('div'); div.id = nome; pagina.append(div); return [nome, div]; }));
  /** Ridisegna le sezioni indicate e lo storico, che cambia a ogni operazione. */
  function disegna(...nomi) { [...nomi, 'storico'].forEach(n => { riquadri[n].innerHTML = SEZIONI[n](); }); }

  // --- azioni -------------------------------------------------------------------
  const nuovoPiano = dati => ({ id: nuovoId('p'), dom: false, ricambi: false, prezzo: null, ...dati });
  function rispondi(id, stato) { rispondiRichiestaAvvio(id, stato); disegna('richieste', 'statistiche'); }
  function salvaBozzaPiani(messaggio) { salvaPiani(centroId, piani); disegna('piani', 'baxi'); $('bxMsg').textContent = messaggio; }

  const AZIONI = {
    'richiesta-accetta': b => rispondi(b.dataset.id, 'accettata'),
    'richiesta-rifiuta': b => rispondi(b.dataset.id, 'rifiutata'),

    'coupon-richiedi': () => { const qta = +valore('cpQta'); richiediCoupon(centroId, qta); disegna('coupon'); $('cpMsg').textContent = `Richiesta di ${qta} coupon inviata a Baxi.`; },
    'coupon-evadi': b => { evadiRichiestaCoupon(b.dataset.id); disegna('coupon'); },

    'segnalazione-prendi': b => { prendiInCarico(b.dataset.m, +b.dataset.ix); disegna('segnalazioni', 'statistiche'); },
    'segnalazione-motivo': b => { inChiusura = { matricola: b.dataset.m, ix: +b.dataset.ix }; disegna('segnalazioni'); },
    'segnalazione-annulla': () => { inChiusura = null; disegna('segnalazioni'); },
    'segnalazione-chiudi': () => {
      const motivo = valore('motivoSel'), note = valore('motivoNote'), altro = motivo === 'Altro';
      richiedi(!altro || note, 'Indica il motivo della chiusura.');
      chiudiSegnalazione(inChiusura.matricola, inChiusura.ix, note ? motivo + (altro ? ': ' : ' — ') + note : motivo);
      inChiusura = null;
      disegna('segnalazioni', 'statistiche');
    },

    'recensione-segnala': b => { daSegnalare = b.dataset.id; disegna('feedback'); $('motivoRecensione').focus(); },
    'recensione-annulla': () => { daSegnalare = null; disegna('feedback'); },
    'recensione-conferma': () => { segnalaFeedback(centroId, daSegnalare, valore('motivoRecensione')); daSegnalare = null; disegna('feedback'); },

    excel: () => { $('xlsxMsg').textContent = "Demo: l'export Excel arriverà con la versione collegata a Microsoft Dynamics."; },

    'piano-aggiungi': () => { piani.push(nuovoPiano({ nome: 'Nuovo piano', servizi: [SERVIZI[0]], man: 'ufficio', urg: '48h' })); disegna('piani'); },
    'piano-elimina': b => { piani.splice(b.dataset.i, 1); disegna('piani'); },
    'piani-salva': () => { salvaPiani(centroId, piani); disegna(); $('msg').textContent = 'Bozza salvata. Per renderla visibile ai clienti, pubblica i piani.'; },
    'piani-pubblica': () => {
      richiedi(piani.length, 'Aggiungi almeno un piano prima di pubblicare.');
      if (!confirm('Dopo la pubblicazione i piani sono visibili ai clienti e bloccati: per modificarli dovrai riaprirli. Pubblicare?')) return;
      daSostituire = null;
      salvaPiani(centroId, piani);
      pubblicaPiani(centroId, true);
      disegna('piani', 'baxi');
    },
    'piani-riapri': () => {
      if (!confirm('Riaprendo i piani i clienti non li vedranno finché non li pubblichi di nuovo. Continuare?')) return;
      pubblicaPiani(centroId, false);
      disegna('piani', 'baxi');
    },

    'baxi-aggiungi': b => {
      const { descr, ...dati } = BAXI_CONSIGLIA[b.dataset.i], proposta = nuovoPiano({ ...dati, origine: 'baxi' });
      if (piani.length >= MAX_PIANI) { daSostituire = proposta; disegna('baxi'); return; }
      piani.push(proposta);
      salvaBozzaPiani(`La proposta "${proposta.nome}" è stata aggiunta alle tue proposte (imposta il prezzo e salva).`);
    },
    'baxi-sostituisci': b => {
      const i = +b.dataset.i, { nome } = daSostituire;
      piani[i] = daSostituire;
      daSostituire = null;
      salvaBozzaPiani(`La proposta ${i + 1} è stata sostituita con "${nome}".`);
    },
    'baxi-annulla': () => { daSostituire = null; disegna('baxi'); },

    'installatore-aggiungi': () => {
      const dati = { ragione: valore('nsRag'), referente: valore('nsRef'), piva: valore('nsPiva'), telefono: valore('nsTel'), email: valore('nsMail') };
      richiedi(dati.ragione && dati.referente && dati.piva && dati.telefono, 'Compila ragione sociale, referente, partita IVA e telefono.');
      aggiungiInstallatore(centroId, dati);
      disegna('installatori');
    },
    'membro-aggiungi': () => {
      const nome = valore('newName'), email = valore('newMail'), telefono = valore('newTel');
      richiedi(nomeValido(nome), 'Inserisci nome e cognome.');
      richiedi(emailValida(email), 'Inserisci un indirizzo email valido.');
      richiedi(telefonoValido(telefono), 'Inserisci un numero di telefono valido.');
      aggiungiMembro(centroId, { nome, ruolo: valore('newRole'), email, telefono });
      disegna('team');
    },
    'membro-rimuovi': b => { if (confirm('Rimuovere questo membro dal team?')) { rimuoviMembro(centroId, b.dataset.id); disegna('team'); } }
  };

  /** Gli errori compaiono accanto al pulsante o al campo che li ha causati. */
  function esegui(elemento, azione) {
    pagina.querySelectorAll('.form-err').forEach(e => e.remove());
    conErrori(() => azione(elemento), m => mostraErrore(elemento, m));
  }
  function cambiaContatto(campoContatto) {
    const { membro, contatto } = campoContatto.dataset, valoreNuovo = campoContatto.value.trim();
    if (contatto === 'email') richiedi(emailValida(valoreNuovo), 'Email non valida: la modifica non è stata salvata.');
    else richiedi(telefonoValido(valoreNuovo), 'Telefono non valido: la modifica non è stata salvata.');
    aggiornaMembro(centroId, membro, { [contatto]: valoreNuovo });
    disegna();
  }

  pagina.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (b) esegui(b, AZIONI[b.dataset.act]);
  });
  pagina.addEventListener('input', e => {
    const box = e.target.closest('[data-piano]'), f = e.target.dataset.f, v = e.target.value;
    if (!box || !f) return;
    piani[box.dataset.piano][f] = f === 'servizi' ? [...box.querySelectorAll('[data-f=servizi]:checked')].map(x => x.value) : f === 'prezzo' ? parseInt(v, 10) || null : f === 'dom' || f === 'ricambi' ? v === 'si' : v;
  });
  pagina.addEventListener('change', e => {
    if (e.target.id === 'prezziToggle') { mostraPrezzi(centroId, e.target.checked); disegna(); }
    if (e.target.dataset.ruolo) { aggiornaMembro(centroId, e.target.dataset.ruolo, { ruolo: e.target.value }); disegna('team'); }
    if (e.target.dataset.contatto) esegui(e.target, cambiaContatto);
  });
  disegna(...Object.keys(SEZIONI).filter(n => n !== 'storico'));
});
