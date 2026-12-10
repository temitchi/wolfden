// ===== Wolfden app: networking + UI =====
(() => {
const E = Engine;
const PREFIX = 'wolfden-v1-';
const $app = document.getElementById('app');
const LS = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
const rid = (n = 10) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => (b % 36).toString(36)).join('');
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[b % 24]).join('');

// Old address: send people from GitHub Pages to wherever site-config.js says the game lives now.
(() => { try {
  const target = new URL(SITE_CONFIG.url);
  if (location.hostname.endsWith('.github.io') && location.hostname !== target.hostname) location.replace(target.href + location.search + location.hash);
} catch {} })();

// ---------- connection helpers (TURN relay) ----------
// /api/turn (a Cloudflare Pages Function) gives short-lived relay logins. If it isn't there
// (GitHub Pages, opening the file directly, not set up yet) the game uses direct connections only.
const ICE = { servers: null, at: 0, ttl: 0, pending: null };
function fetchIce() {
  if (ICE.pending) return ICE.pending;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost') return Promise.resolve();
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
  ICE.pending = fetch('api/turn', { signal: ctl.signal, cache: 'no-store' })
    .then(r => r.ok ? r.json() : null)
    .then(d => { if (d && Array.isArray(d.iceServers) && d.iceServers.length) { ICE.servers = d.iceServers; ICE.at = Date.now(); ICE.ttl = (d.ttl || 3600) * 1000; } })
    .catch(() => {}).finally(() => { clearTimeout(t); ICE.pending = null; });
  return ICE.pending;
}
// wait (briefly) for fresh relay details before opening a connection
function iceReady() {
  if (ICE.servers && Date.now() - ICE.at < ICE.ttl / 2) return Promise.resolve();
  return Promise.race([fetchIce(), new Promise(r => setTimeout(r, 2600))]);
}
const peerOpts = () => ICE.servers ? { debug: 0, config: { iceServers: ICE.servers } } : { debug: 0 };
fetchIce();

