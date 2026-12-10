// ===== Wolfden game engine (pure logic, runs only on the host) =====
// Teams: 'village', 'wolves', 'outcast'. Packs: free (no pack), 'nightTerrors', 'whispers'.
const ROLES = {
  // ---- Free ----
  werewolf:  { name: 'Werewolf', team: 'wolves', weight: 0, score: -6,
    blurb: 'Each night, agree with your pack on someone to eliminate. By day, blend in.' },
  cultist:   { name: 'Cultist', team: 'wolves', weight: 2, score: -3, helper: true,
    blurb: 'You serve the wolves, but you don’t know who they are and they don’t know you. The Seer sees you as innocent. If every wolf dies, you become one.' },
  seer:      { name: 'Seer', team: 'village', weight: 3, score: 7,
    blurb: 'Each night, pick one player and learn whether they are a Werewolf.' },
  doctor:    { name: 'Doctor', team: 'village', weight: 3, score: 5,
    blurb: 'Each night, protect one player. If they are attacked, they survive.' },
  hunter:    { name: 'Hunter', team: 'village', weight: 2, score: 3, killer: true,
    blurb: 'If you are eliminated, you take one player down with you.' },
  jester:    { name: 'Jester', team: 'outcast', weight: 2, score: -2,
    blurb: 'You win alone if the town votes you out. Act suspicious, but not too suspicious.' },
  villager:  { name: 'Villager', team: 'village', weight: 0, score: 1,
    blurb: 'No powers, just your wits. Find the wolves and vote them out.' },
  // ---- Night Terrors ----
  bodyguard: { name: 'Bodyguard', team: 'village', pack: 'nightTerrors', weight: 2, score: 4, killer: true,
    blurb: 'Each night, guard someone other than yourself. If they are attacked, you die in their place and take the attacker down with you.' },
  cupid:     { name: 'Cupid', team: 'village', pack: 'nightTerrors', weight: 2, score: -2,
    blurb: 'On the first night, make two players fall in love. If one dies, so does the other. If you pair a wolf with someone outside the pack, the lovers become their own team, and you win with them.' },
  lycan:     { name: 'Lycan', team: 'village', pack: 'nightTerrors', weight: 2, score: -1, multi: true,
    blurb: 'A Villager with a wolfish streak. You have no powers, and the Seer sees you as a Werewolf.' },
  sorcerer:  { name: 'Sorcerer', team: 'wolves', pack: 'nightTerrors', weight: 2, score: -4, helper: true,
    blurb: 'You serve the wolves but don’t know who they are. A few times per game, cast an illusion at night so the Seer sees someone of your choice as a Werewolf.' },
  witch:     { name: 'Witch', team: 'outcast', pack: 'nightTerrors', weight: 1, score: -4,
    blurb: 'You play for yourself. Each night, mark one player; they’ll feel a chill. The wolves can’t kill you. If every other living player is marked, you win alone.' },
  // ---- Whispers ----
  mayor:     { name: 'Mayor', team: 'village', pack: 'whispers', weight: 2, score: 2,
    blurb: 'Once per game, during the day, reveal yourself as Mayor. From then on, your vote counts double.' },
  insomniac: { name: 'Insomniac', team: 'village', pack: 'whispers', weight: 2, score: 3,
    blurb: 'You can’t sleep. At night, you overhear the wolves’ chat, but only in fragments, and you never hear who is speaking.' },
  medium:    { name: 'Medium', team: 'village', pack: 'whispers', weight: 2, score: 3,
    blurb: 'A few nights per game, hold a séance: read the ghosts’ chat and talk with the dead until morning. They’ll know you’re there, and they can lie.' },
  accuser:   { name: 'Accuser', team: 'outcast', pack: 'whispers', weight: 2, score: -2,
    blurb: 'You hold a grudge against one villager. If the town votes them out, you win. If they die any other way, you become a Jester.' },
  serialkiller: { name: 'Serial Killer', team: 'outcast', pack: 'whispers', weight: 1, score: -5,
    blurb: 'Each night, kill someone. The wolves can’t kill you. Win by being the last one standing, or one of the final two.' },
};
const PACKS = {
  nightTerrors: ['bodyguard', 'cupid', 'lycan', 'sorcerer', 'witch'],
  whispers: ['mayor', 'insomniac', 'medium', 'accuser', 'serialkiller'],
};
const BASE_SPECIALS = ['werewolf', 'cultist', 'seer', 'doctor', 'hunter', 'jester'];
const SPECIALS = [...BASE_SPECIALS, ...PACKS.nightTerrors, ...PACKS.whispers];
const NON_WOLF_SPECIALS = SPECIALS.filter(k => k !== 'werewolf');
const isOutcast = k => ROLES[k].team === 'outcast';
const maxOf = k => k === 'werewolf' ? 10 : ROLES[k].multi ? 3 : 1;
// caps that depend on room size
const killerCap = n => n < 12 ? 1 : n < 16 ? 2 : 3;
const outcastCap = n => n < 12 ? 1 : 2;

function suggestWolves(n) { return n >= 12 ? 3 : n >= 6 ? 2 : 1; }
function suggestRoles(n) {
  const r = { werewolf: suggestWolves(n), seer: 1, doctor: n >= 6 ? 1 : 0, hunter: n >= 9 ? 1 : 0, jester: n >= 12 ? 1 : 0 };
  return r;
}
function suggestSpecials(n) { return Math.max(1, Math.min(n - suggestWolves(n) - 1, Math.round((n - suggestWolves(n)) * 0.6))); }

