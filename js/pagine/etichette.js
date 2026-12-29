/* Etichette QR: controllo delle matricole e PDF A4 con 9 codici per foglio. */
conAccesso(currentStaff, () => {
  const FORMATO = /^[A-Z0-9][A-Z0-9_\-/.]{5,29}$/, INTESTAZIONI = ['matricola', 'matricole', 'serial', 'seriale'];
  const COLONNE = 3, RIGHE = 3, PER_FOGLIO = COLONNE * RIGHE;
  // misure in mm su foglio A4
  const MARGINE = 12, SPAZIO = 4, LARGHEZZA = (210 - MARGINE * 2 - SPAZIO * (COLONNE - 1)) / COLONNE, ALTEZZA = (297 - MARGINE * 2 - SPAZIO * (RIGHE - 1)) / RIGHE;
  const LATO_QR = Math.min(LARGHEZZA, ALTEZZA) - 10;
  const testo = $('matricoleInput'), scarica = $('downloadLink'), genera = $('generaBtn');

  function analizza() {
    const { caldaie } = getDb(), viste = new Set(), r = { valide: [], duplicate: [], errate: [], esistenti: [] };
    testo.value.split(/[\n;,]+/).map(s => s.trim()).filter(Boolean).forEach(riga => {
      const m = normMatricola(riga), c = Object.hasOwn(caldaie, m) && caldaie[m];
      if (!FORMATO.test(m)) { r.errate.push(riga); return; }
      if (viste.has(m)) { r.duplicate.push(m); return; }
      viste.add(m);
      if (c) r.esistenti.push(`${m} (${c.stato === 'rottamata' ? 'rottamata' : c.centro_id ? 'già collegata a un centro' : 'già censita'})`);
      if (!c || !spuntato('escludiEsist')) r.valide.push(m);
    });
    return r;
  }
  function aggiornaControllo() {
    const { valide, duplicate, errate, esistenti } = analizza();
    const primi = l => esc(l.slice(0, 8).join(', ') + (l.length > 8 ? '…' : ''));
    $('countHint').textContent = `${valide.length} etichette da generare — ${Math.ceil(valide.length / PER_FOGLIO)} fogli`;
    $('qc').innerHTML =
      (duplicate.length ? `<div class="alert warn"><strong>${duplicate.length} duplicati</strong> ignorati: ${primi(duplicate)}</div>` : '') +
      (errate.length ? `<div class="alert bad"><strong>${errate.length} con formato non valido</strong> (da 6 a 30 caratteri: lettere, numeri, - _ / .): ${primi(errate)}</div>` : '') +
      (esistenti.length ? `<div class="alert warn"><strong>${esistenti.length} già presenti nel sistema</strong>: ${primi(esistenti)}</div>` : '');
  }
  async function importa(file) {
    const righe = (await file.text()).split(/\r?\n/).map(r => r.split(/[;,\t]/)[0].replace(/^"|"$/g, '').trim()).filter(Boolean);
    if (INTESTAZIONI.includes(righe[0]?.toLowerCase())) righe.shift();
    testo.value = [testo.value.trim(), ...righe].filter(Boolean).join('\n');
    aggiornaControllo();
  }

  function creaPdf(etichette) {
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    etichette.forEach(({ matricola, qr }, i) => {
      const posto = i % PER_FOGLIO;
      if (i > 0 && posto === 0) doc.addPage();
      const x = MARGINE + (posto % COLONNE) * (LARGHEZZA + SPAZIO), y = MARGINE + Math.floor(posto / COLONNE) * (ALTEZZA + SPAZIO);
      doc.setDrawColor(180);
      doc.setLineDash([1, 1], 0);
      doc.rect(x, y, LARGHEZZA, ALTEZZA);
      doc.addImage(qr, 'PNG', x + (LARGHEZZA - LATO_QR) / 2, y + 4, LATO_QR, LATO_QR);
      doc.setFont('courier', 'normal');
      doc.setFontSize(9);
      doc.text(matricola, x + LARGHEZZA / 2, y + LATO_QR + 10, { align: 'center' });
    });
    return doc.output('blob');
  }
  function esito(messaggio, errore = false) {
    const e = $('genError');
    e.textContent = messaggio;
    e.classList.toggle('errore', errore);
    e.hidden = !messaggio;
  }
  async function generaPdf() {
    const { valide } = analizza();
    if (!valide.length) { alert('Inserisci almeno una matricola.'); return; }
    esito('');
    scarica.hidden = true;
    genera.textContent = 'Genero…';
    genera.disabled = true;
    try {
      if (!window.QRCode || !window.jspdf) throw new Error('librerie non trovate — assicurati che la cartella "vendor" sia stata caricata insieme alle pagine HTML.');
      const base = valore('baseUrlInput').replace(/\?.*$/, '').replace(/[^/]*$/, '');
      const etichette = await Promise.all(valide.map(async matricola => ({ matricola, qr: await QRCode.toDataURL(base + urlScheda(matricola), { errorCorrectionLevel: 'H', margin: 1, width: 300 }) })));
      $('previewGrid').innerHTML = etichette.slice(0, PER_FOGLIO).map(e => `<div class="cell"><img src="${e.qr}" alt="QR ${esc(e.matricola)}"><span class="lbl">${esc(e.matricola)}</span></div>`).join('');
      $('previewCard').hidden = false;
      // Un link da cliccare, non un download automatico: dopo un'attesa molti browser lo bloccherebbero.
      URL.revokeObjectURL(scarica.href);
      scarica.href = URL.createObjectURL(creaPdf(etichette));
      scarica.textContent = `Scarica il PDF (${etichette.length} etichette, ${Math.ceil(etichette.length / PER_FOGLIO)} fogli)`;
      scarica.hidden = false;
      esito(`${registraMatricole(valide)} matricole nuove censite nel sistema (demo: solo in questo browser).`);
    } catch (e) {
      console.error(e);
      esito('Generazione PDF non riuscita: ' + e.message, true);
    } finally {
      genera.textContent = 'Genera PDF';
      genera.disabled = false;
    }
  }

  $('baseUrlInput').value = location.href.replace(/etichette\.html.*$/, 'caldaia.html');
  testo.addEventListener('input', aggiornaControllo);
  $('escludiEsist').addEventListener('change', aggiornaControllo);
  $('csvFile').addEventListener('change', async e => { const file = e.target.files[0]; if (file) await importa(file); e.target.value = ''; });
  genera.addEventListener('click', generaPdf);
  aggiornaControllo();
});