// ---------- tiny DOM helper (all text goes through textContent) ----------
function h(tag, attrs, ...kids) {
  const [t, ...cls] = tag.split('.');
  const el = document.createElement(t || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ' ' + v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

// ---------- UI state ----------
const ui = { screen: 'home', view: null, isHost: false, myId: null, error: '', status: '',
  roleOpen: false, confirm: null, code: '', lastPhaseKey: '' };

function toast(msg) {
  const t = h('div.toast', {}, msg); document.body.append(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2600);
}

// =====================================================================
// SHOP: licences, unlocks and cosmetics
// =====================================================================
const Store = (() => {
  const C = (typeof STORE_CONFIG !== 'undefined' && STORE_CONFIG) || { products: {} };
  const KEY = 'wolfden-licences', STYLE = 'wolfden-style';
  let lic = LS.get(KEY) || [];                       // [{ key, product, via, checked }]
  const save = () => LS.set(KEY, lic);
  const on = C.shopEnabled !== false;
  // shopEnabled:false = purely free build: no shop, no paid roles or cosmetics, even on devices that own them.
  // Saved licences are kept, so they come back when the shop is switched on.
  const owned = () => new Set(on ? lic.map(l => l.product) : []);
  const visible = () => on;
  const has = p => owned().has(p);
  const packs = () => Object.entries(C.products).filter(([k, p]) => p.kind === 'roles' && has(k)).map(([, p]) => p.pack);

  // cosmetic catalogue: what each item needs
  const BACK_NEEDS = { classic: null, bloodmoon: 'cosmetics', verdant: 'cosmetics', frost: 'cosmetics', gilded: 'supporter' };
  const FRAME_NEEDS = { none: null, ember: 'cosmetics', ivy: 'cosmetics', frost: 'cosmetics', gold: 'supporter' };
  const FRAME_NAMES = { none: 'None', ember: 'Ember', ivy: 'Ivy', frost: 'Frost', gold: 'Gold' };
  const can = (needs, k) => k in needs && (!needs[k] || has(needs[k]));
  function style() {
    const st = LS.get(STYLE) || {};
    return { back: can(BACK_NEEDS, st.back) ? st.back : 'classic', frame: can(FRAME_NEEDS, st.frame) ? st.frame : 'none', supporter: has('supporter') };
  }
  function setStyle(part) { LS.set(STYLE, { ...style(), ...part }); styleChanged(); }

  const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));

  // Signed code: WD1-<payload>.<signature>, checked offline with the public key in store-config.js
  async function checkCode(code) {
    if (!C.codePublicKey) return { error: 'Codes aren’t set up for this copy of the game yet.' };
    if (!window.crypto || !crypto.subtle) return { error: 'This browser can’t check codes. Open the game over https in an up-to-date browser.' };
    try {
      const [head, sig] = code.slice(4).split('.');
      const payload = b64(head), raw = b64(sig);
      const key = await crypto.subtle.importKey('jwk', { ...C.codePublicKey, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, raw, payload);
      if (!ok) return { error: 'That code isn’t valid.' };
      const p = JSON.parse(new TextDecoder().decode(payload));
      if ((C.revokedCodes || []).includes(p.i)) return { error: 'That code has been cancelled.' };
      if (!C.products[p.p]) return { error: 'That code is for something this version doesn’t have.' };
      return { product: p.p };
    } catch { return { error: 'That code isn’t valid. Check you copied all of it.' }; }
  }

  // Lemon Squeezy licence key, checked with their public licence API (no API key needed)
  async function checkLemon(key) {
    let j;
    try {
      const r = await fetch('https://api.lemonsqueezy.com/v1/licenses/validate', {
        method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'license_key=' + encodeURIComponent(key) });
      j = await r.json();
    } catch { return { error: 'Couldn’t reach the licence server. Check your connection and try again.', offline: true }; }
    if (!j || !j.valid) return { error: j && j.error && /not found/i.test(j.error) ? 'That licence key wasn’t found.' : 'That licence key isn’t active.' };
    const m = j.meta || {};
    if (C.lemonSqueezyStoreId && String(m.store_id) !== String(C.lemonSqueezyStoreId)) return { error: 'That key is for a different product.' };
    const hit = Object.entries(C.products).find(([, p]) => (p.lemonSqueezyIds || []).map(String).some(id => id === String(m.variant_id) || id === String(m.product_id)));
    if (!hit) return { error: 'That key is for a different product.' };
    return { product: hit[0] };
  }

  async function redeem(raw) {
    const key = String(raw || '').trim();
    if (!key) return { error: 'Paste your licence key or code first.' };
    if (lic.some(l => l.key === key)) return { error: 'That one is already on this device.' };
    const res = key.startsWith('WD1-') ? await checkCode(key) : await checkLemon(key);
    if (res.error) return res;
    lic.push({ key, product: res.product, via: key.startsWith('WD1-') ? 'code' : 'lemon', checked: Date.now() });
    save(); styleChanged();
    return { ok: true, product: res.product, title: C.products[res.product].title };
  }
  function remove(key) { lic = lic.filter(l => l.key !== key); save(); styleChanged(); }

  // Re-check Lemon Squeezy keys weekly so refunded or disabled keys stop working. Offline = keep.
  async function refresh() {
    for (const l of lic.filter(l => l.via === 'lemon' && Date.now() - l.checked > 7 * 864e5)) {
      const r = await checkLemon(l.key);
      if (r.offline) continue;
      if (r.error) lic = lic.filter(x => x !== l); else l.checked = Date.now();
    }
    save();
  }
  setTimeout(refresh, 3000);

  return { C, on, visible, has, packs, style, setStyle, redeem, remove, list: () => lic.slice(), BACK_NEEDS, FRAME_NEEDS, FRAME_NAMES, can };
})();

// called when what you own or your look changes
function styleChanged() {
  if (host) {
    const me = host.lobby.find(p => p.id === 'host');
    if (me) me.style = Store.style();
    if (!host.game) allowOwnedPackRoles();
    hostChanged();
  } else if (client && client.conn && client.conn.open) client.conn.send({ t: 'style', style: Store.style() });
  else render();
}
function cleanStyle(st) {
  st = st || {};
  return { back: st.back in Store.BACK_NEEDS ? st.back : 'classic', frame: st.frame in Store.FRAME_NEEDS ? st.frame : 'none', supporter: !!st.supporter };
}

// =====================================================================
// HOST
// =====================================================================
let host = null; // { code, peer, conns:{pid:conn}, lobby:[], settings, game, rolesTouched }

function hostSave() {
  if (!host) return;
  const g = host.game ? { ...host.game, rng: undefined } : null;
  LS.set('wolfden-host', { code: host.code, lobby: host.lobby, settings: host.settings,
    rolesTouched: host.rolesTouched, game: g, chat: (host.chat || []).slice(-150), silenced: [...(host.silenced || [])], saved: Date.now() });
}

// newly owned pack roles start switched on in Shuffle mode
function allowOwnedPackRoles() {
  if (!host) return;
  for (const [pack, roles] of Object.entries(E.PACKS)) {
    const own = Store.packs().includes(pack);
    for (const k of roles) {
      if (!own) { host.settings.allowed[k] = false; host.settings.roles[k] = 0; }
      else if (host.settings.allowed[k] === undefined) host.settings.allowed[k] = true;
    }
  }
}
function suggestDeck() {
  const n = host.lobby.length;
  host.settings.roles = E.suggestRoles(n); host.settings.wolves = E.suggestWolves(n); host.settings.specials = E.suggestSpecials(n);
}
let balMemo = { key: '', val: 0 };
function deckBalance() {
  const key = JSON.stringify([host.settings.deckMode, host.settings.roles, host.settings.wolves, host.settings.specials, host.settings.allowed, host.lobby.length, Store.packs()]);
  if (balMemo.key !== key) balMemo = { key, val: E.balanceOf(host.settings, host.lobby.length, Store.packs()) };
  return balMemo.val;
}

function startHosting(name, resume) {
  ui.isHost = true; ui.status = 'Opening room…'; ui.screen = 'connecting'; ui.waitSince = Date.now(); render();
  const saved = resume ? LS.get('wolfden-host') : null;
  host = saved ? { code: saved.code, conns: {}, lobby: saved.lobby, settings: saved.settings,
      rolesTouched: saved.rolesTouched, game: saved.game }
    : { code: newCode(), conns: {}, lobby: [{ id: 'host', name, token: 'host', style: Store.style() }],
      settings: E.defaultSettings(4), rolesTouched: false, game: null };
  if (host.game) host.game.rng = Math.random;
  host.chat = (saved && saved.chat) || []; host.rate = {}; host.chatKeys = {}; host.silenced = new Set((saved && saved.silenced) || []);
  { const me = host.lobby.find(p => p.id === 'host'); if (me) me.style = Store.style(); }
  host.settings = { ...E.defaultSettings(host.lobby.length), ...host.settings };
  host.settings.allowed = { ...E.defaultSettings(4).allowed, ...(host.settings.allowed || {}) };
  allowOwnedPackRoles();
  ui.myId = 'host'; ui.code = host.code;
  iceReady().then(() => openHostPeer(0));
}

const OPEN_TIMEOUT = 6000;
const backoff = n => Math.min(1000 * 2 ** n, 8000);

function openHostPeer(attempt = 0) {
  if (!host) return;
  ui.waitSince ||= Date.now();
  let opened = false;
  const peer = new Peer(PREFIX + host.code, peerOpts());
  host.peer = peer;
  const retry = (msg, delay) => {
    clearTimeout(timer);
    if (!host || host.peer !== peer) return;
    try { peer.destroy(); } catch {}
    ui.status = msg; render();
    setTimeout(() => { if (host && host.peer === peer) openHostPeer(attempt + 1); }, delay);
  };
  const timer = setTimeout(() => { if (!opened) retry('The matchmaking server is slow to answer. Trying again…', 0); }, OPEN_TIMEOUT);
  peer.on('open', () => {
    opened = true; clearTimeout(timer);
    ui.waitSince = null; ui.status = ''; ui.canMove = false; ui.screen = 'room'; hostChanged();
  });
  peer.on('connection', conn => {
    conn.on('data', msg => hostReceive(conn, msg));
    conn.on('close', () => {
      for (const [pid, c] of Object.entries(host.conns)) if (c === conn) delete host.conns[pid];
      hostChanged(false);
    });
  });
  // Lost the matchmaking server after opening: players already connected keep playing,
  // but nobody new can join until this reconnects.
  peer.on('disconnected', () => {
    if (!opened || !host || host.peer !== peer) return;
    ui.waitSince ||= Date.now(); ui.status = 'Reconnecting to the matchmaking server…'; render();
    setTimeout(() => { try { if (peer.disconnected && !peer.destroyed) peer.reconnect(); } catch {} }, 1000);
  });
  peer.on('error', err => {
    if (!host || host.peer !== peer) return;
    if (err.type === 'unavailable-id') {
      if (!host.game && host.lobby.length === 1) {            // brand-new room: just pick another code
        host.code = newCode(); ui.code = host.code; retry('Opening room…', 0);
      } else {                                                 // resuming: the old code may take a moment to free up
        if (attempt >= 3) ui.canMove = true;
        retry(`Reclaiming room ${host.code}. The server still thinks the old page is open…`, 1500);
      }
    } else if (err.type === 'browser-incompatible') {
      clearTimeout(timer); ui.waitSince = null;
      ui.error = 'This browser can’t make peer-to-peer connections. Open the page in Chrome, Safari, Firefox or Edge.'; ui.screen = 'home'; host = null; ui.isHost = false; render();
    } else if (!opened || peer.destroyed) {
      retry('Can’t reach the matchmaking server yet. Trying again…', backoff(attempt));
    } else {
      setTimeout(() => { try { if (peer.disconnected && !peer.destroyed) peer.reconnect(); } catch {} }, 2000);
    }
  });
}

function hostMoveCode() {
  if (!host) return;
  const old = host.peer; host.peer = null; try { old.destroy(); } catch {}
  host.code = newCode(); ui.code = host.code; ui.canMove = false; hostSave();
  toast(`Your room is now ${host.code}. Tell everyone the new code.`);
  openHostPeer(0);
}

function hostReceive(conn, msg) {
  if (!msg || typeof msg !== 'object') return;
  if (msg.t === 'hello') {
    const token = String(msg.token || '').slice(0, 40);
    const name = String(msg.name || '').trim().slice(0, 16);
    let p = host.lobby.find(x => x.token === token && !x.bot);
    if (!p) {
      if (host.game) return conn.send({ t: 'error', msg: 'That game has already started.', fatal: true });
      if (!name) return conn.send({ t: 'error', msg: 'Please enter a name.', fatal: true });
      if (host.lobby.some(x => x.name.toLowerCase() === name.toLowerCase()))
        return conn.send({ t: 'error', msg: 'Someone in the room already has that name.', fatal: true });
      if (host.lobby.length >= (host.settings.public ? 16 : 24)) return conn.send({ t: 'error', msg: 'The room is full.', fatal: true });
      p = { id: 'p' + rid(6), name, token };
      host.lobby.push(p);
      if (!host.rolesTouched) suggestDeck();
    }
    p.style = cleanStyle(msg.style);
    if (host.conns[p.id] && host.conns[p.id] !== conn) try { host.conns[p.id].close(); } catch {}
    host.conns[p.id] = conn;
    conn.send({ t: 'welcome', id: p.id });
    host.chatKeys[p.id] = null;   // send them the chat history they're allowed to see
    hostChanged();
  } else if (msg.t === 'act') {
    const pid = Object.keys(host.conns).find(k => host.conns[k] === conn);
    if (pid) hostAct(pid, msg.a);
  } else if (msg.t === 'style') {
    const pid = Object.keys(host.conns).find(k => host.conns[k] === conn);
    const p = pid && host.lobby.find(x => x.id === pid);
    if (p) { p.style = cleanStyle(msg.style); hostChanged(); }
  } else if (msg.t === 'chat') {
    const pid = Object.keys(host.conns).find(k => host.conns[k] === conn);
    if (pid) hostChat(pid, msg.ch, msg.text);
  }
}

function hostAct(pid, a) {
  if (!host.game) return;
  const err = E.act(host.game, pid, a || {});
  if (err) { if (pid === 'host') toast(err); else host.conns[pid]?.send({ t: 'error', msg: err }); return; }
  hostChanged();
}

function hostCmd(cmd, arg) {
  const g = host.game;
  switch (cmd) {
    case 'role': {
      const role = R[arg.k];
      if (role.pack && !Store.packs().includes(role.pack)) { ui.screen = 'shop'; ui.shopFrom = 'room'; render(); return; }
      const r = host.settings.roles; r[arg.k] = Math.max(0, Math.min(E.maxOf(arg.k), (r[arg.k] || 0) + arg.d));
      host.rolesTouched = true; break;
    }
    case 'suggest': suggestDeck(); host.rolesTouched = false; break;
    case 'mode': host.settings.deckMode = host.settings.deckMode === 'shuffle' ? 'custom' : 'shuffle'; break;
    case 'wolves': host.settings.wolves = Math.max(1, Math.min(10, host.settings.wolves + arg)); host.rolesTouched = true; break;
    case 'specials': host.settings.specials = Math.max(0, Math.min(host.lobby.length - 1, host.settings.specials + arg)); host.rolesTouched = true; break;
    case 'allow': {
      if (R[arg].pack && !Store.packs().includes(R[arg].pack)) { ui.screen = 'shop'; ui.shopFrom = 'room'; render(); return; }
      host.settings.allowed[arg] = !host.settings.allowed[arg]; break;
    }
    case 'toggle':
      host.settings[arg] = !host.settings[arg];
      if (arg === 'public' && host.settings.public && !host.settings.timers) { host.settings.timers = true; toast('Phase timers turned on too, so the game keeps moving.'); }
      break;
    case 'kick': {
      if (g) E.forfeit(g, arg);
      host.lobby = host.lobby.filter(p => p.id !== arg);
      if (host.conns[arg]) { host.conns[arg].send({ t: 'error', msg: 'You were removed from the room.', fatal: true }); delete host.conns[arg]; }
      if (!host.rolesTouched) suggestDeck();
      break;
    }
    case 'bot': {
      const names = ['Ada', 'Bram', 'Cleo', 'Dex', 'Esme', 'Finn', 'Gus', 'Hana', 'Ivo', 'Juno', 'Kit', 'Lux'];
      const free = names.filter(n => !host.lobby.some(p => p.name === n + ' (bot)'));
      if (!free.length) return;
      host.lobby.push({ id: 'b' + rid(6), name: free[0] + ' (bot)', token: rid(), bot: true });
      if (!host.rolesTouched) suggestDeck();
      break;
    }
    case 'start': {
      const err = E.validateSetup(host.settings, host.lobby.length, Store.packs());
      if (err) return toast(err);
      host.game = E.createGame(host.lobby, host.settings, Math.random, Store.packs());
      host.chat = host.chat.filter(m => m.ch === 'all');
      host.chatKeys = {};
      sysChat('The cards have been dealt. Good luck.');
      break;
    }
    case 'lobby': host.game = null; host.chatKeys = {}; break;
    case 'game': { const err = E.hostCommand(g, arg); if (err) return toast(err); break; }
    case 'close': {
      try { host.peer.destroy(); } catch {}
      pubUnregister(); clearTimeout(host.timer?.handle);
      LS.del('wolfden-host'); host = null; ui.isHost = false; ui.screen = 'home'; ui.view = null; ui.deadline = null; Chat.reset(); render(); return;
    }
  }
  hostChanged();
}

let botTimer = null;
// Test bots act one at a time after a short "thinking" delay. The timer is not restarted by
// other activity, and moves are worked out when it fires, so bots always get their turn.
function scheduleBots() {
  if (botTimer || !host || !host.game || host.game.phase === 'over' || !E.botMoves(host.game).length) return;
  botTimer = setTimeout(() => {
    botTimer = null;
    if (!host || !host.game) return;
    const moves = E.botMoves(host.game);
    if (!moves.length) return;
    const [id, a] = moves[Math.floor(Math.random() * moves.length)];
    const err = E.act(host.game, id, a);
    if (err) console.warn('[bot]', err, JSON.stringify(a));
    hostChanged(!err);
  }, 600 + Math.random() * 900);
}
function hostChanged(save = true) {
  if (!host) return;
  if (save) hostSave();
  for (const p of host.lobby) {
    if (p.id === 'host') continue;
    const c = host.conns[p.id];
    if (c && c.open) try { c.send({ t: 'state', view: hostViewFor(p.id) }); } catch {}
  }
  setView(hostViewFor('host'));
  syncChatRights();
  syncTimer();
  syncPublic();
  scheduleBots();
}

function hostViewFor(pid) {
  const connected = id => id === 'host' || host.lobby.find(p => p.id === id)?.bot || !!(host.conns[id] && host.conns[id].open);
  if (!host.game) {
    return { stage: 'lobby', code: host.code, myId: pid, settings: host.settings, chat: chatRights(pid),
      players: host.lobby.map(p => ({ id: p.id, name: p.name, bot: !!p.bot, isHost: p.id === 'host', connected: connected(p.id), style: p.style })),
      setupError: E.validateSetup(host.settings, host.lobby.length, Store.packs()), publicListed: !!host.pub, packs: Store.packs(),
      balance: deckBalance() };
  }
  const v = E.viewFor(host.game, pid);
  v.stage = 'game'; v.code = host.code; v.myId = pid; v.chat = chatRights(pid);
  v.deadlineIn = host.timer && host.timer.deadline ? Math.max(0, host.timer.deadline - Date.now()) : null;
  for (const p of v.players) { p.connected = connected(p.id); p.style = host.lobby.find(x => x.id === p.id)?.style; }
  v.packs = Store.packs();
  return v;
}

// ---------- Chat (host relays; each player only receives what they may read) ----------
// Channels: 'all' = village square, 'wolves' = the pack, 'dead' = ghosts,
//           'whispers' = what the Insomniac overhears of the pack (fragments, no names).
function chatRights(pid) {
  if (!host.game) return { read: ['all'], write: ['all'] };
  return E.chatRights(host.game, pid);
}
function sysChat(text, ch = 'all') {
  const m = { id: rid(8), ch, from: null, name: '', text, ts: Date.now() };
  host.chat.push(m); deliverChat(m);
}
// the Insomniac hears roughly two words in three, and never who said them
function fragment(text) {
  return text.split(/\s+/).map((w, i) => ((w.length * 7 + i * 13) % 10) < 4 ? '…' : w).join(' ').replace(/(…\s*){2,}/g, '… ');
}
// Chat filter. Swearing and slurs: on by default, always on in public rooms (uses the bundled
// 'obscenity' word list, which copes with tricks like sh1t). Public rooms also hide links, email
// addresses and phone numbers, so strangers can't swap contact details or post scam links.
const LINK_RE = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|gg|io|co|uk|me|tv|xyz|app|dev|ly|link|be|ru|info|biz|us|ca|au|de|fr|nl|to|cc|gl|sh|lol|site|online|store|club)\b(?:\/\S*)?/gi;
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[a-z]{2,}/gi;
const PHONE_RE = /(?:\+?\d[\s().-]{0,2}){8,}/g;
function cleanChat(text, { swear, personal }) {
  if (personal) text = text.replace(EMAIL_RE, '[email hidden]').replace(LINK_RE, '[link hidden]').replace(PHONE_RE, m => '[number hidden]' + (/\s$/.test(m) ? ' ' : ''));
  if (swear && window.Profanity) { try { text = Profanity.clean(text); } catch {} }
  // telling someone to harm themselves is never part of the game, filter on or off
  text = text.replace(/\b(?:kys|kill\s*(?:your\s*self|yo?urself|urself|yourselves|ya\s*self))\b/gi, m => '*'.repeat(m.length));
  return text.replace(/\s{2,}/g, ' ').trim();
}
function hostChat(pid, ch, text) {
  if (!host) return;
  text = String(text || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 300);
  if (!text) return;
  const r = chatRights(pid);
  if (!r.write.includes(ch)) return;
  if (host.silenced.has(pid)) { host.conns[pid]?.send({ t: 'error', msg: 'The host has turned off your chat in this room.' }); return; }
  text = cleanChat(text, { swear: host.settings.chatFilter || host.settings.public, personal: host.settings.public });
  if (!text) return;
  const now = Date.now(), rl = host.rate[pid] = (host.rate[pid] || []).filter(t => now - t < 8000);
  if (rl.length >= 5) { if (pid !== 'host') host.conns[pid]?.send({ t: 'error', msg: 'Slow down a little.' }); else toast('Slow down a little.'); return; }
  rl.push(now);
  const p = host.lobby.find(x => x.id === pid);
  const g = host.game, gp = g && g.players.find(x => x.id === pid);
  // the living Medium speaks to the ghosts anonymously
  const anon = ch === 'dead' && gp && gp.alive;
  const m = { id: rid(8), ch, from: pid, name: anon ? 'The Medium' : (p ? p.name : '?'), anon, text, ts: now };
  host.chat.push(m);
  deliverChat(m);
  if (ch === 'wolves' && g && g.phase === 'night' && g.players.some(x => x.alive && x.role === 'insomniac')) {
    const w = { id: rid(8), ch: 'whispers', from: 'whisper', name: 'Someone in the dark', anon: true, text: fragment(text), ts: now };
    host.chat.push(w); deliverChat(w);
  }
  if (host.chat.length > 400) host.chat.splice(0, host.chat.length - 400);
  hostSave();
}
// The host turns a player's chat off (or back on) for this room. Works from any message they sent.
function hostSilence(msgId) {
  if (!host) return;
  const m = host.chat.find(x => x.id === msgId);
  const pid = m && m.from;
  if (!pid || pid === 'host' || pid === 'whisper') return;
  if (host.silenced.has(pid)) { host.silenced.delete(pid); sysChat(`The host turned ${m.name}\u2019s chat back on.`); }
  else { host.silenced.add(pid); sysChat(`The host turned off chat for ${m.name}.`); }
  hostSave();
}
const hostHasSilenced = msgId => { const m = host && host.chat.find(x => x.id === msgId); return !!(m && host.silenced.has(m.from)); };
// what one recipient is allowed to see of a message
function forRecipient(m, pid) {
  return m.anon && m.from !== pid ? { ...m, from: 'anon-' + m.id } : m;
}
function deliverChat(m) {
  for (const p of host.lobby) {
    if (p.bot || !chatRights(p.id).read.includes(m.ch)) continue;
    const mm = forRecipient(m, p.id);
    if (p.id === 'host') { Chat.push(mm); continue; }
    const c = host.conns[p.id];
    if (c && c.open) try { c.send({ t: 'chat', m: mm }); } catch {}
  }
}
// When someone's rights change (they died, a séance began, the game ended…), resend the history they may now see.
function syncChatRights() {
  const g = host.game;
  if (g && g.phase === 'night' && g.night.seance && !g.night.seanceAnnounced) {
    g.night.seanceAnnounced = true;
    sysChat('🕯 The Medium has joined the séance. They can hear you until morning, and you can talk to them.', 'dead');
  }
  for (const p of host.lobby) {
    if (p.bot) continue;
    const r = chatRights(p.id), key = r.read.join(',');
    if (host.chatKeys[p.id] === key) continue;
    const msgs = host.chat.filter(m => r.read.includes(m.ch)).slice(-150).map(m => forRecipient(m, p.id));
    if (p.id === 'host') { Chat.sync(msgs); host.chatKeys[p.id] = key; continue; }
    const c = host.conns[p.id];
    if (c && c.open) { try { c.send({ t: 'chatSync', msgs }); host.chatKeys[p.id] = key; } catch {} }
  }
}