function defaultSettings(n) {
  const allowed = {};
  for (const k of BASE_SPECIALS) if (k !== 'werewolf') allowed[k] = true;
  return { deckMode: 'shuffle', wolves: suggestWolves(n), specials: suggestSpecials(n), allowed,
           roles: suggestRoles(n), revealOnDeath: true, trial: true,
           doctorSelf: true, doctorNoRepeat: true, timers: false, public: false, chatFilter: true };
}

const ownedRole = (k, packs) => !ROLES[k].pack || packs.includes(ROLES[k].pack);

// Checks a fixed deck (role -> count) against every cap. Returns an error string or null.
function checkDeck(r, n, packs) {
  const specials = SPECIALS.reduce((s, k) => s + (r[k] || 0), 0);
  if ((r.werewolf || 0) < 1) return 'You need at least one Werewolf.';
  if (r.werewolf * 2 >= n) return 'Too many Werewolves: they would win immediately.';
  if (specials > n) return 'More special roles than players.';
  for (const k of SPECIALS) {
    if (!r[k]) continue;
    if (!ownedRole(k, packs)) return `The ${ROLES[k].name} needs the ${ROLES[k].pack === 'whispers' ? 'Whispers' : 'Night Terrors'} pack.`;
    if (r[k] > maxOf(k)) return `Only one ${ROLES[k].name} per game.`;
  }
  const killers = SPECIALS.filter(k => ROLES[k].killer).reduce((s, k) => s + (r[k] || 0), 0);
  if (killers > killerCap(n)) return `Too many village killers (Hunter, Bodyguard): ${killerCap(n)} allowed with ${n} players.`;
  const outcasts = SPECIALS.filter(isOutcast).reduce((s, k) => s + (r[k] || 0), 0);
  if (outcasts > outcastCap(n)) return `Too many Outcasts (Jester, Witch, Accuser, Serial Killer): ${outcastCap(n)} allowed with ${n} players.`;
  if ((r.cultist || 0) + (r.sorcerer || 0) > 1) return 'Only one hidden wolf helper (Cultist or Sorcerer) per game.';
  return null;
}

function validateSetup(settings, n, packs = []) {
  if (n < 4) return 'You need at least 4 players.';
  if (settings.deckMode !== 'shuffle') return checkDeck(settings.roles, n, packs);
  const w = settings.wolves || 0;
  if (w < 1) return 'You need at least one Werewolf.';
  if (w * 2 >= n) return 'Too many Werewolves: they would win immediately.';
  if (settings.specials > n - w) return 'More special roles than players.';
  const pool = NON_WOLF_SPECIALS.filter(k => settings.allowed[k] && ownedRole(k, packs));
  if (settings.specials > 0 && !pool.length) return 'Allow at least one special role, or set special roles to 0.';
  return null;
}

// Shuffle mode: draw `specials` roles from the allowed pool by weight, respecting every cap.
function drawDeck(settings, n, rng, packs = SPECIALS.map(k => ROLES[k].pack).filter(Boolean)) {
  const r = { werewolf: settings.wolves };
  const pool = NON_WOLF_SPECIALS.filter(k => settings.allowed[k] && ownedRole(k, packs));
  for (let i = 0; i < settings.specials; i++) {
    const ok = pool.filter(k => {
      const t = { ...r, [k]: (r[k] || 0) + 1 };
      return !checkDeck(t, n, packs);
    });
    if (!ok.length) break;
    const total = ok.reduce((s, k) => s + ROLES[k].weight, 0);
    let x = rng() * total, pick = ok[ok.length - 1];
    for (const k of ok) { x -= ROLES[k].weight; if (x <= 0) { pick = k; break; } }
    r[pick] = (r[pick] || 0) + 1;
  }
  return r;
}

// Balance score of a deck: positive favours the village, negative the wolves/outcasts.
function deckScore(r, n) {
  const specials = SPECIALS.reduce((s, k) => s + (r[k] || 0), 0);
  return SPECIALS.reduce((s, k) => s + (r[k] || 0) * ROLES[k].score, 0) + Math.max(0, n - specials) * ROLES.villager.score;
}
function balanceOf(settings, n, packs, rng = Math.random) {
  if (settings.deckMode !== 'shuffle') return deckScore(settings.roles, n);
  let t = 0; const N = 200;
  for (let i = 0; i < N; i++) t += deckScore(drawDeck(settings, n, rng, packs), n);
  return Math.round(t / N);
}

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function createGame(lobbyPlayers, settings, rng = Math.random, packs) {
  const n = lobbyPlayers.length;
  const counts = settings.deckMode === 'shuffle' ? drawDeck(settings, n, rng, packs) : settings.roles;
  const deck = [];
  for (const k of SPECIALS) for (let i = 0; i < (counts[k] || 0); i++) deck.push(k);
  while (deck.length < n) deck.push('villager');
  const roles = shuffle(deck, rng);
  const big = n >= 12;
  const s = {
    phase: 'night', day: 1, settings: JSON.parse(JSON.stringify(settings)), counts,
    players: lobbyPlayers.map((p, i) => ({ id: p.id, name: p.name, bot: !!p.bot,
      role: roles[i], startRole: roles[i], alive: true, diedDay: null, cause: null })),
    feed: [], log: [], notices: {}, seerResults: {}, lastProtected: null, lastGuarded: null,
    night: null, votes: {}, accused: null, trialVotes: {}, hunter: null, revote: null, revoteUsed: false,
    dayResult: null, winner: null, rng, pendingHunters: [],
    lovers: null, loversTeam: false, marks: [], illusions: big ? 3 : 2, seances: big ? 3 : 2,
    mayor: null, accuser: null, accuserWon: false,
  };
  const acc = s.players.find(p => p.role === 'accuser');
  if (acc) {
    const targets = s.players.filter(p => p.id !== acc.id && ROLES[p.role].team === 'village');
    if (targets.length) {
      s.accuser = { id: acc.id, target: targets[Math.floor(rng() * targets.length)].id };
      notify(s, acc.id, `Your grudge is against ${nameOf(s, s.accuser.target)}. Get the town to vote them out.`);
    } else { acc.role = 'jester'; notify(s, acc.id, 'There was nobody to hold a grudge against, so you are a Jester instead.'); }
  }
  s.log.push('Roles: ' + s.players.map(p => `${p.name}=${ROLES[p.role].name}`).join(', '));
  beginNight(s);
  return s;
}

