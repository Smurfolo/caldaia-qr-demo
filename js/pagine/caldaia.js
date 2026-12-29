/* Scheda caldaia (?id=<matricola>): sceglie la vista (cliente o tecnico) e collega gli eventi.
   HTML e azioni stanno in caldaia-cliente.js e caldaia-tecnico.js: ogni azione modifica lo stato, poi la pagina si ridisegna. */
(() => {
  const contenuto = $('content'), staff = currentStaff(), Scheda = staff ? SchedaTecnico : SchedaCliente;
  const stato = { matricola: normMatricola(parametro('id')), staff, vista: 'home', relazione: null };
  let vistaPrecedente = null;

  function nonTrovataHtml() {
    if (!stato.matricola) return `<div class="card empty-state">Nessuna matricola indicata nell'URL.<br>Torna allo <a href="index.html">scanner</a>.</div>`;
    return `<div class="card wide">${chip('warn', 'Matricola non riconosciuta')}<h1 class="mt-12">Codice <span class="matricola">${esc(stato.matricola)}</span></h1><p class="lede">Non risulta nessuna caldaia con questo codice. Controlla di aver inquadrato il QR giusto o di aver digitato correttamente la matricola. Se l'etichetta è rovinata o non si legge, contatta il servizio assistenza:</p><div class="azioni a-capo mb-10"><a class="btn btn-primary" href="${urlTel(CONTATTO.tel)}">Numero verde ${CONTATTO.tel}</a><a class="btn btn-secondary" href="mailto:${CONTATTO.mail}">${CONTATTO.mail}</a></div><a class="btn btn-secondary btn-block" href="index.html">Torna allo scanner</a></div>`;
  }
  /** Porta in vista ciò che è cambiato: il messaggio di esito, il modulo appena aperto o l'inizio della pagina. */
  function scorri() {
    const cambiata = vistaPrecedente !== null && vistaPrecedente !== stato.vista;
    const messaggio = contenuto.querySelector('.flash'), modulo = staff && stato.vista !== 'home' && [...contenuto.querySelectorAll('.card.wide')].pop();
    if (messaggio) messaggio.scrollIntoView({ block: 'start' });
    else if (cambiata && modulo) modulo.scrollIntoView({ block: 'start' });
    else if (cambiata) scrollTo(0, 0);
    vistaPrecedente = stato.vista;
  }
  function disegna() {
    const c = getCaldaia(stato.matricola);
    if (!c) { contenuto.innerHTML = nonTrovataHtml(); return; }
    contenuto.innerHTML = Scheda.html(c, stato);
    Scheda.collega(stato);
    scorri();
  }
  stato.ridisegna = disegna; // per ciò che avviene fuori dalla pagina, come i pulsanti dei popup
  function esegui(azione, elemento) {
    contenuto.querySelectorAll('.form-err').forEach(e => e.remove());
    if (conErrori(() => azione(stato, elemento), m => mostraErrore(elemento, m)) !== RESTA) disegna();
  }

  contenuto.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) esegui(Scheda.azioni[b.dataset.act], b); });
  contenuto.addEventListener('change', e => { const nome = e.target.dataset.cambia; if (nome) esegui(Scheda.cambi[nome], e.target); });
  renderAuthBox();
  disegna();
})();
