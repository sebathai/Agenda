// Promemoria mensili: calcolo delle date. Usato sia dalle sveglie (main.js) sia dall'agenda (index.html).
// Un promemoria è { id, text, day, h, mi, start, from }:
//   day   giorno del mese 1-31 (nei mesi più corti vale l'ultimo giorno)
//   start prima data utile, 'AAAA-MM-GG'
//   from  prima data non ancora segnata come fatta, 'AAAA-MM-GG'
const pad = n => String(n).padStart(2, '0');
export const dateKey = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

/** Data e ora della scadenza nel mese indicato (m parte da 0 e può superare 11). */
export function inMonth(r, y, m) {
  const last = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(r.day, last), r.h, r.mi || 0);
}

/** Prima scadenza dal giorno `k` ('AAAA-MM-GG') compreso in poi. */
export function nextFrom(r, k) {
  const [y, m] = k.split('-').map(Number);
  const d = inMonth(r, y, m - 1);
  return dateKey(d) >= k ? d : inMonth(r, y, m);
}

/** Giorno dopo la data indicata: è il nuovo `from` quando si segna una scadenza come fatta. */
export const dayAfter = d => dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));

/** Da quando parte un promemoria creato adesso: mai con una scadenza già passata. */
export function firstStart(r, k, now = new Date()) {
  const today = dateKey(now), from = k > today ? k : today, d = nextFrom(r, from);
  return d > now ? from : dayAfter(d);
}

/** Prossime `n` scadenze ancora da fare e future. */
export function upcoming(r, now = new Date(), n = 12) {
  const today = dateKey(now), out = [];
  let k = r.from > today ? r.from : today;
  while (out.length < n) {
    const d = nextFrom(r, k);
    if (d > now) out.push(d);
    k = dayAfter(d);
  }
  return out;
}

if (typeof window !== 'undefined') window.mensili = { dateKey, inMonth, nextFrom, dayAfter, firstStart, upcoming };
