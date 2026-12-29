/* Tema chiaro/scuro (va caricato nell'<head>, prima che la pagina si disegni) e service worker. */
(() => {
  const CHIAVE = 'caldaia_theme', radice = document.documentElement;
  radice.dataset.theme = localStorage.getItem(CHIAVE) || 'light';

  document.addEventListener('DOMContentLoaded', () => {
    const b = document.createElement('button');
    const aggiorna = () => { b.textContent = radice.dataset.theme === 'dark' ? '☀' : '☾'; };
    b.className = 'theme-btn';
    b.title = 'Tema chiaro / scuro';
    b.setAttribute('aria-label', 'Cambia tema');
    b.addEventListener('click', () => {
      radice.dataset.theme = radice.dataset.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem(CHIAVE, radice.dataset.theme);
      aggiorna();
    });
    aggiorna();
    document.querySelector('.hdr-actions').append(b);
  });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