const P = (s, id) => s.players.find(p => p.id === id);
const alive = s => s.players.filter(p => p.alive);
const aliveIds = s => alive(s).map(p => p.id);
const nameOf = (s, id) => (P(s, id) || {}).name || '?';
const aliveRole = (s, r) => alive(s).find(p => p.role === r);
function say(s, text, kind = 'info') { s.feed.push({ day: s.day, phase: s.phase, text, kind }); }
function notify(s, id, text) { (s.notices[id] ||= []).push({ day: s.day, text }); }
const aliveWolves = s => alive(s).filter(p => p.role === 'werewolf').map(p => p.id);

// ---------- Night ----------
function beginNight(s) {
  s.phase = 'night';
  s.night = { wolf: {}, seer: undefined, doctor: undefined, guard: undefined, cupid: undefined,
              sorcerer: undefined, witch: undefined, sk: undefined, medium: undefined, seance: false };
  s.revote = null; s.revoteUsed = false;
  say(s, `Night ${s.day} falls. Everyone close your eyes…`, 'phase');
}

const NIGHT_ROLES = ['werewolf', 'seer', 'doctor', 'bodyguard', 'cupid', 'sorcerer', 'witch', 'serialkiller', 'medium'];
function nightActors(s) {
  return alive(s).filter(p => {
    switch (p.role) {
      case 'cupid': return s.day === 1 && !s.lovers;
      case 'sorcerer': return s.illusions > 0;
      case 'medium': return s.seances > 0 || s.night.medium !== undefined;
      case 'witch': return aliveIds(s).some(x => x !== p.id && !s.marks.includes(x)) || s.night.witch !== undefined;
      default: return NIGHT_ROLES.includes(p.role);
    }
  }).map(p => p.id);
}
const NIGHT_KEY = { seer: 'seer', doctor: 'doctor', bodyguard: 'guard', cupid: 'cupid', sorcerer: 'sorcerer', witch: 'witch', serialkiller: 'sk', medium: 'medium' };
function hasActed(s, id) {
  const r = P(s, id).role;
  if (r === 'werewolf') return s.night.wolf[id] !== undefined;
  return NIGHT_KEY[r] ? s.night[NIGHT_KEY[r]] !== undefined : true;
}
function wolvesSplit(s) {
  const picks = aliveWolves(s).map(w => s.night.wolf[w]);
  return !picks.some(x => x === undefined) && new Set(picks).size > 1;
}
function wolvesDecided(s) {
  const picks = aliveWolves(s).map(w => s.night.wolf[w]);
  return picks.length > 0 && !picks.some(x => x === undefined) && new Set(picks).size === 1;
}
function nightPending(s) {
  const pend = nightActors(s).filter(id => !hasActed(s, id));
  if (wolvesSplit(s)) for (const w of aliveWolves(s)) if (!pend.includes(w)) pend.push(w);
  return pend;
}

function nightOptions(s, id) {
  const p = P(s, id), ids = aliveIds(s), others = ids.filter(x => x !== id);
  switch (p.role) {
    case 'werewolf': return ids.filter(x => P(s, x).role !== 'werewolf');
    case 'seer': case 'sorcerer': case 'serialkiller': return others;
    case 'doctor': return ids.filter(x => (s.settings.doctorSelf || x !== id) && !(s.settings.doctorNoRepeat && x === s.lastProtected));
    case 'bodyguard': return others.filter(x => x !== s.lastGuarded);
    case 'witch': return others.filter(x => !s.marks.includes(x));
    case 'cupid': return ids;
    default: return [];
  }
}

function wolfTarget(s) {
  const counts = {};
  for (const t of Object.values(s.night.wolf)) if (t) counts[t] = (counts[t] || 0) + 1;
  const max = Math.max(0, ...Object.values(counts));
  if (max === 0) return null;
  const top = Object.keys(counts).filter(k => counts[k] === max);
  return top[Math.floor(s.rng() * top.length)];
}

const teamOf = p => ROLES[p.role].team;

