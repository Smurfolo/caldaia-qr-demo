# Caldaia QR — demo

Demo statica, nessun backend: tutti i dati vivono in `localStorage`, seedati al primo caricamento.

## Deploy su GitHub Pages

1. Crea un repository (es. `caldaia-qr-demo`) e carica questi 5 file nella root.
2. Su GitHub: **Settings → Pages → Source: Deploy from a branch → main / (root)**.
3. Dopo un minuto la demo è live su `https://<utente>.github.io/<repo>/`.

## File

- `index.html` — pagina scanner QR (usa la fotocamera via [html5-qrcode](https://github.com/mebjas/html5-qrcode)) + scorciatoie per test senza QR stampato. La fotocamera si attiva solo al click su "Attiva fotocamera", per non far comparire il permesso del browser al semplice caricamento della pagina.
- `caldaia.html` — scheda caldaia, legge `?id=<matricola>` dall'URL e mostra vista utente finale o tecnico in base al toggle.
- `etichette.html` — genera un PDF con 9 QR per foglio A4 a partire da una lista di matricole incollate, per stampare etichette su caldaie vecchie senza QR di fabbrica. Nella versione finale andrà dietro il login del centro assistenza; per ora è solo linkata da `index.html`, senza controllo accessi.
- `app.js` — dati di esempio + funzioni di lettura/scrittura. **Questo è l'unico file da riscrivere quando si collega Microsoft Dynamics**: le funzioni `getCaldaia`, `collegaCentro`, `registraPrimaAccensione`, `aggiungiIntervento` vanno sostituite con chiamate alle API Dynamics, l'HTML e la UI restano invariati.
- `style.css` — stile condiviso.
- `vendor/` — copie locali delle 3 librerie usate ([html5-qrcode](https://github.com/mebjas/html5-qrcode), [qrcode](https://github.com/soldair/node-qrcode), [jsPDF](https://github.com/parallax/jsPDF), tutte MIT). Caricate da qui invece che da un CDN esterno: più affidabile in ambienti con rete aziendale filtrata, e non si rompe se un pacchetto npm smette di pubblicare il proprio bundle per il browser (è già successo con `qrcode` dalla versione 1.5.2 in poi). **Ricorda di caricare anche questa cartella su GitHub**, non solo i file `.html`.

## QR code reali

Ogni QR dovrebbe incapsulare l'URL completo, non solo la matricola:

```
https://<utente>.github.io/<repo>/caldaia.html?id=CH-2024-0091
```

Così basta inquadrarlo con la fotocamera di qualsiasi telefono (senza passare dalla pagina scanner) per arrivare direttamente alla scheda. La pagina scanner (`index.html`) serve soprattutto in fase di test/demo o per un uso interno da centralino.

## Login tecnico

Per la demo il login è finto: un toggle "Utente finale / Tecnico" + una select per scegliere quale tecnico/ditta si sta impersonando. Nella versione reale questo andrà sostituito con l'autenticazione Dynamics/Entra e la ditta del tecnico verrà letta dal suo account.

## Limiti della demo

- I dati sono per-browser: non si vedono aggiornamenti fatti da un altro dispositivo (serve un backend vero per quello).
- La "vicinanza per CAP" è una simulazione (primi due numeri del CAP), non geocoding reale.
- Nessuna validazione lato server, ovviamente.

## Novità v2

- `caldaia.js` — logica condivisa delle landing; `caldaia.html` (Baxi) e `altro-marchio.html` (tema colori diverso + banner) la usano entrambe.
- `configuratore.html` — solo ruolo **master**: fino a 3 piani di manutenzione (servizi, tempo di risposta, prezzo). Gli utenti su caldaie senza piano li vedono e possono richiederne l'attivazione.
- Utente senza centro: "Richiedi primo avviamento" → scelta centro → form (in demo non salva).
- Utente con centro: "Segnala un guasto" con alberi di risoluzione demo per E10, E01, E02 (testi indicativi, da sostituire con i codici ufficiali del costruttore; in `ALBERI` dentro `app.js`).
- Etichette: selezione marchio, il QR punta alla landing del marchio scelto.
- Matricole demo: `CH-2024-0091` (collegata, 3 piani offerti), `CH-2023-0044` (non collegata), `AM-2022-0007` (altro marchio).
- Login finto: tecnici Luca Rossi (master), Marco Neri (tecnico), Elena Verdi (master).
- I dati demo usano una nuova chiave localStorage (`v2`): i dati della versione precedente non vengono letti.

## Novità v3

- Form di primo avviamento con consenso privacy (obbligatorio) e marketing (facoltativo); l'utente segue lo stato (inviata → accettata → avviata). Il link "informativa privacy" è un segnaposto da collegare al testo reale.
- Il master vede in `configuratore.html` le richieste del proprio centro (con consenso marketing) e può accettarle o rifiutarle; se accettata, i dati precompilano la prima accensione del tecnico.
- Promemoria di scadenza: prossima manutenzione (12 mesi dall'ultimo intervento) e garanzia, visibili a utente e tecnico; il master ha l'elenco delle scadenze entro 60 giorni.
- Matricola non riconosciuta: messaggio dedicato. Le matricole generate in `etichette.html` vengono censite nel sistema (in demo, solo nel browser).
- Tema chiaro/scuro (pulsante in alto a destra, `theme.js`), stile ispirato a Baxi: i colori sono approssimati, si cambiano nelle variabili in cima a `style.css`.
- Chiave localStorage `v3`: i dati demo precedenti vengono azzerati.

## Novità v4

- **Questionario "la tua assistenza ideale"** (utente, caldaia collegata): evidenzia il piano più vicino alle richieste. I piani del master ora hanno campi strutturati: manutenzione (orari d'ufficio / orario scelto dal cliente), urgenze (giornata / 48h), domenica invernale, ricambi gratuiti dopo la garanzia.
- **Semaforo ricambi** in cima alla scheda: verde (garanzia convenzionale o estensione valida), giallo (estensione a rischio per manutenzione in scadenza), rosso (a pagamento, con motivo, p.es. "estensione scaduta per manutenzione non effettuata"). La garanzia convenzionale è calcolata in demo come 24 mesi dall'avviamento (`GARANZIA_CONV_MESI`, `ESTENSIONE_BAXI` in `app.js`): vanno sostituiti con le regole reali.
- **Contratti di estensione** in due sezioni (produttore / centro); il master configura l'estensione del centro.
- **Prima accensione** completa: dati precompilati, installatore, conformità, foto, consenso richiesto di nuovo se mancante, firma del cliente, certificato via mail (simulato).
- **Bozze offline**: con la casella "Simula assenza di rete" (o senza rete vera) la prima accensione firmata si salva sul dispositivo, bloccata, e si invia quando torna la rete. `sw.js` fa funzionare le pagine anche offline dopo la prima visita (su GitHub Pages, https). Nella versione reale i dati della caldaia andranno messi in cache per il tecnico.
- **Area installatore** (`installatore.html`): creata in automatico dalla prima accensione; vede le sue caldaie (senza dati del cliente) e può contattare solo i centri collegati.
- **Rottamazione** nell'area tecnico, con nuova Baxi / altro / niente.
- Layout desktop a due colonne; contatti demo unificati (0424517800, baxi.service@baxi.it).
- Chiave localStorage `v4`: i dati demo precedenti vengono azzerati. Matricole demo nuove: `CH-2021-0123` (semaforo rosso).

## Novità v5

- **Questionario:** opzione "Indifferente" per giorno e ora; alternative in caso di urgenza a scelta multipla (climatizzatore con caldo, stufa elettrica, camino/pellet, scaldabagno elettrico, ospitalità). Le preferenze arrivano al tecnico con la richiesta.
- **Prezzi:** il master può nasconderli (piani ed estensioni): il cliente vede "su richiesta".
- **Baxi consiglia** (in `configuratore.html`): 3 piani ideali, si copiano solo i parametri (non il prezzo) e poi si modificano. Con 3 proposte già presenti chiede quale sostituire; altrimenti avvisa che è stata aggiunta. I piani sono in `BAXI_CONSIGLIA` (`app.js`).
- **Estensioni:** il tecnico può solo pre-approvare; l'approvazione definitiva, il rifiuto e la registrazione manuale dei contratti sono del master (anche dalla lista "Estensioni da approvare").
- **Storico modifiche** (solo master): chi ha fatto cosa e quando (piani, prezzi, team, richieste, estensioni, interventi, cambio proprietario…).
- **Cambio proprietario** (solo centro, area tecnico): dati e consensi del nuovo proprietario. Cambia solo il riferimento del centro (chi contattare e da chi essere contattati): la pagina pubblica della caldaia non contiene dati personali e resta uguale per chiunque la apra. Il precedente resta solo nello storico interno del centro, le segnalazioni passate perdono i contatti, le richieste aperte si annullano, piano ed estensione del centro restano solo se confermato. È una bozza della logica: regole e tutele vanno validate con DPO e ufficio legale.
- **Etichette, controllo qualità:** duplicati, formato non valido, matricole già presenti (con opzione per escluderle), import da CSV/TXT.
- **Statistiche master:** guasti risolti in autonomia, codici errore più frequenti, copertura ricambi, manutenzioni in ritardo, richieste di avviamento.
- Chiave localStorage `v5`: i dati demo precedenti vengono azzerati.
- Le protezioni sui ruoli (master/tecnico) valgono solo nell'interfaccia: in produzione vanno applicate lato server.

## Novità v6 / What's new in v6

- **Aree separate.** *Cliente*: si entra scansionando il QR (`index.html` → `caldaia.html?id=…`), nessun login e nessuna funzione tecnica. *Tecnici, master, installatori*: `login.html` (login finto: si sceglie la persona), poi `staff.html` (area tecnici) o `installatore.html`. Il link "Accesso tecnici" è anche nell'area cliente: dopo il login si torna alla stessa scheda, che si apre in vista tecnico. `etichette.html` e `configuratore.html` richiedono il login (il configuratore solo master). La sessione sta in `localStorage` (`caldaia_session`), funzioni in `app.js`. In produzione sostituire con l'autenticazione aziendale e applicare i permessi lato server.
- **Inglese / English.** Pulsante IT/EN in alto a destra (scelta ricordata; predefinita dalla lingua del browser). Il codice resta in italiano: `i18n.js` traduce a runtime ogni testo visibile (testi, placeholder, alert) con un dizionario (frasi intere, regole per le frasi con valori, parole sciolte). Per correggere o aggiungere una traduzione si modifica solo `i18n.js`. I testi digitati dall'utente (nomi, note) non vengono tradotti. Se aggiungi nuovi testi in italiano e restano in italiano in inglese, vanno aggiunti al dizionario.
- Pagine nuove: `login.html`, `staff.html`, `i18n.js`. `installatore.html` ora richiede il login da installatore.
- Prova rapida: in `login.html` scegli *Luca Rossi (master)* per l'area completa, *Marco Neri (tecnico)* per quella limitata, o *Paolo Bianchi* per l'installatore.

## Novità v7 / What's new in v7 — Luna Classic

- **Alberi di risoluzione per la Baxi Luna Classic** (`alarmi.js`): si attivano quando il modello della caldaia contiene "Luna Classic" (demo: `CH-2023-0310`). Le altre caldaie usano ancora l'albero generico di prova.
- **Tre menu a tendina** (H, E, A) con tutti i 58 codici: scelto un codice compare subito il **messaggio standard** della famiglia (H temporanea, E permanente, A predittivo), poi il codice con la descrizione. I codici con procedura guidata hanno il marker ●: verifica, passi, video, esito, e i pulsanti "Il problema è risolto" / "Il problema persiste" (che porta al contatto con il centro). Gli altri mostrano messaggio, codice e il pulsante per contattare il centro.
- I video sono **segnaposto** (VIDEO_01…06): per collegare i file reali basta sostituire il blocco `.video-ph` in `caldaia.js` con un `<video>` o un link.
- I testi sono in italiano e in inglese; i codici e le descrizioni stanno in `alarmi.js`, le traduzioni in `i18n.js`.
- Chiave localStorage `v6`: i dati demo precedenti vengono azzerati.

## Novità v8–v9 / What's new in v8–v9

- **Luna Century** (`alarmi.js`, demo `CH-2022-0555`): tabelle, messaggi e video propri del modello (105 codici). Il modello si riconosce da "Luna Classic" / "Luna Century" nel nome. Nei menu non c'è più nessun marker sui codici con procedura guidata.
- **Area cliente:** centro assistenza + "Segnala un guasto" sopra il semaforo; scadenze sotto il semaforo con Scrivi / Chiama per prenotare la manutenzione. "Scrivi" e "Segnala un guasto" aprono una form (nome e cognome, email, richiesta; la matricola è nell'oggetto) e mostrano l'anteprima della mail: se il richiedente non coincide con il proprietario registrato la mail lo segnala. Richiesta di primo avviamento: email obbligatoria e avviso della mail di conferma.
- **Area tecnico:** "Apri caldaia" con matricola + codice prodotto (controllo di corrispondenza). Dati installazione con email, codice prodotto e **conferma dati cliente**: finché non è confermato le altre operazioni sono bloccate (la prima accensione firmata e un cambio proprietario lo azzerano/impostano di conseguenza). Registro intervento con dati caldaia, ricambi e note. Rottamazione con "Marca e modello" (con esempio) e installatore scelto dalla lista. Prima accensione con codice prodotto, email cliente e scelta dell'installatore dalla lista del centro.
- **Area master:** gestione segnalazioni guasto (prendi in carico / chiudi), lista installatori del centro (con aggiunta), pubblicazione dei piani con blocco ("Riapri per modifiche" per sbloccare), toggle prezzi dentro la scheda dei piani. Rimossa la sezione "Prezzi ed estensione del centro".
- Chiave localStorage `v8`: i dati demo precedenti vengono azzerati. Nuove matricole demo: `CH-2023-0310` (Classic), `CH-2022-0555` (Century, dati cliente da confermare).

## Novità v10 / What's new in v10 — area installatore

- **Nuova richiesta di primo avviamento** dall'installatore, per conto del cliente finale: sceglie uno dei suoi centri collegati, inserisce matricola (e codice prodotto, facoltativo), dati del cliente e conferma il consenso del cliente. Controlli: matricola riconosciuta, caldaia non già collegata né rottamata, nessuna richiesta aperta, codice prodotto coerente. Il cliente, aprendo la scheda, vede lo stato della richiesta come per quelle fatte da lui.
- **Area master:** le richieste inviate dagli installatori compaiono in cima, evidenziate e con l'indicazione dell'installatore; in alto un contatore delle richieste da installatori in attesa. Anche lo storico modifiche riporta chi le ha inviate.
- **Pagina installatore:** tolti semafori e scadenze; restano le installazioni (modello, matricola, da quale centro è stata accesa e quando) e i centri contattabili.
- **Luna Team:** punti, livello (Bronzo / Argento / Oro / Platino), progresso verso il livello successivo, ultimi movimenti e collegamento a https://www.lunateam.it. I punti sono **dimostrativi**: i valori iniziali sono finti e ogni prima accensione fatta da un centro aggiunge 50 punti all'installatore per far vedere l'effetto. I punti reali dovranno arrivare dal programma fedeltà (soglie dei livelli in `installatore.html`, `LIV`).
- Chiave localStorage `v9`: i dati demo precedenti vengono azzerati.

## Novità v11 (versione finale della demo) / What's new in v11 (final demo version)

- **Altri marchi rimossi:** niente più pagina "altro marchio", selettore marchio nelle etichette, tema alternativo e matricola demo dedicata.
- **Privacy** (consenso obbligatorio) nei form "Scrivi" e "Segnala un guasto" del cliente.
- **Segnalazione guasto aperta in cima** alla scheda del tecnico. Caldaia in garanzia: si chiude con la *relazione di intervento* (ricambi + codici SCMA). Non coperta: *chiusura semplice*. Il master chiude dalla lista indicando un **motivo** (registrato nello storico, mai mostrato al cliente).
- **Coupon per la Copertura ricambi estesa**: i coupon sono assegnati da Baxi ai singoli centri (`db.coupon`, seed in fondo ad `app.js`). Il cliente *richiede* la Copertura ricambi estesa (insieme al piano o, con piano già attivo, dalla sua scheda) senza digitare codici; il tecnico la attiva scegliendo un coupon libero del centro da un elenco, e il coupon usato sparisce dall'elenco. Il master, nel configuratore, vede i coupon associati (matricola, data, tecnico), il contatore dei liberi, le attivazioni richieste dai clienti e può *richiedere altri coupon a Baxi* (in demo un bottone simula l'assegnazione).
- **Ricambi nella relazione di intervento**: si scelgono uno alla volta dal catalogo `RICAMBI_DEMO` in `app.js` (dimostrativo, da sostituire con il listino ufficiale), con quantità; in garanzia **ogni ricambio ha i suoi codici SCMA** (C precompilato dal catalogo, A = Sostituito). L'opzione *Ricambio non in lista* aggiunge una descrizione libera come **richiesta straordinaria** (segnata nello storico e nel registro attività).
- **Codici SCMA** = Symptom, Componenti, Mode, Action: gli elenchi in `app.js` (`SCMA`) sono **dimostrativi**, da sostituire con quelli ufficiali.
- **Manutenzioni:** contano solo gli interventi di tipo "Manutenzione ordinaria". Se la manutenzione obbligatoria del primo anno non viene registrata **decade anche la garanzia convenzionale** (semaforo rosso; avviso in scadenza). Demo: `CH-2025-0777`.
- **Estensioni:** il tecnico attiva direttamente l'estensione (senza ok del master). Accettando un piano di manutenzione tecnico e master possono attivare anche **Baxi Più 10** (popup: è a pagamento). Durata e regole (`BAXI_PIU10`, `GARANZIA_CONV_MESI`) sono segnaposto.
- **Alert** subito sotto il semaforo se sulla matricola non c'è un piano di manutenzione attivo.
- **Tre tipi di centro** (`tipo` in `app.js`): *CAT* (aggiunge installatori e prende in gestione le caldaie come prima), *Appalto* (l'unico installatore è il centro stesso), *Centro Servizi* (solo installatori collegati da Baxi, nessuna aggiunta). Accessi demo: Luca Rossi / Marco Neri (CAT), Elena Verdi (Appalto), Anna Bianchi (Centro Servizi).
- **Installatori:** Luna Team e liberi vedono prima i loro CAT collegati e possono cercarne altri per CAP; quelli collegati a un appalto o a un Centro Servizi inviano richieste solo ai centri collegati. Demo: Paolo Bianchi (Luna Team), Carlo Neri (libero), Sara Verdi (Centro Servizi).
- Chiave localStorage `v10`: i dati demo precedenti vengono azzerati.

### v12 — Copertura ricambi estesa al posto delle estensioni

- **Estensioni rimosse** (estensione Baxi, estensione del centro, Baxi Più 10, approvazioni del master): non si possono più offrire. Le note v4–v11 qui sopra che parlano di estensioni sono superate.
- **Copertura ricambi estesa** (`GARANZIA_BAXI` in `app.js`: in demo copre fino a 5 anni dall'avviamento e resta valida solo con la manutenzione annuale). Si attiva in due modi:
  1. **alla prima accensione:** spunta nel form del tecnico + conferma (vale anche per le bozze offline);
  2. **con il contratto di manutenzione entro la fine del secondo anno** dall'avviamento, con un **codice coupon**. Il cliente può inserirlo quando richiede il piano (il codice viene verificato subito), il tecnico o il master lo può inserire o correggere quando conferma il piano. Il coupon viene consumato alla conferma e non si può riusare.
- Non attivabile se la manutenzione obbligatoria del primo anno non è stata fatta o se il termine dei due anni è passato.
- Coupon demo: `BAXI-GB-0001` … `BAXI-GB-0005` (in `SEED.coupon`). Demo: `CH-2022-0555` (attivabile, dopo la conferma dei dati cliente), `CH-2024-0091` (attiva dalla prima accensione), `CH-2021-0123` (terminata), `CH-2025-0777` (non attivabile).
- Area master: la card "Estensioni da approvare" è sostituita da **Piani di manutenzione da confermare**; le scadenze mostrano la Copertura ricambi estesa.
- **UX:** errori dei form mostrati accanto al pulsante invece che in un popup; richiesta del piano con un passaggio di conferma (prima partiva con un solo tocco); dopo un'azione la pagina porta al messaggio "Fatto" o al form aperto; focus da tastiera visibile; rispetto di "riduci movimento".
- **Bug corretti:** `sw.js` era vuoto (la demo non si apriva senza rete); la caldaia demo `CH-2023-0044` aveva un modello Vaillant precompilato; nello storico il cambio proprietario parlava di "contratti del centro".
- **Menu allarmi su tutte le caldaie demo:** i modelli preimpostati sono Luna Classic (`CH-2024-0091`, `CH-2021-0123`) o Luna Century (`CH-2022-0555`, `CH-2025-0777`, e `CH-2023-0044` ancora da avviare). Il modello decide i menu (`modelloAllarmi` in `alarmi.js`): una caldaia avviata con un modello senza tabelle usa ancora i vecchi alberi generici. Tolto dalla demo rapida `CH-2023-0310` (doppione).
- **Traduzioni:** prezzi dei piani in inglese ("/year" e "on request" anche dentro frasi composte); tradotte le descrizioni di esempio nei dati demo.
- Chiave localStorage `v13`: i dati demo precedenti vengono azzerati.

### v14 — Guide e formazione, lista caldaie nell'area master

- **Home di tecnico e master:** tolto l'elenco delle caldaie del centro. Al suo posto il pulsante **Guide e formazione**.
- **`guide.html`** (solo tecnici e master; installatori e clienti vengono mandati al login): link a **Baxi L@B 7/24** (https://bdrthermea.elmg.net/direct, nuova scheda) e **manuali service** per Luna Classic e Luna Century con ricerca per modello o codice prodotto. I manuali sono segnaposto con icona, senza file.
- **Area master:** nuova card **Le caldaie del centro** con il pulsante **Scarica in Excel (.xlsx)**. Il pulsante mostra solo un avviso: l'export va fatto con Dynamics.
- Traduzioni inglesi mancanti: catalogo ricambi e testo della richiesta Copertura ricambi estesa lato cliente.
- Corretto: nella richiesta del piano lato cliente la spunta della Copertura ricambi estesa generava un errore JavaScript (cercava il campo coupon non più presente).

### v15 — Firma sulla relazione di intervento, feedback dei clienti

- **Relazione di intervento:** firma del cliente obbligatoria. Se il cliente non è presente il tecnico spunta "Cliente non presente" e deve spiegarlo nelle note. Nello storico ogni intervento mostra "Firmato dal cliente" o "Senza firma: cliente assente".
- **Feedback del cliente:** pulsante "Lascia un feedback" nella card del centro assistenza, sempre disponibile. Voto da 1 a 5 stelle sul prodotto e sul servizio, argomento (operato dei tecnici, stato della caldaia, altro), commento facoltativo, nome, email e consenso privacy. Limite demo contro gli abusi: un feedback al giorno per caldaia e indirizzo email.
- **Area master:** card "Feedback dei clienti" con le medie di prodotto e servizio e gli ultimi feedback; avviso se chi scrive non è il proprietario registrato.
- **Coupon per la Copertura ricambi estesa (verificato):** il tecnico può applicare un coupon in autonomia, sia confermando un piano (anche senza richiesta del cliente) sia dopo, su una caldaia con piano attivo. Senza piano di manutenzione la garanzia non si attiva.
- Chiave localStorage `v15`: i dati demo precedenti vengono azzerati.

### v16 — Firma del tecnico, PDF al cliente, recensioni dei centri

- **Relazione di intervento:** la firma del cliente è sempre obbligatoria (tolta l'opzione "cliente non presente").
- **Profilo del tecnico (`profilo.html`):** il tecnico o il master registra la propria firma una volta. Viene aggiunta in automatico, accanto a quella del cliente, a ogni relazione di intervento e certificato di prima accensione (anche alle bozze offline). Senza firma registrata non si possono salvare interventi e prime accensioni; la home ricorda di registrarla. Link "Profilo" nell'intestazione.
- **PDF al cliente:** dopo un intervento in garanzia e dopo la prima accensione (anche inviando una bozza offline) compare il popup di conferma dell'invio del PDF con dati e firme. Demo: il PDF non viene creato né inviato.
- **Ricerca del centro (richiesta di primo avviamento):** ogni centro mostra la media del servizio in stelle, il numero di recensioni e gli ultimi commenti (nome abbreviato).
- **Area master:** pulsante "Segnala a Baxi" su ogni recensione, con il motivo. La recensione segnalata esce dalla media (anche quella pubblica) finché Baxi non la verifica. La verifica di Baxi non è nella demo.
- Chiave localStorage `v16`: i dati demo precedenti vengono azzerati.

### v17 — Recensioni confermate via email, team con contatti e ruoli

- **Recensioni:** si pubblicano solo se l'email inserita è quella registrata per la caldaia, e solo dopo che il cliente le conferma dal pulsante nella email. Le altre arrivano al centro ma non entrano nella ricerca del centro né nelle medie. Demo: un popup spiega la conferma via email e ha un pulsante per simularla; nei dati demo l'email registrata di tutti i proprietari è baxi.service@baxi.it.
- **Area master:** ogni recensione mostra lo stato (pubblicata, in attesa di conferma, non pubblicata perché l'email è diversa, segnalata a Baxi). "Segnala a Baxi" solo sulle pubblicate.
- **Team:** email e telefono per ogni membro (obbligatori, modificabili). Ruoli aggiungibili: tecnico e impiegato amministrativo. Un solo master per centro, perché riceve tutte le email. L'impiegato amministrativo ha la vista master ma non gestisce il team. Demo: Giulia Ferro (amministrativa, centro Rossi).
- **Inglese:** "service center" al posto di "centre".
- Chiave localStorage `v17`: i dati demo precedenti vengono azzerati.

### v18 — Copertura ricambi estesa, commissioning, intervento senza allarme

- **"Garanzia Baxi" diventa "Copertura ricambi estesa"** in tutta l'app (in inglese "extended spare parts coverage"). Le note delle versioni precedenti sono state aggiornate con il nuovo nome; nel codice restano i nomi tecnici `garanzia_baxi` e `GARANZIA_BAXI`.
- **Coupon:** "disponibili" invece di "liberi" (in inglese "available" invece di "free"), perché non sembrino gratuiti.
- **Inglese:** "commissioning" al posto di "first start-up".
- **Segnala un guasto (menu allarmi Luna Classic e Century):** nuovo riquadro "La caldaia non mostra allarmi?" con "Richiedi un intervento senza codice". Porta allo stesso modulo della segnalazione, con la descrizione del problema obbligatoria. La segnalazione arriva al centro come "Senza codice" e non entra nella statistica dei codici.
- Chiave localStorage `v18`: i dati demo precedenti vengono azzerati.

## Per passare alla versione reale

1. **Dati e accessi:** sostituire le funzioni in `app.js` con chiamate a Microsoft Dynamics; login aziendale al posto della scelta persona; tutti i controlli di ruolo e tipo di centro vanno applicati **lato server**.
2. **Regole di business da confermare:** durata della Copertura ricambi estesa e termine di attivazione, gestione reale dei coupon (emissione, scadenza, verifica lato server), regola del primo anno, elenchi SCMA ufficiali, soglie e dati reali di Luna Team, testi legali (privacy, consensi).
3. **Contenuti:** video reali per i codici allarme (oggi segnaposto), contatti reali al posto dei dati demo.
4. **Traduzioni:** i testi italiani nuovi vanno aggiunti al dizionario di `i18n.js`.
5. **Email:** l'invio (conferme, certificato, richieste) oggi è simulato a video.
