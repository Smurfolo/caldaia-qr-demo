/* Accesso ai dati. DEMO: tutto vive in localStorage, sotto un'unica chiave.
   Per collegare Microsoft Dynamics si riscrive solo questo file: pagine e regole chiamano queste funzioni.

   Ogni operazione passa da modificaDb(): legge, modifica e salva in un colpo solo. Se qualcosa va storto
   (regola non rispettata, memoria piena) non viene salvato nulla. */

const DB_KEY = 'caldaie_qr_demo_v18';
const BOZZE_KEY = 'caldaia_bozze_v1';
const MAX_AUDIT = 300;

function scrivi(chiave, dati) {
  try { localStorage.setItem(chiave, JSON.stringify(dati)); }
  catch (e) { throw new ErroreUtente('Spazio esaurito sul dispositivo: non è stato salvato nulla.'); }
}
function resetDb() {
  const db = creaSeed();
  scrivi(DB_KEY, db);
  return db;
}
function getDb() {
  try {
    const db = JSON.parse(localStorage.getItem(DB_KEY));
    if (db) return congelaPiani(db);
  } catch (e) { console.warn('Dati demo illeggibili: vengono ripristinati.', e); }
  return resetDb();
}
/** Dati salvati prima della v19: del piano attivo o richiesto c'era solo l'id. Si congelano le condizioni in vigore adesso. */
function congelaPiani(db) {
  for (const c of Object.values(db.caldaie)) {
    const copia = id => structuredClone(trovaCentro(db, c.centro_id)?.piani.find(p => p.id === id));
    if (typeof c.piano_attivo === 'string') {
      const piano = copia(c.piano_attivo);
      c.piano_attivo = piano ? { piano, dal: null } : null;
    }
    if (c.richiesta_piano?.piano_id) {
      const { piano_id, ...richiesta } = c.richiesta_piano, piano = copia(piano_id);
      c.richiesta_piano = piano ? { ...richiesta, piano } : null;
    }
  }
  return db;
}
function modificaDb(fn) {
  const db = getDb(), risultato = fn(db);
  scrivi(DB_KEY, db);
  return risultato;
}
/** Voce dello storico modifiche del centro. */
function registra(db, centroId, azione, dettaglio = '', matricola = '', chi = attore().nome) {
  db.audit.push({ t: new Date().toISOString(), centro_id: centroId, chi, azione, dettaglio, matricola });
  if (db.audit.length > MAX_AUDIT) db.audit.shift();
}

// --- letture ------------------------------------------------------------
function getCentro(id) { return getDb().centri.find(c => c.id === id) || null; }
function getCaldaia(matricola) { const { caldaie } = getDb(); return Object.hasOwn(caldaie, matricola) ? caldaie[matricola] : null; }
function caldaieDelCentro(centroId) { return Object.values(getDb().caldaie).filter(c => c.centro_id === centroId); }
function richiestaPerMatricola(m) { return getDb().richieste_avvio.filter(r => r.matricola === m).pop() || null; }
function richiesteDelCentro(centroId) { return getDb().richieste_avvio.filter(r => r.centro_id === centroId); }
function auditDelCentro(centroId) { return getDb().audit.filter(a => a.centro_id === centroId); }
function feedbackDelCentro(centroId) {
  const db = getDb(), altri = (db.feedback_centri || []).filter(f => f.centro_id === centroId);
  return Object.values(db.caldaie).filter(c => c.centro_id === centroId).flatMap(c => (c.feedback || []).map(f => ({ ...f, matricola: c.matricola }))).concat(altri).sort((a, b) => b.data.localeCompare(a.data));
}
/** Un appalto ha come unico installatore se stesso. */
function installatoriDelCentro(centroId) {
  const db = getDb(), c = db.centri.find(x => x.id === centroId);
  if (c.tipo === 'Appalto') return [{ id: 'self-' + c.id, ragione: c.nome, referente: c.nome, telefono: c.telefono, email: c.email, piva: c.piva || '' }];
  return db.installatori.filter(i => i.centri.includes(centroId));
}
/** DEMO: "vicino" significa stesse prime due cifre del CAP. */
function centriPerCap(cap) {
  const zona = String(cap).trim().slice(0, 2), lontano = c => (c.cap.slice(0, 2) === zona ? 0 : 1);
  return getDb().centri.sort((a, b) => lontano(a) - lontano(b));
}
function centriPerPosizione(lat, lng) {
  return getDb().centri.map(c => ({ c, km: distanzaKm(lat, lng, c.lat, c.lng) })).sort((a, b) => a.km - b.km).map(x => x.c);
}

