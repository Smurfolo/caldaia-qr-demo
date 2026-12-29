/* Login dimostrativo: si sceglie chi impersonare. */
(() => {
  const db = getDb(), chi = $('who'), sessione = getSession();
  const gruppoVoci = (titolo, voci) => `<optgroup label="${titolo}">${opzioni(voci, sessione ? `${sessione.tipo}:${sessione.id}` : null)}</optgroup>`;
  chi.innerHTML = gruppoVoci('Centri assistenza', db.tecnici.map(t => [`staff:${t.id}`, `${t.nome} (${RUOLI[t.ruolo]}) — ${getCentro(t.centro_id).nome}`])) +
    gruppoVoci('Installatori', db.installatori.map(i => [`installer:${i.id}`, `${i.referente} — ${i.ragione}`]));
  $('go').addEventListener('click', () => {
    const [tipo, id] = chi.value.split(':');
    setSession({ tipo, id });
    location.href = tipo === 'staff' ? paginaSicura(parametro('next')) || 'staff.html' : 'installatore.html';
  });
})();
