/* ---------------------------------------------------------------
   Data layer — DEMO ONLY.
   Everything lives in localStorage under one key. When this gets
   wired to Microsoft Dynamics, replace the functions in this file
   (getDb / saveDb / getCaldaia / assegnaCentro / registraCaldaia)
   with real API calls — nothing in index.html / caldaia.html needs
   to change, they only call these functions.
------------------------------------------------------------------ */

const DB_KEY = 'caldaie_qr_demo_v18';

const SEED = {
  centri: [
    {
      id: 'centro-rossi',
      nome: 'Rossi Termoidraulica',
      email: 'baxi.service@baxi.it',
      telefono: '0424517800',
      cap: '36061',
      comune: 'Bassano del Grappa (VI)',
      lat: 45.7669, lng: 11.7379
    },
    {
      id: 'centro-verdi',
      nome: 'Verdi Caldaie & Clima',
      email: 'baxi.service@baxi.it',
      telefono: '0424517800',
      cap: '36063',
      comune: 'Marostica (VI)',
      lat: 45.7486, lng: 11.6497
    },
    {
      id: 'centro-bianchi',
      nome: 'Bianchi Service',
      email: 'baxi.service@baxi.it',
      telefono: '0424517800',
      cap: '36100',
      comune: 'Vicenza (VI)',
      lat: 45.5469, lng: 11.5464
    }
  ],
  tecnici: [
    { centro_id: 'centro-rossi', nome: 'Luca Rossi' },
    { centro_id: 'centro-verdi', nome: 'Elena Verdi' }
  ],
  caldaie: {
    'CH-2024-0091': {
      matricola: 'CH-2024-0091',
      tipo: 'Baxi Luna Classic 24 kW',
      centro_id: 'centro-rossi',
      utente: { nome: 'Mario Bianchi', posizione: 'Via Roma 12, Bassano del Grappa (VI)' },
      data_installazione: '2024-03-14',
      data_avviamento: '2024-03-15',
      interventi: [
        { data: '2024-11-02', tipo: 'Manutenzione ordinaria', tecnico: 'Luca Rossi' },
        { data: '2025-11-05', tipo: 'Controllo fumi', tecnico: 'Luca Rossi' }
      ],
      garanzia: { attiva: true, scadenza: '2029-03-15' }
    },
    'CH-2023-0044': {
      matricola: 'CH-2023-0044',
      tipo: 'Baxi Luna Century 24 kW',
      centro_id: null,
      utente: null,
      data_installazione: null,
      data_avviamento: null,
      interventi: [],
      garanzia: { attiva: false, scadenza: null }
    }
  }
};

function getDb() {
  const raw = localStorage.getItem(DB_KEY);
  if (!raw) {
    localStorage.setItem(DB_KEY, JSON.stringify(SEED));
    return JSON.parse(JSON.stringify(SEED));
  }
  try {
    return migraDb(JSON.parse(raw));
  } catch (e) {
    localStorage.setItem(DB_KEY, JSON.stringify(SEED));
    return JSON.parse(JSON.stringify(SEED));
  }
}

function saveDb(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function resetDb() {
  localStorage.setItem(DB_KEY, JSON.stringify(SEED));
}

function getCentro(centroId) {
  const db = getDb();
  return db.centri.find(c => c.id === centroId) || null;
}

function getCaldaia(matricola) {
  const db = getDb();
  return db.caldaie[matricola] || null;
}

function elencoCentriOrdinatiPerVicinanza(cap) {
  const db = getDb();
  // Demo: stessi primi 2 numeri di CAP = "vicino". Non è geografia vera,
  // ma abbastanza per far vedere la logica prima di collegare Dynamics.
  const prefix = (cap || '').slice(0, 2);
  return [...db.centri].sort((a, b) => {
    const aMatch = a.cap.slice(0, 2) === prefix ? 0 : 1;
    const bMatch = b.cap.slice(0, 2) === prefix ? 0 : 1;
    return aMatch - bMatch;
  });
}

function distanzaKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function elencoCentriPerPosizione(lat, lng) {
  const db = getDb();
  return [...db.centri]
    .map(c => ({ ...c, distanza: distanzaKm(lat, lng, c.lat, c.lng) }))
    .sort((a, b) => a.distanza - b.distanza);
}

function collegaCentro(matricola, centroId) {
  const db = getDb();
  if (!db.caldaie[matricola]) return;
  db.caldaie[matricola].centro_id = centroId;
  saveDb(db);
}

function registraPrimaAccensione(matricola, dati) {
  const db = getDb();
  const prev = db.caldaie[matricola] || {};
  db.caldaie[matricola] = {
    matricola, marchio: prev.marchio || 'baxi', piano_attivo: null, richiesta_piano: null, segnalazioni: [], garanzia_baxi: null, stato: 'attiva',
    tipo: dati.tipo,
    centro_id: dati.centro_id,
    utente: { nome: dati.nomeCliente, posizione: dati.posizione },
    data_installazione: dati.dataInstallazione,
    data_avviamento: dati.dataAvviamento,
    interventi: [],
    garanzia: { attiva: false, scadenza: null }
  };
  (db.richieste_avvio || []).filter(r => r.matricola === matricola && r.stato === 'accettata').forEach(r => { r.stato = 'completata'; });
  saveDb(db);
}

function aggiungiIntervento(matricola, intervento) {
  const db = getDb();
  if (!db.caldaie[matricola]) return;
  db.caldaie[matricola].interventi.push(intervento);
  saveDb(db);
}

function formatData(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function getParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

/* ---- v2: marchi, ruoli, piani manutenzione, alberi guasto (DEMO) ---- */
const BRANDS = { baxi: { nome: 'Baxi', page: 'caldaia.html' } };
const SERVIZI = ['Manutenzione annuale ordinaria', 'Analisi fumi', 'Pronto intervento 7/7', 'Ricambi inclusi (no elettronica)', 'Linea telefonica prioritaria', 'Pulizia scambiatore', 'Verifica sicurezza e taratura'];
const TEMPI = ['4 ore', '24 ore', '48 ore', '72 ore', '5 giorni lavorativi'];
SEED.tecnici = [
  { id: 't1', nome: 'Luca Rossi', centro_id: 'centro-rossi', ruolo: 'master' },
  { id: 't2', nome: 'Marco Neri', centro_id: 'centro-rossi', ruolo: 'tecnico' },
  { id: 't3', nome: 'Elena Verdi', centro_id: 'centro-verdi', ruolo: 'master' }
];
SEED.centri[0].piani = [
  { id: 'p1', nome: 'Base', servizi: [SERVIZI[0], SERVIZI[1]], tempo: '72 ore', prezzo: 89 },
  { id: 'p2', nome: 'Comfort', servizi: [SERVIZI[0], SERVIZI[1], SERVIZI[5], SERVIZI[4]], tempo: '48 ore', prezzo: 149 },
  { id: 'p3', nome: 'Premium', servizi: SERVIZI.slice(), tempo: '4 ore', prezzo: 249 }
];
SEED.centri[1].piani = [{ id: 'p1', nome: 'Standard', servizi: [SERVIZI[0], SERVIZI[6]], tempo: '24 ore', prezzo: 119 }];
SEED.centri[2].piani = [];
Object.values(SEED.caldaie).forEach(c => Object.assign(c, { marchio: 'baxi', piano_attivo: null, richiesta_piano: null, segnalazioni: [] }));
const ALBERI = {
  E10: { nome: 'Pressione acqua bassa', start: 'q1', n: {
    q1: { t: 'Il manometro indica meno di 0,8 bar?', si: 'q2', no: 'tec' },
    q2: { t: 'Hai un rubinetto di carico accessibile sotto la caldaia?', si: 'a1', no: 'tec' },
    a1: { t: 'Apri lentamente il rubinetto fino a 1–1,5 bar (a freddo), richiudilo e premi reset. Il codice è sparito?', si: 'ok', no: 'tec' } } },
  E01: { nome: 'Mancata accensione / blocco', start: 'q0', n: {
    q0: { t: 'Senti odore di gas?', si: 'gas', no: 'q1' },
    q1: { t: 'Il rubinetto del gas è aperto (leva parallela al tubo)?', si: 'q2', no: 'a0' },
    a0: { t: 'Aprilo, poi premi reset una volta. La caldaia riparte?', si: 'ok', no: 'tec' },
    q2: { t: 'Premi reset una volta e attendi 2 minuti. La caldaia riparte?', si: 'ok', no: 'tec' } } },
  E02: { nome: 'Sovratemperatura', start: 'q1', n: {
    q1: { t: 'Alcuni radiatori sono aperti (valvole non tutte chiuse)?', si: 'a2', no: 'a1' },
    a1: { t: 'Apri alcune valvole, attendi che la caldaia si raffreddi e premi reset. Riparte?', si: 'ok', no: 'tec' },
    a2: { t: 'Attendi 10 minuti che si raffreddi e premi reset. Riparte?', si: 'ok', no: 'tec' } } }
};
function mutaCaldaia(m, fn) { const db = getDb(); if (db.caldaie[m]) { fn(db.caldaie[m]); saveDb(db); } }
function aggiungiSegnalazione(m, s) { mutaCaldaia(m, c => { (c.segnalazioni = c.segnalazioni || []).push({ id: 'g' + Date.now() + Math.floor(Math.random() * 1000), data: new Date().toISOString().slice(0, 10), ...s }); }); }
function salvaPiani(centroId, piani) { const db = getDb(); db.centri.find(c => c.id === centroId).piani = piani; saveDb(db); }

/* ---- v3: richieste avviamento, scadenze, matricole censite ---- */
SEED.richieste_avvio = [];
const GIORNO = 864e5;
const isoOff = g => new Date(Date.now() + g * GIORNO).toISOString().slice(0, 10);
SEED.caldaie['CH-2024-0091'].interventi[1].data = isoOff(-350);
function addMonths(iso, n) { const d = new Date(iso + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); }
function giorniA(iso) { return Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(new Date().toISOString().slice(0, 10) + 'T00:00:00Z')) / GIORNO); }
function isManutenzione(i) { return i.tipo === 'Manutenzione ordinaria'; }
function prossimaManutenzione(c) { const ref = (c.interventi || []).filter(isManutenzione).map(i => i.data).sort().pop() || c.data_avviamento; return ref ? addMonths(ref, 12) : null; }
function statoScadenza(iso) {
  if (!iso) return null; const g = giorniA(iso);
  return { data: iso, giorni: g, cls: g <= 60 ? 'warn' : 'ok', testo: g < 0 ? `scaduta da ${-g} giorni` : g === 0 ? 'scade oggi' : `tra ${g} giorni` };
}
function creaRichiestaAvvio(r) { const db = getDb(); db.richieste_avvio = db.richieste_avvio || []; const x = { id: 'r' + Date.now() + Math.floor(Math.random() * 1000), data: new Date().toISOString().slice(0, 10), stato: 'in attesa', ...r }; db.richieste_avvio.push(x); saveDb(db); return x; }
function richiestaPerMatricola(m) { const l = (getDb().richieste_avvio || []).filter(r => r.matricola === m); return l.length ? l[l.length - 1] : null; }
function aggiornaRichiesta(id, stato) { const db = getDb(), r = (db.richieste_avvio || []).find(x => x.id === id); if (r) { r.stato = stato; saveDb(db); } }
function registraMatricole(list, marchio) {
  const db = getDb(); let n = 0;
  list.forEach(m => { if (!db.caldaie[m]) { db.caldaie[m] = { matricola: m, marchio, tipo: null, centro_id: null, utente: null, data_installazione: null, data_avviamento: null, interventi: [], garanzia: { attiva: false, scadenza: null }, piano_attivo: null, richiesta_piano: null, segnalazioni: [], garanzia_baxi: null, stato: 'attiva' }; n++; } });
  saveDb(db); return n;
}

