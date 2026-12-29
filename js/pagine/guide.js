/* Guide e formazione, solo per tecnici e master. DEMO: i manuali sono segnaposto, senza file. */
conAccesso(currentStaff, () => {
  const LAB_URL = 'https://bdrthermea.elmg.net/direct';
  const DOCUMENTI = ['Manuale service', 'Schemi elettrici', 'Tabella codici allarme', 'Esploso ricambi'];
  const ICONA = '<svg class="doc-ico" viewBox="0 0 32 40" aria-hidden="true"><path d="M3 1h18l8 8v28a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2z" fill="var(--panel-raised)" stroke="currentColor" stroke-width="1.6"/><path d="M21 1v8h8" fill="none" stroke="currentColor" stroke-width="1.6"/><text x="15" y="30" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor" font-family="sans-serif">PDF</text></svg>';
  const caldaie = Object.values(getDb().caldaie);
  const MODELLI = ['Luna Classic', 'Luna Century'].map(nome => ({
    nome,
    codici: [...new Set(caldaie.filter(c => c.codice_prodotto && c.tipo?.toLowerCase().includes(nome.toLowerCase())).map(c => c.codice_prodotto))]
  }));

  function manualiHtml(testo) {
    const cerca = testo.trim().toLowerCase(), trova = s => s.toLowerCase().includes(cerca);
    // Se la ricerca trova il modello o un suo codice mostra tutti i documenti, altrimenti solo quelli con quel nome.
    const trovati = MODELLI.map(m => ({ ...m, documenti: trova(m.nome) || m.codici.some(trova) ? DOCUMENTI : DOCUMENTI.filter(trova) })).filter(m => m.documenti.length);
    if (!trovati.length) return vuoto(`Nessun manuale per "${esc(cerca)}". Cerca per modello (es. Luna Classic) o codice prodotto.`);
    return trovati.map(m => `<div class="plan"><h3 class="m-0 mb-4">${m.nome}</h3>${m.codici.length ? `<div class="count-hint m-0 mb-8">Codici prodotto: ${m.codici.map(esc).join(', ')}</div>` : ''}<ul class="doc-list">${m.documenti.map(d => `<li class="doc-item">${ICONA}<span><strong>${d}</strong><br><small>${m.nome} · PDF</small></span></li>`).join('')}</ul></div>`).join('');
  }

  $('out').innerHTML =
    `<div class="card"><h1>Guide e formazione</h1><p class="lede m-0">Documentazione tecnica e corsi per i tecnici del centro assistenza.</p></div>
    <div class="card"><h2>Baxi L@B 7/24</h2><p class="testo m-0 mb-12">La piattaforma di e-learning Baxi: videocorsi su installazione e riparazione, disponibili a ogni ora.</p><a class="btn btn-primary btn-block" href="${LAB_URL}" target="_blank" rel="noopener">Apri Baxi L@B 7/24</a><div class="count-hint">Si apre in una nuova scheda. Serve l'account Baxi L@B.</div></div>
    <div class="card"><h2>Manuali service</h2>${campo('q', 'Cerca per modello o codice prodotto', { esempio: 'es. Luna Classic o PRD-71001', attr: 'enterkeyhint="search" autocomplete="off"' })}<div id="docs" class="mt-12">${manualiHtml('')}</div><p class="count-hint m-0 mt-12">Demo: i manuali sono segnaposto e non si scaricano.</p></div>`;
  $('q').addEventListener('input', e => { $('docs').innerHTML = manualiHtml(e.target.value); });
});