// ---------- Phase timers (optional) ----------
const PHASE_SECS = location.hash === '#fasttimers'
  ? { night: 6, morning: 6, accuse: 6, trial: 6, hunter: 4, dusk: 3 }   // for testing
  : { night: 60, morning: 120, accuse: 60, trial: 60, hunter: 30, dusk: 10 };
function syncTimer() {
  const g = host.game;
  const key = g && g.phase !== 'over' && host.settings.timers ? g.phase + g.day : null;
  if (host.timer && host.timer.key === key) return;
  clearTimeout(host.timer?.handle); host.timer = null;
  if (!key || !PHASE_SECS[g.phase]) return;
  const ms = PHASE_SECS[g.phase] * 1000;
  host.timer = { key, deadline: Date.now() + ms, handle: setTimeout(() => timerFired(key), ms) };
  hostChanged(false);   // push the new deadline to everyone
}
function timerFired(key) {
  const g = host && host.game;
  if (!g || !host.timer || host.timer.key !== key) return;
  host.timer = null;
  const cmd = g.phase === 'morning' ? 'startVote' : g.phase === 'dusk' ? 'toNight' : 'forceClose';
  E.hostCommand(g, cmd);
  hostChanged();
}

// ---------- Public rooms: a tiny directory with no server ----------
// A public host also claims one of PUB_SLOTS well-known IDs on the matchmaking server.
// Browsers knock on every slot; whoever answers says what room they are.
const PUB_SLOTS = 20;
function syncPublic() {
  const want = host && host.settings.public && !host.game && host.peer && host.peer.open;
  if (want && !host.pub && !host.pubPending) pubRegister(0);
  else if (!want && (host?.pub || host?.pubPending)) pubUnregister();
}
function pubRegister(slot) {
  if (!host || slot >= PUB_SLOTS) { if (host) { host.pubPending = false; toast('All public room slots are busy right now. Try again later.'); } return; }
  host.pubPending = true;
  const peer = new Peer(PREFIX + 'pub-' + slot, peerOpts());
  const giveUp = setTimeout(() => { try { peer.destroy(); } catch {} if (host && host.pubPending && !host.pub) pubRegister(slot + 1); }, OPEN_TIMEOUT);
  peer.on('open', () => {
    clearTimeout(giveUp);
    if (!host || !host.pubPending) { peer.destroy(); return; }
    host.pub = { peer, slot }; host.pubPending = false; hostChanged(false);
  });
  peer.on('connection', conn => conn.on('open', () => {
    if (!host) return;
    const me = host.lobby.find(p => p.id === 'host');
    try { conn.send({ t: 'info', code: host.code, hostName: me ? me.name : '?', players: host.lobby.length, max: 16,
      timers: !!host.settings.timers, trial: !!host.settings.trial, playing: !!host.game, packs: Store.packs() }); } catch {}
    setTimeout(() => { try { conn.close(); } catch {} }, 1500);
  }));
  peer.on('error', err => {
    if (err.type === 'unavailable-id') { clearTimeout(giveUp); try { peer.destroy(); } catch {} if (host && host.pubPending) pubRegister(slot + 1); }
  });
  peer.on('disconnected', () => { setTimeout(() => { try { if (peer.disconnected && !peer.destroyed) peer.reconnect(); } catch {} }, 1500); });
}
function pubUnregister() {
  if (!host) return;
  if (host.pub) try { host.pub.peer.destroy(); } catch {}
  host.pub = null; host.pubPending = false;
}

// =====================================================================
// CLIENT
// =====================================================================
let client = null; // { code, name, token, peer, conn, retry }

function joinRoom(code, name) {
  code = code.trim().toUpperCase();
  if (ui.invite) { ui.invite = null; clearInviteFromUrl(); }
  const saved = LS.get('wolfden-client');
  // keep the same secret token for the same name, so you can rejoin even if the host moves to a new code
  const token = saved && saved.name === name && saved.token ? saved.token : rid(16);
  LS.set('wolfden-client', { code, name, token });
  client = { code, name, token, dead: false, joined: false };
  ui.isHost = false; ui.code = code; ui.screen = 'connecting'; ui.status = 'Finding room ' + code + '…';
  ui.waitSince = Date.now(); render();
  iceReady().then(() => openClientPeer(0));
}

function openClientPeer(attempt) {
  if (!client || client.dead) return;
  let opened = false;
  const peer = new Peer(peerOpts());
  client.peer = peer;
  const retry = (msg, delay) => {
    clearTimeout(timer);
    if (!client || client.peer !== peer) return;
    try { peer.destroy(); } catch {}
    ui.status = msg; render();
    setTimeout(() => { if (client && client.peer === peer) openClientPeer(attempt + 1); }, delay);
  };
  const timer = setTimeout(() => { if (!opened) retry('The matchmaking server is slow to answer. Trying again…', 0); }, OPEN_TIMEOUT);
  peer.on('open', () => { opened = true; clearTimeout(timer); clientConnect(); });
  peer.on('disconnected', () => {
    if (!opened || !client || client.peer !== peer) return;
    setTimeout(() => { try { if (peer.disconnected && !peer.destroyed) peer.reconnect(); } catch {} }, 1000);
  });
  peer.on('error', err => {
    if (!client || client.peer !== peer) return;
    if (err.type === 'peer-unavailable') {
      if (!client.joined) { ui.error = `No room called ${client.code} is open right now. Check the code with your host.`; leaveClient(); }
      else scheduleReconnect();
    } else if (err.type === 'browser-incompatible') {
      ui.error = 'This browser can’t make peer-to-peer connections. Open the page in Chrome, Safari, Firefox or Edge.'; leaveClient();
    } else if (!opened || peer.destroyed) {
      retry('Can’t reach the matchmaking server yet. Trying again…', backoff(attempt));
    } else scheduleReconnect();
  });
}

function clientConnect() {
  if (!client || client.dead) return;
  const conn = client.peer.connect(PREFIX + client.code, { reliable: true });
  client.conn = conn;
  const timeout = setTimeout(() => { if (!conn.open) { try { conn.close(); } catch {} scheduleReconnect(); } }, 9000);
  conn.on('open', () => { clearTimeout(timeout); conn.send({ t: 'hello', token: client.token, name: client.name, style: Store.style() }); });
  conn.on('data', msg => {
    if (msg.t === 'welcome') { ui.myId = msg.id; client.joined = true; ui.status = ''; ui.waitSince = null; }
    else if (msg.t === 'state') { if (ui.screen !== 'shop') ui.screen = 'room'; setView(msg.view); }
    else if (msg.t === 'chat') Chat.push(msg.m);
    else if (msg.t === 'chatSync') Chat.sync(msg.msgs);
    else if (msg.t === 'error') {
      if (msg.fatal) { ui.error = msg.msg; leaveClient(); } else toast(msg.msg);
    }
  });
  conn.on('close', () => { if (client && client.conn === conn) scheduleReconnect(); });
}

function scheduleReconnect() {
  if (!client || client.dead || client.retry) return;
  ui.waitSince ||= Date.now();
  ui.status = 'Lost the connection to the host. Reconnecting…'; render();
  client.retry = setTimeout(() => {
    client.retry = null;
    if (!client || client.dead) return;
    const peer = client.peer;
    if (!peer || peer.destroyed) return openClientPeer(0);
    if (peer.disconnected) { try { peer.reconnect(); } catch {} }
    if (peer.open) clientConnect(); else scheduleReconnect();
  }, 2500);
}

function leaveClient() {
  Chat.reset();
  if (client) { client.dead = true; clearTimeout(client.retry); try { client.peer.destroy(); } catch {} }
  client = null; ui.view = null; ui.screen = 'home'; ui.status = ''; ui.waitSince = null; ui.deadline = null; render();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && client && !client.dead && !(client.conn && client.conn.open)) scheduleReconnect();
});

// =====================================================================
// Shared actions
// =====================================================================
function act(a) {
  if (ui.isHost) hostAct('host', a);
  else if (client && client.conn && client.conn.open) client.conn.send({ t: 'act', a });
  else toast('Not connected yet, try again in a moment.');
}

function sendChat(ch, text) {
  if (ui.isHost) hostChat('host', ch, text);
  else if (client && client.conn && client.conn.open) client.conn.send({ t: 'chat', ch, text });
  else toast('Not connected yet, try again in a moment.');
}

// play the right sound when the game moves on
function gameSounds(prev, v) {
  if (v.stage !== 'game') return;
  const was = prev && prev.stage === 'game' ? prev : null;
  const phaseChanged = !was || was.phase !== v.phase || was.day !== v.day;
  const deadNow = v.players.filter(p => !p.alive).length, deadBefore = was ? was.players.filter(p => !p.alive).length : 0;
  const died = deadNow > deadBefore;
  let delay = 0;
  if (phaseChanged) {
    if (v.phase === 'over') {
      const won = v.me && (v.winner.winners || []).includes(v.me.id);
      if (died) SFX.play('death');
      setTimeout(() => SFX.play(won ? 'win' : 'lose'), died ? 900 : 0);
      return;
    }
    const name = { night: 'night', morning: 'dawn', accuse: 'accuse', trial: 'trial', hunter: 'hunter' }[v.phase];
    if (name) { SFX.play(name); delay = 1100; }
    if (died) { setTimeout(() => SFX.play('death'), delay ? 700 : 0); delay += 600; }
  } else {
    if (died) { SFX.play('death'); delay = 800; }
    if (v.revote && !(was && was.revote)) SFX.play('accuse');
  }
  // your move: you have something to do that you haven't done yet
  const needs = vv => vv && vv.prompt && (vv.mine === undefined || vv.mine === null);
  if (needs(v) && (phaseChanged || !needs(was))) setTimeout(() => SFX.play('turn'), delay);
}

function setView(v) {
  gameSounds(ui.view, v);
  ui.deadline = v.deadlineIn != null ? Date.now() + v.deadlineIn : null;
  if (v.stage === 'game' && ui.screen === 'shop') ui.screen = 'room';   // the game started: leave the shop
  Chat.update(v);
  const key = v.stage + v.phase + v.day;
  if (key !== ui.lastPhaseKey) {
    if (ui.lastPhaseKey && navigator.vibrate) try { navigator.vibrate(60); } catch {}
    ui.lastPhaseKey = key; ui.confirm = null; ui.cupid = null; ui.witch = null;
  }
  ui.view = v; render();
}