/* ---- v4: contatti, piani strutturati, semaforo ricambi, estensioni, installatori, bozze offline, rottamazione ---- */
const CONTATTO = { tel: '0424517800', mail: 'baxi.service@baxi.it' };
const GARANZIA_CONV_MESI = 24; // demo: durata garanzia convenzionale
// Copertura ricambi estesa (DEMO): copertura fino a 5 anni dall'avviamento, valida solo con la manutenzione annuale.
// Si attiva in due modi: alla prima accensione (spunta + conferma) oppure insieme al contratto di manutenzione
// entro la fine del secondo anno dall'avviamento, con un codice coupon. Durate e coupon sono segnaposto.
const GARANZIA_BAXI = { nome: 'Copertura ricambi estesa', mesi: 60, entroMesi: 24 };
SEED.coupon = { 'BAXI-GB-0001': null, 'BAXI-GB-0002': null, 'BAXI-GB-0003': null, 'BAXI-GB-0004': null, 'BAXI-GB-0005': null }; // null = libero, altrimenti matricola su cui è stato usato
const _p = (id, nome, servizi, man, urg, dom, ricambi, prezzo) => ({ id, nome, servizi, man, urg, dom, ricambi, prezzo });
SEED.centri[0].piani = [
  _p('p1', 'Base', [SERVIZI[0], SERVIZI[1]], 'ufficio', '48h', false, false, 89),
  _p('p2', 'Comfort', [SERVIZI[0], SERVIZI[1], SERVIZI[5]], 'libera', '48h', false, false, 149),
  _p('p3', 'Premium', SERVIZI.slice(), 'libera', 'giorno', true, true, 249)];
SEED.centri[1].piani = [_p('p1', 'Standard', [SERVIZI[0], SERVIZI[6]], 'ufficio', 'giorno', false, false, 119)];
SEED.caldaie['CH-2024-0091'].garanzia_baxi = { nome: 'Copertura ricambi estesa', inizio: '2024-03-15', fine: '2029-03-15', canale: 'prima-accensione', coupon: null, attivata: '2024-03-15', da: 'Luca Rossi' };
SEED.caldaie['CH-2021-0123'] = {
  matricola: 'CH-2021-0123', marchio: 'baxi', tipo: 'Baxi Luna Classic 28 kW', centro_id: 'centro-rossi',
  utente: { nome: 'Giulia Conti', posizione: 'Via Marconi 8, Bassano del Grappa (VI)' },
  data_installazione: '2021-02-10', data_avviamento: '2021-02-12',
  interventi: [{ data: isoOff(-420), tipo: 'Manutenzione ordinaria', tecnico: 'Marco Neri' }],
  garanzia: { attiva: false, scadenza: null }, piano_attivo: null, richiesta_piano: null, segnalazioni: [],
  garanzia_baxi: { nome: 'Copertura ricambi estesa', inizio: '2021-02-12', fine: '2026-02-12', canale: 'prima-accensione', coupon: null, attivata: '2021-02-12', da: 'Marco Neri' },
  prima_accensione: { installatore: { ragione: 'Termo Installazioni Bianchi', referente: 'Paolo Bianchi', email: CONTATTO.mail, telefono: CONTATTO.tel, piva: '01234567890' }, conformita: true, foto: [], firma: null, data: '2021-02-12' }
};
Object.values(SEED.caldaie).forEach(c => { c.garanzia_baxi = c.garanzia_baxi || null; c.stato = c.stato || 'attiva'; });
SEED.installatori = [{ id: 'i1', ragione: 'Termo Installazioni Bianchi', referente: 'Paolo Bianchi', email: CONTATTO.mail, telefono: CONTATTO.tel, piva: '01234567890', centri: ['centro-rossi'] }];