// --- matricole ----------------------------------------------------------
function censisci(db, matricole) {
  const nuove = matricole.filter(m => !Object.hasOwn(db.caldaie, m));
  nuove.forEach(m => { db.caldaie[m] = nuovaCaldaia(m); });
  return nuove.length;
}
/** Aggiunge le matricole che mancano e restituisce quante erano nuove. */
function registraMatricole(matricole) { return modificaDb(db => censisci(db, matricole)); }

// --- primo avviamento ---------------------------------------------------
function creaRichiestaAvvio(dati) {
  modificaDb(db => {
    db.richieste_avvio.push({ id: nuovoId('r'), data: oggi(), stato: 'in attesa', ...dati });
    registra(db, dati.centro_id, 'Nuova richiesta di avviamento', dati.nome, dati.matricola, dati.da_installatore ? `${dati.da_installatore.referente} (installatore)` : 'Cliente');
  });
}
function rispondiRichiestaAvvio(id, stato) {
  modificaDb(db => {
    const r = db.richieste_avvio.find(x => x.id === id);
    r.stato = stato;
    registra(db, r.centro_id, `Richiesta di avviamento ${stato}`, r.nome, r.matricola);
  });
}
function registraPrimaAccensione(m, p) {
  modificaDb(db => {
    const centro = db.centri.find(c => c.id === p.centro_id);
    const c = db.caldaie[m] = nuovaCaldaia(m, {
      tipo: p.tipo, codice_prodotto: p.codiceProdotto, centro_id: p.centro_id,
      utente: { nome: p.nomeCliente, posizione: p.posizione, email: p.emailCliente },
      data_installazione: p.dataInstallazione, data_avviamento: p.dataAvviamento,
      prima_accensione: { installatore: p.installatore, conformita: true, foto: p.foto, firma: p.firma, firma_tecnico: p.firmaTecnico, tecnico: p.tecnico, data: p.dataAvviamento, consenso: { privacy: true, marketing: p.marketing } }
    });
    db.richieste_avvio.filter(r => r.matricola === m && (r.stato === 'accettata' || (r.stato === 'in attesa' && r.centro_id === p.centro_id)))
      .forEach(r => { r.stato = 'completata'; });
    if (centro.tipo === 'CAT') salvaInstallatore(db, p.installatore, centro.id);
    accreditaPunti(db, p.installatore.piva, PUNTI_PRIMA_ACCENSIONE, 'Prima accensione ' + m);
    if (p.garanziaBaxi) attivaGaranzia(db, c, 'prima-accensione');
    registra(db, centro.id, 'Prima accensione registrata', `Cliente ${p.nomeCliente}`, m);
  });
}

// --- bozze offline: prime accensioni firmate senza rete -----------------
function offlineSimulato() { return sessionStorage.getItem('caldaia_sim_offline') === '1'; }
function isOffline() { return offlineSimulato() || !navigator.onLine; }
function simulaOffline(attivo) { sessionStorage.setItem('caldaia_sim_offline', attivo ? '1' : '0'); }
function getBozze() { try { return JSON.parse(localStorage.getItem(BOZZE_KEY)) || []; } catch (e) { return []; } }
function bozzeDelCentro(centroId) { return getBozze().filter(b => b.centro_id === centroId); }
function salvaBozza(matricola, payload) {
  const bozza = { id: nuovoId('b'), matricola, centro_id: payload.centro_id, creata: new Date().toISOString(), locked: true, payload };
  try { scrivi(BOZZE_KEY, [...getBozze(), bozza]); }
  catch (e) { throw new ErroreUtente('Spazio esaurito sul dispositivo: riduci il numero di foto.'); }
}
function eliminaBozza(id) { scrivi(BOZZE_KEY, getBozze().filter(b => b.id !== id)); }
/** Registra la prima accensione della bozza e restituisce la bozza inviata. */
function inviaBozza(id) {
  const b = getBozze().find(x => x.id === id);
  richiedi(!isOffline(), 'Sei ancora offline: la bozza resta salvata sul dispositivo.');
  richiedi(!getCaldaia(b.matricola)?.centro_id, 'Questa caldaia risulta già attivata: la bozza non può essere inviata.');
  registraPrimaAccensione(b.matricola, b.payload);
  eliminaBozza(id);
  return b;
}

