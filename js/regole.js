/* Regole di business: funzioni pure su caldaie e piani. Non leggono né scrivono dati e non producono HTML. */

// --- scadenze e garanzie ---
function prossimaManutenzione(c) {
  const ultima = c.interventi.filter(i => i.tipo === MANUTENZIONE).map(i => i.data).sort().pop();
  const da = ultima || c.data_avviamento;
  return da ? aggiungiMesi(da, 12) : null;
}
function statoScadenza(iso) {
  if (!iso) return null;
  const giorni = giorniA(iso);
  const testo = giorni < 0 ? `scaduta da ${-giorni} giorni` : giorni === 0 ? 'scade oggi' : `tra ${giorni} giorni`;
  return { giorni, testo, cls: giorni <= GIORNI_PREAVVISO ? 'warn' : 'ok' };
}
/** Garanzia di legge: decade se la manutenzione obbligatoria del primo anno non viene fatta. */
function garanziaConvenzionale(c) {
  if (!c.data_avviamento) return null;
  const fine = aggiungiMesi(c.data_avviamento, GARANZIA_CONV_MESI), primoAnno = aggiungiMesi(c.data_avviamento, 12);
  const fatta = c.interventi.some(i => i.tipo === MANUTENZIONE && i.data >= c.data_avviamento && i.data <= primoAnno);
  const mancanti = giorniA(primoAnno), scaduta = giorniA(fine) < 0;
  const decaduta = !fatta && mancanti < 0 && !scaduta;
  return { fine, primoAnno, fatta, scaduta, decaduta, attiva: !scaduta && !decaduta, rischio: !fatta && mancanti >= 0 && mancanti <= GIORNI_PREAVVISO };
}
function garanziaBaxiInCorso(c) { return !!c.garanzia_baxi && giorniA(c.garanzia_baxi.fine) >= 0; }

/** Semaforo dei ricambi: ok = gratuiti, warn = gratuiti ma a rischio, bad = a pagamento, none = non avviata. */
function coperturaRicambi(c) {
  const ok = dettaglio => ({ cls: 'ok', titolo: 'Ricambi gratuiti', dettaglio });
  const rischio = dettaglio => ({ cls: 'warn', titolo: 'Ricambi gratuiti, ma a rischio', dettaglio });
  const pagamento = dettaglio => ({ cls: 'bad', titolo: 'Ricambi a pagamento', dettaglio });

  const conv = garanziaConvenzionale(c), baxi = c.garanzia_baxi;
  if (!conv) return { cls: 'none', titolo: 'Garanzia non ancora attiva', dettaglio: 'La copertura parte dal primo avviamento.' };
  if (conv.attiva) {
    const attiva = `Garanzia convenzionale attiva fino al ${formatData(conv.fine)}.`;
    return conv.rischio ? rischio(`${attiva} Esegui la manutenzione obbligatoria del primo anno entro il ${formatData(conv.primoAnno)} per non perderla.`) : ok(attiva);
  }
  // La Copertura ricambi estesa, a differenza di quella convenzionale, si riattiva con una manutenzione fatta in ritardo.
  if (garanziaBaxiInCorso(c)) {
    const entro = prossimaManutenzione(c), giorni = giorniA(entro), attiva = `Copertura ricambi estesa attiva fino al ${formatData(baxi.fine)}.`;
    if (giorni < 0) return pagamento((conv.decaduta ? 'Garanzia convenzionale e Copertura ricambi estesa decadute: manutenzione obbligatoria del primo anno non effettuata.' : 'Copertura ricambi estesa scaduta per manutenzione non effettuata.') + ' La Copertura ricambi estesa si riattiva con la manutenzione.');
    return giorni <= GIORNI_PREAVVISO ? rischio(`${attiva} Esegui la manutenzione entro il ${formatData(entro)} per non perdere la copertura.`) : ok(attiva);
  }
  if (conv.decaduta) return pagamento('Garanzia convenzionale decaduta: manutenzione obbligatoria del primo anno non effettuata.');
  return pagamento(baxi ? 'Garanzia convenzionale e Copertura ricambi estesa terminate.' : 'Garanzia convenzionale terminata.');
}
function inGaranzia(c) { return ['ok', 'warn'].includes(coperturaRicambi(c).cls); }

