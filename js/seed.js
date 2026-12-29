/* Dati di esempio, creati al primo avvio e con "Ripristina dati demo". */

/** Struttura di una caldaia: tutte partono da qui (seed, etichette, prima accensione). */
function nuovaCaldaia(matricola, dati = {}) {
  return {
    matricola, tipo: null, stato: 'attiva', centro_id: null,
    utente: null, cliente_confermato: true,
    data_installazione: null, data_avviamento: null,
    interventi: [], segnalazioni: [], messaggi: [],
    piano_attivo: null, richiesta_piano: null, garanzia_baxi: null,
    ...dati
  };
}

function codiceCoupon(n) { return 'BAXI-GB-' + String(n).padStart(4, '0'); }
function couponLibero(centroId) { return { centro_id: centroId, matricola: null, data: null, da: null }; }

function creaSeed() {
  const contatti = { email: CONTATTO.mail, telefono: CONTATTO.tel };
  const piano = (id, nome, servizi, man, urg, dom, ricambi, prezzo) => ({ id, nome, servizi, man, urg, dom, ricambi, prezzo });
  const centro = (id, nome, tipo, cap, comune, lat, lng, piani, altro = {}) =>
    ({ id, nome, tipo, ...contatti, cap, comune, lat, lng, piani, piani_pubblicati: true, mostra_prezzi: true, ...altro });
  const cliente = (nome, posizione) => ({ nome, posizione, email: CONTATTO.mail });
  const manutenzione = (data, tecnico) => ({ data, tipo: MANUTENZIONE, tecnico });
  const garanziaBaxi = (inizio, fine, da) => ({ nome: GARANZIA_BAXI.nome, inizio, fine, canale: 'prima-accensione', coupon: null, attivata: inizio, da });
  const primaAccensione = data => ({
    installatore: { ragione: 'Termo Installazioni Bianchi', referente: 'Paolo Bianchi', ...contatti, piva: '01234567890' },
    conformita: true, foto: [], firma: null, data
  });
  const recensione = (id, centro_id, matricola, giorni, prodotto, servizio, tema, commento, nome) =>
    ({ id, centro_id, matricola, data: isoTra(giorni), prodotto, servizio, tema, commento, nome, email: CONTATTO.mail, diverso: false, stato: 'confermata' });
  const risolta = (giorni, codice) => ({ data: isoTra(giorni), codice, stato: STATI_SEGNALAZIONE.autonoma });
  const inviata = (giorni, codice, descrizione) => ({ data: isoTra(giorni), codice, stato: STATI_SEGNALAZIONE.inviata, descrizione, contatto: CONTATTO.tel });

  const caldaie = [
    // Copertura ricambi estesa attiva, manutenzione in scadenza
    nuovaCaldaia('CH-2024-0091', {
      tipo: 'Baxi Luna Classic 24 kW', codice_prodotto: 'PRD-71001', centro_id: 'centro-rossi',
      utente: cliente('Mario Bianchi', 'Via Roma 12, Bassano del Grappa (VI)'),
      data_installazione: '2024-03-14', data_avviamento: '2024-03-15',
      interventi: [manutenzione('2024-11-02', 'Luca Rossi'), manutenzione(isoTra(-350), 'Luca Rossi')],
      garanzia_baxi: garanziaBaxi('2024-03-15', '2029-03-15', 'Luca Rossi'),
      segnalazioni: [risolta(-40, 'H.02.07'), risolta(-25, 'H.02.07'), inviata(-12, 'H.01.14', 'si ferma la sera')],
      feedback: [{ id: 'f1', data: isoTra(-30), prodotto: 5, servizio: 4, tema: 'tecnici', commento: 'Tecnico puntuale e gentile, ha spiegato bene la manutenzione.', nome: 'Mario Bianchi', email: CONTATTO.mail, diverso: false, stato: 'confermata' }]
    }),
    // Non ancora collegata a un centro
    nuovaCaldaia('CH-2023-0044', { tipo: 'Baxi Luna Century 24 kW' }),
    // Garanzie terminate
    nuovaCaldaia('CH-2021-0123', {
      tipo: 'Baxi Luna Classic 28 kW', codice_prodotto: 'PRD-71002', centro_id: 'centro-rossi',
      utente: cliente('Giulia Conti', 'Via Marconi 8, Bassano del Grappa (VI)'),
      data_installazione: '2021-02-10', data_avviamento: '2021-02-12',
      interventi: [manutenzione(isoTra(-420), 'Marco Neri')],
      garanzia_baxi: garanziaBaxi('2021-02-12', '2026-02-12', 'Marco Neri'), prima_accensione: primaAccensione('2021-02-12'),
      segnalazioni: [risolta(-60, 'H.03.02'), inviata(-20, 'E.01.04', 'codice sul display'), risolta(-5, 'H.02.07')],
      feedback: [{ id: 'f2', data: isoTra(-8), prodotto: 3, servizio: 5, tema: 'caldaia', commento: 'La caldaia si ferma la sera, ma il centro mi ha richiamato subito.', nome: 'Giulia Conti', email: CONTATTO.mail, diverso: false, stato: 'confermata' }]
    }),
    // Copertura ricambi estesa ancora attivabile con un contratto
    nuovaCaldaia('CH-2023-0310', {
      tipo: 'Baxi Luna Classic 24 kW', codice_prodotto: 'PRD-73001', centro_id: 'centro-rossi',
      utente: cliente('Franca Moretti', 'Via Verdi 3, Bassano del Grappa (VI)'),
      data_installazione: isoTra(-310), data_avviamento: isoTra(-300),
      interventi: [manutenzione(isoTra(-200), 'Luca Rossi')], prima_accensione: primaAccensione(isoTra(-300)),
      // Una recensione da segnalare a Baxi e una non pubblicata perché inviata da un'altra email
      feedback: [
        { id: 'f3', data: isoTra(-3), prodotto: 2, servizio: 1, tema: 'altro', commento: 'Non rispondono mai, pessimi.', nome: 'Franca Moretti', email: CONTATTO.mail, diverso: false, stato: 'confermata' },
        { id: 'f4', data: isoTra(-2), prodotto: 1, servizio: 1, tema: 'altro', commento: 'Servizio pessimo.', nome: 'Ugo Rossi', email: 'ugo.rossi@example.com', diverso: true, stato: 'non_verificata' }
      ]
    }),
    // Dati del cliente da confermare
    nuovaCaldaia('CH-2022-0555', {
      tipo: 'Baxi Luna Century 28 kW', codice_prodotto: 'PRD-73002', centro_id: 'centro-rossi', cliente_confermato: false,
      utente: cliente('Giorgio Basso', 'Via Cavour 21, Bassano del Grappa (VI)'),
      data_installazione: isoTra(-310), data_avviamento: isoTra(-300),
      interventi: [manutenzione(isoTra(-200), 'Luca Rossi')], prima_accensione: primaAccensione(isoTra(-300))
    }),
    // Garanzia decaduta: manca la manutenzione del primo anno
    nuovaCaldaia('CH-2025-0777', {
      tipo: 'Baxi Luna Century 28 kW', codice_prodotto: 'PRD-74001', centro_id: 'centro-rossi',
      utente: cliente('Elisa Fontana', 'Via Dante 7, Bassano del Grappa (VI)'),
      data_installazione: isoTra(-410), data_avviamento: isoTra(-400), prima_accensione: primaAccensione(isoTra(-400))
    })
  ];

  const coupon = {};
  let n = 1;
  [['centro-rossi', 4], ['centro-verdi', 3], ['centro-bianchi', 3], ['centro-veneta', 3]].forEach(([centroId, quanti]) => {
    for (let i = 0; i < quanti; i++) coupon[codiceCoupon(n++)] = couponLibero(centroId);
  });

  return {
    centri: [
      centro('centro-rossi', 'Rossi Termoidraulica', 'CAT', '36061', 'Bassano del Grappa (VI)', 45.7669, 11.7379, [
        piano('p1', 'Base', [SERVIZI[0], SERVIZI[1]], 'ufficio', '48h', false, false, 89),
        piano('p2', 'Comfort', [SERVIZI[0], SERVIZI[1], SERVIZI[5]], 'libera', '48h', false, false, 149),
        piano('p3', 'Premium', [...SERVIZI], 'libera', 'giorno', true, true, 249)
      ]),
      centro('centro-verdi', 'Verdi Caldaie & Clima', 'Appalto', '36063', 'Marostica (VI)', 45.7486, 11.6497, [
        piano('p1', 'Standard', [SERVIZI[0], SERVIZI[6]], 'ufficio', 'giorno', false, false, 119)
      ], { piva: '04444444444' }),
      centro('centro-bianchi', 'Bianchi Service', 'Centro Servizi', '36100', 'Vicenza (VI)', 45.5469, 11.5464, []),
      centro('centro-veneta', 'Termica Veneta', 'CAT', '36016', 'Thiene (VI)', 45.7076, 11.4802, [], { piani_pubblicati: false })
    ],
    tecnici: [
      { id: 't1', nome: 'Luca Rossi', centro_id: 'centro-rossi', ruolo: 'master', ...contatti },
      { id: 't2', nome: 'Marco Neri', centro_id: 'centro-rossi', ruolo: 'tecnico', ...contatti },
      { id: 't3', nome: 'Elena Verdi', centro_id: 'centro-verdi', ruolo: 'master', ...contatti },
      { id: 't4', nome: 'Anna Bianchi', centro_id: 'centro-bianchi', ruolo: 'master', ...contatti },
      { id: 't5', nome: 'Giulia Ferro', centro_id: 'centro-rossi', ruolo: 'amministrativo', ...contatti }
    ],
    installatori: [
      { id: 'i1', ragione: 'Termo Installazioni Bianchi', referente: 'Paolo Bianchi', ...contatti, piva: '01234567890', tipo: 'lunateam', centri: ['centro-rossi'],
        punti: { totale: 1250, anno: 480, movimenti: [
          { data: isoTra(-12), testo: 'Prima accensione CH-2021-0123', punti: 50 },
          { data: isoTra(-40), testo: 'Bonus formazione', punti: 100 },
          { data: isoTra(-75), testo: 'Prima accensione CH-2023-0310', punti: 50 }] } },
      { id: 'i2', ragione: 'Idraulica Neri Srl', referente: 'Carlo Neri', ...contatti, piva: '09876543210', tipo: 'libero', centri: ['centro-rossi', 'centro-bianchi'],
        punti: { totale: 640, anno: 90, movimenti: [{ data: isoTra(-30), testo: 'Bonus formazione', punti: 90 }] } },
      { id: 'i3', ragione: 'Verdi Impianti', referente: 'Sara Verdi', ...contatti, piva: '05555555555', tipo: 'centro-servizi', centri: ['centro-bianchi'],
        punti: { totale: 0, anno: 0, movimenti: [] } }
    ],
    caldaie: Object.fromEntries(caldaie.map(c => [c.matricola, c])),
    // Recensioni dei centri che in demo non hanno caldaie recensite
    feedback_centri: [
      recensione('fx1', 'centro-veneta', 'CH-2019-0412', -45, 4, 5, 'tecnici', 'Intervento rapido, il tecnico ha lasciato tutto pulito.', 'Sara Dal Bello'),
      recensione('fx2', 'centro-veneta', 'CH-2020-0877', -12, 4, 4, 'caldaia', '', 'Paolo Rigon'),
      recensione('fx3', 'centro-verdi', 'CH-2018-0233', -20, 3, 3, 'tecnici', 'Appuntamento spostato due volte, poi risolto.', 'Luisa Fabris'),
      recensione('fx4', 'centro-bianchi', 'CH-2021-0654', -60, 5, 4, 'altro', 'Gentili al telefono.', 'Marco Zen')
    ],
    coupon, richieste_avvio: [], richieste_coupon: [], audit: []
  };
}
