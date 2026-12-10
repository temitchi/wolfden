# Wolfden

Werewolf for friends who aren't in the same room. No game master: the app deals roles,
runs the night, counts votes and announces what happened. Everyone plays on their own
phone or computer, usually while talking on Discord.

- **Play:** open `index.html` over https (e.g. on GitHub Pages). One person hosts and
  shares the 4-letter code.
- **No server needed:** devices connect peer-to-peer through the free PeerJS matchmaking
  service. The host's browser runs the game.

## Roles

- **Free:** Werewolf, Cultist, Seer, Doctor, Hunter, Villager, Jester
- **Night Terrors:** Bodyguard, Cupid, Lycan, Sorcerer, Witch (rare)
- **Whispers:** Mayor, Insomniac, Medium, Accuser, Serial Killer (rare)

Teams are Village, Wolves and Outcasts (players with goals of their own). Rooms deal in
**Shuffle** mode by default: the host sets the number of wolves and special roles and which
roles may appear, and the game draws them at random (rare roles less often). **Custom** mode
deals an exact list. Both modes enforce the caps: village killers (Hunter, Bodyguard) 1/2/3
for under 12/12–15/16+ players, Outcasts 1 (2 from 12 players), one hidden wolf helper
(Cultist or Sorcerer), and one of each power role. Role details, weights and balance scores
live in `src/engine.js` (`ROLES`).

## Project layout

```
index.html              ← the built game (this is what you publish)
social.png              ← preview image shown when the link is shared
apple-touch-icon.png    ← icon when added to a phone's home screen
build.py                ← rebuilds index.html from src/
src/
  site-config.js        ← web address and feedback form link
  store-config.js       ← YOUR SHOP SETTINGS (off for now: shopEnabled: false)
  sfx.js                ← sound effects (generated in code, no audio files)
  engine.js             ← game rules (roles, nights, votes, win conditions)
  app.js                ← networking, chat, shop, screens
  art.js                ← all illustrations (original SVG)
  style.css             ← look and feel
  vendor/               ← PeerJS and fonts (with their licences)
tools/
  wolfden_codes.py      ← makes unlock codes you can sell or give away
  private_key.pem       ← your signing key: SECRET, never commit (already in .gitignore)
```

Site settings (your web address for link previews, and the feedback form link) are in
`src/site-config.js`. Change `url` when you move to your own domain.

After changing anything in `src/`, run:

```
python build.py
```

## Publishing on GitHub Pages

1. Create a repository (e.g. `wolfden`) and upload everything, including `social.png`
   (the link preview image) and `apple-touch-icon.png`, **except**
   `tools/private_key.pem` and `tools/issued_codes.csv` (the `.gitignore` already
   excludes them if you use git).
2. Repository **Settings → Pages**: Source "Deploy from a branch", branch `main`, folder `/ (root)`.
3. Your game is at `https://temitchi.github.io/wolfden/` within a few minutes.

## Selling things

The base game is free. Three products are defined in `src/store-config.js`:

| Product        | What it unlocks                                              |
|----------------|--------------------------------------------------------------|
| `nightTerrors` | Bodyguard, Cupid, Lycan, Sorcerer, Witch in rooms **you host** |
| `whispers`     | Mayor, Insomniac, Medium, Accuser, Serial Killer in rooms **you host** |
| `cosmetics`    | Blood Moon, Witchwood and Frost card backs; Ember, Ivy and Frost name frames |
| `supporter`    | Supporter star, Gilded card back and Gold frame              |

Players buy through a link, receive a key or code, and paste it into **Shop → Already
bought something?**. Unlocks are saved in their browser. There are two ways to issue keys,
and you can use both at once.

### Option A: Lemon Squeezy (automatic)

Lemon Squeezy is a "merchant of record": it takes the payment, handles UK/EU VAT and
refunds, and emails the buyer a licence key automatically.

1. Create a store at lemonsqueezy.com and finish their identity/payout checks.
2. Create one product per item. On each product, **turn on "Generate license keys"**.
   For Supporter, use "Pay what you want" pricing.
3. In `src/store-config.js`:
   - set `lemonSqueezyStoreId` to your store's number (Settings → Stores),
   - put each product's ID (or variant ID) into its `lemonSqueezyIds` list,
   - paste each product's checkout link into `checkoutUrl`,
   - set `price` to what you charge.
4. `python build.py` and publish.

The game checks keys with Lemon Squeezy's public licence API straight from the browser (no
server or API key needed) and re-checks them weekly, so refunded or disabled keys stop working.

### Option B: signed codes (any provider, giveaways, testers)

Codes are signed with your private key and checked by the game with the public key, so
nobody can make one without your key file. Use them with Ko-fi, Gumroad, Stripe payment
links, PayPal, or to give packs away.

```
pip install cryptography
python tools/wolfden_codes.py init                   # once (already done for you)
python tools/wolfden_codes.py issue nightTerrors     # prints a WD1-... code
python tools/wolfden_codes.py issue cosmetics -n 10 --note "stream giveaway"
python tools/wolfden_codes.py check WD1-...          # what does a code unlock?
```

Every code is logged in `tools/issued_codes.csv`. To cancel a code (e.g. after a refund),
add its `id` to `revokedCodes` in `store-config.js` and rebuild.

**Back up `tools/private_key.pem` somewhere safe and never share it.** If you lose it you
can't make new codes for this public key. If it leaks, run `init --force` and rebuild,
which also invalidates every code issued so far.

## Honest limits

- **Determined people can crack unlocks.** Everything runs in the browser, so someone with
  coding skills could unlock things without paying. Keys stop casual sharing, not hackers.
  Fully secure unlocks would need a game server.
- **Lemon Squeezy keys can be shared.** Turn on activation limits in Lemon Squeezy if this
  becomes a problem.
- **Cosmetics are claimed by each player's own device.** A tinkerer could show a frame they
  didn't buy. It's harmless, so the host doesn't check it.
- **Matchmaking relies on PeerJS.** It uses the free public PeerJS server. If the game takes
  off, host your own PeerServer (open source) and point the app at it.

## Tax (UK)

A merchant of record (Lemon Squeezy, Paddle, Gumroad) handles VAT for you. Income is still
yours to report: UK side income over the £1,000 trading allowance generally needs declaring
through Self Assessment. Check gov.uk for the current rules.
