// ===== Wolfden sound effects: all synthesised with the Web Audio API (no audio files) =====
// Each sound is a function (ctx, out, t) so it can play live or be rendered offline for testing.
const SFX = (() => {
  // ---- building blocks ----
  function noiseBuffer(ctx, secs = 1) {
    const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * secs), ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  // a small, dark room: decaying noise as an impulse response (built once per setting)
  const irCache = new WeakMap();
  function reverb(ctx, secs = 2.4, decay = 3.2) {
    let m = irCache.get(ctx); if (!m) irCache.set(ctx, m = {});
    const key = secs + ':' + decay;
    if (!m[key]) {
      const len = Math.ceil(ctx.sampleRate * secs), b = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
      m[key] = b;
    }
    const conv = ctx.createConvolver(); conv.buffer = m[key]; return conv;
  }
  function env(g, t, a, peak, hold, rel) {      // attack / hold / exponential release
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  }
  function tone(ctx, out, { t, f, type = 'sine', a = 0.005, peak = 0.3, hold = 0, rel = 0.3, f2 = null, glide = 0 }) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + (glide || a + hold + rel));
    env(g, t, a, peak, hold, rel);
    o.connect(g).connect(out); o.start(t); o.stop(t + a + hold + rel + 0.05);
    return o;
  }
  // bell: a few inharmonic partials with long decays
  function bell(ctx, out, t, f, peak = 0.25, rel = 2.2) {
    [[1, 1], [2.76, 0.45], [5.4, 0.22], [8.93, 0.1]].forEach(([m, v], i) =>
      tone(ctx, out, { t, f: f * m, peak: peak * v, a: 0.004, rel: rel / (1 + i * 0.7) }));
  }
  function noiseHit(ctx, out, { t, f = 1000, q = 1, peak = 0.4, rel = 0.08, type = 'bandpass', f2 = null }) {
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuffer(ctx, rel + 0.1); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + rel);
    env(g, t, 0.003, peak, 0, rel);
    s.connect(fl).connect(g).connect(out); s.start(t); s.stop(t + rel + 0.1);
  }
  const wet = (ctx, out, amount = 0.35, secs, decay) => {   // returns a send that adds reverb
    const send = ctx.createGain(), dry = ctx.createGain(), r = reverb(ctx, secs, decay), rg = ctx.createGain();
    dry.gain.value = 1; rg.gain.value = amount;
    send.connect(dry).connect(out); send.connect(r).connect(rg).connect(out);
    return send;
  };

  // ---- the sounds ----
  const sounds = {
    // nightfall: a distant wolf howl
    night(ctx, out, t) {
      const bus = wet(ctx, out, 0.7, 3.2, 2.5);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 0.7; lp.connect(bus);
      for (const [det, vol] of [[0, 0.16], [7, 0.08]]) {
        const o = ctx.createOscillator(), g = ctx.createGain(), vib = ctx.createOscillator(), vg = ctx.createGain();
        o.type = 'sawtooth'; o.detune.value = det;
        o.frequency.setValueAtTime(330, t);
        o.frequency.exponentialRampToValueAtTime(560, t + 0.55);
        o.frequency.setValueAtTime(560, t + 1.3);
        o.frequency.exponentialRampToValueAtTime(400, t + 2.3);
        vib.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(9, t + 0.8);
        vib.connect(vg).connect(o.frequency);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.35);
        g.gain.setValueAtTime(vol, t + 1.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
        o.connect(g).connect(lp); o.start(t); vib.start(t); o.stop(t + 2.5); vib.stop(t + 2.5);
      }
      noiseHit(ctx, bus, { t, f: 500, q: 0.6, peak: 0.03, rel: 2.2, type: 'lowpass' });   // breath of wind
    },
    // dawn: three rising bells
    dawn(ctx, out, t) {
      const bus = wet(ctx, out, 0.45);
      [523.25, 659.25, 783.99].forEach((f, i) => bell(ctx, bus, t + i * 0.22, f, 0.16, 1.8));
    },
    // a death is announced: one low tolling bell
    death(ctx, out, t) {
      const bus = wet(ctx, out, 0.6, 3, 2.2);
      bell(ctx, bus, t, 98, 0.4, 3.5);
      tone(ctx, bus, { t, f: 49, peak: 0.18, rel: 2.5 });
    },
    // accusations open: a low murmur-drum and a rising horn note
    accuse(ctx, out, t) {
      const bus = wet(ctx, out, 0.3);
      tone(ctx, bus, { t, f: 70, f2: 45, peak: 0.45, rel: 0.4 });
      tone(ctx, bus, { t: t + 0.12, f: 196, type: 'triangle', a: 0.08, peak: 0.12, hold: 0.25, rel: 0.5 });
      tone(ctx, bus, { t: t + 0.12, f: 293.7, type: 'triangle', a: 0.08, peak: 0.08, hold: 0.25, rel: 0.5 });
    },
    // trial: two gavel knocks
    trial(ctx, out, t) {
      const bus = wet(ctx, out, 0.25);
      for (const dt of [0, 0.32]) {
        noiseHit(ctx, bus, { t: t + dt, f: 900, q: 2, peak: 0.6, rel: 0.07 });
        tone(ctx, bus, { t: t + dt, f: 140, f2: 70, peak: 0.5, rel: 0.12 });
      }
    },
    // the Hunter takes aim: bow creak and release
    hunter(ctx, out, t) {
      noiseHit(ctx, out, { t, f: 300, f2: 1200, q: 8, peak: 0.12, rel: 0.6 });
      noiseHit(ctx, out, { t: t + 0.65, f: 2500, f2: 400, q: 1, peak: 0.35, rel: 0.25 });
    },
    // it's your turn to act
    turn(ctx, out, t) {
      const bus = wet(ctx, out, 0.3);
      tone(ctx, bus, { t, f: 880, peak: 0.16, rel: 0.35 });
      tone(ctx, bus, { t: t + 0.11, f: 1318.5, peak: 0.14, rel: 0.5 });
    },
    // you picked something
    tap(ctx, out, t) { tone(ctx, out, { t, f: 1400, f2: 900, peak: 0.12, rel: 0.06 }); },
    // a chat message arrives
    chat(ctx, out, t) { tone(ctx, out, { t, f: 620, f2: 940, peak: 0.12, rel: 0.12, glide: 0.06 }); },
    // flipping your role card
    flip(ctx, out, t) { noiseHit(ctx, out, { t, f: 500, f2: 3500, q: 1.2, peak: 0.7, rel: 0.22 }); tone(ctx, out, { t: t + 0.18, f: 220, f2: 160, peak: 0.12, rel: 0.08 }); },
    // the last seconds of a timer
    tick(ctx, out, t) { tone(ctx, out, { t, f: 1050, peak: 0.12, rel: 0.05 }); noiseHit(ctx, out, { t, f: 3000, q: 3, peak: 0.08, rel: 0.02 }); },
    // you won
    win(ctx, out, t) {
      const bus = wet(ctx, out, 0.45);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(ctx, bus, t + i * 0.13, f, 0.14, 1.6));
      tone(ctx, bus, { t: t + 0.52, f: 261.6, type: 'triangle', a: 0.05, peak: 0.12, hold: 0.4, rel: 1 });
    },
    // you lost
    lose(ctx, out, t) {
      const bus = wet(ctx, out, 0.5);
      [392, 311.1, 261.6].forEach((f, i) => tone(ctx, bus, { t: t + i * 0.28, f, type: 'triangle', a: 0.03, peak: 0.13, hold: 0.15, rel: 0.9 }));
      tone(ctx, bus, { t: t + 0.56, f: 130.8, peak: 0.12, rel: 1.6 });
    },
  };

  // ---- live playback ----
  let ctx = null, master = null;
  const KEY = 'wolfden-sound';
  let enabled = (() => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } })();
  function ensure() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.8;
      const comp = ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // browsers only allow sound after the user has touched the page
  const unlock = () => { ensure(); };
  ['pointerdown', 'keydown'].forEach(e => window.addEventListener(e, unlock, { once: false, passive: true }));
  const last = {};
  function play(name) {
    const c = ensure(); if (!c || c.state !== 'running' || !sounds[name]) return;
    const now = c.currentTime;
    if (last[name] && now - last[name] < 0.08) return;   // don't stack identical sounds
    last[name] = now;
    try { sounds[name](c, master, now + 0.02); } catch {}
  }
  function setEnabled(on) {
    enabled = on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {}
    if (!on && ctx) ctx.suspend(); else ensure();
  }
  return { play, setEnabled, isEnabled: () => enabled, sounds };
})();