function descrPiano(p) {
  return [`Manutenzione ordinaria: ${p.man === 'libera' ? "all'orario scelto da te" : "in orari d'ufficio"}`, `Urgenze: ${p.urg === 'giorno' ? 'intervento in giornata' : 'entro 48 ore'}`, `Urgenze anche di domenica (inverno): ${p.dom ? 'sì' : 'no'}`, `Ricambi gratuiti anche dopo la garanzia: ${p.ricambi ? 'sì' : 'no'}`];
}
function valutaPiano(p, q) {
  const n = [];
  if (q.man === 'libera' && p.man !== 'libera') n.push("manutenzione all'orario che vuoi");
  if (q.urg === 'giorno' && p.urg !== 'giorno') n.push('urgenze in giornata');
  if (q.dom && !p.dom) n.push('domenica in inverno');
  if (q.ricambi && !p.ricambi) n.push('ricambi gratuiti dopo la garanzia');
  return { mancanti: n, ok: 4 - n.length };
}
function ordinaPiani(piani, q) { return piani.map(p => ({ p, v: valutaPiano(p, q) })).sort((a, b) => b.v.ok - a.v.ok || ((a.p.prezzo || 1e9) - (b.p.prezzo || 1e9))); }

function coperturaRicambi(c) {
  if (!c.data_avviamento) return { cls: 'none', titolo: 'Garanzia non ancora attiva', dettaglio: 'La copertura parte dal primo avviamento.' };
  const g = garanziaConvenzionale(c), pm = prossimaManutenzione(c), manG = pm ? giorniA(pm) : 999;
  if (g.attiva) {
    if (g.rischio) return { cls: 'warn', titolo: 'Ricambi gratuiti, ma a rischio', dettaglio: `Garanzia convenzionale attiva fino al ${formatData(g.fine)}. Esegui la manutenzione obbligatoria del primo anno entro il ${formatData(g.scad1)} per non perderla.` };
    return { cls: 'ok', titolo: 'Ricambi gratuiti', dettaglio: `Garanzia convenzionale attiva fino al ${formatData(g.fine)}.` };
  }
  const gb = c.garanzia_baxi;
  if (g.decaduta) return { cls: 'bad', titolo: 'Ricambi a pagamento', dettaglio: gb ? 'Garanzia convenzionale e Copertura ricambi estesa decadute: manutenzione obbligatoria del primo anno non effettuata.' : 'Garanzia convenzionale decaduta: manutenzione obbligatoria del primo anno non effettuata.' };
  if (gb && giorniA(gb.fine) >= 0) {
    if (manG < 0) return { cls: 'bad', titolo: 'Ricambi a pagamento', dettaglio: 'Copertura ricambi estesa scaduta per manutenzione non effettuata.' };
    if (manG <= 60) return { cls: 'warn', titolo: 'Ricambi gratuiti, ma a rischio', dettaglio: `Copertura ricambi estesa attiva fino al ${formatData(gb.fine)}. Esegui la manutenzione entro il ${formatData(pm)} per non perdere la copertura.` };
    return { cls: 'ok', titolo: 'Ricambi gratuiti', dettaglio: `Copertura ricambi estesa attiva fino al ${formatData(gb.fine)}.` };
  }
  return { cls: 'bad', titolo: 'Ricambi a pagamento', dettaglio: gb ? 'Garanzia convenzionale e Copertura ricambi estesa terminate.' : 'Garanzia convenzionale terminata.' };
}
function semaforoHtml(c) {
  const s = coperturaRicambi(c), lamp = (k) => `<span class="lamp ${k} ${s.cls === k ? 'on' : ''}"></span>`;
  return `<div class="card semaforo ${s.cls}"><div class="lamps">${lamp('bad')}${lamp('warn')}${lamp('ok')}</div><div><h2 style="margin-bottom:4px">${s.titolo}</h2><p class="lede" style="margin:0">${s.dettaglio}</p></div></div>`;
}
function scadenzeHtml(c, centro) {
  const pm = prossimaManutenzione(c), sm = statoScadenza(pm); if (!sm) return '';
  const gb = c.garanzia_baxi, gcv = garanziaConvenzionale(c), gbIn = gb && giorniA(gb.fine) >= 0 && !(gcv && gcv.decaduta); let avviso = '';
  if (gbIn && gcv && !gcv.attiva && sm.giorni < 0) avviso = `<div class="alert bad"><strong>Copertura ricambi estesa scaduta per manutenzione non effettuata.</strong> La manutenzione annuale è in ritardo: i ricambi non sono più gratuiti.</div>`;
  else if (gbIn && sm.giorni <= 60) avviso = `<div class="alert warn"><strong>Attenzione:</strong> se la manutenzione non viene eseguita entro il ${formatData(pm)}, la Copertura ricambi estesa decade e i ricambi non saranno più gratuiti.</div>`;
  if (gcv && !gcv.fatta && !gcv.scaduta) {
    if (gcv.decaduta) avviso += `<div class="alert bad"><strong>Garanzia convenzionale decaduta.</strong> La manutenzione obbligatoria del primo anno non è stata effettuata.</div>`;
    else if (gcv.rischio) avviso += `<div class="alert warn"><strong>Attenzione:</strong> se la manutenzione obbligatoria del primo anno non viene eseguita entro il ${formatData(gcv.scad1)}, la garanzia convenzionale decade.</div>`;
  }
  const gs = gb && statoScadenza(gb.fine), ext = gb ? `<div class="data-row"><span class="k">Copertura ricambi estesa</span><span class="v">${formatData(gb.fine)}<br><span class="chip ${gs.cls}">${gs.testo}</span></span></div>` : '';
  return `<div class="card"><h2>Scadenze</h2><div class="data-row"><span class="k">Prossima manutenzione</span><span class="v">${formatData(pm)}<br><span class="chip ${sm.cls}">${sm.testo}</span></span></div>${ext}${avviso}${centro ? `<div class="count-hint" style="margin:14px 0 6px">Per prenotare la manutenzione:</div><div style="display:flex;gap:10px"><button class="btn btn-secondary" style="flex:1" data-act="scrivi-man">Scrivi</button><a class="btn btn-primary" style="flex:1" href="tel:${String(centro.telefono).replace(/\s/g, '')}">Chiama</a></div>` : ''}</div>`;
}
function richiediPiano(m, id, prefs, gb) { mutaCaldaia(m, c => { c.richiesta_piano = { piano_id: id, data: isoOff(0), prefs: prefs || null, gb: !!gb }; }); }
function rottama(m, info) { mutaCaldaia(m, c => { c.stato = 'rottamata'; c.rottamazione = { data: isoOff(0), ...info }; }); if (info.tipo === 'baxi' && info.matricola) registraMatricole([info.matricola], 'baxi'); }
function upsertInstallatore(i, centroId) {
  const db = getDb(); db.installatori = db.installatori || [];
  let x = db.installatori.find(y => y.piva && y.piva === i.piva);
  if (!x) { x = { id: 'i' + Date.now(), centri: [] }; db.installatori.push(x); }
  Object.assign(x, { ragione: i.ragione, referente: i.referente, email: i.email, telefono: i.telefono, piva: i.piva });
  if (!x.centri.includes(centroId)) x.centri.push(centroId);
  saveDb(db);
}
function completaPrimaAccensione(m, p) {
  registraPrimaAccensione(m, { nomeCliente: p.nomeCliente, posizione: p.posizione, tipo: p.tipo, dataInstallazione: p.dataInstallazione, dataAvviamento: p.dataAvviamento, centro_id: p.centro_id });
  mutaCaldaia(m, c => { c.prima_accensione = { installatore: p.installatore, conformita: true, foto: p.foto || [], firma: p.firma, firma_tecnico: p.firmaTecnico || null, tecnico: p.tecnico || null, data: p.dataAvviamento, consenso: { privacy: true, marketing: !!p.marketing } }; if (c.utente) c.utente.email = p.emailCliente; c.codice_prodotto = p.codiceProdotto; c.cliente_confermato = true; c.messaggi = c.messaggi || []; });
  if ((getCentro(p.centro_id) || {}).tipo === 'CAT') upsertInstallatore(p.installatore, p.centro_id);
  accreditaPunti(p.installatore.piva, 50, 'Prima accensione ' + m);
  if (p.garanziaBaxi) attivaGaranziaBaxi(m, 'prima-accensione');
}
const BOZZE_KEY = 'caldaia_bozze_v1';
function getBozze() { try { return JSON.parse(localStorage.getItem(BOZZE_KEY) || '[]'); } catch (e) { return []; } }
function saveBozze(l) { try { localStorage.setItem(BOZZE_KEY, JSON.stringify(l)); return true; } catch (e) { return false; } }
function isOffline() { return sessionStorage.getItem('caldaia_sim_offline') === '1' || navigator.onLine === false; }