function resolveNight(s) {
  const n = s.night;
  // Cupid
  if (n.cupid && !s.lovers) {
    s.lovers = n.cupid.slice();
    const [a, b] = s.lovers.map(id => P(s, id));
    s.loversTeam = (teamOf(a) === 'wolves') !== (teamOf(b) === 'wolves');
    for (const [x, y] of [[a, b], [b, a]]) notify(s, x.id, `You have fallen in love with ${y.name}. If one of you dies, so does the other.` +
      (s.loversTeam ? ' You are on different sides: you now win only if the two of you are the last ones alive.' : ''));
    s.log.push(`Night ${s.day}: Cupid made ${a.name} and ${b.name} fall in love${s.loversTeam ? ' (lovers team)' : ''}`);
  }
  // Sorcerer illusion, then the Seer's vision
  const illusion = n.sorcerer && n.sorcerer !== 'none' ? n.sorcerer : null;
  if (illusion) { s.illusions--; s.log.push(`Night ${s.day}: Sorcerer cast an illusion on ${nameOf(s, illusion)}`); }
  const seer = aliveRole(s, 'seer');
  if (seer && n.seer) {
    const r = P(s, n.seer).role;
    (s.seerResults[seer.id] ||= []).push({ day: s.day, target: n.seer, wolf: r === 'werewolf' || r === 'lycan' || n.seer === illusion });
    s.log.push(`Night ${s.day}: Seer checked ${nameOf(s, n.seer)}`);
  }
  // Witch's mark
  const witch = aliveRole(s, 'witch');
  if (witch && n.witch && n.witch !== 'none' && !s.marks.includes(n.witch)) {
    s.marks.push(n.witch);
    notify(s, n.witch, 'You feel a chill. The Witch has marked you.');
    s.log.push(`Night ${s.day}: Witch marked ${nameOf(s, n.witch)}`);
  }
  if (n.medium === 'seance') s.log.push(`Night ${s.day}: Medium held a séance`);
  s.lastProtected = n.doctor || null;
  s.lastGuarded = n.guard || null;
  if (n.doctor) s.log.push(`Night ${s.day}: Doctor protected ${nameOf(s, n.doctor)}`);
  if (n.guard) s.log.push(`Night ${s.day}: Bodyguard guarded ${nameOf(s, n.guard)}`);

  s.phase = 'morning';
  say(s, `Day ${s.day} begins.`, 'phase');
  const before = alive(s).length;
  let saved = false;
  const guard = aliveRole(s, 'bodyguard');
  // Wolves attack
  const wt = wolfTarget(s);
  s.log.push(`Night ${s.day}: Wolves attacked ${wt ? nameOf(s, wt) : 'nobody'}`);
  if (wt) {
    const tp = P(s, wt);
    if (tp.role === 'witch' || tp.role === 'serialkiller') {
      for (const w of aliveWolves(s)) notify(s, w, `Your target, ${tp.name}, was the ${ROLES[tp.role].name}. Wolves can’t kill them.`);
      saved = true;
    } else if (wt === n.doctor) saved = true;
    else if (guard && guard.alive && n.guard === wt) {
      const attackers = aliveWolves(s).filter(w => n.wolf[w] === wt);
      const victim = (attackers.length ? attackers : aliveWolves(s))[Math.floor(s.rng() * Math.max(1, attackers.length || aliveWolves(s).length))];
      kill(s, guard.id, 'guard');
      if (victim) kill(s, victim, 'guardkill');
    } else kill(s, wt, 'wolves');
  }
  // Serial Killer attacks
  const sk = aliveRole(s, 'serialkiller');
  const kt = sk && n.sk && n.sk !== 'none' ? n.sk : null;
  if (kt) s.log.push(`Night ${s.day}: Serial Killer attacked ${nameOf(s, kt)}`);
  if (kt && P(s, kt).alive) {
    const g = aliveRole(s, 'bodyguard');
    if (kt === n.doctor) saved = true;
    else if (g && n.guard === kt) { kill(s, g.id, 'guard'); kill(s, sk.id, 'guardkill'); }
    else kill(s, kt, 'serialkiller');
  }
  if (saved && alive(s).length === before) say(s, 'There was an attack in the night, but nobody died.', 'good');
  else if (alive(s).length === before) say(s, 'A quiet night. Nobody died.', 'good');
  afterDeaths(s, 'morning');
}

// ---------- Deaths ----------
const HOW = { wolves: 'was killed in the night', vote: 'was voted out by the town', hunter: 'was shot by the Hunter',
  guard: 'died in the night protecting someone', guardkill: 'was struck down by the Bodyguard',
  serialkiller: 'was found murdered', heartbreak: 'died of a broken heart', left: 'left the game' };
function kill(s, id, cause) {
  const p = P(s, id); if (!p || !p.alive) return;
  p.alive = false; p.diedDay = s.day; p.cause = cause;
  const reveal = s.settings.revealOnDeath ? ` They were a ${ROLES[p.role].name}.` : '';
  say(s, `${p.name} ${HOW[cause]}.${reveal}`, 'death');
  s.log.push(`Day ${s.day}: ${p.name} (${ROLES[p.role].name}) ${HOW[cause]}`);
  if (p.role === 'hunter' && cause !== 'left') s.pendingHunters.push(id);
  // the Accuser's target died some other way: the grudge sours
  if (s.accuser && !s.accuserWon && s.accuser.target === id && cause !== 'vote') {
    const a = P(s, s.accuser.id);
    if (a.alive && a.role === 'accuser') { a.role = 'jester'; notify(s, a.id, `${p.name} died before the town could vote them out. Your grudge has soured: you are now a Jester.`); s.log.push(`${a.name} (Accuser) became a Jester`); }
  }
  if (s.lovers && s.lovers.includes(id) && cause !== 'left') {
    const other = s.lovers.find(x => x !== id);
    if (P(s, other).alive) kill(s, other, 'heartbreak');
  }
}

