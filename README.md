# Caldaia QR — demo

Demo statica, senza backend né compilazione: i dati vivono in `localStorage` e vengono creati al primo caricamento. Si apre anche con un doppio clic su `index.html` (fotocamera e uso offline richiedono https). Le novità di ogni versione sono in [CHANGELOG.md](CHANGELOG.md).

## Pubblicazione su GitHub Pages

1. Carica nella root del repository tutti i file `.html`, `style.css`, `sw.js` e le cartelle `js/` e `vendor/`.
2. **Settings → Pages → Source: Deploy from a branch → main / (root)**.
3. A ogni rilascio cambia il numero di `CACHE` in `sw.js`; se aggiungi un file, inseriscilo anche in `FILES`.

## Pagine

| Pagina | Per chi | Cosa fa |
|---|---|---|
| `index.html` | tutti | Scanner QR, inserimento manuale, caldaie di esempio |
| `caldaia.html?id=<matricola>` | cliente o centro | Scheda della caldaia: vista cliente senza login, vista tecnico dopo il login |
| `login.html` | centro, installatori | Login finto: si sceglie chi impersonare |
| `staff.html` | tecnici, master, amministrativi | Home dell'area tecnici |
| `profilo.html` | tecnici, master | Firma aggiunta a relazioni di intervento e certificati |
| `configuratore.html` | master, amministrativi | Richieste, piani, coupon, segnalazioni, recensioni, statistiche, team, storico |
| `installatore.html` | installatori | Luna Team, richieste di avviamento, installazioni |
| `etichette.html` | tecnici, master | PDF A4 con 9 QR per foglio |
| `guide.html` | tecnici, master | Formazione e manuali (segnaposto) |

Ogni QR contiene l'indirizzo completo della scheda, per esempio `https://<utente>.github.io/<repo>/caldaia.html?id=CH-2024-0091`: basta la fotocamera del telefono.

## Codice

Script normali, caricati in ordine da ogni pagina (niente moduli ES, che non funzionano aprendo i file con un doppio clic).

| File in `js/` | Contenuto |
|---|---|
| `util.js` | Testo, date, validazione, lettura dei form |
| `config.js` | Costanti: durate delle garanzie, servizi, ricambi, codici SCMA, livelli |
| `seed.js` | Dati di esempio |
| `regole.js` | Regole di business: scadenze, garanzie, semaforo ricambi, confronto dei piani. Funzioni pure |
| `dati.js` | Letture e operazioni. **È il file da riscrivere per collegare Microsoft Dynamics** |
| `sessione.js` | Login finto e accesso alle pagine |
| `ui.js` | Componenti HTML condivisi, errori dei form, firma, foto |
| `allarmi.js` | Codici allarme e procedure guidate per Luna Classic e Luna Century |
| `i18n.js`, `i18n-en.js` | Traduzione a runtime e dizionario inglese |
| `theme.js` | Tema chiaro/scuro e service worker |
| `pagine/` | Uno script per pagina; la scheda caldaia è divisa in comune, cliente e tecnico |

Convenzioni:

- **HTML:** ogni valore inserito dall'utente passa da `esc()`.
- **Scritture:** solo dentro `modificaDb()`, che salva tutto o niente e registra l'operazione nello storico.
- **Piani:** richieste e contratti contengono una copia del piano, non un riferimento: le modifiche del master valgono solo per i nuovi contratti.
- **Errori per l'utente:** `richiedi(condizione, 'messaggio')`; il messaggio compare accanto al pulsante premuto.
- **Eventi:** i pulsanti hanno `data-act="nome"`, che corrisponde a una voce in `AZIONI` della pagina.
- **Testi:** si scrivono in italiano; se in inglese restano in italiano, vanno aggiunti a `i18n-en.js`.

`vendor/` contiene copie locali di [html5-qrcode](https://github.com/mebjas/html5-qrcode), [qrcode](https://github.com/soldair/node-qrcode) e [jsPDF](https://github.com/parallax/jsPDF).

## Caldaie di esempio

| Matricola | Situazione |
|---|---|
| `CH-2024-0091` | Collegata, Copertura ricambi estesa attiva, una segnalazione aperta |
| `CH-2023-0044` | Da collegare a un centro |
| `CH-2021-0123` | Garanzie terminate, ricambi a pagamento |
| `CH-2022-0555` | Dati del cliente da confermare, Copertura ricambi estesa attivabile |
| `CH-2025-0777` | Garanzia decaduta: manca la manutenzione del primo anno |
| `CH-2023-0310` | Copertura ricambi estesa attivabile |

Accessi: Luca Rossi (master), Marco Neri (tecnico) e Giulia Ferro (amministrativa) per un CAT, Elena Verdi per un appalto, Anna Bianchi per un Centro Servizi; Paolo Bianchi, Carlo Neri e Sara Verdi come installatori.

## Limiti della demo

- I dati sono per browser: non si vedono le modifiche fatte da un altro dispositivo.
- I permessi valgono solo nell'interfaccia: in produzione vanno applicati lato server.
- La vicinanza per CAP confronta solo le prime due cifre.
- Email e PDF sono simulati a video, compresa la conferma delle recensioni.

## Per passare alla versione reale

1. **Dati e accessi:** riscrivere `js/dati.js` e `js/sessione.js` con chiamate a Microsoft Dynamics; login aziendale al posto della scelta persona; tutti i controlli di ruolo e tipo di centro vanno applicati **lato server**.
2. **Regole di business da confermare:** durata della Copertura ricambi estesa e termine di attivazione, gestione reale dei coupon (emissione, scadenza, verifica lato server), regola del primo anno, elenchi SCMA ufficiali, soglie e dati reali di Luna Team, testi legali (privacy, consensi).
3. **Contenuti:** video reali per i codici allarme (oggi segnaposto), contatti reali al posto dei dati demo.
4. **Traduzioni:** i testi italiani nuovi vanno aggiunti al dizionario `js/i18n-en.js`.
5. **Email:** l'invio (conferme, certificato, richieste) oggi è simulato a video.