// --- cliente e proprietario ---------------------------------------------
function confermaCliente(m) {
  modificaDb(db => {
    const c = db.caldaie[m];
    c.cliente_confermato = true;
    registra(db, c.centro_id, 'Dati cliente confermati', '', m);
  });
}
/** I contatti del vecchio proprietario restano solo nello storico interno; le richieste aperte si annullano. */
function cambioProprietario(m, p) {
  modificaDb(db => {
    const c = db.caldaie[m], prima = c.utente;
    (c.proprietari ??= []).push({ nome: prima.nome, posizione: prima.posizione, fino_al: p.data });
    c.utente = { nome: p.nome, posizione: p.posizione || prima.posizione, telefono: p.telefono, email: p.email };
    c.consenso_proprietario = { privacy: true, marketing: p.marketing, raccolto_da: p.operatore, data: p.data };
    c.cliente_confermato = false;
    c.richiesta_piano = null;
    c.richiesta_gb = null;
    c.segnalazioni = c.segnalazioni.map(({ data, codice, stato }) => ({ data, codice, stato }));
    if (!p.mantieniPiano) c.piano_attivo = null;
    registra(db, c.centro_id, 'Cambio proprietario', `Da ${prima.nome} a ${p.nome} (piano di manutenzione ${p.mantieniPiano ? 'mantenuto' : 'chiuso'})`, m);
  });
}
function rottama(m, info) {
  modificaDb(db => {
    const c = db.caldaie[m];
    c.stato = 'rottamata';
    c.rottamazione = { data: oggi(), ...info };
    if (info.tipo === 'baxi') censisci(db, [info.matricola]);
    registra(db, c.centro_id, 'Caldaia rottamata', { baxi: `Sostituita con Baxi ${info.matricola}`, altro: `Sostituita con ${info.descrizione}` }[info.tipo] || 'Nessuna sostituzione', m);
  });
}

// --- segnalazioni, messaggi, interventi ---------------------------------
function segnalaRisolta(m, codice) {
  modificaDb(db => { db.caldaie[m].segnalazioni.push({ id: nuovoId('g'), data: oggi(), codice, stato: STATI_SEGNALAZIONE.autonoma }); });
}
/** Messaggio o segnalazione dal portale. Restituisce la mail (simulata) per il centro: righe = [tipo, testo]. */
function inviaRichiesta(m, r) {
  return modificaDb(db => {
    const c = db.caldaie[m], centro = db.centri.find(x => x.id === c.centro_id), guasto = r.tipo === 'guasto';
    const diverso = !stessoRichiedente(c, r.nome, r.email);
    c.messaggi.push({ data: oggi(), tipo: r.tipo, nome: r.nome, email: r.email, diverso, oggetto: r.oggetto, privacy: true });
    if (guasto) c.segnalazioni.push({ id: nuovoId('g'), data: oggi(), codice: r.codice, stato: STATI_SEGNALAZIONE.inviata, descrizione: r.testo, contatto: r.telefono, nome: r.nome, email: r.email, diverso, privacy: true });
    registra(db, centro.id, guasto ? 'Segnalazione guasto ricevuta' : 'Messaggio del cliente ricevuto', diverso ? 'Richiedente diverso dal proprietario' : '', m, 'Cliente');
    const righe = [['intro', `Richiesta ricevuta dal portale per la caldaia ${m} (${c.tipo || '—'}).`], ['rich', `Richiedente: ${r.nome} <${r.email}>`]];
    if (diverso) righe.push(['avviso', `AVVISO: la richiesta è stata fatta da una persona diversa dal proprietario registrato (${c.utente.nome}).`]);
    if (r.codice) righe.push(['cod', `Codice errore: ${r.codice}`]);
    if (r.telefono) righe.push(['tel', `Telefono: ${r.telefono}`]);
    righe.push(['msg', `Messaggio: ${r.testo || '—'}`]);
    return { a: centro.email, oggetto: r.oggetto, righe };
  });
}
function cambiaStatoSegnalazione(db, m, ix, stato, motivo) {
  const c = db.caldaie[m], g = c.segnalazioni[ix];
  g.stato = stato;
  if (motivo) g.motivo_chiusura = motivo;
  registra(db, c.centro_id, stato === STATI_SEGNALAZIONE.inCarico ? 'Segnalazione presa in carico' : 'Segnalazione chiusa', [g.codice, motivo && 'Motivo: ' + motivo].filter(Boolean).join(' — '), m);
}
function prendiInCarico(m, ix) { modificaDb(db => cambiaStatoSegnalazione(db, m, ix, STATI_SEGNALAZIONE.inCarico)); }
function chiudiSegnalazione(m, ix, motivo) { modificaDb(db => cambiaStatoSegnalazione(db, m, ix, STATI_SEGNALAZIONE.chiusa, motivo)); }
/** Registra l'intervento e, se indicata, chiude la segnalazione collegata. */
function registraIntervento(m, intervento, ixSegnalazione = null) {
  modificaDb(db => {
    const c = db.caldaie[m];
    c.interventi.push(intervento);
    registra(db, c.centro_id, 'Intervento registrato', intervento.tipo, m);
    intervento.ricambi.filter(r => r.straordinario).forEach(r => registra(db, c.centro_id, 'Richiesta ricambio straordinario', `${r.qta} × ${r.descrizione}`, m));
    if (ixSegnalazione !== null) cambiaStatoSegnalazione(db, m, ixSegnalazione, STATI_SEGNALAZIONE.chiusa, 'Relazione di intervento');
  });
}

