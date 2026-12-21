// Agenda – collegamento a Firebase, accesso e sveglie del telefono.
// Questo file viene impacchettato in www/app.js durante la creazione dell'app.
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, collection, doc, setDoc, onSnapshot } from 'firebase/firestore';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { dateKey, upcoming } from './mensili.mjs';

const firebaseConfig = {
  apiKey: 'AIzaSyD7AtBJZeSA5byhC_8vhnunk29Edi-6X9c',
  authDomain: 'agenda-evoluzione.firebaseapp.com',
  projectId: 'agenda-evoluzione',
  storageBucket: 'agenda-evoluzione.firebasestorage.app',
  messagingSenderId: '282201045443',
  appId: '1:282201045443:web:daf13a4d787747a8b5a576'
};

const app = initializeApp(firebaseConfig);
const auth = initializeAuth(app, { persistence: indexedDBLocalPersistence });
const fs = initializeFirestore(app, { localCache: persistentLocalCache() });
const native = Capacitor.isNativePlatform();
const Sveglia = registerPlugin('Sveglia');

/* barra di stato (ora, batteria, notifiche) visibile, con icone scure */
let barColor = '';
function statusBar(col) {
  if (!native) return;
  col = col || '#c8bfb3';
  if (col === barColor) return;
  barColor = col;
  StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
  StatusBar.setStyle({ style: Style.Light }).catch(() => {});
  StatusBar.setBackgroundColor({ color: col }).catch(() => {});
}
statusBar();

/* ---------- accesso ---------- */
let userResolve;
const userReady = new Promise(r => { userResolve = r; });
let loginBox = null;

function showLogin() {
  if (loginBox) return;
  loginBox = document.createElement('div');
  loginBox.style.cssText = 'position:fixed;inset:0;z-index:100;background:#c8bfb3;display:flex;align-items:center;justify-content:center;padding:20px;font:16px Roboto,system-ui,sans-serif';
  loginBox.innerHTML = `
    <form style="background:#fbfaf7;border:1px solid #5a5650;border-radius:14px;padding:22px 20px;width:min(380px,100%);box-shadow:0 8px 30px rgba(0,0,0,.25)">
      <h2 style="margin:0 0 4px;font-size:24px">Agenda</h2>
      <p style="margin:0 0 16px;color:#6f6a63;font-size:14px">Entra con l'email e la password che hai creato su Firebase.</p>
      <label style="display:block;font-size:14px;color:#6f6a63;margin-bottom:4px">Email</label>
      <input id="lgE" type="email" autocomplete="username" required style="width:100%;box-sizing:border-box;font-size:17px;padding:10px 12px;border:2px solid #e3e0da;border-radius:10px;margin-bottom:12px">
      <label style="display:block;font-size:14px;color:#6f6a63;margin-bottom:4px">Password</label>
      <input id="lgP" type="password" autocomplete="current-password" required style="width:100%;box-sizing:border-box;font-size:17px;padding:10px 12px;border:2px solid #e3e0da;border-radius:10px">
      <p id="lgErr" style="color:#d81f1f;font-size:14px;min-height:20px;margin:10px 0"></p>
      <button style="width:100%;min-height:48px;border:0;border-radius:10px;background:#151515;color:#fff;font-size:17px;font-weight:700">Entra</button>
      <button type="button" id="lgF" style="width:100%;margin-top:10px;min-height:40px;border:0;background:none;color:#6f6a63;font-size:14px;text-decoration:underline">Password dimenticata</button>
    </form>`;
  document.body.append(loginBox);
  const err = loginBox.querySelector('#lgErr');
  loginBox.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    err.textContent = 'Accesso in corso…';
    try {
      await signInWithEmailAndPassword(auth, loginBox.querySelector('#lgE').value.trim(), loginBox.querySelector('#lgP').value);
    } catch (x) {
      err.textContent = /network/i.test(x.code || '') ? 'Nessuna connessione: riprova quando sei online.' : 'Email o password non corretti.';
    }
  };
  loginBox.querySelector('#lgF').onclick = async () => {
    const em = loginBox.querySelector('#lgE').value.trim();
    if (!em) { err.textContent = 'Scrivi prima la tua email.'; return; }
    try { await sendPasswordResetEmail(auth, em); err.textContent = 'Ti ho mandato un\'email per cambiare la password.'; }
    catch (x) { err.textContent = 'Non riesco a mandare l\'email, controlla l\'indirizzo.'; }
  };
}

