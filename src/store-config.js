// ===== Wolfden shop settings: the only file you need to edit to sell things =====
// After editing, run `python build.py` to rebuild index.html.
const STORE_CONFIG = {
  // Master switch. false = no shop, no pack roles and no cosmetics anywhere on the page.
  // Set to true (and rebuild) when you're ready to sell.
  shopEnabled: false,

  // Shown on the shop page under the products.
  sellerNote: 'Payments are handled securely by our payment provider. The base game is free forever.',

  // ---- Lemon Squeezy (optional) ----
  // Your store's numeric ID (Lemon Squeezy dashboard: Settings → Stores). Keys from other stores are rejected.
  lemonSqueezyStoreId: null,

  // ---- Signed codes (works with any payment provider, or for giveaways) ----
  // Paste the public key printed by `python tools/wolfden_codes.py init` here.
  codePublicKey: {"kty": "EC", "crv": "P-256", "x": "1PHItxfCgpW4IUv1MQc4gU9RReJnNzfVE7jE-kpz_Dg", "y": "tCj9HTVTv1f5Ill2EMHv4gDI_CQDrWS06ikTUqxRLZk"},
  // IDs of codes you want to cancel (shown by the tool when you issue them).
  revokedCodes: [],

  // ---- Products ----
  // checkoutUrl: the link to buy (a Lemon Squeezy checkout link, Ko-fi shop item, Gumroad page, Stripe payment link…).
  //              Leave '' to show the product as "coming soon".
  // lemonSqueezyIds: the product or variant IDs that unlock this product, if you sell it on Lemon Squeezy.
  products: {
    nightTerrors: {
      kind: 'roles', pack: 'nightTerrors',
      title: 'Night Terrors role pack',
      blurb: 'Adds the Bodyguard, Cupid, Lycan, Sorcerer and the Witch (rare). Owning it lets everyone in rooms you host be dealt these roles.',
      price: '£2.99', checkoutUrl: '', lemonSqueezyIds: [],
    },
    whispers: {
      kind: 'roles', pack: 'whispers',
      title: 'Whispers role pack',
      blurb: 'Adds the Mayor, Insomniac, Medium, Accuser and the Serial Killer (rare). Several use the chat in ways other Werewolf apps can\u2019t.',
      price: '£2.99', checkoutUrl: '', lemonSqueezyIds: [],
    },
    cosmetics: {
      kind: 'cosmetic',
      title: 'Card backs & frames',
      blurb: 'Three card backs for your role card (Blood Moon, Witchwood, Frost) and three name frames other players see.',
      price: '£1.99', checkoutUrl: '', lemonSqueezyIds: [],
    },
    supporter: {
      kind: 'supporter',
      title: 'Supporter',
      blurb: 'Pay what you like to support the game. You get a supporter star next to your name, plus the Gilded card back and gold frame.',
      price: 'Pay what you want', checkoutUrl: '', lemonSqueezyIds: [],
    },
  },
};
