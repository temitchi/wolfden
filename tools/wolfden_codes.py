#!/usr/bin/env python3
"""Make and check Wolfden unlock codes.

Codes are signed with your private key, so only you can make them, and the game checks
them with the matching public key (no server needed). Use them with any payment provider
(Ko-fi, Gumroad, Stripe payment links, PayPal…), for giveaways, or for testers.

  python tools/wolfden_codes.py init                        # once: create your key pair
  python tools/wolfden_codes.py issue nightTerrors          # make one code
  python tools/wolfden_codes.py issue cosmetics -n 5 --note "stream giveaway"
  python tools/wolfden_codes.py check WD1-....              # see what a code unlocks

Keep tools/private_key.pem secret and never commit it. Anyone with it can make codes.
Requires: pip install cryptography
"""
import argparse, base64, csv, datetime, json, re, secrets, sys
from pathlib import Path

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature, encode_dss_signature

HERE = Path(__file__).resolve().parent
KEY = HERE / 'private_key.pem'
LOG = HERE / 'issued_codes.csv'
CONFIG = HERE.parent / 'src' / 'store-config.js'
PRODUCTS = ['nightTerrors', 'whispers', 'cosmetics', 'supporter']

b64 = lambda b: base64.urlsafe_b64encode(b).rstrip(b'=').decode()
unb64 = lambda s: base64.urlsafe_b64decode(s + '=' * (-len(s) % 4))


def public_jwk(priv):
    nums = priv.public_key().public_numbers()
    return {'kty': 'EC', 'crv': 'P-256', 'x': b64(nums.x.to_bytes(32, 'big')), 'y': b64(nums.y.to_bytes(32, 'big'))}


def load_key():
    if not KEY.exists():
        sys.exit('No private key yet. Run:  python tools/wolfden_codes.py init')
    return serialization.load_pem_private_key(KEY.read_bytes(), password=None)


def cmd_init(args):
    if KEY.exists() and not args.force:
        sys.exit(f'{KEY} already exists. Use --force to replace it (old codes will stop working).')
    priv = ec.generate_private_key(ec.SECP256R1())
    KEY.write_bytes(priv.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                       serialization.NoEncryption()))
    jwk = json.dumps(public_jwk(priv))
    print(f'Private key saved to {KEY}. Keep it secret and back it up somewhere safe.')
    if CONFIG.exists():
        text = CONFIG.read_text()
        new = re.sub(r'codePublicKey:\s*(null|\{[^}]*\})', f'codePublicKey: {jwk}', text, count=1)
        CONFIG.write_text(new)
        print(f'Public key written into {CONFIG}. Now run:  python build.py')
    else:
        print('Paste this into codePublicKey in store-config.js:\n' + jwk)


def make_code(priv, product):
    payload = json.dumps({'p': product, 'i': secrets.token_hex(4), 'd': datetime.date.today().isoformat()},
                         separators=(',', ':')).encode()
    r, s = decode_dss_signature(priv.sign(payload, ec.ECDSA(hashes.SHA256())))
    sig = r.to_bytes(32, 'big') + s.to_bytes(32, 'big')      # raw format, as browsers expect
    return f'WD1-{b64(payload)}.{b64(sig)}', json.loads(payload)


def cmd_issue(args):
    if args.product not in PRODUCTS:
        sys.exit(f'Unknown product. Choose one of: {", ".join(PRODUCTS)}')
    priv = load_key()
    new_file = not LOG.exists()
    with LOG.open('a', newline='') as f:
        w = csv.writer(f)
        if new_file:
            w.writerow(['date', 'product', 'id', 'note', 'code'])
        for _ in range(args.n):
            code, p = make_code(priv, args.product)
            w.writerow([p['d'], p['p'], p['i'], args.note, code])
            print(code)
    print(f'\n({args.n} code(s) logged in {LOG}. To cancel one, add its id to revokedCodes in store-config.js.)', file=sys.stderr)


def cmd_check(args):
    priv = load_key()
    try:
        head, sig = args.code.strip()[4:].split('.')
        payload, raw = unb64(head), unb64(sig)
        priv.public_key().verify(encode_dss_signature(int.from_bytes(raw[:32], 'big'), int.from_bytes(raw[32:], 'big')),
                                 payload, ec.ECDSA(hashes.SHA256()))
        print('Valid:', json.loads(payload))
    except Exception:
        print('Not a valid code for your key.')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    p = sub.add_parser('init'); p.add_argument('--force', action='store_true'); p.set_defaults(f=cmd_init)
    p = sub.add_parser('issue'); p.add_argument('product'); p.add_argument('-n', type=int, default=1)
    p.add_argument('--note', default=''); p.set_defaults(f=cmd_issue)
    p = sub.add_parser('check'); p.add_argument('code'); p.set_defaults(f=cmd_check)
    a = ap.parse_args(); a.f(a)