onAuthStateChanged(auth, u => {
  if (u) {
    if (loginBox) { loginBox.remove(); loginBox = null; }
    userResolve(u);
  } else {
    showLogin();
  }
});

/* ---------- archivio: stessa interfaccia usata dall'agenda ---------- */
const mapPath = p => {
  const m = p.match(/^data\/users\/([^/]+)(.*)$/);
  return m ? 'users/' + m[1] + '/agenda' + m[2] : p;
};
function colRef(path) {
  const c = collection(fs, mapPath(path));
  return {
    onSnapshot: (next, err) => onSnapshot(c, { includeMetadataChanges: true }, next, err),
    doc: id => ({ set: data => setDoc(doc(c, id), data) })
  };
}
window.claude = {
  use: async name => {
    if (name === 'db') { await userReady; return { collection: colRef }; }
    if (name === 'user') { const u = await userReady; return { id: async () => u.uid }; }
    return null;
  }
};

/* ---------- sveglie ---------- */
const pad = n => String(n).padStart(2, '0');
const parseKey = k => { const [a, b, c] = k.split('-').map(Number); return new Date(a, b - 1, c); };
const keyOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
function hashId(s) { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) % 2000000000 + 1; }
const DEF_TIMES = '13:00, 18:00';

let lastData = null, schedT = null, lastSent = '';
function computeAlarms(weeks, settings) {
  const now = Date.now(), out = [];
  const lead = settings.al ?? 30;
  for (const id in weeks) {
    const w = weeks[id];
    if (!w || !w.appt || !w.days) continue;
    for (const k in w.appt) {
      if (!w.appt[k] || (w.done && w.done[k])) continue;
      const [dk, hs] = k.split('|'), h = +hs, text = (w.days[dk] || {})[hs];
      if (!text) continue;
      let mi = 0, body = text;
      const m = text.match(/^(\d{1,2})[:.](\d{2})\s+/);
      if (m && +m[1] === h) { mi = +m[2]; body = text.slice(m[0].length); }
      const d = parseKey(dk); d.setHours(h, mi, 0, 0);
      const at = d.getTime() - lead * 60000;
      if (at > now + 5000 && at < now + 60 * 864e5) {
        out.push({ id: hashId('a' + k), at, title: 'Appuntamento ' + pad(h) + ':' + pad(mi), body });
      }
    }
  }
  if (settings.dr !== false) {
    const times = String(settings.drt ?? DEF_TIMES).split(/[,;\s]+/).map(t => t.trim()).filter(Boolean)
      .map(t => t.match(/^(\d{1,2})[:.]?(\d{2})?$/)).filter(Boolean).map(m => [+m[1], +(m[2] || 0)]).filter(([h, mi]) => h < 24 && mi < 60);
    const days = settings.drd || [1, 2, 3, 4, 5, 6];
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    for (let i = 0; i < 21; i++) {
      const d = new Date(t0); d.setDate(d.getDate() + i);
      if (!days.includes(d.getDay())) continue;
      for (const [h, mi] of times) {
        const x = new Date(d); x.setHours(h, mi, 0, 0);
        if (x.getTime() <= now + 5000) continue;
        out.push({ id: hashId('d' + keyOf(d) + h + ':' + mi), at: x.getTime(), title: 'Agenda', body: h < 14 ? 'Segna com\'è andata la mattina' : 'Segna com\'è andata la giornata' });
      }
    }
  }
  // promemoria mensili: un anno intero già programmato, così suonano anche se l'app resta chiusa
  for (const r of settings.rm || []) {
    for (const d of upcoming(r)) {
      if (d.getTime() <= now + 5000) continue;
      out.push({ id: hashId('m' + r.id + dateKey(d)), at: d.getTime(), title: 'Promemoria mensile', body: r.text });
    }
  }
  out.sort((a, b) => a.at - b.at);
  return out.slice(0, 400);
}
function scheduleNow() {
  if (!native || !lastData) return;
  const [weeks, settings] = lastData;
  const alarms = computeAlarms(weeks, settings);
  const opts = { alarms, snooze: settings.sn || 10, vibra: !!settings.vb };
  const sig = JSON.stringify(opts);
  if (sig === lastSent) return;
  lastSent = sig;
  Sveglia.schedule(opts).catch(() => { lastSent = ''; });
}
window.agendaChanged = (weeks, settings) => {
  lastData = [weeks, settings];
  statusBar(settings.col);
  clearTimeout(schedT);
  schedT = setTimeout(scheduleNow, 1200);
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastSent = ''; clearTimeout(schedT); schedT = setTimeout(scheduleNow, 800); } });