/* ---- v5: prezzi nascosti, Baxi consiglia, audit, approvazioni master, cambio proprietario ---- */
const ALTERNATIVE = ['Climatizzatore con funzione caldo', 'Stufa o riscaldamento elettrico', 'Camino o stufa a legna / pellet', "Scaldabagno elettrico per l'acqua calda", 'Posso stare da familiari o amici'];
const BAXI_CONSIGLIA = [
  { nome: 'Baxi Essenziale', descr: 'Il minimo per mantenere la garanzia in regola.', servizi: [SERVIZI[0], SERVIZI[1]], man: 'ufficio', urg: '48h', dom: false, ricambi: false },
  { nome: 'Baxi Comfort', descr: 'Manutenzione quando vuoi tu, con pulizia e verifica sicurezza.', servizi: [SERVIZI[0], SERVIZI[1], SERVIZI[5], SERVIZI[6]], man: 'libera', urg: '48h', dom: false, ricambi: false },
  { nome: 'Baxi Sempre Protetto', descr: 'Intervento in giornata, anche di domenica, ricambi gratuiti.', servizi: SERVIZI.slice(), man: 'libera', urg: 'giorno', dom: true, ricambi: true }
];
SEED.centri.forEach(c => { c.mostra_prezzi = true; });
SEED.audit = [];
SEED.caldaie['CH-2024-0091'].segnalazioni = [
  { data: isoOff(-40), codice: 'H.02.07', stato: 'risolta autonomamente' }, { data: isoOff(-25), codice: 'H.02.07', stato: 'risolta autonomamente' },
  { data: isoOff(-12), codice: 'H.01.14', stato: 'inviata al centro', descrizione: 'si ferma la sera', contatto: CONTATTO.tel }];
SEED.caldaie['CH-2021-0123'].segnalazioni = [
  { data: isoOff(-60), codice: 'H.03.02', stato: 'risolta autonomamente' }, { data: isoOff(-20), codice: 'E.01.04', stato: 'inviata al centro', descrizione: 'codice sul display', contatto: CONTATTO.tel },
  { data: isoOff(-5), codice: 'H.02.07', stato: 'risolta autonomamente' }];

function logAudit(centroId, azione, dettaglio, matr, chi) {
  const db = getDb(); db.audit = db.audit || [];
  db.audit.push({ t: new Date().toISOString(), centro_id: centroId, chi: chi || attore().nome, azione, dettaglio: dettaglio || '', matricola: matr || '' });
  if (db.audit.length > 300) db.audit.shift(); saveDb(db);
}
function decidiPiano(m, accetta) {
  mutaCaldaia(m, c => { if (accetta && c.richiesta_piano) c.piano_attivo = c.richiesta_piano.piano_id; c.richiesta_piano = null; });
  logAudit(getCaldaia(m).centro_id, accetta ? 'Piano di manutenzione confermato' : 'Piano di manutenzione rifiutato', '', m);
}
function cambioProprietario(m, p) {
  const prima = getCaldaia(m), vecchio = prima.utente ? prima.utente.nome : '—';
  mutaCaldaia(m, c => {
    (c.proprietari = c.proprietari || []).push({ nome: vecchio, posizione: c.utente && c.utente.posizione, fino_al: p.data });
    c.utente = { nome: p.nome, posizione: p.posizione || (c.utente && c.utente.posizione), telefono: p.telefono, email: p.email };
    c.consenso_proprietario = { privacy: true, marketing: !!p.marketing, raccolto_da: p.operatore, data: p.data };
    c.cliente_confermato = false;
    c.richiesta_piano = null;
    c.segnalazioni = (c.segnalazioni || []).map(s => ({ data: s.data, codice: s.codice, stato: s.stato }));
    if (!p.manteniContratti) c.piano_attivo = null;
  });
  logAudit(prima.centro_id, 'Cambio proprietario', `Da ${vecchio} a ${p.nome}${p.manteniContratti ? ' (piano di manutenzione mantenuto)' : ' (piano di manutenzione chiuso)'}`, m);
}
const _w = (n, f) => { const o = globalThis[n]; globalThis[n] = function (...a) { const r = o.apply(this, a); try { f(...a); } catch (e) { /* log non bloccante */ } return r; }; };
_w('aggiornaRichiesta', (id, st) => { const r = (getDb().richieste_avvio || []).find(x => x.id === id); if (r) logAudit(r.centro_id, `Richiesta di avviamento ${st}`, r.nome, r.matricola); });
_w('completaPrimaAccensione', (m, p) => logAudit(p.centro_id, 'Prima accensione registrata', `Cliente ${p.nomeCliente}`, m));
_w('aggiungiIntervento', (m, i) => logAudit(getCaldaia(m).centro_id, 'Intervento registrato', i.tipo, m));
_w('rottama', (m, i) => logAudit(getCaldaia(m).centro_id, 'Caldaia rottamata', i.tipo === 'baxi' ? 'Sostituita con Baxi ' + i.matricola : i.tipo === 'altro' ? 'Sostituita con ' + i.descrizione : 'Nessuna sostituzione', m));
_w('salvaPiani', cid => logAudit(cid, 'Piani di manutenzione aggiornati'));
_w('richiediPiano', (m, id) => logAudit(getCaldaia(m).centro_id, 'Richiesta piano di manutenzione', 'Piano ' + id, m, 'Cliente'));
_w('creaRichiestaAvvio', r => logAudit(r.centro_id, 'Nuova richiesta di avviamento', r.nome, r.matricola, r.da_installatore ? r.da_installatore.referente + ' (installatore)' : 'Cliente'));

