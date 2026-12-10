// Cloudflare Pages Function: GET /api/turn
// Hands the game short-lived TURN login details so players on strict networks can still connect.
// Needs two secrets set in Cloudflare (Settings > Variables and Secrets):
//   TURN_KEY_ID         the TURN key's ID
//   TURN_KEY_API_TOKEN  the TURN key's secret (shown once when you create the key)
// Without them it answers { iceServers: null } and the game carries on with direct connections only.

const TTL = 6 * 60 * 60; // credentials last 6 hours: longer than any game night

const reply = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

export async function onRequestGet({ request, env }) {
  // Don't hand these out to scripts on other websites (opening the address yourself is fine).
  const site = request.headers.get('Sec-Fetch-Site');
  if (site === 'cross-site' || site === 'same-site') return reply({ iceServers: null }, 403);

  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return reply({ iceServers: null, sees: Object.keys(env).filter(k => k !== 'ASSETS') });

  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: TTL }),
    });
    if (!r.ok) return reply({ iceServers: null }, 502);
    const data = await r.json();
    // browsers refuse port 53, so drop any address that uses it
    const iceServers = (data.iceServers || []).map(s => ({
      ...s, urls: [].concat(s.urls).filter(u => !/:53(\?|$)/.test(u)),
    })).filter(s => s.urls.length);
    return reply({ iceServers, ttl: TTL });
  } catch {
    return reply({ iceServers: null }, 502);
  }
}
