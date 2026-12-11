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


