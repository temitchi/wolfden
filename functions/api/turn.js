// Cloudflare Pages Function: GET /api/turn
// Hands the game short-lived TURN login details so players on strict networks can still connect.
// Needs two settings in Cloudflare (Settings > Variables and Secrets):
//   TURN_KEY_ID         the TURN app's ID
//   TURN_KEY_API_TOKEN  the TURN app's API token (shown once when you create it)
// If anything is wrong it answers { iceServers: null, problem: "..." } and the game
// carries on with direct connections only.

const TTL = 6 * 60 * 60; // credentials last 6 hours: longer than any game night

const reply = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

export async function onRequestGet({ request, env }) {
  // Don't hand these out to scripts on other websites. Opening the address yourself is fine,
  // even by clicking a link to it from somewhere else.
  const site = request.headers.get('Sec-Fetch-Site'), mode = request.headers.get('Sec-Fetch-Mode');
  if ((site === 'cross-site' || site === 'same-site') && mode !== 'navigate') {
    return reply({ iceServers: null, problem: 'only the game itself can ask for these' }, 403);
  }

  // trim() removes stray spaces or line breaks picked up when pasting
  const id = (env.TURN_KEY_ID || '').trim();
  const token = (env.TURN_KEY_API_TOKEN || '').trim();
  if (!id || !token) {
    return reply({ iceServers: null, problem: 'settings missing', sees: Object.keys(env).filter(k => k !== 'ASSETS') });
  }

  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: TTL }),
    });
    if (!r.ok) {
      const hint = r.status === 401 || r.status === 403 ? 'API token not accepted'
        : r.status === 404 ? 'App ID not found' : 'Cloudflare TURN error';
      return reply({ iceServers: null, problem: `${hint} (${r.status})` }, 502);
    }
    const data = await r.json();
    // browsers refuse port 53, so drop any address that uses it
    const iceServers = (data.iceServers || []).map(s => ({
      ...s, urls: [].concat(s.urls).filter(u => !/:53(\?|$)/.test(u)),
    })).filter(s => s.urls.length);
    return reply({ iceServers, ttl: TTL });
  } catch (e) {
    return reply({ iceServers: null, problem: 'could not reach Cloudflare TURN: ' + (e && e.message || e) }, 502);
  }
}