/** La caldaia può ricevere la Copertura ricambi estesa insieme a un contratto di manutenzione? */
function idoneitaGaranziaBaxi(c) {
  if (!c.data_avviamento) return { ok: false, motivo: 'La caldaia non è ancora stata avviata.' };
  if (c.garanzia_baxi) return { ok: false, motivo: 'Copertura ricambi estesa già attivata.' };
  const entro = aggiungiMesi(c.data_avviamento, GARANZIA_BAXI.entroMesi);
  if (giorniA(entro) < 0) return { ok: false, entro, motivo: `Non più attivabile: il termine (fine del secondo anno dall'avviamento) è scaduto il ${formatData(entro)}.` };
  if (garanziaConvenzionale(c).decaduta) return { ok: false, entro, motivo: 'Non attivabile: la manutenzione obbligatoria del primo anno non è stata effettuata.' };
  return { ok: true, entro };
}

// --- piani di manutenzione ---
function prezzoPiano(p, visibile = true) { return visibile && p.prezzo ? `€ ${p.prezzo}/anno` : 'su richiesta'; }
function stessoPiano(a, b) {
  const condizioni = p => JSON.stringify([p.nome, p.man, p.urg, p.dom, p.ricambi, p.prezzo ?? null, [...p.servizi].sort()]);
  return condizioni(a) === condizioni(b);
}
/** Piani pubblicati con condizioni diverse da quelle del contratto in corso. */
function pianiAlternativi(contratto, centro) { return centro.piani_pubblicati ? centro.piani.filter(p => !stessoPiano(p, contratto)) : []; }
function descrPiano(p) {
  return [
    `Manutenzione ordinaria: ${p.man === 'libera' ? "all'orario scelto da te" : "in orari d'ufficio"}`,
    `Urgenze: ${p.urg === 'giorno' ? 'intervento in giornata' : 'entro 48 ore'}`,
    `Urgenze anche di domenica (inverno): ${p.dom ? 'sì' : 'no'}`,
    `Ricambi gratuiti anche dopo la garanzia: ${p.ricambi ? 'sì' : 'no'}`
  ];
}
/** Confronta un piano con le risposte al questionario. */
function valutaPiano(p, risposte) {
  const mancanti = [];
  if (risposte.man === 'libera' && p.man !== 'libera') mancanti.push("manutenzione all'orario che vuoi");
  if (risposte.urg === 'giorno' && p.urg !== 'giorno') mancanti.push('urgenze in giornata');
  if (risposte.dom && !p.dom) mancanti.push('domenica in inverno');
  if (risposte.ricambi && !p.ricambi) mancanti.push('ricambi gratuiti dopo la garanzia');
  return { mancanti, ok: 4 - mancanti.length };
}
/** Dal più adatto al meno adatto; a parità, prima il più economico. */
function ordinaPiani(piani, risposte) {
  return piani.map(piano => ({ piano, voto: valutaPiano(piano, risposte) }))
    .sort((a, b) => b.voto.ok - a.voto.ok || (a.piano.prezzo || Infinity) - (b.piano.prezzo || Infinity) || 0);
}

// --- segnalazioni, interventi, richiedente ---
/** Le segnalazioni si identificano con la posizione nell'elenco della caldaia. */
function segnalazioniAperte(c) {
  return c.segnalazioni.map((g, ix) => ({ g, ix })).filter(({ g }) => [STATI_SEGNALAZIONE.inviata, STATI_SEGNALAZIONE.inCarico].includes(g.stato));
}
function ricambiTesto(ricambi) {
  return ricambi.map(r => `${r.qta} × ${r.codice ? r.codice + ' ' : ''}${r.descrizione}` +
    (r.scma ? ` (${[r.scma.S, r.scma.C, r.scma.M, r.scma.A].join('·')})` : '') +
    (r.straordinario ? ' [richiesta straordinaria]' : '')).join(', ');
}
function stessoRichiedente(c, nome, email) {
  const n = x => String(x ?? '').trim().toLowerCase().replace(/\s+/g, ' '), u = c.utente || {};
  return n(nome) === n(u.nome) && n(email) === n(u.email);
}

// --- recensioni e ruoli ---
/** Conta nelle medie solo se confermata dall'email registrata e non segnalata a Baxi. */
function recensionePubblicata(f) { return f.stato === 'confermata' && !f.segnalata; }
function mediaVoti(recensioni, voce) { return recensioni.length ? recensioni.reduce((tot, f) => tot + f[voce], 0) / recensioni.length : null; }
function vistaMaster(membro) { return ['master', 'amministrativo'].includes(membro.ruolo); }

// --- distanza fra due punti in km (haversine) ---
function distanzaKm(lat1, lng1, lat2, lng2) {
  const rad = g => g * Math.PI / 180, dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