/* ---- v6: sessione (login finto), aree separate ---- */
const SESSION_KEY = 'caldaia_session';
function getSession() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; } }
function setSession(x) { localStorage.setItem(SESSION_KEY, JSON.stringify(x)); }
function logout() { localStorage.removeItem(SESSION_KEY); }
function currentStaff() { const x = getSession(); return x && x.tipo === 'staff' ? (getDb().tecnici.find(t => t.id === x.id) || null) : null; }
function currentInstaller() { const x = getSession(); return x && x.tipo === 'installer' ? ((getDb().installatori || []).find(i => i.id === x.id) || null) : null; }
function attore() { return currentStaff() || { nome: '—', ruolo: 'cliente', centro_id: null }; }
function safeNext(n) { return /^[A-Za-z0-9\-]+\.html(\?[A-Za-z0-9=&%._\-]*)?$/.test(n || '') ? n : ''; }
function escHtml(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
function renderAuthBox(el) {
  if (!el) return;
  const here = location.pathname.split('/').pop() || 'index.html', full = here + location.search, st = currentStaff(), ins = currentInstaller();
  if (st) el.innerHTML = `<a href="staff.html">${escHtml(st.nome)}</a> · <a href="profilo.html">Profilo</a> · <a href="#" id="logoutLink">Esci</a>`;
  else if (ins) el.innerHTML = `<a href="installatore.html">${escHtml(ins.referente)}</a> · <a href="#" id="logoutLink">Esci</a>`;
  else el.innerHTML = `<a href="login.html?next=${encodeURIComponent(full)}">Accesso tecnici</a>`;
  const l = el.querySelector('#logoutLink');
  if (l) l.addEventListener('click', e => { e.preventDefault(); logout(); if (/^(index|caldaia)\.html$/.test(here)) location.reload(); else location.href = 'index.html'; });
}

/* ---- v7: caldaia Luna Classic (alberi di risoluzione per codice allarme) ---- */
SEED.caldaie['CH-2023-0310'] = {
  matricola: 'CH-2023-0310', marchio: 'baxi', tipo: 'Baxi Luna Classic 24 kW', centro_id: 'centro-rossi',
  utente: { nome: 'Franca Moretti', posizione: 'Via Verdi 3, Bassano del Grappa (VI)' },
  data_installazione: isoOff(-310), data_avviamento: isoOff(-300),
  interventi: [{ data: isoOff(-200), tipo: 'Manutenzione ordinaria', tecnico: 'Luca Rossi' }],
  garanzia: { attiva: false, scadenza: null }, garanzia_baxi: null, stato: 'attiva', piano_attivo: null, richiesta_piano: null, segnalazioni: [],
  prima_accensione: { installatore: { ragione: 'Termo Installazioni Bianchi', referente: 'Paolo Bianchi', email: CONTATTO.mail, telefono: CONTATTO.tel, piva: '01234567890' }, conformita: true, foto: [], firma: null, data: isoOff(-300) }
};

/* ---- v8: caldaia Luna Century ---- */
SEED.caldaie['CH-2022-0555'] = Object.assign(JSON.parse(JSON.stringify(SEED.caldaie['CH-2023-0310'])), {
  matricola: 'CH-2022-0555', tipo: 'Baxi Luna Century 28 kW', utente: { nome: 'Giorgio Basso', posizione: 'Via Cavour 21, Bassano del Grappa (VI)' }
});

/* ---- v9: pubblicazione piani, conferma cliente, messaggi cliente con controllo richiedente, installatori del centro, codice prodotto ---- */
SEED.centri.forEach(c => { c.piani_pubblicati = true; });
const _cp = { 'CH-2024-0091': 'PRD-71001', 'CH-2021-0123': 'PRD-71002', 'CH-2023-0310': 'PRD-73001', 'CH-2022-0555': 'PRD-73002' };
Object.values(SEED.caldaie).forEach(c => { c.cliente_confermato = c.matricola !== 'CH-2022-0555'; c.messaggi = c.messaggi || []; if (_cp[c.matricola]) c.codice_prodotto = _cp[c.matricola]; if (c.utente) c.utente.email = c.utente.email || CONTATTO.mail; });
SEED.installatori.push({ id: 'i2', ragione: 'Idraulica Neri Srl', referente: 'Carlo Neri', email: CONTATTO.mail, telefono: CONTATTO.tel, piva: '09876543210', centri: ['centro-rossi', 'centro-verdi'] });
SEED.installatori.push({ id: 'i3', ragione: 'Verdi Impianti', referente: 'Sara Verdi', email: CONTATTO.mail, telefono: CONTATTO.tel, piva: '05555555555', centri: ['centro-verdi'] });
function nomeValido(n) { return String(n || '').trim().split(/\s+/).filter(Boolean).length >= 2; }
function emailValida(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim()); }
function verificaRichiedente(c, nome, email) { const n = x => String(x || '').trim().toLowerCase().replace(/\s+/g, ' '), u = c.utente || {}; return n(nome) === n(u.nome) && n(email) === n(u.email); }
function inviaRichiesta(m, r) {
  const c = getCaldaia(m), centro = getCentro(c.centro_id), diverso = !verificaRichiedente(c, r.nome, r.email);
  const righe = [['intro', `Richiesta ricevuta dal portale per la caldaia ${m} (${c.tipo || '—'}).`], ['rich', `Richiedente: ${r.nome} <${r.email}>`]];
  if (diverso) righe.push(['avviso', `AVVISO: la richiesta è stata fatta da una persona diversa dal proprietario registrato (${(c.utente || {}).nome || '—'}).`]);
  if (r.codice) righe.push(['cod', `Codice errore: ${r.codice}`]);
  if (r.telefono) righe.push(['tel', `Telefono: ${r.telefono}`]);
  righe.push(['msg', `Messaggio: ${r.testo || '—'}`]);
  mutaCaldaia(m, x => {
    (x.messaggi = x.messaggi || []).push({ data: isoOff(0), tipo: r.tipo, nome: r.nome, email: r.email, diverso, oggetto: r.oggetto, privacy: true });
    if (r.tipo === 'guasto') (x.segnalazioni = x.segnalazioni || []).push({ id: 'g' + Date.now() + Math.floor(Math.random() * 1000), data: isoOff(0), codice: r.codice, stato: 'inviata al centro', descrizione: r.testo, contatto: r.telefono, nome: r.nome, email: r.email, diverso, privacy: true });
  });
  logAudit(c.centro_id, r.tipo === 'guasto' ? 'Segnalazione guasto ricevuta' : 'Messaggio del cliente ricevuto', diverso ? 'Richiedente diverso dal proprietario' : '', m, 'Cliente');
  return { a: centro.email, oggetto: r.oggetto, righe, diverso };
}
function aggiornaSegnalazione(m, i, stato, motivo) {
  mutaCaldaia(m, c => { const g = c.segnalazioni && c.segnalazioni[i]; if (g) { g.stato = stato; if (motivo) g.motivo_chiusura = motivo; } });
  const c = getCaldaia(m); logAudit(c.centro_id, stato === 'in carico' ? 'Segnalazione presa in carico' : 'Segnalazione chiusa', [(c.segnalazioni[i] || {}).codice, motivo ? 'Motivo: ' + motivo : ''].filter(Boolean).join(' — '), m);
}
function confermaCliente(m) { mutaCaldaia(m, c => { c.cliente_confermato = true; }); logAudit(getCaldaia(m).centro_id, 'Dati cliente confermati', '', m); }
function pubblicaPiani(centroId, pub) { const db = getDb(); db.centri.find(c => c.id === centroId).piani_pubblicati = !!pub; saveDb(db); logAudit(centroId, pub ? 'Piani pubblicati' : 'Piani riaperti per modifiche'); }
function installatoriDelCentro(cid) {
  const c = getCentro(cid) || {};
  if (c.tipo === 'Appalto') return [{ id: 'self-' + cid, ragione: c.nome, referente: c.nome, telefono: c.telefono, email: c.email, piva: c.piva || '', self: true }];
  return (getDb().installatori || []).filter(i => (i.centri || []).includes(cid));
}
function aggiungiInstallatore(cid, i) { const c = getCentro(cid); if (!c || c.tipo !== 'CAT') return false; upsertInstallatore(i, cid); logAudit(cid, 'Installatore aggiunto', i.ragione); return true; }

