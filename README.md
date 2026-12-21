# Agenda – Evoluzione Elettrica

App Android dell'agenda settimanale, con salvataggio su Firebase e sveglie per appuntamenti e promemoria.

## Promemoria mensili
Premi **+** negli Appuntamenti e scrivi per esempio `ogni 16 alle 9 F24`, oppure accendi **Ripeti ogni mese**.
Li trovi tutti anche in **Impostazioni**, sotto il promemoria diario, da cui sono indipendenti.
La sveglia suona all'ora scritta, ogni mese. Quando segni la scadenza come fatta, passa a quella del mese dopo.

## Come si crea l'app
Ogni volta che il progetto viene aggiornato, GitHub crea da solo il file dell'app
(scheda **Actions**, poi **Releases**). Dal telefono apri l'ultima versione in **Releases**,
scarica **Agenda.apk** e installalo.

## Cartelle
- `www/` – l'agenda (grafica e funzioni)
- `src/main.js` – accesso, collegamento a Firebase e sveglie
- `src/mensili.mjs` – date dei promemoria mensili (prove: `npm test`)
- `native/` – parte Android delle sveglie e firma dell'app
- `.github/workflows/crea-app.yml` – istruzioni per creare il file dell'app