// --- recensioni -----------------------------------------------------------
/** Si pubblica solo la recensione inviata dall'email registrata per la caldaia, e solo dopo la conferma via email.
    Limite demo contro gli abusi: una al giorno per caldaia e indirizzo. Restituisce { id, stato }. */
function inviaFeedback(m, f) {
  return modificaDb(db => {
    const c = db.caldaie[m], email = f.email.toLowerCase(), elenco = c.feedback ??= [], registrata = email === String(c.utente.email ?? '').trim().toLowerCase();
    const recensione = { id: nuovoId('f'), data: oggi(), ...f, email, diverso: !registrata, stato: registrata ? 'da_confermare' : 'non_verificata' };
    richiedi(!elenco.some(x => x.email === email && x.data === oggi()), 'Hai già inviato un feedback oggi per questa caldaia. Potrai inviarne un altro domani.');
    elenco.push(recensione);
    registra(db, c.centro_id, 'Feedback del cliente ricevuto', `Prodotto ${f.prodotto}/5 · servizio ${f.servizio}/5`, m, 'Cliente');
    return { id: recensione.id, stato: recensione.stato };
  });
}
function confermaFeedback(m, id) {
  modificaDb(db => {
    const c = db.caldaie[m];
    Object.assign(c.feedback.find(f => f.id === id), { stato: 'confermata', confermata: oggi() });
    registra(db, c.centro_id, 'Recensione confermata dal cliente via email', '', m, 'Cliente');
  });
}
function segnalaFeedback(centroId, id, motivo) {
  modificaDb(db => {
    const c = Object.values(db.caldaie).find(x => x.centro_id === centroId && x.feedback?.some(f => f.id === id));
    const f = c ? c.feedback.find(x => x.id === id) : db.feedback_centri.find(x => x.id === id && x.centro_id === centroId);
    f.segnalata = { data: oggi(), da: attore().nome, motivo };
    registra(db, centroId, 'Recensione segnalata a Baxi', motivo, c ? c.matricola : f.matricola);
  });
}

