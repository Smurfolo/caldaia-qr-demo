/* Costanti dell'applicazione. Tutto ciò che è DEMO va sostituito con i dati ufficiali. */

const CONTATTO = { tel: '0424517800', mail: 'baxi.service@baxi.it' };

// --- garanzie (DEMO: durate segnaposto) ---
const GARANZIA_CONV_MESI = 24;
/* Copre fino a 5 anni dall'avviamento, solo con la manutenzione annuale. Si attiva alla prima accensione,
   oppure con un contratto di manutenzione e un coupon entro la fine del secondo anno. */
const GARANZIA_BAXI = { nome: 'Copertura ricambi estesa', mesi: 60, entroMesi: 24 };
const GARANZIA_BAXI_ANNI = GARANZIA_BAXI.mesi / 12;
/** Sotto questa soglia una scadenza è "in arrivo". */
const GIORNI_PREAVVISO = 60;
const PUNTI_PRIMA_ACCENSIONE = 50;

// --- piani di manutenzione ---
const MAX_PIANI = 3;
const SERVIZI = ['Manutenzione annuale ordinaria', 'Analisi fumi', 'Pronto intervento 7/7', 'Ricambi inclusi (no elettronica)', 'Linea telefonica prioritaria', 'Pulizia scambiatore', 'Verifica sicurezza e taratura'];
const BAXI_CONSIGLIA = [
  { nome: 'Baxi Essenziale', descr: 'Il minimo per mantenere la garanzia in regola.', servizi: [SERVIZI[0], SERVIZI[1]], man: 'ufficio', urg: '48h', dom: false, ricambi: false },
  { nome: 'Baxi Comfort', descr: 'Manutenzione quando vuoi tu, con pulizia e verifica sicurezza.', servizi: [SERVIZI[0], SERVIZI[1], SERVIZI[5], SERVIZI[6]], man: 'libera', urg: '48h', dom: false, ricambi: false },
  { nome: 'Baxi Sempre Protetto', descr: 'Intervento in giornata, anche di domenica, ricambi gratuiti.', servizi: [...SERVIZI], man: 'libera', urg: 'giorno', dom: true, ricambi: true }
];

// --- questionario "la tua assistenza ideale" ---
const GIORNI = ['Indifferente', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
const FASCE = ['Indifferente', 'Mattina (8-12)', 'Pomeriggio (14-18)', 'Sera (18-20)'];
const ALTERNATIVE = ['Climatizzatore con funzione caldo', 'Stufa o riscaldamento elettrico', 'Camino o stufa a legna / pellet', "Scaldabagno elettrico per l'acqua calda", 'Posso stare da familiari o amici'];

// --- interventi e segnalazioni ---
const MANUTENZIONE = 'Manutenzione ordinaria';
const TIPI_INTERVENTO = [MANUTENZIONE, 'Controllo fumi', 'Riparazione', 'Sostituzione ricambi', 'Altro'];
const STATI_SEGNALAZIONE = { inviata: 'inviata al centro', inCarico: 'in carico', chiusa: 'chiusa', autonoma: 'risolta autonomamente' };
const MOTIVI_CHIUSURA = ['Risolto telefonicamente', 'Intervento eseguito', 'Non coperto da garanzia', 'Segnalazione duplicata', 'Altro'];

// Codici SCMA (Symptom, Componenti, Mode, Action) DEMO: [codice, descrizione]
const SCMA = {
  S: [['S01', 'Nessuna accensione / blocco'], ['S02', 'Rumorosità anomala'], ['S03', "Perdita d'acqua"], ['S04', 'Mancanza acqua calda sanitaria'], ['S05', 'Pressione impianto instabile'], ['S06', 'Codice errore sul display']],
  C: [['C01', 'Scheda elettronica'], ['C02', 'Scambiatore'], ['C03', 'Pompa di circolazione'], ['C04', 'Valvola gas'], ['C05', 'Sensore di temperatura (NTC)'], ['C06', 'Ventilatore']],
  M: [['M01', 'Guasto elettrico'], ['M02', 'Perdita / trafilamento'], ['M03', 'Ostruzione / incrostazione'], ['M04', 'Usura'], ['M05', 'Blocco meccanico']],
  A: [['A01', 'Riparato in loco'], ['A02', 'Sostituito'], ['A03', 'Regolato / tarato'], ['A04', 'Pulito'], ['A05', 'Reset / aggiornamento software']]
};
const SCMA_ETICHETTE = { S: 'S — Symptom', C: 'C — Componenti', M: 'M — Mode', A: 'A — Action' };
const SCMA_SOSTITUITO = 'A02';

// Catalogo ricambi DEMO: [codice, descrizione, componente SCMA suggerito]
const RICAMBI = [
  ['RC-710044', 'Scheda elettronica principale', 'C01'], ['RC-710120', 'Scheda display', 'C01'],
  ['RC-711250', 'Scambiatore primario', 'C02'], ['RC-711310', 'Scambiatore a piastre sanitario', 'C02'],
  ['RC-712005', 'Pompa di circolazione', 'C03'], ['RC-712080', 'Valvola gas', 'C04'],
  ['RC-713016', 'Sonda NTC mandata', 'C05'], ['RC-713017', 'Sonda NTC ritorno', 'C05'], ['RC-713040', 'Sonda NTC sanitario', 'C05'],
  ['RC-714100', 'Ventilatore', 'C06'], ['RC-715020', 'Elettrodo di accensione e rilevazione', ''],
  ['RC-715300', 'Motore valvola tre vie', ''], ['RC-715410', 'Pressostato acqua', ''],
  ['RC-715500', 'Vaso di espansione 8 l', ''], ['RC-715620', 'Kit guarnizioni', '']
];

// --- feedback ---
const TEMI_FEEDBACK = { tecnici: "L'operato dei tecnici", caldaia: 'Lo stato della caldaia', altro: 'Altro' };
const VOTI = ['Pessimo', 'Scarso', 'Sufficiente', 'Buono', 'Ottimo'];

/** Una recensione segnalata a Baxi esce dalle medie finché Baxi non la verifica. */
const MOTIVI_RECENSIONE = ['Contenuto offensivo', 'Non riguarda il centro', 'Cliente non riconosciuto', 'Altro'];

// --- team del centro ---
/** Un solo master per centro: riceve tutte le email. L'impiegato amministrativo vede l'area master ma non gestisce il team. */
const RUOLI = { master: 'Master', tecnico: 'Tecnico', amministrativo: 'Impiegato amministrativo' };

// --- installatori ---
const TIPI_INSTALLATORE = { lunateam: 'Installatore Luna Team', libero: 'Installatore libero', appalto: 'Installatore di un appalto', 'centro-servizi': 'Installatore di un Centro Servizi' };
/** Livelli Luna Team DEMO: [nome, punti minimi] */
const LIVELLI = [['Bronzo', 0], ['Argento', 1000], ['Oro', 1500], ['Platino', 2500]];
