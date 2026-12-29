/* Home di tecnici, master e impiegati amministrativi. */
conAccesso(currentStaff, io => {
  const centro = getCentro(io.centro_id), nBozze = bozzeDelCentro(centro.id).length;
  $('out').innerHTML =
    `<div class="card"><h1>${esc(io.nome)}</h1>${chip('ok', RUOLI[io.ruolo])} ${chip('neutro', centro.tipo)}<p class="lede m-0 mt-10">${esc(centro.nome)} — ${esc(centro.comune)}</p></div>
    ${io.firma || io.ruolo === 'amministrativo' ? '' : '<div class="card"><h2>Registra la tua firma</h2><p class="testo m-0 mb-12">Serve per salvare interventi e prime accensioni: viene aggiunta accanto alla firma del cliente.</p><a class="btn btn-primary btn-block" href="profilo.html">Vai al profilo</a></div>'}
    <div class="card"><h2>Apri una caldaia</h2>${campo('m', 'Matricola', { esempio: 'es. CH-2024-0091' })}${campo('cp', 'Codice prodotto', { esempio: 'es. PRD-71001' })}<button class="btn btn-primary btn-block mt-12" id="open">Apri scheda</button><div class="count-hint errore" id="openErr" role="alert"></div><a class="btn btn-secondary btn-block mt-10" href="index.html">Oppure scansiona il QR</a></div>
    <div class="card"><h2>Strumenti</h2><a class="btn btn-secondary btn-block" href="etichette.html">Genera etichette QR</a>${vistaMaster(io) ? '<a class="btn btn-secondary btn-block mt-10" href="configuratore.html">Richieste, piani e team</a>' : ''}${nBozze ? `<p class="m-0 mt-12">${chip('warn', `${nBozze} bozze firmate da inviare`)}</p><p class="count-hint">Le trovi aprendo la scheda di una qualsiasi caldaia con rete disponibile.</p>` : ''}</div>
    <div class="card"><h2>Guide e formazione</h2><p class="testo m-0 mb-12">Manuali service per modello e i videocorsi di Baxi L@B 7/24 su installazione e riparazione.</p><a class="btn btn-primary btn-block" href="guide.html">Apri guide e formazione</a></div>`;

  $('open').addEventListener('click', () => conErrori(() => {
    const matricola = normMatricola(valore('m')), codice = normMatricola(valore('cp')), registrato = getCaldaia(matricola)?.codice_prodotto;
    richiedi(matricola && codice, 'Inserisci matricola e codice prodotto.');
    richiedi(!registrato || normMatricola(registrato) === codice, 'Il codice prodotto non corrisponde alla matricola.');
    location.href = `${urlScheda(matricola)}&cp=${encodeURIComponent(codice)}`;
  }, m => { $('openErr').textContent = m; }));
});