function afterDeaths(s, next) {
  if (checkWin(s)) return;
  if (s.pendingHunters.length) {
    s.hunter = { id: s.pendingHunters.shift(), next };
    s.phase = 'hunter';
    say(s, `${nameOf(s, s.hunter.id)} was the Hunter and gets a final shot…`, 'phase');
    return;
  }
  s.phase = next;
  if (next === 'night') { s.day++; beginNight(s); }
}

function checkWin(s) {
  // the Cultist takes over when the last wolf falls
  if (!aliveWolves(s).length) {
    const c = aliveRole(s, 'cultist');
    if (c) { c.role = 'werewolf'; notify(s, c.id, 'The last wolf has fallen. The curse passes to you: you are now a Werewolf.'); s.log.push(`${c.name} (Cultist) became a Werewolf`); }
  }
  const a = alive(s), ids = a.map(p => p.id);
  const witch = aliveRole(s, 'witch'), sk = aliveRole(s, 'serialkiller');
  // cross-team lovers (and their Cupid) play for themselves, not their old team
  const winners = team => s.players.filter(p => ROLES[p.role].team === team &&
    !(s.loversTeam && (s.lovers.includes(p.id) || p.role === 'cupid'))).map(p => p.id);
  let w = null;
  if (witch && ids.every(x => x === witch.id || s.marks.includes(x)))
    w = { team: 'witch', text: `${witch.name} was the Witch, and every living player now bears their mark. The Witch wins!`, winners: [witch.id] };
  else if (s.loversTeam && ids.length && ids.every(x => s.lovers.includes(x) || P(s, x).role === 'cupid') && s.lovers.every(x => P(s, x).alive))
    w = { team: 'lovers', text: 'Only the lovers remain. Love conquers all: the lovers win!', winners: [...s.lovers, ...s.players.filter(p => p.role === 'cupid').map(p => p.id)] };
  else if (sk && ids.length <= 2)
    w = { team: 'serialkiller', text: `${sk.name} was the Serial Killer, and nobody is left to stop them. The Serial Killer wins!`, winners: [sk.id] };
  else if (!sk) {
    const wolves = aliveWolves(s).length, others = a.length - wolves;
    if (wolves === 0) w = { team: 'village', text: 'The Village wins! Every Werewolf has been found.', winners: winners('village') };
    else if (wolves >= others) w = { team: 'wolves', text: 'The Werewolves win! They now outnumber the village.', winners: winners('wolves') };
  }
  if (w) {
    if (s.accuserWon && !w.winners.includes(s.accuser.id)) w.winners.push(s.accuser.id);
    endGame(s, w);
  }
  return !!w;
}
function endGame(s, w) {
  s.winner = w; s.phase = 'over'; s.pendingHunters = []; s.hunter = null;
  say(s, w.text, 'win');
}