// =====================================================================
// CHAT PANEL (lives outside the main view so typing is never interrupted)
// =====================================================================
const Chat = (() => {
  const LABEL = { all: 'Village', wolves: 'Pack', dead: 'Ghosts', whispers: 'Whispers' };
  const PLACE = { all: 'Message everyone', wolves: 'Whisper to your pack', dead: 'Talk with the ghosts', whispers: '' };
  const st = { msgs: [], tab: 'all', open: false, unread: {}, rights: { read: ['all'], write: [] }, muted: new Set(), myId: null, phase: null, stage: null };
  const badge = h('span.badge', {});
  const fab = h('button.chatfab', { onclick: () => setOpen(true), 'aria-label': 'Open chat' }, 'Chat', badge);
  const tabs = h('div.ctabs', { role: 'tablist' });
  const unmuteBtn = h('button.link.sm', { onclick: () => { st.muted.clear(); paint(); toast('Everyone is unmuted.'); } });
  const list = h('div.msgs', { 'aria-live': 'polite' });
  const input = h('input', { maxlength: 300, autocomplete: 'off', 'aria-label': 'Chat message' });
  const sendBtn = h('button.primary.sm', { type: 'submit' }, 'Send');
  const note = h('p.cnote', {});
  const form = h('form.cform', { onsubmit: e => { e.preventDefault(); const t = input.value.trim(); if (!t) return; sendChat(st.tab, t); input.value = ''; input.focus(); } }, input, sendBtn);
  const menu = h('div.cmenu', { hidden: true, role: 'dialog', 'aria-label': 'Player options' });
  const sheet = h('section.chatsheet', { 'aria-label': 'Chat' },
    h('header.chead', {}, tabs, unmuteBtn, h('button.ghost.sm', { onclick: () => setOpen(false), 'aria-label': 'Close chat' }, 'Close')),
    list, menu, note, form, h('p.chint', {}, 'Tap a name to mute or report that player.'));
  const root = h('div.chat', { hidden: true }, fab, sheet);
  document.body.append(root);

  function setOpen(o) {
    st.open = o; root.classList.toggle('open', o);
    if (o) { st.unread[st.tab] = 0; paint(); list.scrollTop = list.scrollHeight; if (matchMedia('(pointer:fine)').matches) input.focus(); }
    paintBadge();
  }
  function paintBadge() {
    const n = Object.entries(st.unread).filter(([k]) => st.rights.read.includes(k)).reduce((a, [, v]) => a + v, 0);
    badge.textContent = n > 9 ? '9+' : n || ''; badge.hidden = !n;
  }
  function line(m) {
    if (!m.from) return h('div.msg.sys', {}, m.text);
    const mine = m.from === st.myId;
    return h('div.msg', { class: (mine ? 'mine ' : '') + 'c-' + m.ch },
      h('button.mname', { onclick: () => { if (!mine) openMenu(m); } }, mine ? 'You' : m.name),
      h('span.mtext', {}, m.text));
  }
  function closeMenu() { menu.hidden = true; menu.replaceChildren(); }
  function openMenu(m) {
    const muted = st.muted.has(m.from);
    const canSilence = ui.isHost && m.from !== 'whisper';
    const silenced = canSilence && hostHasSilenced(m.id);
    menu.replaceChildren(
      h('p.cmname', {}, h('b', {}, m.name), m.anon ? h('span.muted.small', {}, ' (name hidden)') : null),
      h('div.cmbtns', {},
        h('button.ghost.sm', { onclick: () => { if (muted) st.muted.delete(m.from); else st.muted.add(m.from); closeMenu(); paint();
          toast(muted ? `Unmuted ${m.name}.` : `Muted ${m.name}. Only you stop seeing their messages.`); } }, muted ? 'Unmute' : 'Mute'),
        h('button.ghost.sm', { onclick: () => { closeMenu(); reportPlayer(m, st.msgs); } }, 'Report'),
        canSilence ? h('button.ghost.sm', { onclick: () => { closeMenu(); hostSilence(m.id); } }, silenced ? 'Turn their chat back on' : 'Turn off their chat') : null,
        h('button.link.sm', { onclick: closeMenu }, 'Cancel')));
    menu.hidden = false;
  }
  function paint() {
    tabs.replaceChildren(...st.rights.read.filter(k => k === 'all' || k === 'whispers' || st.msgs.some(m => m.ch === k) || st.rights.write.includes(k)).map(k =>
      h('button.ctab', { role: 'tab', 'aria-selected': st.tab === k, class: (st.tab === k ? 'on ' : '') + 'c-' + k,
        onclick: () => { st.tab = k; st.unread[k] = 0; paint(); list.scrollTop = list.scrollHeight; } },
        LABEL[k], st.unread[k] ? h('span.dot-n', {}, st.unread[k]) : null)));
    const shown = st.msgs.filter(m => m.ch === st.tab && !st.muted.has(m.from));
    list.replaceChildren(...(shown.length ? shown.map(line) : [h('p.empty', {}, st.tab === 'wolves' ? 'Only your pack can see this.' : st.tab === 'dead' ? 'Only the dead (and the Medium, during a s\u00e9ance) can see this.' : st.tab === 'whispers' ? 'At night you\u2019ll overhear scraps of the wolves\u2019 talk here.' : 'No messages yet.')]));
    const canWrite = st.rights.write.includes(st.tab);
    input.disabled = sendBtn.disabled = !canWrite;
    input.placeholder = canWrite ? PLACE[st.tab] : '';
    note.textContent = canWrite ? '' : st.tab === 'all' && st.phase === 'night'
      ? (st.rights.write.includes('wolves') ? 'The village is asleep. Your pack can still talk in the Pack tab.' : 'The village is asleep. Chat opens again at dawn.')
      : st.tab === 'all' && st.rights.write.includes('dead') ? 'You’re out of the game. Talk with other ghosts in the Ghosts tab.'
      : st.tab === 'wolves' ? 'Your pack can only talk at night.' : st.tab === 'whispers' ? 'You can only listen.' : 'You can’t post here right now.';
    unmuteBtn.textContent = st.muted.size ? `Unmute all (${st.muted.size})` : ''; unmuteBtn.hidden = !st.muted.size;
    paintBadge();
  }
  return {
    push(m) {
      st.msgs.push(m); if (st.msgs.length > 300) st.msgs.shift();
      if (st.muted.has(m.from)) return;
      if (m.from && m.from !== st.myId && (!st.open || st.tab !== m.ch)) SFX.play('chat');
      const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
      if (!st.open || st.tab !== m.ch) { if (m.from !== st.myId) st.unread[m.ch] = (st.unread[m.ch] || 0) + 1; paint(); return; }
      if (list.querySelector('.empty')) list.replaceChildren();
      list.append(line(m)); if (atBottom || m.from === st.myId) list.scrollTop = list.scrollHeight;
    },
    sync(msgs) { st.msgs = msgs.slice(); st.unread = {}; paint(); list.scrollTop = list.scrollHeight; },
    update(v) {
      st.myId = v.myId; st.stage = v.stage; st.phase = v.phase;
      const r = v.chat || { read: ['all'], write: [] };
      const was = st.rights.write.join();
      st.rights = r;
      if (!r.read.includes(st.tab)) st.tab = 'all';
      // a wolf at night, or a newly dead player, is moved to the tab they can actually use
      if (was !== r.write.join() && !r.write.includes(st.tab) && r.write.length) st.tab = r.write[0];
      root.hidden = false; root.classList.toggle('lobby', v.stage === 'lobby');
      paint();
    },
    reset() { st.msgs = []; st.unread = {}; st.muted.clear(); st.tab = 'all'; closeMenu(); setOpen(false); root.hidden = true; },
  };
})();

// countdown text is updated in place every second (no full re-render)
const fmt = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
setInterval(() => {
  for (const el of document.querySelectorAll('.countdown')) {
    if (!ui.deadline) { el.textContent = ''; continue; }
    const left = ui.deadline - Date.now();
    el.textContent = fmt(left); el.classList.toggle('urgent', left < 10500);
  }
  if (ui.deadline && ui.view && ui.view.stage === 'game') {
    const sec = Math.ceil((ui.deadline - Date.now()) / 1000);
    if (sec > 0 && sec <= 10 && sec !== ui.lastTick) { ui.lastTick = sec; SFX.play('tick'); }
  }
}, 250);
const countdown = () => ui.deadline ? h('span.countdown', { title: 'Time left in this phase' }, fmt(ui.deadline - Date.now())) : null;

// =====================================================================
// BROWSE PUBLIC ROOMS
// =====================================================================
let browse = null;
function startBrowse(name) {
  stopBrowse();
  browse = { name, rooms: {}, done: false, failed: false };
  ui.screen = 'browse'; ui.error = ''; render();
  const peer = new Peer(peerOpts()); browse.peer = peer;
  const failT = setTimeout(() => { if (browse && browse.peer === peer && !peer.open) { browse.failed = true; browse.done = true; render(); } }, 10000);
  peer.on('open', () => {
    clearTimeout(failT);
    for (let i = 0; i < PUB_SLOTS; i++) {
      const c = peer.connect(PREFIX + 'pub-' + i, { reliable: true });
      c.on('data', info => {
        if (!browse || browse.peer !== peer || !info || info.t !== 'info' || !/^[A-Z]{4}$/.test(String(info.code))) return;
        browse.rooms[i] = { code: info.code, hostName: String(info.hostName || '?').slice(0, 16), players: +info.players || 0,
          max: +info.max || 16, timers: !!info.timers, trial: !!info.trial, playing: !!info.playing,
          packs: Array.isArray(info.packs) && info.packs.includes('nightTerrors') ? ['nightTerrors'] : [] };
        render(); try { c.close(); } catch {}
      });
    }
    setTimeout(() => { if (browse && browse.peer === peer) { browse.done = true; render(); } }, 7000);
  });
  peer.on('error', () => {});
}
function stopBrowse() { if (browse) { try { browse.peer.destroy(); } catch {} browse = null; } }

function browseScreen() {
  const rooms = Object.values(browse.rooms).filter(r => !r.playing).sort((a, b) => b.players - a.players);
  const open = rooms.filter(r => r.players < r.max);
  const join = r => { const n = browse.name; stopBrowse(); joinRoom(r.code, n); };
  return h('div.wrap', {},
    h('header.browsehead', {}, h('h1', {}, 'Public rooms'),
      h('p.muted', {}, 'Join a game with other players. Everyone talks in the text chat.')),
    h('section.sheet.safety', {}, h('p.small', {},
      `You\u2019ll be playing with strangers. Public rooms are for ages ${SC.minAge || 13} and up. Keep personal details like your real name, age, school, location or socials to yourself, and never move a chat to another app for someone you don\u2019t know. Tap a name in chat to mute or report that player. By joining you agree to the `,
      h('a', { href: '#', onclick: e => { e.preventDefault(); openPage('rules'); } }, 'room rules'), '.')),
    h('section.sheet', {},
      browse.failed ? h('p', {}, 'Couldn’t reach the matchmaking server. Check your connection and try again.')
      : !rooms.length ? (browse.done
          ? h('div.emptyrooms', {}, h('p', {}, 'No public rooms are open right now.'), h('p.muted.small', {}, 'Host a game and turn on "Public room" in the lobby, or check back in a minute.'))
          : h('div.center.small-pad', {}, h('div.spinner'), h('p.muted', {}, 'Looking for rooms…')))
      : h('ul.rooms', {}, rooms.map(r => h('li', {},
          token(r.hostName),
          h('div.rinfo', {}, h('b', {}, `${r.hostName}’s room`),
            h('span.muted.small', {}, `${r.players} of ${r.max} players${r.timers ? ', timed phases' : ''}${r.trial ? ', trials' : ''}${r.packs.length ? ', Night Terrors roles' : ''}`)),
          h('button.primary.sm', { disabled: r.players >= r.max, onclick: () => join(r) }, r.players >= r.max ? 'Full' : 'Join'))))),
    h('div.row.center-row', {},
      open.length ? h('button.secondary', { onclick: () => join(open[0]) }, 'Quick join the busiest room') : null,
      h('button.ghost', { onclick: () => startBrowse(browse.name) }, 'Refresh'),
      h('button.link', { onclick: () => { stopBrowse(); ui.screen = 'home'; render(); } }, 'Back')));
}

// =====================================================================
// RENDER
// =====================================================================
const R = E.ROLES;
const nm = (v, id) => (v.players.find(p => p.id === id) || {}).name || '?';
const plural = (n, w) => n === 1 ? `1 ${w}` : `${n} ${w === 'Werewolf' ? 'Werewolves' : w + 's'}`;
const mini = role => h('span.mini', { title: R[role].name }, ART.emblem(role));
const HUES = ['#c4704f', '#5a9a7a', '#7a6fd6', '#c9a13a', '#b8576e', '#4f8fb8', '#9a7a5a', '#8a5ab8'];
function token(name, dead, st) {
  let x = 0; for (const c of name) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  const frame = st && st.frame && st.frame !== 'none' ? ' fr-' + st.frame : '';
  return h('span.token', { class: (dead ? 'dead' : '') + frame, style: `--tok:${HUES[x % HUES.length]}` }, (name.trim()[0] || '?').toUpperCase());
}
const star = st => st && st.supporter ? h('span.star', { title: 'Supporter' }, '\u2605') : null;

document.body.prepend(h('div.scenewrap', { 'aria-hidden': 'true' }, ART.scene()));
// Narrow screens: fill the strip and trim the sides. Wide screens: show the whole height and let the hills run on.
function fitScene() {
  const wrap = document.querySelector('.scenewrap'), sv = wrap && wrap.querySelector('svg');
  if (!sv || !wrap.clientHeight) return;
  sv.setAttribute('preserveAspectRatio', wrap.clientWidth / wrap.clientHeight > 2.5 ? 'xMidYMax meet' : 'xMidYMax slice');
}
fitScene(); addEventListener('resize', fitScene);