/* ---- v10: Luna Team (punti dimostrativi) e richieste inviate dagli installatori ---- */
SEED.installatori.forEach(x => { x.punti = { totale: 0, anno: 0, movimenti: [] }; });
Object.assign(SEED.installatori.find(x => x.id === 'i1'), { punti: { totale: 1250, anno: 480, movimenti: [
  { data: isoOff(-12), testo: 'Prima accensione CH-2021-0123', punti: 50 }, { data: isoOff(-40), testo: 'Bonus formazione', punti: 100 }, { data: isoOff(-75), testo: 'Prima accensione CH-2023-0310', punti: 50 }] } });
Object.assign(SEED.installatori.find(x => x.id === 'i2'), { punti: { totale: 640, anno: 90, movimenti: [{ data: isoOff(-30), testo: 'Bonus formazione', punti: 90 }] } });
function accreditaPunti(piva, n, testo) {
  const db = getDb(), x = (db.installatori || []).find(y => y.piva === piva); if (!x) return;
  x.punti = x.punti || { totale: 0, anno: 0, movimenti: [] }; x.punti.totale += n; x.punti.anno += n; x.punti.movimenti.unshift({ data: isoOff(0), testo, punti: n }); saveDb(db);
}

/* ---- v11: tipi di centro, regola manutenzione primo anno, SCMA, Baxi Più 10, segnalazioni aperte ---- */
const TIPI_CENTRO = ['CAT', 'Appalto', 'Centro Servizi'];
SEED.centri[0].tipo = 'CAT'; SEED.centri[1].tipo = 'Appalto'; SEED.centri[1].piva = '04444444444'; SEED.centri[2].tipo = 'Centro Servizi';
SEED.tecnici.push({ id: 't4', nome: 'Anna Bianchi', centro_id: 'centro-bianchi', ruolo: 'master' });
Object.assign(SEED.installatori.find(x => x.id === 'i1'), { tipo: 'lunateam' });
Object.assign(SEED.installatori.find(x => x.id === 'i2'), { tipo: 'libero', centri: ['centro-rossi', 'centro-bianchi'] });
Object.assign(SEED.installatori.find(x => x.id === 'i3'), { tipo: 'centro-servizi', centri: ['centro-bianchi'] });
SEED.caldaie['CH-2024-0091'].interventi[1] = { data: isoOff(-350), tipo: 'Manutenzione ordinaria', tecnico: 'Luca Rossi' };
const _b = JSON.parse(JSON.stringify(SEED.caldaie['CH-2023-0310']));
SEED.caldaie['CH-2025-0777'] = Object.assign(_b, { matricola: 'CH-2025-0777', tipo: 'Baxi Luna Century 28 kW', utente: { nome: 'Elisa Fontana', posizione: 'Via Dante 7, Bassano del Grappa (VI)', email: CONTATTO.mail }, data_installazione: isoOff(-410), data_avviamento: isoOff(-400), interventi: [], codice_prodotto: 'PRD-74001' });
_b.prima_accensione.data = isoOff(-400);
const MOTIVI_CHIUSURA = ['Risolto telefonicamente', 'Intervento eseguito', 'Non coperto da garanzia', 'Segnalazione duplicata', 'Altro'];
// Elenchi SCMA (Symptom, Componenti, Mode, Action) DIMOSTRATIVI: da sostituire con i codici ufficiali
const SCMA = {
  S: [['S01', 'Nessuna accensione / blocco'], ['S02', 'Rumorosità anomala'], ['S03', 'Perdita d\'acqua'], ['S04', 'Mancanza acqua calda sanitaria'], ['S05', 'Pressione impianto instabile'], ['S06', 'Codice errore sul display']],
  C: [['C01', 'Scheda elettronica'], ['C02', 'Scambiatore'], ['C03', 'Pompa di circolazione'], ['C04', 'Valvola gas'], ['C05', 'Sensore di temperatura (NTC)'], ['C06', 'Ventilatore']],
  M: [['M01', 'Guasto elettrico'], ['M02', 'Perdita / trafilamento'], ['M03', 'Ostruzione / incrostazione'], ['M04', 'Usura'], ['M05', 'Blocco meccanico']],
  A: [['A01', 'Riparato in loco'], ['A02', 'Sostituito'], ['A03', 'Regolato / tarato'], ['A04', 'Pulito'], ['A05', 'Reset / aggiornamento software']]
};
// Catalogo ricambi DIMOSTRATIVO: [codice, descrizione, componente SCMA suggerito]. Da sostituire con il listino ufficiale.
const RICAMBI_DEMO = [
  ['RC-710044', 'Scheda elettronica principale', 'C01'], ['RC-710120', 'Scheda display', 'C01'],
  ['RC-711250', 'Scambiatore primario', 'C02'], ['RC-711310', 'Scambiatore a piastre sanitario', 'C02'],
  ['RC-712005', 'Pompa di circolazione', 'C03'], ['RC-712080', 'Valvola gas', 'C04'],
  ['RC-713016', 'Sonda NTC mandata', 'C05'], ['RC-713017', 'Sonda NTC ritorno', 'C05'], ['RC-713040', 'Sonda NTC sanitario', 'C05'],
  ['RC-714100', 'Ventilatore', 'C06'], ['RC-715020', 'Elettrodo di accensione e rilevazione', ''],
  ['RC-715300', 'Motore valvola tre vie', ''], ['RC-715410', 'Pressostato acqua', ''],
  ['RC-715500', 'Vaso di espansione 8 l', ''], ['RC-715620', 'Kit guarnizioni', '']
];
function ricambiTesto(r) {
  if (!r) return '';
  if (typeof r === 'string') return r.replace(/\n/g, ', ');
  return r.map(x => `${x.qta} × ${x.codice ? x.codice + ' ' : ''}${x.descrizione}${x.scma ? ' (' + [x.scma.S, x.scma.C, x.scma.M, x.scma.A].join('·') + ')' : ''}${x.straordinario ? ' [richiesta straordinaria]' : ''}`).join(', ');
}
function garanziaConvenzionale(c) {
  if (!c.data_avviamento) return null;
  const fine = addMonths(c.data_avviamento, GARANZIA_CONV_MESI), scad1 = addMonths(c.data_avviamento, 12);
  const fatta = (c.interventi || []).some(i => isManutenzione(i) && i.data >= c.data_avviamento && i.data <= scad1);
  const scaduta = giorniA(fine) < 0, decaduta = !fatta && giorniA(scad1) < 0 && !scaduta;
  return { fine, scad1, fatta, scaduta, decaduta, attiva: !scaduta && !decaduta, rischio: !fatta && giorniA(scad1) >= 0 && giorniA(scad1) <= 60 };
}
function inGaranzia(c) { const s = coperturaRicambi(c).cls; return s === 'ok' || s === 'warn'; }
function segnalazioniAperte(c) { return (c.segnalazioni || []).map((g, i) => ({ g, i })).filter(x => x.g.stato === 'inviata al centro' || x.g.stato === 'in carico'); }
/* ---- v12: Copertura ricambi estesa (al posto delle estensioni) ---- */
// Può la caldaia ricevere la Copertura ricambi estesa insieme al contratto di manutenzione?
function idoneitaGaranziaBaxi(c) {
  if (!c || !c.data_avviamento) return { ok: false, motivo: 'La caldaia non è ancora stata avviata.' };
  if (c.garanzia_baxi) return { ok: false, motivo: 'Copertura ricambi estesa già attivata.' };
  const entro = addMonths(c.data_avviamento, GARANZIA_BAXI.entroMesi), g = garanziaConvenzionale(c);
  if (giorniA(entro) < 0) return { ok: false, entro, motivo: `Non più attivabile: il termine (fine del secondo anno dall'avviamento) è scaduto il ${formatData(entro)}.` };
  if (g && g.decaduta) return { ok: false, entro, motivo: 'Non attivabile: la manutenzione obbligatoria del primo anno non è stata effettuata.' };
  return { ok: true, entro };
}
function normCoupon(x) { return String(x || '').trim().toUpperCase().replace(/\s+/g, ''); }
function verificaCoupon(code, centroId) {
  const k = normCoupon(code), db = getDb(), cp = db.coupon || {};
  if (!k) return { ok: false, msg: 'Scegli un coupon della Copertura ricambi estesa dall\'elenco.' };
  if (!Object.prototype.hasOwnProperty.call(cp, k) || cp[k].centro_id !== centroId) return { ok: false, msg: 'Coupon non disponibile per questo centro assistenza.' };
  if (cp[k].matricola) return { ok: false, msg: 'Questo coupon è già stato usato.' };
  return { ok: true, code: k };
}
function attivaGaranziaBaxi(m, canale, coupon) {
  const db = getDb(), c = db.caldaie[m];
  if (!c || !c.data_avviamento || c.garanzia_baxi) return false;
  let k = null;
  if (canale === 'contratto') { const v = verificaCoupon(coupon, c.centro_id); if (!v.ok || !idoneitaGaranziaBaxi(c).ok) return false; k = v.code; Object.assign(db.coupon[k], { matricola: m, data: isoOff(0), da: attore().nome }); }
  c.richiesta_gb = null;
  c.garanzia_baxi = { nome: GARANZIA_BAXI.nome, inizio: c.data_avviamento, fine: addMonths(c.data_avviamento, GARANZIA_BAXI.mesi), canale, coupon: k, attivata: isoOff(0), da: attore().nome };
  saveDb(db);
  logAudit(c.centro_id, 'Copertura ricambi estesa attivata', canale === 'contratto' ? 'Con il contratto di manutenzione · coupon ' + k : 'Alla prima accensione', m);
  return true;
}

