/* Profilo di tecnici e master: la firma registrata qui viene aggiunta a relazioni di intervento e certificati. */
conAccesso(currentStaff, () => {
  function disegna(messaggio = '') {
    const io = currentStaff();
    $('out').innerHTML =
      `<div class="card"><h1>${esc(io.nome)}</h1><p class="lede m-0">${RUOLI[io.ruolo]} · ${esc(getCentro(io.centro_id).nome)}</p></div>
      <div class="card"><h2>La tua firma</h2><p class="testo m-0 mb-12">Viene aggiunta in automatico, accanto a quella del cliente, a ogni relazione di intervento e certificato di prima accensione.</p>` +
      (io.firma ? `<div class="sig-saved"><img src="${esc(io.firma)}" alt="La tua firma"><span>${chip('ok', 'Registrata')}<br><small>Il ${formatData(io.firma_data)}</small></span></div><h3>Sostituisci la firma</h3>`
        : '<div class="alert warn m-0 mb-12">Firma non ancora registrata: senza firma non puoi salvare interventi e prime accensioni.</div>') +
      `${firmaHtml('Spazio per la tua firma')}<button class="btn btn-primary btn-block mt-10" id="salvaFirma">Salva firma</button><div class="count-hint riuscito" role="status">${messaggio}</div></div>`;
    const leggiFirma = collegaFirma(), salva = $('salvaFirma');
    salva.addEventListener('click', () => conErrori(() => {
      const firma = leggiFirma();
      richiedi(firma, 'Firma nello spazio qui sopra prima di salvare.');
      salvaFirmaTecnico(io.id, firma);
      disegna('Firma salvata.');
    }, m => mostraErrore(salva, m)));
  }
  disegna();
});