// ---------- Day ----------
const voteWeight = (s, id) => s.mayor === id ? 2 : 1;
function startVote(s) {
  s.phase = 'accuse'; s.votes = {}; s.accused = null; s.trialVotes = {}; s.dayResult = null;
  say(s, s.settings.trial ? 'Accusations are open: vote for who should go on trial.'
                          : 'Voting is open: vote for who should be eliminated.', 'phase');
}
function tally(votes) {
  const t = {};
  for (const [voter, target] of Object.entries(votes)) (t[target] ||= []).push(voter);
  return t;
}
function voteOptions(s, id) {
  return (s.revote || aliveIds(s)).filter(x => x !== id && P(s, x).alive);
}
function closeVote(s) {
  const t = tally(s.votes);
  const entries = Object.entries(t).map(([k, v]) => [k, v.reduce((a, x) => a + voteWeight(s, x), 0)]).sort((a, b) => b[1] - a[1]);
  const summary = entries.length ? entries.map(([k, c]) => `${k === 'skip' ? 'No one' : nameOf(s, k)}: ${c}`).join(', ') : 'no votes';
  s.log.push(`Day ${s.day} vote: ${summary}`);
  const top = entries[0];
  const tiedIds = top ? entries.filter(e => e[1] === top[1]).map(e => e[0]) : [];
  if (top && tiedIds.length > 1 && !tiedIds.includes('skip') && !s.revoteUsed) {
    s.revoteUsed = true; s.revote = tiedIds; s.votes = {};
    say(s, `Votes: ${summary}. It’s a tie between ${tiedIds.map(x => nameOf(s, x)).join(' and ')}. Vote again between them.`, 'phase');
    return;
  }
  s.revote = null;
  if (!top || top[0] === 'skip' || tiedIds.length > 1) {
    say(s, `Votes: ${summary}. ${!top || top[0] === 'skip' ? 'The town chose no one.' : 'Still tied, so no one.'}`, 'info');
    s.phase = 'dusk'; s.dayResult = 'none';
    return;
  }
  if (s.settings.trial) {
    s.accused = top[0]; s.trialVotes = {}; s.phase = 'trial';
    say(s, `Votes: ${summary}. ${nameOf(s, top[0])} is put on trial! Let them make their defence, then vote Guilty or Innocent.`, 'phase');
  } else { say(s, `Votes: ${summary}.`, 'info'); eliminateByVote(s, top[0]); }
}
function trialVoters(s) { return aliveIds(s).filter(id => id !== s.accused); }
function closeTrial(s) {
  let g = 0, i = 0; const gn = [], inn = [];
  for (const [voter, v] of Object.entries(s.trialVotes)) {
    const wgt = voteWeight(s, voter);
    if (v === 'guilty') { g += wgt; gn.push(nameOf(s, voter) + (wgt > 1 ? ' ×2' : '')); } else { i += wgt; inn.push(nameOf(s, voter) + (wgt > 1 ? ' ×2' : '')); }
  }
  say(s, `Verdict: ${g} guilty${gn.length ? ' (' + gn.join(', ') + ')' : ''}, ${i} innocent${inn.length ? ' (' + inn.join(', ') + ')' : ''}.`, 'info');
  s.log.push(`Day ${s.day} trial of ${nameOf(s, s.accused)}: ${g} guilty / ${i} innocent`);
  if (g > i) eliminateByVote(s, s.accused);
  else { say(s, `${nameOf(s, s.accused)} is found innocent and walks free.`, 'good'); s.phase = 'dusk'; s.dayResult = 'spared'; }
}
function eliminateByVote(s, id) {
  const p = P(s, id);
  if (s.accuser && !s.accuserWon && s.accuser.target === id && P(s, s.accuser.id).role === 'accuser') {
    s.accuserWon = true; notify(s, s.accuser.id, `The town voted out ${p.name}. Your grudge is settled: you’ve won! Keep playing however you like.`);
    s.log.push(`${nameOf(s, s.accuser.id)} (Accuser) won by getting ${p.name} voted out`);
  }
  kill(s, id, 'vote');
  if (p.role === 'jester') {
    const w = { team: 'jester', text: `${p.name} was the Jester, and getting voted out was exactly the plan. The Jester wins!`, winners: [p.id] };
    if (s.accuserWon && s.accuser.id !== p.id) w.winners.push(s.accuser.id);
    endGame(s, w); return;
  }
  s.dayResult = 'eliminated';
  afterDeaths(s, 'dusk');
}

// ---------- Actions ----------
function act(s, id, a) {
  const p = P(s, id);
  if (!p) return 'Unknown player.';
  switch (a.type) {
    case 'night': {
      if (s.phase !== 'night') return 'It is not night.';
      if (!p.alive) return 'You are dead.';
      if (!nightActors(s).includes(id)) return 'You have no night action.';
      const n = s.night, t = a.target, opts = nightOptions(s, id), key = NIGHT_KEY[p.role];
      if (p.role === 'werewolf') {
        if (wolvesDecided(s)) return 'Your pack has already chosen.';
        if (t === 'none') { n.wolf[id] = null; break; }
        if (!opts.includes(t)) return 'Invalid target.';
        n.wolf[id] = t; break;
      }
      if (n[key] !== undefined) return 'Already chosen.';
      if (p.role === 'cupid') {
        const pair = Array.isArray(a.targets) ? a.targets : [];
        if (pair.length !== 2 || pair[0] === pair[1] || !pair.every(x => opts.includes(x))) return 'Pick two different players.';
        n.cupid = pair.slice(); break;
      }
      if (p.role === 'medium') { n.medium = a.target === 'seance' && s.seances > 0 ? 'seance' : 'none'; if (n.medium === 'seance') { s.seances--; n.seance = true; } break; }
      const optional = ['sorcerer', 'witch', 'serialkiller'].includes(p.role);
      if (optional && t === 'none') { n[key] = 'none'; break; }
      if (!opts.includes(t)) return 'Invalid target.';
      n[key] = t; break;
    }
    case 'vote': {
      if (s.phase !== 'accuse') return 'Voting is not open.';
      if (!p.alive) return 'You are dead.';
      if (a.target !== 'skip' && !voteOptions(s, id).includes(a.target)) return 'Invalid vote.';
      s.votes[id] = a.target; break;
    }
    case 'trial': {
      if (s.phase !== 'trial') return 'No trial is happening.';
      if (!trialVoters(s).includes(id)) return 'You cannot vote in this trial.';
      if (!['guilty', 'innocent'].includes(a.value)) return 'Invalid verdict.';
      s.trialVotes[id] = a.value; break;
    }
    case 'mayor': {
      if (p.role !== 'mayor' || !p.alive) return 'Only the living Mayor can do that.';
      if (s.mayor) return 'You have already revealed yourself.';
      if (!['morning', 'accuse', 'trial', 'dusk'].includes(s.phase)) return 'You can only reveal yourself during the day.';
      s.mayor = id; say(s, `${p.name} reveals themselves as the Mayor! Their vote now counts double.`, 'phase');
      s.log.push(`Day ${s.day}: ${p.name} revealed as Mayor`);
      return null;
    }
    case 'shoot': {
      if (s.phase !== 'hunter' || !s.hunter || s.hunter.id !== id) return 'Not your shot.';
      const next = s.hunter.next; s.hunter = null;
      if (a.target && a.target !== 'none') {
        if (!aliveIds(s).includes(a.target)) return 'Invalid target.';
        kill(s, a.target, 'hunter');
      } else say(s, `${p.name} lowered the bow and shot no one.`, 'info');
      afterDeaths(s, next);
      return null;
    }
    default: return 'Unknown action.';
  }
  autoAdvance(s);
  return null;
}