SEED.centri.push({ id: 'centro-veneta', nome: 'Termica Veneta', email: CONTATTO.mail, telefono: CONTATTO.tel, cap: '36016', comune: 'Thiene (VI)', lat: 45.7076, lng: 11.4802, tipo: 'CAT', piani: [], piani_pubblicati: false, mostra_prezzi: true });

/* ---- v14: coupon Copertura ricambi estesa assegnati da Baxi ai centri; il tecnico li sceglie da un elenco ---- */
// Ogni coupon appartiene a un centro: { centro_id, matricola (null = libero), data, da }
SEED.coupon = {}; SEED.richieste_coupon = [];
(function () { let n = 1; [['centro-rossi', 4], ['centro-verdi', 3], ['centro-bianchi', 3], ['centro-veneta', 3]].forEach(([cid, q]) => { for (let i = 0; i < q; i++) SEED.coupon['BAXI-GB-' + String(n++).padStart(4, '0')] = { centro_id: cid, matricola: null, data: null, da: null }; }); })();
// Converte i dati salvati con il vecchio formato (coupon globali digitati dal cliente)
function migraDb(db) {
  const cp = db.coupon || {};
  if (db.coupon && Object.values(cp).every(v => v && typeof v === 'object')) { db.richieste_coupon = db.richieste_coupon || []; return db; }
  const nuovo = JSON.parse(JSON.stringify(SEED.coupon));
  Object.entries(cp).forEach(([k, v]) => { if (typeof v === 'string') nuovo[k] = Object.assign(nuovo[k] || {}, { centro_id: (db.caldaie[v] || {}).centro_id || (nuovo[k] || {}).centro_id || null, matricola: v, data: null, da: null }); });
  db.coupon = nuovo; db.richieste_coupon = db.richieste_coupon || [];
  Object.values(db.caldaie || {}).forEach(c => { if (c.richiesta_piano && c.richiesta_piano.coupon) { c.richiesta_piano.gb = true; delete c.richiesta_piano.coupon; } });
  localStorage.setItem(DB_KEY, JSON.stringify(db));
  return db;
}
function couponCentro(cid) { return Object.entries(getDb().coupon || {}).filter(([, v]) => v.centro_id === cid).map(([k, v]) => Object.assign({ codice: k }, v)).sort((a, b) => a.codice.localeCompare(b.codice)); }
function couponLiberi(cid) { return couponCentro(cid).filter(x => !x.matricola); }
function richiediGaranziaBaxi(m) { mutaCaldaia(m, c => { c.richiesta_gb = { data: isoOff(0) }; }); const c = getCaldaia(m); logAudit(c.centro_id, 'Copertura ricambi estesa richiesta dal cliente', '', m, c.utente ? c.utente.nome : 'Cliente'); }
function richiediCouponBaxi(cid, qta) {
  const db = getDb(); (db.richieste_coupon = db.richieste_coupon || []).push({ id: 'rc' + Date.now(), centro_id: cid, qta, data: isoOff(0), da: attore().nome, stato: 'in attesa' }); saveDb(db);
  logAudit(cid, 'Coupon per la Copertura ricambi estesa richiesti a Baxi', qta + ' coupon');
}
// Solo demo: simula Baxi che evade la richiesta assegnando nuovi codici al centro
function evadiRichiestaCoupon(id) {
  const db = getDb(), r = (db.richieste_coupon || []).find(x => x.id === id); if (!r || r.stato !== 'in attesa') return;
  let n = Math.max(0, ...Object.keys(db.coupon).map(k => parseInt(k.replace(/\D/g, ''), 10) || 0));
  for (let i = 0; i < r.qta; i++) db.coupon['BAXI-GB-' + String(++n).padStart(4, '0')] = { centro_id: r.centro_id, matricola: null, data: null, da: null };
  r.stato = 'evasa'; r.evasa = isoOff(0); saveDb(db);
  logAudit(r.centro_id, 'Coupon per la Copertura ricambi estesa assegnati da Baxi', r.qta + ' coupon', '', 'Baxi');
}