// --- piani di manutenzione ----------------------------------------------
// Richieste e contratti contengono una copia del piano: se poi il centro lo modifica o lo elimina,
// per quel cliente valgono le condizioni originali finché non firma un nuovo contratto (aggiornaPiano).
function trovaCentro(db, id) { return db.centri.find(c => c.id === id); }
function richiediPiano(m, pianoId, prefs, conGaranzia) {
  modificaDb(db => {
    const c = db.caldaie[m], piano = trovaCentro(db, c.centro_id).piani.find(p => p.id === pianoId);
    c.richiesta_piano = { piano, data: oggi(), prefs, gb: conGaranzia };
    registra(db, c.centro_id, 'Richiesta piano di manutenzione', 'Piano ' + piano.nome, m, 'Cliente');
  });
}
/** Conferma il piano richiesto; con un coupon attiva anche la Copertura ricambi estesa. */
function confermaPiano(m, coupon = null) {
  modificaDb(db => {
    const c = db.caldaie[m];
    c.piano_attivo = { piano: c.richiesta_piano.piano, dal: oggi() };
    c.richiesta_piano = null;
    registra(db, c.centro_id, 'Piano di manutenzione confermato', '', m);
    if (coupon !== null) attivaGaranzia(db, c, 'contratto', coupon);
  });
}
function rifiutaPiano(m) {
  modificaDb(db => {
    const c = db.caldaie[m];
    c.richiesta_piano = null;
    registra(db, c.centro_id, 'Piano di manutenzione rifiutato', '', m);
  });
}
/** Il cliente ha firmato un nuovo contratto: le sue condizioni diventano quelle attuali del piano scelto. */
function aggiornaPiano(m, pianoId) {
  modificaDb(db => {
    const c = db.caldaie[m], prima = c.piano_attivo.piano, piano = pianiAlternativi(prima, trovaCentro(db, c.centro_id)).find(p => p.id === pianoId);
    richiedi(piano, 'Scegli il nuovo piano.');
    c.piano_attivo = { piano, dal: oggi() };
    registra(db, c.centro_id, 'Piano di manutenzione aggiornato', `Da "${prima.nome}" (${prezzoPiano(prima)}) a "${piano.nome}" (${prezzoPiano(piano)})`, m);
  });
}
function salvaPiani(centroId, piani) {
  modificaDb(db => {
    trovaCentro(db, centroId).piani = piani;
    registra(db, centroId, 'Piani di manutenzione aggiornati');
  });
}
function pubblicaPiani(centroId, pubblica) {
  modificaDb(db => {
    trovaCentro(db, centroId).piani_pubblicati = pubblica;
    registra(db, centroId, pubblica ? 'Piani pubblicati' : 'Piani riaperti per modifiche');
  });
}
function mostraPrezzi(centroId, mostra) {
  modificaDb(db => {
    trovaCentro(db, centroId).mostra_prezzi = mostra;
    registra(db, centroId, mostra ? 'Prezzi mostrati ai clienti' : 'Prezzi nascosti ai clienti ("su richiesta")');
  });
}