function autoAdvance(s) {
  if (s.phase === 'night' && nightPending(s).length === 0) resolveNight(s);
  else if (s.phase === 'accuse' && aliveIds(s).every(id => s.votes[id] !== undefined)) closeVote(s);
  else if (s.phase === 'trial' && trialVoters(s).every(id => s.trialVotes[id] !== undefined)) closeTrial(s);
}

function forfeit(s, id) {
  const p = P(s, id); if (!p || !p.alive || s.phase === 'over') return;
  kill(s, id, 'left');
  delete s.votes[id]; delete s.trialVotes[id];
  s.pendingHunters = s.pendingHunters.filter(x => x !== id);
  if (s.night) {
    delete s.night.wolf[id];
    for (const k of Object.keys(s.night.wolf)) if (s.night.wolf[k] === id) delete s.night.wolf[k];
  }
  for (const k of Object.keys(s.votes)) if (s.votes[k] === id) delete s.votes[k];
  if (s.revote) s.revote = s.revote.filter(x => x !== id);
  if (checkWin(s)) return;
  if (s.phase === 'hunter' && s.hunter && s.hunter.id === id) { const next = s.hunter.next; s.hunter = null; afterDeaths(s, next); return; }
  if (s.phase === 'trial' && s.accused === id) { say(s, 'With the accused gone, the trial is over.', 'info'); s.phase = 'dusk'; s.dayResult = 'none'; return; }
  autoAdvance(s);
}

function hostCommand(s, cmd) {
  switch (cmd) {
    case 'startVote': if (['morning', 'dusk'].includes(s.phase)) startVote(s); else return 'Not now.'; break;
    case 'toNight': if (['morning', 'dusk'].includes(s.phase)) { s.day++; beginNight(s); } else return 'Not now.'; break;
    case 'forceClose':
      if (s.phase === 'accuse') closeVote(s);
      else if (s.phase === 'trial') closeTrial(s);
      else if (s.phase === 'night') resolveNight(s);
      else if (s.phase === 'hunter') return act(s, s.hunter.id, { type: 'shoot', target: 'none' });
      else return 'Nothing to close.';
      break;
    default: return 'Unknown command.';
  }
  return null;
}

function pendingIds(s) {
  if (s.phase === 'night') return nightPending(s);
  if (s.phase === 'accuse') return aliveIds(s).filter(id => s.votes[id] === undefined);
  if (s.phase === 'trial') return trialVoters(s).filter(id => s.trialVotes[id] === undefined);
  if (s.phase === 'hunter') return s.hunter ? [s.hunter.id] : [];
  return [];
}

// ---------- Per-player view: the ONLY thing sent to a player ----------
function viewFor(s, id) {
  const me = P(s, id);
  const over = s.phase === 'over';
  const roleVisible = p => over || p.id === id || (p.id === s.mayor) ||
    (!p.alive && s.settings.revealOnDeath) ||
    (me && me.role === 'werewolf' && p.role === 'werewolf');
  const shuffleMode = s.settings.deckMode === 'shuffle';
  const v = {
    phase: s.phase, day: s.day, winner: s.winner,
    me: me ? { id: me.id, name: me.name, role: me.role, alive: me.alive } : null,
    players: s.players.map(p => ({ id: p.id, name: p.name, alive: p.alive, bot: p.bot,
      role: roleVisible(p) ? p.role : null, mayor: p.id === s.mayor })),
    // in shuffle mode players only learn what *might* be in the game
    roleCounts: shuffleMode && !over ? null : s.counts,
    possibleRoles: shuffleMode ? NON_WOLF_SPECIALS.filter(k => s.settings.allowed[k]) : null,
    wolfCount: s.counts.werewolf,
    settings: { trial: s.settings.trial, revealOnDeath: s.settings.revealOnDeath, timers: !!s.settings.timers, deckMode: s.settings.deckMode },
    feed: s.feed.slice(-60), pendingCount: pendingIds(s).length, dayResult: s.dayResult,
    prompt: null, mine: null, seerResults: (me && s.seerResults[me.id]) || [],
    notices: (me && s.notices[me.id]) || [], revote: s.revote,
  };
  if (s.phase !== 'night' && s.phase !== 'over') v.pendingNames = pendingIds(s).map(x => nameOf(s, x));
  if (!me) return v;
  if (s.lovers && s.lovers.includes(me.id)) v.lover = s.lovers.find(x => x !== me.id);
  if (me.role === 'cupid' && s.lovers) v.cupidPair = s.lovers.slice();
  if (me.role === 'witch') v.marks = s.marks.slice();
  if (me.role === 'sorcerer') v.illusions = s.illusions;
  if (me.role === 'medium') { v.seances = s.seances; v.seanceOpen = !!(s.night && s.night.seance && s.phase === 'night'); }
  if (me.role === 'mayor' && me.alive && !s.mayor && ['morning', 'accuse', 'trial', 'dusk'].includes(s.phase)) v.canReveal = true;
  if (s.accuser && s.accuser.id === me.id) { v.grudge = s.accuser.target; v.accuserWon = s.accuserWon; }
  if (over && s.accuserWon) v.accuserWinner = s.accuser.id;

  if (s.phase === 'night' && me.alive && nightActors(s).includes(id)) {
    const n = s.night;
    v.prompt = { kind: me.role, options: nightOptions(s, id) };
    if (me.role === 'werewolf') {
      v.prompt.pack = alive(s).filter(p => p.role === 'werewolf').map(p => ({ id: p.id, name: p.name, choice: n.wolf[p.id] }));
      v.prompt.split = wolvesSplit(s); v.prompt.locked = wolvesDecided(s);
      v.mine = n.wolf[id];
    } else v.mine = n[NIGHT_KEY[me.role]];
    if (me.role === 'sorcerer') v.prompt.uses = s.illusions;
    if (me.role === 'medium') v.prompt.uses = s.seances;
  } else if (s.phase === 'accuse') {
    v.tally = tally(s.votes);
    v.weights = Object.fromEntries(Object.keys(s.votes).map(x => [x, voteWeight(s, x)]));
    if (me.alive) { v.prompt = { kind: 'vote', options: voteOptions(s, id) }; v.mine = s.votes[id]; }
  } else if (s.phase === 'trial') {
    v.accused = s.accused;
    if (trialVoters(s).includes(id)) { v.prompt = { kind: 'trial' }; v.mine = s.trialVotes[id]; }
  } else if (s.phase === 'hunter') {
    v.hunterId = s.hunter.id;
    if (s.hunter.id === id) v.prompt = { kind: 'hunter', options: aliveIds(s) };
  }
  if (over) v.log = s.log;
  return v;
}