/* ---- v15: feedback del cliente (prodotto e servizio, da 1 a 5 stelle) ---- */
SEED.caldaie['CH-2024-0091'].feedback = [{ id: 'f1', data: isoOff(-30), prodotto: 5, servizio: 4, tema: 'tecnici', commento: 'Tecnico puntuale e gentile, ha spiegato bene la manutenzione.', nome: 'Mario Bianchi', email: 'baxi.service@baxi.it', diverso: false, stato: 'confermata' }];
SEED.caldaie['CH-2021-0123'].feedback = [{ id: 'f2', data: isoOff(-8), prodotto: 3, servizio: 5, tema: 'caldaia', commento: 'La caldaia si ferma la sera, ma il centro mi ha richiamato subito.', nome: 'Giulia Conti', email: 'baxi.service@baxi.it', diverso: false, stato: 'confermata' }];
const TEMI_FEEDBACK = { tecnici: "L'operato dei tecnici", caldaia: 'Lo stato della caldaia', altro: 'Altro' };
// Limite demo contro gli abusi: un feedback al giorno per caldaia e indirizzo email.
function inviaFeedback(m, f) {
  const c = getCaldaia(m); if (!c) return { ok: false, msg: 'Caldaia non trovata.' };
  const k = String(f.email || '').trim().toLowerCase();
  if ((c.feedback || []).some(x => x.email === k && x.data === isoOff(0))) return { ok: false, msg: 'Hai già inviato un feedback oggi per questa caldaia. Potrai inviarne un altro domani.' };
  // Solo l'email registrata per la caldaia può pubblicare una recensione, e solo dopo la conferma dalla email
  const registrata = !!(c.utente && c.utente.email) && k === String(c.utente.email).trim().toLowerCase();
  const stato = registrata ? 'da_confermare' : 'non_verificata', id = 'f' + Date.now();
  mutaCaldaia(m, x => { (x.feedback = x.feedback || []).push({ id, data: isoOff(0), prodotto: f.prodotto, servizio: f.servizio, tema: f.tema, commento: f.commento || '', nome: f.nome, email: k, diverso: !registrata, stato }); });
  logAudit(c.centro_id, 'Feedback del cliente ricevuto', `Prodotto ${f.prodotto}/5 · servizio ${f.servizio}/5`, m, 'Cliente');
  return { ok: true, stato, id };
}
function feedbackDelCentro(cid) {
  return Object.values(getDb().caldaie).filter(c => c.centro_id === cid).flatMap(c => (c.feedback || []).map(f => Object.assign({ matricola: c.matricola }, f))).sort((a, b) => (a.data < b.data ? 1 : -1));
}
function stelleTesto(n) { return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n); }

/* ---- v16: firma del tecnico nel profilo, recensioni dei centri, segnalazione a Baxi ---- */
function salvaFirmaTecnico(id, firma) {
  const db = getDb(), t = db.tecnici.find(x => x.id === id); if (!t) return false;
  t.firma = firma || null; t.firma_data = firma ? isoOff(0) : null; saveDb(db);
  logAudit(t.centro_id, firma ? 'Firma del tecnico registrata' : 'Firma del tecnico rimossa', t.nome, null);
  return true;
}
// Recensioni di esempio per i centri che in demo non hanno caldaie con feedback
SEED.feedback_centri = [
  { id: 'fx1', centro_id: 'centro-veneta', matricola: 'CH-2019-0412', data: isoOff(-45), prodotto: 4, servizio: 5, tema: 'tecnici', commento: 'Intervento rapido, il tecnico ha lasciato tutto pulito.', nome: 'Sara Dal Bello', email: 'baxi.service@baxi.it', diverso: false, stato: 'confermata' },
  { id: 'fx2', centro_id: 'centro-veneta', matricola: 'CH-2020-0877', data: isoOff(-12), prodotto: 4, servizio: 4, tema: 'caldaia', commento: '', nome: 'Paolo Rigon', email: 'baxi.service@baxi.it', diverso: false, stato: 'confermata' },
  { id: 'fx3', centro_id: 'centro-verdi', matricola: 'CH-2018-0233', data: isoOff(-20), prodotto: 3, servizio: 3, tema: 'tecnici', commento: 'Appuntamento spostato due volte, poi risolto.', nome: 'Luisa Fabris', email: 'baxi.service@baxi.it', diverso: false, stato: 'confermata' },
  { id: 'fx4', centro_id: 'centro-bianchi', matricola: 'CH-2021-0654', data: isoOff(-60), prodotto: 5, servizio: 4, tema: 'altro', commento: 'Gentili al telefono.', nome: 'Marco Zen', email: 'baxi.service@baxi.it', diverso: false, stato: 'confermata' }];
// Una recensione ingiusta sul centro Rossi, utile per mostrare la segnalazione a Baxi
SEED.caldaie['CH-2023-0310'].feedback = [{ id: 'f3', data: isoOff(-3), prodotto: 2, servizio: 1, tema: 'altro', commento: 'Non rispondono mai, pessimi.', nome: 'Franca Moretti', email: 'baxi.service@baxi.it', diverso: false, stato: 'confermata' },
  { id: 'f4', data: isoOff(-2), prodotto: 1, servizio: 1, tema: 'altro', commento: 'Servizio pessimo.', nome: 'Ugo Rossi', email: 'ugo.rossi@example.com', diverso: true, stato: 'non_verificata' }];
const _fdc = feedbackDelCentro;
feedbackDelCentro = function (cid) {
  return _fdc(cid).concat((getDb().feedback_centri || []).filter(f => f.centro_id === cid).map(f => Object.assign({}, f))).sort((a, b) => (a.data < b.data ? 1 : -1));
};
// Medie senza le recensioni segnalate a Baxi (restano escluse finché Baxi non le verifica)
// Pubblicata = confermata dalla email registrata e non segnalata a Baxi
function feedbackPubblicato(f) { return (f.stato || 'confermata') === 'confermata' && !f.segnalata; }
function mediaFeedback(cid) {
  const l = feedbackDelCentro(cid).filter(feedbackPubblicato), m = k => (l.length ? l.reduce((a, f) => a + f[k], 0) / l.length : null);
  return { n: l.length, prodotto: m('prodotto'), servizio: m('servizio'), lista: l };
}
function segnalaFeedback(fid, motivo) {
  const a = attore(); if (!vistaMaster(a)) return false;
  const db = getDb(); let f = null, cid = null, m = null;
  Object.values(db.caldaie).forEach(c => (c.feedback || []).forEach(x => { if (x.id === fid) { f = x; cid = c.centro_id; m = c.matricola; } }));
  (db.feedback_centri || []).forEach(x => { if (x.id === fid) { f = x; cid = x.centro_id; m = x.matricola; } });
  if (!f || cid !== a.centro_id || f.segnalata) return false;
  f.segnalata = { data: isoOff(0), da: a.nome, motivo: motivo || '' }; saveDb(db);
  logAudit(cid, 'Recensione segnalata a Baxi', motivo || '—', m);
  return true;
}
function nomeBreve(n) { const p = String(n || '').trim().split(/\s+/); return p.length > 1 ? p[0] + ' ' + p[p.length - 1][0] + '.' : p[0] || ''; }

/* ---- v17: conferma delle recensioni via email, ruoli del team ---- */
function confermaFeedback(m, fid) {
  let ok = false;
  mutaCaldaia(m, c => (c.feedback || []).forEach(f => { if (f.id === fid && f.stato === 'da_confermare') { f.stato = 'confermata'; f.confermata = isoOff(0); ok = true; } }));
  if (ok) logAudit(getCaldaia(m).centro_id, 'Recensione confermata dal cliente via email', '', m, 'Cliente');
  return ok;
}
// Un solo master per centro (riceve tutte le email); l'impiegato amministrativo ha la vista master ma non gestisce il team
const RUOLI = { master: 'Master', tecnico: 'Tecnico', amministrativo: 'Impiegato amministrativo' };
function vistaMaster(t) { return !!t && (t.ruolo === 'master' || t.ruolo === 'amministrativo'); }
SEED.tecnici.forEach(t => { t.email = t.email || CONTATTO.mail; t.telefono = t.telefono || CONTATTO.tel; });
SEED.tecnici.push({ id: 't5', nome: 'Giulia Ferro', centro_id: 'centro-rossi', ruolo: 'amministrativo', email: CONTATTO.mail, telefono: CONTATTO.tel });