/* ---------- impostazioni in più (solo nell'app) ---------- */
const sel = (id, opts, v) => `<select id="${id}">${opts.map(([x, l]) => `<option value="${x}"${x == v ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
const DN = [[1, 'Lun'], [2, 'Mar'], [3, 'Mer'], [4, 'Gio'], [5, 'Ven'], [6, 'Sab'], [0, 'Dom']];

window.agendaSettingsExtra = (before, settings) => {
  const box = document.createElement('div');
  const days = settings.drd || [1, 2, 3, 4, 5, 6];
  box.innerHTML = native ? `
    <h2 style="margin:22px 0 4px;font-size:19px">Sveglie</h2>
    <label for="xAl">Sveglia appuntamenti</label>
    ${sel('xAl', [[0, 'All\'ora dell\'appuntamento'], [5, '5 minuti prima'], [10, '10 minuti prima'], [15, '15 minuti prima'], [30, '30 minuti prima'], [60, '1 ora prima'], [120, '2 ore prima']], settings.al ?? 30)}
    <label style="display:flex;align-items:center;gap:10px;margin-top:14px"><input type="checkbox" id="xDr" style="width:22px;min-height:22px"${settings.dr !== false ? ' checked' : ''}> Promemoria diario</label>
    <label for="xDrt">Orari del promemoria (separati da virgola)</label>
    <input id="xDrt" value="${String(settings.drt ?? DEF_TIMES).replace(/"/g, '')}" inputmode="text" autocomplete="off">
    <label>Giorni del promemoria</label>
    <div style="display:flex;flex-wrap:wrap;gap:6px">${DN.map(([n, l]) => `<label style="display:flex;align-items:center;gap:4px;margin:0;color:inherit"><input type="checkbox" class="xDd" value="${n}" style="width:20px;min-height:20px"${days.includes(n) ? ' checked' : ''}>${l}</label>`).join('')}</div>
    <label for="xSn">Posticipa di</label>
    ${sel('xSn', [[5, '5 minuti'], [10, '10 minuti'], [15, '15 minuti'], [30, '30 minuti']], settings.sn || 10)}
    <label style="display:flex;align-items:center;gap:10px;margin-top:14px"><input type="checkbox" id="xVb" style="width:22px;min-height:22px"${settings.vb ? ' checked' : ''}> Solo vibrazione (senza suono)</label>
    <div class="acts" style="margin-top:12px"><button type="button" class="b" id="xPerm">Permessi sveglie</button><button type="button" class="b" id="xTest">Prova sveglia</button></div>
  ` : '';
  box.innerHTML += `
    <h2 style="margin:22px 0 4px;font-size:19px">Account</h2>
    <p class="hint">Collegato come ${(auth.currentUser && auth.currentUser.email || '').replace(/</g, '')}</p>
    <div class="acts" style="margin-top:8px"><button type="button" class="b" id="xImp">Importa dati</button><button type="button" class="b del" id="xOut">Esci</button></div>`;
  before.parentNode.insertBefore(box, before);

  const q = s => box.querySelector(s);
  if (native) {
    q('#xPerm').onclick = permissions;
    q('#xTest').onclick = async () => {
      try { await Sveglia.test({ seconds: 10, vibra: !!(q('#xVb') && q('#xVb').checked) }); alertBox('Tra 10 secondi suona la sveglia di prova. Puoi anche bloccare il telefono per vedere come appare.'); }
      catch (e) { alertBox('Non riesco a programmare la sveglia: controlla i permessi.'); }
    };
  }
  q('#xImp').onclick = importUI;
  q('#xOut').onclick = async () => { await signOut(auth); location.reload(); };

  return () => {
    if (!native) return {};
    return {
      al: +q('#xAl').value,
      dr: q('#xDr').checked,
      drt: q('#xDrt').value,
      drd: [...box.querySelectorAll('.xDd')].filter(c => c.checked).map(c => +c.value),
      sn: +q('#xSn').value,
      vb: q('#xVb').checked
    };
  };
};

/* ---------- finestre semplici ---------- */
function sheet(html) {
  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(20,12,4,.45);display:flex;align-items:center;justify-content:center;padding:14px';
  ov.innerHTML = `<div style="background:var(--paper,#fbfaf7);color:var(--ink,#151515);border-radius:16px;padding:18px;width:min(520px,100%);max-height:90vh;overflow:auto;font:16px Roboto,system-ui,sans-serif">${html}</div>`;
  ov.onclick = e => { if (e.target === ov) ov.remove(); };
  document.body.append(ov);
  return ov;
}
function alertBox(t) {
  const ov = sheet(`<p style="margin:0 0 14px">${t}</p><button class="b pri" style="margin-left:auto;display:block">Ok</button>`);
  ov.querySelector('button').onclick = () => ov.remove();
}

async function permissions() {
  let st = {};
  try { st = await Sveglia.status(); } catch (e) {}
  const row = (ok, label, which, help) => `
    <div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #e3e0da">
      <span style="width:22px;height:22px;border-radius:50%;flex:none;background:${ok ? '#2f9e44' : '#d81f1f'}"></span>
      <span style="flex:1"><b>${label}</b><br><small style="color:#6f6a63">${help}</small></span>
      ${ok ? '' : `<button class="b" data-w="${which}">Attiva</button>`}
    </div>`;
  const ov = sheet(`<h2 style="margin:0 0 6px;font-size:21px">Permessi sveglie</h2>
    <p style="margin:0 0 6px;color:#6f6a63;font-size:14px">Il pallino verde vuol dire che è tutto a posto. Tocca "Attiva" e accendi l'interruttore, poi torna qui.</p>
    ${row(st.notifications, 'Notifiche', 'notifications', 'Per far suonare le sveglie')}
    ${row(st.exact, 'Sveglie e promemoria', 'exact', 'Per farle suonare al minuto giusto')}
    ${row(st.fullScreen, 'Notifiche a schermo intero', 'fullscreen', 'Per accendere lo schermo come una sveglia')}
    ${row(st.battery, 'Nessun limite batteria', 'battery', 'Così il telefono non ritarda le sveglie')}
    <div class="acts"><button class="b pri" id="pOk">Chiudi</button></div>`);
  ov.querySelector('#pOk').onclick = () => ov.remove();
  ov.querySelectorAll('[data-w]').forEach(b => b.onclick = async () => {
    try { await Sveglia.openSettings({ which: b.dataset.w }); } catch (e) {}
    ov.remove();
  });
}
document.addEventListener('visibilitychange', () => {
  // dopo essere tornati dalle impostazioni del telefono
  if (!document.hidden && window.__permAgain) { window.__permAgain = false; permissions(); }
});

/* ---------- importa i dati dalla vecchia agenda ---------- */
function importUI() {
  const ov = sheet(`<h2 style="margin:0 0 6px;font-size:21px">Importa dati</h2>
    <p style="margin:0 0 10px;color:#6f6a63;font-size:14px">Nella vecchia agenda dentro Claude apri Impostazioni e premi "Esporta per l'app", poi incolla qui il testo copiato.</p>
    <textarea id="impT" style="width:100%;box-sizing:border-box;min-height:160px;font-size:14px;border:2px solid #e3e0da;border-radius:10px;padding:8px"></textarea>
    <p id="impE" style="color:#d81f1f;font-size:14px;min-height:18px"></p>
    <div class="acts"><button class="b" id="impNo">Annulla</button><button class="b pri" id="impOk">Importa</button></div>`);
  ov.querySelector('#impNo').onclick = () => ov.remove();
  ov.querySelector('#impOk').onclick = async () => {
    const e = ov.querySelector('#impE');
    let d;
    try { d = JSON.parse(ov.querySelector('#impT').value); } catch (x) { e.textContent = 'Il testo incollato non è corretto.'; return; }
    const u = auth.currentUser; if (!u) return;
    const c = collection(fs, 'users/' + u.uid + '/agenda');
    try {
      e.style.color = '#6f6a63'; e.textContent = 'Importazione in corso…';
      for (const id in d.weeks || {}) if (/^w\d{4}-\d{2}$/.test(id)) await setDoc(doc(c, id), d.weeks[id]);
      if (d.settings) await setDoc(doc(c, 'settings'), d.settings, { merge: true }); // merge: non cancella i promemoria mensili
      if (typeof d.gnote === 'string') await setDoc(doc(c, 'notes'), { text: d.gnote });
      ov.remove();
      alertBox('Dati importati!');
    } catch (x) { e.style.color = '#d81f1f'; e.textContent = 'Importazione non riuscita, riprova.'; }
  };
}
