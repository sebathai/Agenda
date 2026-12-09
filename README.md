# Agenda – Evoluzione Elettrica

App Android dell'agenda settimanale, con salvataggio su Firebase e sveglie per appuntamenti e promemoria.

## Come si crea l'app
Ogni volta che il progetto viene aggiornato, GitHub crea da solo il file dell'app
(scheda **Actions**, poi **Releases**). Dal telefono apri l'ultima versione in **Releases**,
scarica **Agenda.apk** e installalo.

## Cartelle
- `www/` – l'agenda (grafica e funzioni)
- `src/main.js` – accesso, collegamento a Firebase e sveglie
- `native/` – parte Android delle sveglie e firma dell'app
- `.github/workflows/crea-app.yml` – istruzioni per creare il file dell'app
