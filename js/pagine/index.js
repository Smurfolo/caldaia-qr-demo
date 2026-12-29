/* Scanner QR e inserimento manuale della matricola. */
(() => {
  const avvia = $('scanStartBtn'), spegni = $('toggleCam'), stato = $('scanStatus');
  let scanner = null;

  /** Il QR contiene l'indirizzo completo della scheda; va bene anche la sola matricola. */
  function apriScheda(testo) {
    let id = testo;
    try { id = new URL(testo).searchParams.get('id') || testo; } catch (e) { /* non è un indirizzo: è la matricola */ }
    location.href = urlScheda(normMatricola(id));
  }
  function mostraCamera(accesa) {
    avvia.hidden = accesa;
    spegni.hidden = !accesa;
    stato.hidden = !accesa;
  }

  avvia.addEventListener('click', async () => {
    mostraCamera(true);
    spegni.hidden = true;
    stato.textContent = 'Avvio fotocamera…';
    scanner = new Html5Qrcode('reader');
    try {
      await scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 220, height: 220 } }, async testo => {
        stato.textContent = 'Codice letto, apro la scheda…';
        await scanner.stop().catch(() => {});
        apriScheda(testo);
      }, () => { /* nessun codice in questo fotogramma */ });
      spegni.hidden = false;
      stato.textContent = 'In attesa di un codice…';
    } catch (e) {
      mostraCamera(false);
      stato.hidden = false;
      stato.textContent = "Fotocamera non disponibile — usa l'inserimento manuale qui sotto.";
    }
  });
  spegni.addEventListener('click', async () => { await scanner.stop(); mostraCamera(false); });

  $('goManual').addEventListener('click', () => { if (valore('manualCode')) apriScheda(valore('manualCode')); });
  $('resetLink').addEventListener('click', e => { e.preventDefault(); resetDb(); alert('Dati demo ripristinati.'); });
  renderAuthBox();
})();
