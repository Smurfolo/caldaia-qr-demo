/* Scheda caldaia: riquadri usati sia dal cliente sia dal tecnico. */

/** Restituito da un'azione che ha già aggiornato la pagina e non vuole un nuovo disegno. */
const RESTA = false;

function semaforoHtml(c) {
  const s = coperturaRicambi(c), luci = ['bad', 'warn', 'ok'].map(k => `<span class="lamp ${k} ${s.cls === k ? 'on' : ''}"></span>`).join('');
  return `<div class="card semaforo ${s.cls}"><div class="lamps">${luci}</div><div><h2 class="mb-4">${s.titolo}</h2><p class="lede m-0">${s.dettaglio}</p></div></div>`;
}

function avvisiScadenza(c, manutenzione, scadenza) {
  const conv = garanziaConvenzionale(c), avvisi = [];
  if (garanziaBaxiInCorso(c)) {
    if (!conv.attiva && scadenza.giorni < 0) avvisi.push('<div class="alert bad"><strong>Copertura ricambi estesa scaduta per manutenzione non effettuata.</strong> La manutenzione annuale è in ritardo: i ricambi sono a pagamento finché non viene eseguita, poi la garanzia si riattiva.</div>');
    else if (scadenza.giorni <= GIORNI_PREAVVISO) avvisi.push(`<div class="alert warn"><strong>Attenzione:</strong> se la manutenzione non viene eseguita entro il ${formatData(manutenzione)}, la Copertura ricambi estesa decade e i ricambi non saranno più gratuiti.</div>`);
  }
  if (conv.decaduta) avvisi.push('<div class="alert bad"><strong>Garanzia convenzionale decaduta.</strong> La manutenzione obbligatoria del primo anno non è stata effettuata.</div>');
  else if (conv.rischio) avvisi.push(`<div class="alert warn"><strong>Attenzione:</strong> se la manutenzione obbligatoria del primo anno non viene eseguita entro il ${formatData(conv.primoAnno)}, la garanzia convenzionale decade.</div>`);
  return avvisi.join('');
}
/** `contatti` va aggiunto solo per il cliente: pulsanti per prenotare la manutenzione. */
function scadenzeHtml(c, contatti = '') {
  const manutenzione = prossimaManutenzione(c), scadenza = statoScadenza(manutenzione), baxi = c.garanzia_baxi;
  const rigaScadenza = (nome, iso) => { const s = statoScadenza(iso); return riga(nome, `${formatData(iso)}<br>${chip(s.cls, s.testo)}`); };
  return `<div class="card"><h2>Scadenze</h2>${rigaScadenza('Prossima manutenzione', manutenzione)}${baxi ? rigaScadenza('Copertura ricambi estesa', baxi.fine) : ''}${avvisiScadenza(c, manutenzione, scadenza)}${contatti}</div>`;
}

function rottamataHtml(c) {
  const r = c.rottamazione;
  const esito = { baxi: `Sostituita con una nuova caldaia Baxi (${esc(r.matricola)})`, altro: `Sostituita con: ${esc(r.descrizione)}` }[r.tipo] || 'Nessuna sostituzione indicata';
  return `<div class="card wide">${chip('warn', 'Caldaia rottamata')}<p class="lede m-0 mt-12">Rottamata il ${formatData(r.data)}. ${esito}.</p></div>`;
}

/** Preferenze del questionario, allegate alla richiesta del piano. */
function preferenzeHtml(p) {
  if (!p) return '';
  const righe = [];
  if (p.man === 'libera') {
    const quando = [p.giorno, p.fascia].filter(x => x && x !== 'Indifferente').map(esc);
    righe.push(quando.length ? 'Orario preferito: ' + quando.join(', ') : 'Giorno e ora indifferenti');
  }
  if (p.alt.length) righe.push('Alternative in caso di urgenza: ' + p.alt.map(esc).join(', '));
  return righe.length ? `<p class="count-hint">${righe.join('<br>')}</p>` : '';
}