// --- Copertura ricambi estesa e coupon ---------------------------------------------
function attivaGaranzia(db, c, canale, codice = null) {
  const conCoupon = canale === 'contratto';
  if (conCoupon) {
    richiedi(codice, "Scegli un coupon della Copertura ricambi estesa dall'elenco.");
    const coupon = db.coupon[codice];
    richiedi(coupon && coupon.centro_id === c.centro_id, 'Coupon non disponibile per questo centro assistenza.');
    richiedi(!coupon.matricola, 'Questo coupon è già stato usato.');
    richiedi(idoneitaGaranziaBaxi(c).ok, 'Copertura ricambi estesa non attivabile su questa caldaia.');
    Object.assign(coupon, { matricola: c.matricola, data: oggi(), da: attore().nome });
  }
  c.richiesta_gb = null;
  c.garanzia_baxi = { nome: GARANZIA_BAXI.nome, inizio: c.data_avviamento, fine: aggiungiMesi(c.data_avviamento, GARANZIA_BAXI.mesi), canale, coupon: codice, attivata: oggi(), da: attore().nome };
  registra(db, c.centro_id, 'Copertura ricambi estesa attivata', conCoupon ? 'Con il contratto di manutenzione · coupon ' + codice : 'Alla prima accensione', c.matricola);
}
function attivaGaranziaConCoupon(m, codice) { modificaDb(db => attivaGaranzia(db, db.caldaie[m], 'contratto', codice)); }
function richiediGaranziaBaxi(m) {
  modificaDb(db => {
    const c = db.caldaie[m];
    c.richiesta_gb = { data: oggi() };
    registra(db, c.centro_id, 'Copertura ricambi estesa richiesta dal cliente', '', m, c.utente.nome);
  });
}
function couponDelCentro(centroId) {
  return Object.entries(getDb().coupon).filter(([, x]) => x.centro_id === centroId).map(([codice, x]) => ({ codice, ...x })).sort((a, b) => a.codice.localeCompare(b.codice));
}
function couponLiberi(centroId) { return couponDelCentro(centroId).filter(x => !x.matricola); }
function richiesteCoupon(centroId) { return getDb().richieste_coupon.filter(r => r.centro_id === centroId); }
function richiediCoupon(centroId, qta) {
  modificaDb(db => {
    db.richieste_coupon.push({ id: nuovoId('rc'), centro_id: centroId, qta, data: oggi(), da: attore().nome, stato: 'in attesa' });
    registra(db, centroId, 'Coupon per la Copertura ricambi estesa richiesti a Baxi', qta + ' coupon');
  });
}
/** Solo demo: simula Baxi che assegna i nuovi codici al centro. */
function evadiRichiestaCoupon(id) {
  modificaDb(db => {
    const r = db.richieste_coupon.find(x => x.id === id);
    const ultimo = Math.max(0, ...Object.keys(db.coupon).map(k => parseInt(k.replace(/\D/g, ''), 10)));
    for (let i = 1; i <= r.qta; i++) db.coupon[codiceCoupon(ultimo + i)] = couponLibero(r.centro_id);
    Object.assign(r, { stato: 'evasa', evasa: oggi() });
    registra(db, r.centro_id, 'Coupon per la Copertura ricambi estesa assegnati da Baxi', r.qta + ' coupon', '', 'Baxi');
  });
}

// --- installatori -------------------------------------------------------
/** La partita IVA identifica l'installatore: se esiste già viene aggiornato e collegato al centro. */
function salvaInstallatore(db, { ragione, referente, email, telefono, piva }, centroId) {
  let x = db.installatori.find(i => i.piva === piva);
  if (!x) db.installatori.push(x = { id: nuovoId('i'), centri: [] });
  Object.assign(x, { ragione, referente, email, telefono, piva });
  if (!x.centri.includes(centroId)) x.centri.push(centroId);
}
function aggiungiInstallatore(centroId, dati) {
  modificaDb(db => {
    salvaInstallatore(db, dati, centroId);
    registra(db, centroId, 'Installatore aggiunto', dati.ragione);
  });
}
function accreditaPunti(db, piva, punti, testo) {
  const x = db.installatori.find(i => i.piva === piva);
  if (!x) return;
  x.punti ??= { totale: 0, anno: 0, movimenti: [] };
  x.punti.totale += punti;
  x.punti.anno += punti;
  x.punti.movimenti.unshift({ data: oggi(), testo, punti });
}

// --- team del centro ----------------------------------------------------
function teamDelCentro(centroId) { return getDb().tecnici.filter(t => t.centro_id === centroId); }
/** dati: { nome, ruolo, email, telefono } */
function aggiungiMembro(centroId, dati) {
  modificaDb(db => {
    db.tecnici.push({ id: nuovoId('t'), centro_id: centroId, ...dati });
    registra(db, centroId, 'Membro aggiunto al team');
  });
}
function aggiornaMembro(centroId, id, dati) {
  modificaDb(db => {
    Object.assign(db.tecnici.find(t => t.id === id), dati);
    registra(db, centroId, dati.ruolo ? 'Ruolo modificato' : 'Contatti del membro aggiornati');
  });
}
/** Firma registrata una volta nel profilo e aggiunta a relazioni di intervento e certificati. */
function salvaFirmaTecnico(id, firma) {
  modificaDb(db => {
    const t = db.tecnici.find(x => x.id === id);
    Object.assign(t, { firma, firma_data: oggi() });
    registra(db, t.centro_id, 'Firma del tecnico registrata', t.nome);
  });
}
function rimuoviMembro(centroId, id) {
  modificaDb(db => {
    db.tecnici = db.tecnici.filter(t => t.id !== id);
    registra(db, centroId, 'Membro rimosso dal team');
  });
}
