/* Interfaccia in italiano (sorgente) e inglese (traduzione a runtime).
   I testi nel codice restano in italiano: in inglese ogni testo visibile (nodi di testo, attributi, alert e confirm)
   passa dal dizionario di i18n-en.js. Un testo nuovo che resta in italiano va aggiunto lì. */
(() => {
  const CHIAVE = 'caldaia_lang', ATTRIBUTI = ['placeholder', 'title', 'label', 'aria-label', 'alt'], IGNORA = ['SCRIPT', 'STYLE', 'TEXTAREA'];
  const salvata = localStorage.getItem(CHIAVE);
  const lingua = ['it', 'en'].includes(salvata) ? salvata : /^it/i.test(navigator.language) ? 'it' : 'en';
  window.LANG = lingua;
  document.documentElement.lang = lingua;

  const { frasi, regole, parole } = window.I18N_EN;
  const REGOLE = regole(s => traduciFrase(s.trim()), (s, sep) => s.split(sep).map(x => traduciFrase(x.trim())).join(sep));
  function traduciFrase(testo) {
    if (Object.hasOwn(frasi, testo)) return frasi[testo];
    const regola = REGOLE.find(([re]) => re.test(testo));
    if (regola) return testo.replace(...regola);
    return parole.reduce((t, [re, en]) => t.replace(re, en), testo);
  }
  /** Traduce mantenendo gli spazi ai bordi. In italiano restituisce il testo com'è. */
  window.tr = testo => (lingua === 'it' ? testo : String(testo).replace(/\S(?:[\s\S]*\S)?/, traduciFrase));

  function traduciNodo(n) {
    if (n.nodeType === Node.TEXT_NODE) {
      if (IGNORA.includes(n.parentNode?.nodeName)) return;
      const t = tr(n.nodeValue);
      if (t !== n.nodeValue) n.nodeValue = t;
    } else if (n.nodeType === Node.ELEMENT_NODE) {
      ATTRIBUTI.filter(a => n.getAttribute(a)).forEach(a => n.setAttribute(a, tr(n.getAttribute(a))));
      n.childNodes.forEach(traduciNodo);
    }
  }
  if (lingua === 'en') {
    new MutationObserver(modifiche => modifiche.forEach(m => m.addedNodes.forEach(traduciNodo))).observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', () => { document.title = tr(document.title); });
    ['alert', 'confirm'].forEach(f => { const originale = window[f]; window[f] = messaggio => originale.call(window, tr(messaggio)); });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const b = document.createElement('button'), altra = lingua === 'it' ? 'en' : 'it';
    b.className = 'lang-btn';
    b.textContent = altra.toUpperCase();
    b.title = altra === 'en' ? 'Switch to English' : "Passa all'italiano";
    b.setAttribute('aria-label', 'Language');
    b.addEventListener('click', () => { localStorage.setItem(CHIAVE, altra); location.reload(); });
    document.querySelector('.hdr-actions').append(b);
  });
})();