// Who may read/write which chat channel right now (used by the host's chat relay)
function chatRights(s, id) {
  if (!s || s.phase === 'over') return { read: ['all', 'wolves', 'dead', 'whispers'], write: ['all'] };
  const p = P(s, id);
  if (!p) return { read: ['all'], write: [] };
  const read = ['all'], write = [];
  const night = s.phase === 'night';
  if (p.role === 'werewolf') read.push('wolves');
  if (!p.alive) { read.push('dead'); write.push('dead'); }
  else {
    if (!night) write.push('all');
    else if (p.role === 'werewolf') write.push('wolves');
    if (p.role === 'insomniac') read.push('whispers');
    if (p.role === 'medium' && night && s.night.seance) { read.push('dead'); write.push('dead'); }
  }
  return { read, write };
}

// ---------- Bots (for testing alone) ----------
function botMoves(s) {
  const moves = [];
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  for (const id of pendingIds(s)) {
    const p = P(s, id); if (!p.bot) continue;
    if (s.phase === 'night') {
      const opts = nightOptions(s, id);
      if (p.role === 'werewolf') {
        const human = alive(s).find(w => w.role === 'werewolf' && !w.bot && s.night.wolf[w.id] !== undefined);
        const lead = human ? s.night.wolf[human.id] : Object.values(s.night.wolf).find(Boolean);
        moves.push([id, { type: 'night', target: lead && opts.includes(lead) ? lead : (pick(opts) || 'none') }]);
      } else if (p.role === 'cupid') {
        const a = pick(opts), b = pick(opts.filter(x => x !== a));
        if (b) moves.push([id, { type: 'night', targets: [a, b] }]);
      } else if (p.role === 'medium') moves.push([id, { type: 'night', target: Math.random() < 0.4 ? 'seance' : 'none' }]);
      else if (p.role === 'sorcerer') moves.push([id, { type: 'night', target: Math.random() < 0.4 && opts.length ? pick(opts) : 'none' }]);
      else if (['witch', 'serialkiller'].includes(p.role)) moves.push([id, { type: 'night', target: opts.length ? pick(opts) : 'none' }]);
      else if (opts.length) moves.push([id, { type: 'night', target: pick(opts) }]);
    } else if (s.phase === 'accuse') {
      const opts = voteOptions(s, id);
      const lead = Object.values(s.votes).find(v => v !== 'skip' && opts.includes(v));
      moves.push([id, { type: 'vote', target: opts.length ? (lead && Math.random() < 0.7 ? lead : pick(opts)) : 'skip' }]);
    } else if (s.phase === 'trial') moves.push([id, { type: 'trial', value: Math.random() < 0.6 ? 'guilty' : 'innocent' }]);
    else if (s.phase === 'hunter') moves.push([id, { type: 'shoot', target: pick(aliveIds(s)) }]);
  }
  // a bot Mayor reveals on their first day
  if (['morning', 'accuse'].includes(s.phase)) { const m = aliveRole(s, 'mayor'); if (m && m.bot && !s.mayor) moves.push([m.id, { type: 'mayor' }]); }
  return moves;
}

const Engine = { ROLES, SPECIALS, BASE_SPECIALS, NON_WOLF_SPECIALS, PACKS, maxOf, killerCap, outcastCap, suggestRoles, suggestWolves, suggestSpecials,
  defaultSettings, validateSetup, drawDeck, balanceOf, createGame, act, hostCommand, viewFor, chatRights, botMoves, pendingIds, forfeit };
if (typeof module !== 'undefined') module.exports = Engine;
// ===== end engine =====