// ---------- invite links: …/?room=ABCD ----------
ui.invite = (() => {
  const q = new URLSearchParams(location.search).get('room') || (location.hash.match(/room=([A-Za-z]{4})/) || [])[1];
  return q && /^[A-Za-z]{4}$/.test(q) ? q.toUpperCase() : null;
})();
const pageBase = () => location.href.split('#')[0].split('?')[0];
const inviteLink = code => pageBase() + '?room=' + code;
function clearInviteFromUrl() { try { history.replaceState(null, '', pageBase()); } catch {} }
async function shareInvite(code) {
  const url = inviteLink(code);
  if (navigator.share) { try { await navigator.share({ title: 'Join my Wolfden game', text: `Join my Werewolf game! Room ${code}`, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('Invite link copied. Paste it in your Discord chat.'); }
  catch { prompt('Copy this invite link:', url); }
}

// ---------- private unlock links: ?unlock=WD1-…,WD1-… ----------
(async () => {
  const raw = new URLSearchParams(location.search).get('unlock');
  if (!raw) return;
  try { history.replaceState(null, '', location.href.split('?')[0].split('#')[0] + (ui.invite ? '?room=' + ui.invite : '')); } catch {}
  if (!Store.on) return;                       // free build: unlock links do nothing
  const got = [], bad = [];
  for (const code of raw.split(',').map(c => c.trim()).filter(Boolean)) {
    const r = await Store.redeem(code);
    if (r.ok) got.push(r.title); else if (!/already/.test(r.error)) bad.push(r.error);
  }
  if (got.length) toast('Unlocked on this device: ' + got.join(', '));
  else if (!bad.length) toast('Everything in that link is already unlocked here.');
  if (bad.length) toast(bad[0]);
  render();
})();

// ---------- feedback ----------
const SC = (typeof SITE_CONFIG !== 'undefined' && SITE_CONFIG) || {};
function feedbackUrl() {
  if (!SC.feedbackUrl) return null;
  const v = ui.view, screen = ui.screen === 'room' && v ? (v.stage === 'game' ? 'game-' + v.phase : 'lobby') : ui.screen;
  const p = new URLSearchParams({ version: SC.version || '', screen, players: v ? String(v.players.length) : '' });
  return SC.feedbackUrl + (SC.feedbackUrl.includes('?') ? '&' : '?') + p;
}
// Report a player: opens the report form with the room, their name and their recent messages filled in.
// Chat isn't stored anywhere else, so this is the only way Tom sees what was said.
function reportPlayer(m, msgs) {
  if (!SC.reportUrl) { toast('Reporting isn\u2019t set up for this copy of the game.'); return; }
  const LBL = { all: 'Village', wolves: 'Pack', dead: 'Ghosts', whispers: 'Whispers' };
  const theirs = msgs.filter(x => x.from === m.from).slice(-8).map(x => `[${LBL[x.ch] || x.ch}] ${x.text}`);
  let text = theirs.join('\n'); if (text.length > 1500) text = '\u2026' + text.slice(-1500);
  const me = ui.view && ui.view.players && ui.view.players.find(p => p.id === ui.myId);
  const q = new URLSearchParams({ reported: m.name + (m.anon ? ' (name hidden in game)' : ''), room: ui.code || '', reporter: me ? me.name : '',
    channel: LBL[m.ch] || m.ch, messages: text || '(no messages)', version: SC.version || '' });
  window.open(SC.reportUrl + (SC.reportUrl.includes('?') ? '&' : '?') + q, '_blank', 'noopener');
}
const feedbackLink = (label = 'Send feedback', cls = 'a.feedback') => SC.feedbackUrl
  ? h(cls, { href: '#', onclick: e => { e.preventDefault(); window.open(feedbackUrl(), '_blank', 'noopener'); } }, label) : null;
document.addEventListener('click', e => { if (e.target.closest('.target, .guilty, .innocent, .rolechip, .step, .seg button, .styletile')) SFX.play('tap'); }, true);
const speaker = on => ART.svgIcon(on
  ? '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>'
  : '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>');
const soundBtn = h('button.soundbtn', { 'aria-label': 'Sound on or off', title: 'Sound', onclick: () => {
  SFX.setEnabled(!SFX.isEnabled()); paintSoundBtn(); if (SFX.isEnabled()) setTimeout(() => SFX.play('turn'), 50);
  toast(SFX.isEnabled() ? 'Sound on' : 'Sound off'); } });
function paintSoundBtn() { soundBtn.replaceChildren(speaker(SFX.isEnabled())); soundBtn.setAttribute('aria-pressed', SFX.isEnabled()); }
paintSoundBtn(); document.body.append(soundBtn);

function cancelWaiting() {
  if (client) { leaveClient(); return; }
  if (host) { try { host.peer && host.peer.destroy(); } catch {} pubUnregister(); host.peer = null; host = null; }
  Chat.reset();
  ui.isHost = false; ui.view = null; ui.screen = 'home'; ui.status = ''; ui.waitSince = null; ui.canMove = false; render();
}

function waitBox(full) {
  const secs = ui.waitSince ? Math.floor((Date.now() - ui.waitSince) / 1000) : 0;
  return h(full ? 'div.center' : 'div.banner', { role: 'status' },
    full ? h('div.spinner') : null,
    h('p', {}, ui.status || 'Connecting…', secs >= 3 ? h('span.secs', {}, ` ${secs}s`) : null),
    secs >= 10 ? h('div.hint', {},
      h('p', {}, 'Taking a while? The usual causes:'),
      h('ul', {},
        h('li', {}, 'The page is open inside an app’s preview (Claude, Discord, a file viewer). Those often block connections. Open it in Chrome, Safari, Firefox or Edge instead.'),
        h('li', {}, 'A network that blocks this kind of connection, like some school, work or public Wi-Fi. Try mobile data or home Wi-Fi.'),
        h('li', {}, 'The free matchmaking server is briefly busy. It keeps retrying on its own.'))) : null,
    h('div.row.center-row', {},
      ui.isHost && ui.canMove ? h('button.primary.sm', { onclick: hostMoveCode }, 'Use a new room code') : null,
      full || (!ui.isHost && secs >= 15) ? h('button.ghost.sm', { onclick: cancelWaiting }, full ? 'Cancel' : 'Leave and enter a code') : null));
}
setInterval(() => { if (ui.waitSince) render(); }, 1000);

function render() {
  const v = ui.view;
  const inGame = v && v.stage === 'game';
  document.body.className = inGame ? (v.phase === 'night' ? 'night' : v.phase === 'over' ? 'over' : 'day') : 'night';
  $app.replaceChildren(...[
    ui.status && ui.screen !== 'connecting' && v ? waitBox(false) : null,
    ui.page ? infoPage(ui.page)
    : ui.screen === 'shop' && Store.visible() ? shopScreen()
    : ui.screen === 'home' ? homeScreen()
    : ui.screen === 'browse' && browse ? browseScreen()
    : ui.screen === 'connecting' || !v ? waitBox(true)
    : v.stage === 'lobby' ? lobbyScreen(v) : gameScreen(v)
  ].filter(Boolean));
}

// =====================================================================
// RULES AND PRIVACY PAGES (also reachable as playwolfden.pages.dev/#rules and /#privacy)
// =====================================================================
const PAGES_UPDATED = '10 December 2026';
function openPage(k) { ui.page = k; render(); scrollTo(0, 0); }
function closePage() { ui.page = null; if (/^#(rules|privacy)$/.test(location.hash)) try { history.replaceState(null, '', location.pathname + location.search); } catch {} render(); }
{ const m = location.hash.match(/^#(rules|privacy)$/); if (m) ui.page = m[1]; }
addEventListener('hashchange', () => { const m = location.hash.match(/^#(rules|privacy)$/); if (m) openPage(m[1]); });
const pageLinks = () => h('p.pagelinks.small', {},
  `For ages ${SC.minAge || 13} and up. `,
  h('a', { href: '#rules', onclick: e => { e.preventDefault(); openPage('rules'); } }, 'Rules'), ' · ',
  h('a', { href: '#privacy', onclick: e => { e.preventDefault(); openPage('privacy'); } }, 'Privacy'));
const ext = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text);
function infoPage(k) {
  const who = SC.contact || 'the person who runs this site';
  const age = SC.minAge || 13;
  const back = h('button.ghost', { onclick: closePage }, ui.view ? 'Back to the game' : 'Back');
  const report = SC.reportUrl ? ext(SC.reportUrl, 'report form') : 'report form';
  const body = k === 'rules' ? [
    h('h1', {}, 'Rules'),
    h('p.muted.small', {}, 'Last updated ' + PAGES_UPDATED),
    h('p', {}, 'Lying about your role is the whole game. Being cruel to real people isn’t. These rules apply in every room, and especially in public rooms with strangers.'),
    h('h2', {}, 'Who can play'),
    h('p', {}, `Wolfden is for ages ${age} and up. If you’re under 18, play with people you know, and tell a parent or another adult you trust if anyone makes you uncomfortable.`),
    h('h2', {}, 'Not allowed'),
    h('ul', {},
      h('li', {}, 'Hate, slurs or attacks on anyone’s race, religion, sexuality, gender, disability or background.'),
      h('li', {}, 'Threats, harassment or bullying, in or out of character.'),
      h('li', {}, 'Sexual messages of any kind.'),
      h('li', {}, 'Asking anyone for personal details (real name, age, school, where they live, photos, socials), or asking them to talk somewhere else.'),
      h('li', {}, 'Sharing your own or anyone else’s personal details.'),
      h('li', {}, 'Encouraging anyone to hurt themselves.'),
      h('li', {}, 'Scams, spam, links, selling things or advertising.'),
      h('li', {}, 'Anything illegal.')),
    h('h2', {}, 'Tools you can use'),
    h('ul', {},
      h('li', {}, h('b', {}, 'Mute: '), 'tap a name in chat and choose Mute. You stop seeing their messages. Nobody is told.'),
      h('li', {}, h('b', {}, 'Report: '), 'tap a name and choose Report. The form fills in the room and their recent messages for you.'),
      h('li', {}, h('b', {}, 'Host controls: '), 'the host can turn off a player’s chat or remove them from the room.'),
      h('li', {}, h('b', {}, 'Chat filter: '), 'hides swearing and slurs. In public rooms it also hides links, email addresses and phone numbers.')),
    h('h2', {}, 'What happens after a report'),
    h('p', {}, `Reports go to ${who}, who reads every one. Chat isn’t saved on any server, so the messages included in your report are the only copy. Where it’s needed, information may be passed to the police or other authorities, especially anything about a child’s safety.`),
    h('h2', {}, 'If you need help now'),
    h('ul', {},
      h('li', {}, 'If someone is in danger, call 999 in the UK (or your local emergency number).'),
      h('li', {}, 'If an adult is asking a young person for sexual messages, pictures or to meet up, report it to ', ext('https://www.ceop.police.uk/Safety-Centre/', 'CEOP'), ' (UK police).'),
      h('li', {}, 'Under 19 in the UK and need to talk? ', ext('https://www.childline.org.uk/', 'Childline'), ' is free and confidential: 0800 1111.')),
    h('p', {}, 'Questions or problems: ', who, '. You can also use the ', report, '.'),
  ] : [
    h('h1', {}, 'Privacy'),
    h('p.muted.small', {}, 'Last updated ' + PAGES_UPDATED),
    h('p', {}, `Wolfden has no accounts, no ads, no tracking cookies and no analytics. It’s run by ${who}, who is responsible for the information described here.`),
    h('h2', {}, 'Kept on your own device'),
    h('p', {}, 'Your browser’s storage keeps your player name, the room you’re in and a code that lets you rejoin, your sound and card style settings, and (if you host) a save of the game in progress so it can resume. Clear this site’s data in your browser to remove it.'),
    h('h2', {}, 'Shared with other players'),
    h('p', {}, 'Your name, your votes and your chat messages go to the other players in your room through the host’s browser, as the game needs. Chat isn’t stored on any server. The host’s browser keeps recent messages for up to 12 hours so a game can resume, then they’re replaced.'),
    h('h2', {}, 'Your internet address'),
    h('p', {}, 'To connect you, your device shares its internet (IP) address with the other players in your room and with the services that help devices find each other. A technically minded player could see it. An IP address usually shows your rough area, such as your town or region, but not your street address.'),
    h('h2', {}, 'Services Wolfden uses'),
    h('ul', {},
      h('li', {}, h('b', {}, 'Cloudflare'), ' hosts the website and runs the relay that helps players on strict networks connect. ', ext('https://www.cloudflare.com/privacypolicy/', 'Cloudflare’s privacy policy')),
      h('li', {}, h('b', {}, 'PeerJS'), ' runs the free matchmaking server that introduces players’ devices to each other. It sees connection details, not your chat. ', ext('https://peerjs.com/', 'peerjs.com')),
      h('li', {}, h('b', {}, 'Google'), ' may be used as a backup connection helper. It sees your IP address only. ', ext('https://policies.google.com/privacy', 'Google’s privacy policy')),
      h('li', {}, h('b', {}, 'Tally'), ' runs the feedback and report forms. ', ext('https://tally.so/help/privacy-policy', 'Tally’s privacy policy'))),
    h('h2', {}, 'Feedback and reports'),
    h('p', {}, 'Feedback includes what you type, the game version and the screen you were on. A report also includes the room code, your name, the reported player’s name and their recent messages. These are kept for up to 12 months, or longer only if needed to deal with a serious safety issue, and may be shared with the police if the law requires it or someone’s safety is at risk.'),
    h('h2', {}, 'Why, and your rights'),
    h('p', {}, 'This information is used only to run the game, keep it safe and improve it (in UK data protection law, “legitimate interests”). You can ask for a copy of anything held about you, or for it to be deleted, by contacting ', who, '. If you’re unhappy with how your information is handled, you can complain to the ', ext('https://ico.org.uk/make-a-complaint/', 'Information Commissioner’s Office'), '.'),
    h('p', {}, `Wolfden is for ages ${age} and up.`),
  ];
  return h('div.wrap.infopage', {}, h('section.sheet.prose', {}, body), h('div.row.center-row', {}, back));
}

function homeScreen() {
  const savedHost = LS.get('wolfden-host');
  const savedClient = LS.get('wolfden-client');
  const nameIn = h('input', { id: 'name', placeholder: 'e.g. Tom', maxlength: 16, autocomplete: 'nickname', value: (savedClient && savedClient.name) || LS.get('wolfden-name') || '' });
  const codeIn = h('input.code-in', { id: 'code', placeholder: 'ABCD', maxlength: 4, autocapitalize: 'characters', autocomplete: 'off', 'aria-label': 'Room code', value: ui.invite || '' });
  const getName = () => { const n = nameIn.value.trim(); if (!n) { ui.error = 'Enter your name first.'; render(); return null; } LS.set('wolfden-name', n); ui.error = ''; return n; };
  return h('div.home', {},
    h('header.hero', {},
      ui.invite ? null : h('div.fan', { 'aria-hidden': 'true', class: ui.dealt ? '' : (ui.dealt = true, 'deal') },
        h('div.fancard.c1', {}, ART.emblem('seer')), h('div.fancard.c2', {}, ART.emblem('werewolf')), h('div.fancard.c3', {}, ART.emblem('villager'))),
      h('h1', {}, 'Wolfden'),
      ui.invite ? h('p.tag', {}, 'Werewolf with no game master. Everyone plays.') : h('p.tag', {}, 'Werewolf for friends who aren’t in the same room. The app deals the roles, runs the night and counts the votes, so nobody has to sit out as game master.')),
    ui.error ? h('div.err', { role: 'alert' }, ui.error) : null,
    ui.invite ? h('section.sheet.invite', {},
      h('h2', {}, `You\u2019ve been invited to room ${ui.invite}`),
      h('label', { for: 'iname' }, 'Your name'),
      (() => { const inv = h('input', { id: 'iname', placeholder: 'e.g. Tom', maxlength: 16, autocomplete: 'nickname', value: LS.get('wolfden-name') || '' });
        const go = () => { const n = inv.value.trim(); if (!n) { ui.error = 'Enter your name first.'; return render(); } LS.set('wolfden-name', n); const c = ui.invite; ui.invite = null; ui.error = ''; clearInviteFromUrl(); joinRoom(c, n); };
        inv.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
        setTimeout(() => { if (!inv.value) inv.focus(); }, 50);
        return [inv, h('button.primary.wide.joinbig', { onclick: go }, `Join room ${ui.invite}`),
          h('button.link', { onclick: () => { ui.invite = null; clearInviteFromUrl(); render(); } }, 'Not now, show me the menu')]; })()) : null,
    ui.invite ? null : h('section.sheet.entry', {},
      h('label', { for: 'name' }, 'Your name'), nameIn,
      h('label', { for: 'code' }, 'Got a room code?'),
      h('div.row', {}, codeIn, h('button.primary', { onclick: () => { const n = getName(); const c = codeIn.value.trim(); if (!n) return; if (c.length !== 4) { ui.error = 'Room codes are 4 letters.'; return render(); } joinRoom(c, n); } }, 'Join room')),
      h('div.divider', {}, h('span', {}, 'or')),
      h('div.row.split2', {},
        h('button.secondary', { onclick: () => { const n = getName(); if (n) { LS.del('wolfden-host'); startHosting(n, false); } } }, 'Host a game'),
        h('button.secondary', { onclick: () => { const n = getName(); if (n) startBrowse(n); } }, 'Find a public game'))),
    !Store.visible() ? null : h('button.shoplink', { onclick: () => { if (nameIn.value.trim()) LS.set('wolfden-name', nameIn.value.trim()); ui.shopFrom = 'home'; ui.screen = 'shop'; render(); } },
      h('span.mini.stack', {}, ART.emblem('witch')), h('span', {}, h('b', {}, 'Shop'), h('span.muted.small', {}, ' New roles, card backs and more')),
      Store.packs().length || Store.has('cosmetics') || Store.has('supporter') ? h('span.chip.me', {}, 'Owned items') : null),
    savedHost && Date.now() - savedHost.saved < 12 * 3600e3 ?
      h('section.sheet.resume', {}, h('p', {}, `You were hosting room ${savedHost.code}${savedHost.game ? ' and a game is in progress' : ''}.`),
        h('div.row', {}, h('button.primary', { onclick: () => startHosting(null, true) }, 'Resume hosting'),
          h('button.ghost', { onclick: () => { LS.del('wolfden-host'); render(); } }, 'Discard'))) : null,
    savedClient && !savedHost ?
      h('section.sheet.resume', {}, h('p', {}, `Rejoin room ${savedClient.code} as ${savedClient.name}?`),
        h('div.row', {}, h('button.primary', { onclick: () => joinRoom(savedClient.code, savedClient.name) }, 'Rejoin'),
          h('button.ghost', { onclick: () => { LS.del('wolfden-client'); render(); } }, 'Discard'))) : null,
    h('details.sheet.how', {}, h('summary', {}, 'How it works'),
      h('ol', {},
        h('li', {}, 'One person hosts and shares the 4-letter code in your Discord call.'),
        h('li', {}, 'Everyone opens this page on their own phone or computer and joins with the code.'),
        h('li', {}, 'The app secretly deals roles, runs the night, counts every vote and announces what happened.'),
        h('li', {}, 'Talk it out on voice. Hide your role card before you share your screen.')),
      h('p.muted', {}, 'The host’s device runs the game, so the host should keep this page open. If it gets closed, reopen it and choose Resume hosting.'),
      h('p.small', {}, 'Found a bug or have an idea? ', feedbackLink('Send feedback'), '.'),
      h('p.muted.small', {}, 'Credits: networking by PeerJS (MIT licence). Chat filter by obscenity (MIT licence). Fonts: IM Fell English and Alegreya Sans (SIL Open Font License). Full licence notices are in the page source. Werewolf is a traditional party game, also known as Mafia.')),
    pageLinks()
  );
}

function lobbyScreen(v) {
  const isHost = ui.isHost, s = v.settings, n = v.players.length;
  const specials = E.SPECIALS.reduce((a, k) => a + (s.roles[k] || 0), 0);
  const packs = v.packs || [];
  const locked = k => R[k].pack && !packs.includes(R[k].pack);
  const packName = pk => ({ nightTerrors: 'Night Terrors', whispers: 'Whispers' })[pk] || pk;
  const openShop = () => { ui.shopFrom = 'room'; ui.screen = 'shop'; render(); };
  const rare = k => R[k].weight === 1 ? h('span.rare', {}, 'rare') : null;
  const groups = [['Roles', E.BASE_SPECIALS.filter(k => k !== 'werewolf'), null],
    ...[['Night Terrors', E.PACKS.nightTerrors, 'nightTerrors'], ['Whispers', E.PACKS.whispers, 'whispers']].filter(([, , pk]) => Store.on || packs.includes(pk))];
  const groupHead = (title, pk) => h('h3.packhead', {}, title, pk ? (packs.includes(pk) ? h('span.chip.me', {}, isHost ? 'owned' : 'unlocked by host')
    : isHost ? h('button.ghost.sm', { onclick: openShop }, 'Unlock') : h('span.chip', {}, 'not owned by host')) : null);
  const chipRole = k => h('button.rolechip', { class: (s.allowed[k] ? 'on ' : '') + (locked(k) ? 'locked' : ''), disabled: !isHost || locked(k),
      'aria-pressed': !!s.allowed[k], onclick: () => hostCmd('allow', k) }, mini(k), h('span', {}, R[k].name), rare(k));
  const stepper = (label, val, cmd, help) => h('div.counter', {}, h('span.cn', {}, h('b', {}, label), help ? h('span.muted.small', {}, ' ' + help) : null),
    isHost ? h('button.step', { 'aria-label': 'Fewer', onclick: () => hostCmd(cmd, -1) }, '−') : null, h('b.num', {}, val),
    isHost ? h('button.step', { 'aria-label': 'More', onclick: () => hostCmd(cmd, 1) }, '+') : null);
  const bal = v.balance || 0, pct = Math.max(0, Math.min(100, 50 + bal * 4));
  const meter = h('div.balance', {}, h('div.balbar', {}, h('span.balmark', { style: `left:${pct}%` })),
    h('div.ballabels', {}, h('span', {}, 'Wolves'), h('b', {}, Math.abs(bal) <= 2 ? 'Balanced' : bal > 0 ? `Leans village (+${bal})` : `Leans wolves (${bal})`), h('span', {}, 'Village')));
  const counter = k => locked(k)
    ? h('div.counter.locked', {}, mini(k), h('span.cn', {}, R[k].name), rare(k), h('span.muted.small', {}, 'locked'))
    : h('div.counter', {},
    mini(k), h('span.cn', {}, R[k].name, ' ', rare(k)),
    isHost ? h('button.step', { 'aria-label': 'One fewer ' + R[k].name, onclick: () => hostCmd('role', { k, d: -1 }) }, '−') : null,
    h('b.num', {}, s.roles[k] || 0),
    isHost ? h('button.step', { 'aria-label': 'One more ' + R[k].name, onclick: () => hostCmd('role', { k, d: 1 }) }, '+') : null);
  const toggle = (k, label) => h('label.tog', {},
    h('input', { type: 'checkbox', checked: s[k], disabled: !isHost, onchange: () => hostCmd('toggle', k) }), h('span', {}, label));
  return h('div.wrap', {},
    h('header.roomcode', {}, h('p.muted', {}, 'Room code'), h('div.big', {}, v.code),
      h('div.row.center-row', {},
        h('button.primary.sm', { onclick: () => shareInvite(v.code) }, navigator.share ? 'Share invite link' : 'Copy invite link'),
        h('button.ghost.sm', { onclick: () => { navigator.clipboard?.writeText(v.code); toast('Code copied'); } }, 'Copy code')),
      h('p.muted.small', {}, 'Paste the invite link in your Discord chat. Friends tap it and join straight in.')),
    h('section.sheet', {},
      h('h2', {}, `Players`, h('span.count-badge', {}, n)),
      h('ul.plist', {}, v.players.map(p => h('li', {},
        token(p.name, false, p.style), h('span.pn', {}, p.name), star(p.style),
        p.isHost ? h('span.chip', {}, 'host') : null,
        p.id === v.myId ? h('span.chip.me', {}, 'you') : null,
        !p.connected ? h('span.chip.off', {}, 'offline') : null,
        isHost && p.id !== 'host' ? h('button.ghost.sm.right', { onclick: () => hostCmd('kick', p.id) }, 'Remove') : null))),
      isHost ? h('button.ghost.sm', { onclick: () => hostCmd('bot', null) }, 'Add a test bot') : h('p.muted', {}, 'Waiting for the host to deal the cards…')),
    h('section.sheet', {},
      h('h2', {}, 'The deck'),
      h('div.seg', { role: 'tablist' },
        h('button', { class: s.deckMode === 'shuffle' ? 'on' : '', disabled: !isHost && s.deckMode !== 'shuffle', 'aria-pressed': s.deckMode === 'shuffle', onclick: () => isHost && s.deckMode !== 'shuffle' && hostCmd('mode') }, 'Shuffle'),
        h('button', { class: s.deckMode === 'custom' ? 'on' : '', disabled: !isHost && s.deckMode !== 'custom', 'aria-pressed': s.deckMode === 'custom', onclick: () => isHost && s.deckMode !== 'custom' && hostCmd('mode') }, 'Custom')),
      s.deckMode === 'shuffle' ? [
        h('p.small.muted', {}, 'Roles are drawn at random from the ones switched on below, so nobody knows exactly what’s in the game. Rare roles turn up less often.'),
        stepper('Werewolves', s.wolves, 'wolves'),
        stepper('Special roles', s.specials, 'specials', (k => k === 0 ? '(no Villagers)' : k === 1 ? '(the other player is a Villager)' : `(the other ${k} are Villagers)`)(Math.max(0, n - s.wolves - s.specials))),
        groups.map(([title, ks, pk]) => [groupHead(title, pk), h('div.rolechips', {}, ks.map(chipRole))]),
      ] : [
        h('p.small.muted', {}, 'Choose exactly which roles are in the game. Everyone sees the full list.'),
        groups.map(([title, ks, pk]) => [groupHead(title, pk), (pk ? ks : ['werewolf', ...ks]).map(counter)]),
        h('div.counter', {}, mini('villager'), h('span.cn', {}, 'Villager'), h('b.num', {}, Math.max(0, n - specials))),
      ],
      meter,
      h('p.small.muted.caps', {}, `With ${n} players: up to ${E.killerCap(n)} village killer${E.killerCap(n) > 1 ? 's' : ''} (Hunter, Bodyguard), ${E.outcastCap(n)} Outcast${E.outcastCap(n) > 1 ? 's' : ''}, and one hidden wolf helper (Cultist or Sorcerer).`),
      isHost ? h('button.ghost.sm', { onclick: () => hostCmd('suggest') }, 'Use the suggested numbers') : null,
      h('h3', {}, 'House rules'),
      toggle('public', 'Public room: list it under “Find a public game” so anyone can join'),
      s.public ? h('p.small.pubstatus', {}, v.publicListed ? 'Listed publicly. Players can find this room now.' : 'Getting the room listed…',
        isHost ? [' As host, tap a name in chat to turn off that player\u2019s chat, or remove them from the player list. ', h('a', { href: '#', onclick: e => { e.preventDefault(); openPage('rules'); } }, 'Room rules'), '.'] : null) : null,
      s.public
        ? h('label.tog', {}, h('input', { type: 'checkbox', checked: true, disabled: true }), h('span', {}, 'Chat filter: always on in public rooms. Hides swearing and slurs, plus links, email addresses and phone numbers.'))
        : toggle('chatFilter', 'Chat filter: hide swearing and slurs in chat'),
      toggle('timers', 'Phase timers: each phase moves on automatically when its time runs out (recommended for public rooms)'),
      toggle('trial', 'Trials: the most-accused player defends themselves before a guilty or innocent vote'),
      toggle('revealOnDeath', 'Reveal a player’s role when they die'),
      toggle('doctorSelf', 'The Doctor may protect themselves'),
      toggle('doctorNoRepeat', 'The Doctor can’t protect the same person two nights running')),
    h('details.sheet.how', {}, h('summary', {}, 'What each role does'),
      h('div.guide', {}, Object.keys(R).filter(k => Store.on || !R[k].pack || (v.packs || []).includes(R[k].pack)).map(k => h('div.gitem', {}, mini(k), h('p', {}, h('b', {}, R[k].name + '. '), R[k].blurb,
        h('span.muted.small', {}, ` (${R[k].team === 'outcast' ? 'Outcast' : R[k].team === 'wolves' ? 'Wolf team' : 'Village'}${R[k].pack ? ', ' + packName(R[k].pack) + ' pack' : ''}${R[k].weight === 1 ? ', rare' : ''})`)))))),
    Store.visible() ? h('div.row.center-row', {}, h('button.link', { onclick: () => { ui.shopFrom = 'room'; ui.screen = 'shop'; render(); } }, Store.on ? 'Shop: roles, card backs and frames' : 'Your items: card backs and frames')) : null,
    h('p.center-text.small', {}, feedbackLink('Something not working? Send feedback')),
    isHost ? h('div.sticky', {},
      v.setupError ? h('p.err.small', {}, v.setupError) : null,
      h('button.primary.wide', { disabled: !!v.setupError, onclick: () => hostCmd('start') }, 'Deal the cards'),
      h('button.link', { onclick: () => hostCmd('close') }, 'Close room'))
    : h('div.sticky', {}, h('button.link', { onclick: () => { LS.del('wolfden-client'); leaveClient(); } }, 'Leave room'))
  );
}

function shopScreen() {
  const C = Store.C, back = () => { ui.screen = ui.shopFrom === 'room' && ui.view ? 'room' : 'home'; ui.redeemMsg = null; render(); };
  const st = Store.style();
  const keyIn = h('input', { placeholder: 'Licence key or WD1- code', autocomplete: 'off', 'aria-label': 'Licence key or code' });
  const art = k => k === 'nightTerrors' ? ['bodyguard', 'cupid', 'sorcerer', 'witch'].map(r => h('div.fancard', {}, ART.emblem(r)))
    : k === 'whispers' ? ['mayor', 'insomniac', 'medium', 'serialkiller'].map(r => h('div.fancard', {}, ART.emblem(r)))
    : k === 'cosmetics' ? ['bloodmoon', 'verdant', 'frost'].map(b => h('div.fancard', {}, ART.cardBack(b)))
    : [h('div.fancard', {}, ART.cardBack('gilded'))];
  const product = ([k, p]) => h('article.sheet.product', {},
    h('div.prodart', { class: 'n' + art(k).length }, art(k)),
    h('div.prodtext', {}, h('h2', {}, p.title), h('p.small', {}, p.blurb),
      h('div.row', {}, h('span.price', {}, p.price),
        Store.has(k) ? h('span.chip.me', {}, 'Owned')
        : p.checkoutUrl ? h('a.button.primary.sm', { href: /^https:\/\//.test(p.checkoutUrl) ? p.checkoutUrl : '#', target: '_blank', rel: 'noopener' }, 'Buy')
        : h('span.chip', {}, 'Coming soon'))));
  const tile = (kind, k, label, preview) => {
    const ok = Store.can(kind === 'back' ? Store.BACK_NEEDS : Store.FRAME_NEEDS, k), on = st[kind] === k;
    return h('button.styletile', { class: (on ? 'on ' : '') + (ok ? '' : 'lockedtile'), disabled: !ok, 'aria-pressed': on, onclick: () => Store.setStyle({ [kind]: k }) }, preview, h('span.small', {}, label), ok ? null : h('span.lockdot', {}, 'locked'));
  };
  return h('div.wrap', {},
    h('header.browsehead', {}, h('h1', {}, 'Shop'),
      h('p.muted', {}, 'The base game is free forever. Role packs work like a board game expansion: if the host owns one, everyone in their room can be dealt those roles.')),
    Object.entries(C.products).map(product),
    h('section.sheet', {}, h('h2', {}, 'Already bought something?'),
      h('p.small.muted', {}, 'Paste the licence key or code from your receipt email. It’s saved on this device.'),
      h('form.cform', { onsubmit: async e => { e.preventDefault(); ui.redeemMsg = { busy: true }; render(); const r = await Store.redeem(keyIn.value); ui.redeemMsg = r; render(); } },
        keyIn, h('button.primary.sm', { type: 'submit' }, 'Unlock')),
      ui.redeemMsg ? h('p', { class: ui.redeemMsg.ok ? 'okmsg' : ui.redeemMsg.busy ? 'muted' : 'err small' },
        ui.redeemMsg.busy ? 'Checking…' : ui.redeemMsg.ok ? `Unlocked: ${ui.redeemMsg.title}. Enjoy!` : ui.redeemMsg.error) : null,
      Store.list().length ? h('ul.owned', {}, Store.list().map(l => h('li', {}, h('span', {}, (C.products[l.product] || {}).title || l.product),
        h('span.muted.small', {}, ' …' + l.key.slice(-6)),
        h('button.link.sm', { onclick: () => confirmThen('rm' + l.key, () => { Store.remove(l.key); }) }, ui.confirm === 'rm' + l.key ? 'Tap again to remove' : 'Remove from this device')))) : null),
    h('section.sheet', {}, h('h2', {}, 'Your look'),
      h('p.small.muted', {}, 'Your card back is just for you. Other players see your name frame and supporter star.'),
      h('h3', {}, 'Card back'),
      h('div.tiles', {}, Object.keys(Store.BACK_NEEDS).map(k => tile('back', k, ART.BACKS[k].name, h('div.tileart', {}, ART.cardBack(k))))),
      h('h3', {}, 'Name frame'),
      h('div.tiles', {}, Object.keys(Store.FRAME_NEEDS).map(k => tile('frame', k, Store.FRAME_NAMES[k], token(LS.get('wolfden-name') || 'You', false, { frame: k }))))),
    h('p.muted.small.center-text', {}, C.sellerNote || ''),
    h('div.row.center-row', {}, h('button.ghost', { onclick: back }, 'Back')));
}

function phaseLabel(v) {
  return { night: `Night ${v.day}`, morning: `Day ${v.day}, morning`, accuse: `Day ${v.day}, ${v.settings.trial ? 'accusations' : 'the vote'}`,
    trial: `Day ${v.day}, the trial`, hunter: `Day ${v.day}, the Hunter’s shot`, dusk: `Day ${v.day}, dusk`, over: 'The end' }[v.phase];
}

function gameScreen(v) {
  const me = v.me;
  const alive = v.players.filter(p => p.alive).length;
  return h('div.wrap', {},
    h('header.topbar', {}, h('span.code', { title: 'Room code' }, v.code), h('h1.phase', {}, phaseLabel(v)),
      h('span.alive', {}, `${alive} of ${v.players.length} alive`)),
    ui.deadline ? h('div.timerbar', {}, 'Time left: ', countdown()) : null,
    me ? roleCard(v) : null,
    mainPanel(v),
    hostPanel(v),
    h('section.sheet', {}, h('h2', {}, 'The village'),
      h('ul.plist', {}, v.players.map(p => h('li', { class: p.alive ? '' : 'dead' },
        token(p.name, !p.alive, p.style),
        h('span.pn', {}, p.name), star(p.style), p.id === v.myId ? h('span.chip.me', {}, 'you') : null,
        p.mayor ? h('span.chip.mayor', {}, 'Mayor \u00d72') : null,
        v.grudge === p.id ? h('span.chip.grudge', {}, 'your grudge') : null,
        v.marks && v.marks.includes(p.id) ? h('span.chip.mark', {}, 'marked') : null,
        v.lover === p.id ? h('span.chip.love', {}, 'your love') : null,
        v.cupidPair && v.cupidPair.includes(p.id) ? h('span.chip.love', {}, 'lover') : null,
        !p.connected ? h('span.chip.off', {}, 'offline') : null,
        h('span.right.rolebit', {}, p.role ? [mini(p.role), h('span.small', {}, R[p.role].name)] : null,
          !p.alive ? h('span.chip.rip', {}, 'dead') : null,
          ui.isHost && p.id !== 'host' && v.phase !== 'over' && p.alive ? h('button.ghost.sm', { onclick: () => confirmThen('kick' + p.id, () => hostCmd('kick', p.id)) }, ui.confirm === 'kick' + p.id ? 'Sure?' : 'Remove') : null)))),
      h('p.muted.small', {}, v.roleCounts
        ? 'In this game: ' + E.SPECIALS.filter(k => v.roleCounts[k]).map(k => plural(v.roleCounts[k], R[k].name)).join(', ') + ', and the rest are Villagers.'
        : `In this game: ${plural(v.wolfCount, 'Werewolf')}, plus some of these: ${v.possibleRoles.map(k => R[k].name).join(', ')}. The rest are Villagers.`)),
    h('section.sheet', {}, h('h2', {}, 'What has happened'),
      h('ol.feed', { reversed: true }, v.feed.slice().reverse().map(f => h('li', { class: 'k-' + f.kind }, f.text)))),
    v.log ? h('details.sheet.how', { open: true }, h('summary', {}, 'The full story, secrets included'),
      h('ul.feed', {}, v.log.map(l => h('li', {}, l)))) : null
  );
}

function roleCard(v) {
  const me = v.me, r = R[me.role];
  const pack = me.role === 'werewolf' ? v.players.filter(p => p.role === 'werewolf' && p.id !== me.id) : [];
  const flip = ev => {
    ui.roleOpen = !ui.roleOpen;
    SFX.play('flip');
    const card = ev.currentTarget.closest('.rolecard');
    card.classList.toggle('open', ui.roleOpen);
    card.setAttribute('aria-expanded', ui.roleOpen);
  };
  return h('section.rolecard', { class: (ui.roleOpen ? 'open ' : '') + 'r-' + me.role, 'aria-expanded': ui.roleOpen },
    h('button.flipper', { onclick: flip, 'aria-label': 'Show or hide your role' },
      h('div.face.front', {}, ART.emblem(me.role)), h('div.face.back', {}, ART.cardBack(Store.style().back))),
    h('div.cardtext', {},
      h('div.hidden-text', {}, h('h2', {}, 'Your role'), h('p.muted.small', {}, 'Tap the card to look. Turn it back over before you share your screen.')),
      h('div.shown-text', {},
        h('h2.rname', {}, r.name), h('p.small', {}, r.blurb),
        !me.alive ? h('p.small.muted', {}, 'You have been eliminated.') : null,
        pack.length ? h('p.small.pack', {}, 'Your pack: ' + pack.map(p => p.name + (p.alive ? '' : ' (dead)')).join(', ')) : null,
        v.lover ? h('p.small.lovenote', {}, `You\u2019re in love with ${nm(v, v.lover)}. If one of you dies, so does the other.`) : null,
        v.cupidPair ? h('p.small.lovenote', {}, `You made ${nm(v, v.cupidPair[0])} and ${nm(v, v.cupidPair[1])} fall in love.`) : null,
        v.grudge ? h('p.small.grudgenote', {}, v.accuserWon ? `You got ${nm(v, v.grudge)} voted out. You\u2019ve already won!` : `Your grudge: get the town to vote out ${nm(v, v.grudge)}.`) : null,
        v.marks ? h('p.small', {}, v.marks.length ? `Marked so far: ${v.marks.map(x => nm(v, x)).join(', ')}.` : 'You haven\u2019t marked anyone yet.') : null,
        v.illusions !== undefined ? h('p.small', {}, `Illusions left: ${v.illusions}.`) : null,
        v.seances !== undefined ? h('p.small', {}, v.seanceOpen ? 'Your s\u00e9ance is open: talk with the dead in the Ghosts tab of the chat.' : `S\u00e9ances left: ${v.seances}.`) : null,
        me.role === 'insomniac' && me.alive ? h('p.small', {}, 'At night, open the chat and check the Whispers tab to overhear the wolves.') : null,
        v.canReveal ? h('button.secondary.sm', { onclick: e => { e.stopPropagation(); confirmThen('mayor', () => act({ type: 'mayor' })); } }, ui.confirm === 'mayor' ? 'Tap again to reveal yourself' : 'Reveal yourself as Mayor') : null,
        v.notices.length ? h('ul.notices', {}, v.notices.slice().reverse().map(n => h('li', {}, h('span.muted.small', {}, `Day ${n.day}: `), n.text))) : null,
        v.seerResults.length ? h('ul.visions', {}, v.seerResults.map(x =>
          h('li', { class: x.wolf ? 'wolf' : '' }, `Night ${x.day}: ${nm(v, x.target)} ${x.wolf ? 'is a Werewolf' : 'is not a Werewolf'}`))) : null)));
}

function targetButtons(v, options, mine, onPick, extra = [], counts = {}) {
  return h('div.targets', {},
    options.map(id => h('button.target', { class: mine === id ? 'chosen' : '', 'aria-pressed': mine === id, onclick: () => onPick(id) },
      token(nm(v, id)), h('span.tn', {}, nm(v, id)), counts[id] ? h('span.count', {}, counts[id]) : null)),
    extra.map(([val, label]) => h('button.target.alt', { class: mine === val ? 'chosen' : '', 'aria-pressed': mine === val, onclick: () => onPick(val) },
      h('span.tn', {}, label), counts[val] ? h('span.count', {}, counts[val]) : null)));
}

function panel(vig, cls, ...kids) {
  return h('section.sheet.panel', { class: cls || '' }, vig ? h('div.vigwrap', {}, ART.vignette(vig)) : null, ...kids);
}

function mainPanel(v) {
  const me = v.me, p = v.prompt, phase = v.phase;
  const waiting = v.pendingNames && v.pendingNames.length ? h('p.muted.small', {}, 'Still waiting for ' + v.pendingNames.join(', ')) : null;
  const deadNote = me && !me.alive && phase !== 'over' ? h('p.ghostnote', {}, 'You’re out of the game. Watch along, but no hints on voice!') : null;
  const confirmNote = pre => ui.confirm && ui.confirm.startsWith(pre) ? h('p.warn', {}, 'Tap the same choice again to confirm.') : null;

  if (phase === 'over') {
    const w = v.winner, winners = w.winners || [], iWon = me && winners.includes(me.id);
    const art = { wolves: 'werewolf', jester: 'jester', witch: 'witch', serialkiller: 'serialkiller', lovers: 'cupid' }[w.team] || 'villager';
    return h('section.sheet.panel.win', { class: 'w-' + w.team },
      h('div.wincard', {}, ART.emblem(art)),
      h('h2', {}, w.text),
      v.accuserWinner ? h('p.small', {}, `${nm(v, v.accuserWinner)} also won as the Accuser, having got their target voted out.`) : null,
      me ? h('p.verdict-line', {}, iWon ? 'You won.' : 'You lost this one.') : null,
      ui.isHost ? h('button.primary.wide', { onclick: () => hostCmd('lobby') }, 'Back to the lobby for another round') : h('p.muted', {}, 'The host can start another round.'),
      h('p.small.fbline', {}, 'How was that game? ', feedbackLink('Tell us in 30 seconds'), '.'));
  }

  if (phase === 'night') {
    if (p && p.kind === 'werewolf') return panel('night', 'turn',
      h('h2', {}, 'Choose tonight’s victim'),
      p.pack.length > 1 ? h('ul.packpicks', {}, p.pack.map(w => h('li', {}, token(w.name), w.name + ': ', h('b', {}, w.choice === undefined ? 'still choosing' : w.choice === null ? 'no kill' : nm(v, w.choice))))) : null,
      p.split ? h('p.warn', {}, 'Your pack disagrees. You all need to pick the same person.') : null,
      p.locked ? h('p.small', {}, 'Your pack has agreed. The choice is locked in.') : null,
      targetButtons(v, p.options, v.mine, t => act({ type: 'night', target: t }), [['none', 'Nobody tonight']]),
      p.pack.length > 1 ? h('p.muted.small', {}, 'You can change your pick until the whole pack agrees.') : null);
    if (p && p.kind === 'seer') return panel('night', 'turn',
      h('h2', {}, 'Whose true nature will you see?'),
      v.mine !== undefined ? h('p', {}, `You chose ${nm(v, v.mine)}. Your vision arrives at dawn.`)
        : targetButtons(v, p.options, ui.confirm && ui.confirm.startsWith('seer') ? ui.confirm.slice(4) : null, t => confirmThen('seer' + t, () => act({ type: 'night', target: t }))),
      confirmNote('seer'));
    if (p && p.kind === 'bodyguard') return panel('night', 'turn',
      h('h2', {}, 'Who will you guard tonight?'),
      v.mine !== undefined ? h('p', {}, `You are standing guard over ${nm(v, v.mine)}. If the wolves come for them, you take the blow.`)
        : targetButtons(v, p.options, ui.confirm && ui.confirm.startsWith('bg') ? ui.confirm.slice(2) : null, t => confirmThen('bg' + t, () => act({ type: 'night', target: t }))),
      confirmNote('bg'));
    if (p && p.kind === 'cupid') {
      if (v.mine !== undefined) return panel('night', 'turn', h('h2', {}, 'Love is in the air'), h('p', {}, `${nm(v, v.mine[0])} and ${nm(v, v.mine[1])} will wake up in love.`));
      const pair = ui.cupid || [];
      const pick = id => { const cur = (ui.cupid || []).slice(); const i = cur.indexOf(id); if (i >= 0) cur.splice(i, 1); else if (cur.length < 2) cur.push(id); else cur.splice(1, 1, id); ui.cupid = cur; render(); };
      return panel('night', 'turn', h('h2', {}, 'Choose two lovers'),
        h('p.muted.small', {}, 'They\u2019ll learn who they love. If one dies, the other dies of a broken heart. You can pick yourself.'),
        h('div.targets', {}, p.options.map(id => h('button.target', { class: pair.includes(id) ? 'chosen' : '', 'aria-pressed': pair.includes(id), onclick: () => pick(id) }, token(nm(v, id)), h('span.tn', {}, nm(v, id))))),
        h('button.primary', { disabled: pair.length !== 2, onclick: () => { act({ type: 'night', targets: pair }); ui.cupid = null; } }, pair.length === 2 ? `Make ${nm(v, pair[0])} and ${nm(v, pair[1])} fall in love` : `Pick ${2 - pair.length} more`));
    }
    if (p && p.kind === 'witch') return panel('night', 'turn',
      h('h2', {}, 'Whom will you mark tonight?'),
      v.mine !== undefined ? h('p', {}, v.mine === 'none' ? 'You let the night pass without marking anyone.' : `You marked ${nm(v, v.mine)}. They’ll feel a chill.`)
        : targetButtons(v, p.options, ui.confirm && ui.confirm.startsWith('wm') ? ui.confirm.slice(2) : null, t => confirmThen('wm' + t, () => act({ type: 'night', target: t })), [['none', 'Mark no one tonight']]),
      confirmNote('wm'), h('p.muted.small', {}, 'You win when every other living player bears your mark.'));
    if (p && p.kind === 'serialkiller') return panel('night', 'turn',
      h('h2', {}, 'Who dies tonight?'),
      v.mine !== undefined ? h('p', {}, v.mine === 'none' ? 'You stay your hand tonight.' : `You go after ${nm(v, v.mine)}.`)
        : targetButtons(v, p.options, ui.confirm && ui.confirm.startsWith('sk') ? ui.confirm.slice(2) : null, t => confirmThen('sk' + t, () => act({ type: 'night', target: t })), [['none', 'Nobody tonight']]),
      confirmNote('sk'));
    if (p && p.kind === 'sorcerer') return panel('night', 'turn',
      h('h2', {}, 'Cast an illusion?'),
      h('p.muted.small', {}, `Whoever you choose will look like a Werewolf to the Seer tonight. Illusions left: ${p.uses}.`),
      v.mine !== undefined ? h('p', {}, v.mine === 'none' ? 'You save your magic for another night.' : `${nm(v, v.mine)} is cloaked in your illusion tonight.`)
        : targetButtons(v, p.options, ui.confirm && ui.confirm.startsWith('ill') ? ui.confirm.slice(3) : null, t => t === 'none' ? act({ type: 'night', target: 'none' }) : confirmThen('ill' + t, () => act({ type: 'night', target: t })), [['none', 'Not tonight']]),
      confirmNote('ill'));
    if (p && p.kind === 'medium') return panel('night', 'turn',
      h('h2', {}, 'Hold a séance?'),
      v.mine !== undefined ? h('p', {}, v.mine === 'seance' ? 'The séance is open. Open the chat’s Ghosts tab to read and talk with the dead until morning.' : 'You rest tonight.')
        : h('div.row.center-row', {}, h('button.primary', { onclick: () => act({ type: 'night', target: 'seance' }) }, `Hold a séance (${p.uses} left)`),
            h('button.ghost', { onclick: () => act({ type: 'night', target: 'none' }) }, 'Not tonight')),
      h('p.muted.small', {}, 'The ghosts are told when you join them, and they can lie.'));
    if (p && p.kind === 'doctor') return panel('night', 'turn',
      h('h2', {}, 'Who will you protect tonight?'),
      v.mine !== undefined ? h('p', {}, `You are watching over ${nm(v, v.mine)}.`)
        : targetButtons(v, p.options, ui.confirm && ui.confirm.startsWith('doc') ? ui.confirm.slice(3) : null, t => confirmThen('doc' + t, () => act({ type: 'night', target: t }))),
      confirmNote('doc'));
    return panel('night', '',
      h('h2', {}, me && me.alive ? 'You are asleep' : 'The night goes on'),
      h('p.muted', {}, 'Those with night roles are making their choices. Morning comes once they are done.'), deadNote);
  }

  if (phase === 'morning' || phase === 'dusk') {
    const today = v.feed.filter(f => f.day === v.day && f.kind !== 'phase' && (phase === 'dusk' || ['night', 'morning', 'hunter'].includes(f.phase)));
    return panel(phase, '',
      h('h2', {}, phase === 'morning' ? 'The village wakes' : 'The sun goes down'),
      h('div.news', {}, today.slice(-4).map(f => h('p', { class: 'k-' + f.kind }, f.text))),
      h('p.muted', {}, phase === 'morning'
          ? (v.settings.timers ? 'Talk it over in chat or on voice. Voting opens automatically when the timer runs out, or sooner if the host opens it.' : 'Talk it over in chat or on voice. The host opens the vote when the village is ready.')
          : (v.settings.timers ? 'The next night starts in a few seconds.' : 'When everyone is ready, the host starts the next night.')),
      deadNote,
      ui.isHost ? (phase === 'morning'
        ? h('div.row.center-row', {}, h('button.primary', { onclick: () => hostCmd('game', 'startVote') }, v.settings.trial ? 'Open accusations' : 'Open the vote'),
            h('button.ghost', { onclick: () => hostCmd('game', 'toNight') }, 'Skip to night'))
        : h('div.row.center-row', {}, h('button.primary', { onclick: () => hostCmd('game', 'toNight') }, `Start night ${v.day + 1}`),
            v.dayResult !== 'eliminated' ? h('button.ghost', { onclick: () => hostCmd('game', 'startVote') }, 'Vote again') : null)) : null);
  }

  if (phase === 'accuse') {
    const t = v.tally || {};
    const wt = v.weights || {};
    const counts = Object.fromEntries(Object.entries(t).map(([k, x]) => [k, x.reduce((a, id) => a + (wt[id] || 1), 0)]));
    return panel('accuse', p ? 'turn' : '',
      h('h2', {}, v.settings.trial ? 'Who should stand trial?' : 'Who should be eliminated?'),
      v.revote ? h('p.warn', {}, `Tie-break: vote again between ${v.revote.map(x => nm(v, x)).join(' and ')}.`) : null,
      p ? targetButtons(v, p.options, v.mine, id => act({ type: 'vote', target: id }), [['skip', 'No one']], counts) : deadNote,
      Object.keys(t).length ? h('ul.tally', {}, Object.entries(t).sort((a, b) => b[1].length - a[1].length).map(([k, voters]) =>
        h('li', {}, h('b', {}, (k === 'skip' ? 'No one' : nm(v, k)) + ` (${voters.length})`), ' ', voters.map(x => nm(v, x)).join(', ')))) : null,
      p ? h('p.muted.small', {}, 'Votes are public. You can change yours until everyone has voted.') : null, waiting);
  }

  if (phase === 'trial') {
    const accused = nm(v, v.accused);
    return panel('trial', p ? 'turn' : '',
      h('h2', {}, `${accused} is on trial`),
      me && me.id === v.accused ? h('p', {}, 'Make your defence in chat or on voice. You don’t vote in your own trial.')
        : h('p.muted', {}, `Hear ${accused}’s defence, then decide. Everyone’s verdict is shown once all votes are in.`),
      p ? h('div.row.verdict', {},
        h('button.guilty', { class: v.mine === 'guilty' ? 'chosen' : '', 'aria-pressed': v.mine === 'guilty', onclick: () => act({ type: 'trial', value: 'guilty' }) }, 'Guilty'),
        h('button.innocent', { class: v.mine === 'innocent' ? 'chosen' : '', 'aria-pressed': v.mine === 'innocent', onclick: () => act({ type: 'trial', value: 'innocent' }) }, 'Innocent')) : deadNote,
      v.mine ? h('p.small', {}, `You voted ${v.mine}. You can change it until everyone has voted.`) : null,
      waiting);
  }

  if (phase === 'hunter') {
    if (p) return panel('hunter', 'turn', h('h2', {}, 'Take your final shot'),
      h('p.muted', {}, 'Choose someone to take down with you.'),
      targetButtons(v, p.options, ui.confirm && ui.confirm.startsWith('hunt') ? ui.confirm.slice(4) : null, t => confirmThen('hunt' + t, () => act({ type: 'shoot', target: t })), [['none', 'Shoot no one']]),
      confirmNote('hunt'));
    return panel('hunter', '', h('h2', {}, `${nm(v, v.hunterId)} is taking aim…`), waiting);
  }
  return panel(null, '', '…');
}

function confirmThen(key, fn) {
  if (ui.confirm === key) { ui.confirm = null; fn(); } else { ui.confirm = key; render(); }
}

function hostPanel(v) {
  if (!ui.isHost || v.phase === 'over') return null;
  const canForce = ['night', 'accuse', 'trial', 'hunter'].includes(v.phase);
  return h('details.sheet.hostpanel', {}, h('summary', {}, 'Host controls'),
    canForce ? h('div', {},
      h('p.small.muted', {}, v.phase === 'night'
        ? `Still waiting for ${plural(v.pendingCount, 'night action')}. If someone has dropped out, you can end the night now and their action is skipped.`
        : 'If someone has dropped out or is stalling, close this step now. Anyone who hasn’t voted is counted as not voting.'),
      h('button.danger', { onclick: () => confirmThen('force', () => hostCmd('game', 'forceClose')) },
        ui.confirm === 'force' ? 'Tap again to confirm' : v.phase === 'night' ? 'End the night now' : v.phase === 'hunter' ? 'Skip the Hunter’s shot' : 'Close voting now')) : null,
    h('button.link', { onclick: () => confirmThen('lobby', () => hostCmd('lobby')) }, ui.confirm === 'lobby' ? 'Tap again to abandon this game' : 'Abandon game and return to lobby'));
}

render();
})();
