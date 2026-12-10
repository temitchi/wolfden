#!/usr/bin/env python3
"""Build index.html (the whole game in one file) from the files in src/.  Usage: python build.py"""
import base64, pathlib
d = pathlib.Path(__file__).resolve().parent
src = d / 'src'
read = lambda p: (src / p).read_text(encoding='utf-8')

def font(fam, file, weight, style='normal'):
    data = base64.b64encode((src / 'vendor/fonts' / file).read_bytes()).decode()
    return f"@font-face{{font-family:'{fam}';font-style:{style};font-weight:{weight};font-display:swap;src:url(data:font/woff2;base64,{data}) format('woff2')}}\n"

fonts = (font('Fell', 'im-fell-english-latin-400-normal.woff2', 400)
         + font('Fell', 'im-fell-english-latin-400-italic.woff2', 400, 'italic')
         + ''.join(font('Alegreya Sans', f'alegreya-sans-latin-{w}-normal.woff2', w) for w in (400, 500, 700)))
peer = read('vendor/peerjs.min.js').replace('//# sourceMappingURL=peerjs.min.js.map', '').replace('</script', '<\\/script')
notice = f"""<!--
Wolfden. Game code and artwork are original to this project.

Third-party components bundled in this file:

1) PeerJS (peer-to-peer networking library)
{read('vendor/PEERJS-LICENSE.txt').replace('--', '- -')}
2) Fonts, licensed under the SIL Open Font License, Version 1.1 (https://openfontlicense.org)
   - IM Fell English: The Fell Types are digitally reproduced by Igino Marini (www.iginomarini.com). Copyright Google Inc.
   - Alegreya Sans: Copyright 2013 The Alegreya Sans Project Authors (https://github.com/huertatipografica/Alegreya-Sans)
   The fonts are embedded unmodified. They may not be sold on their own.

3) obscenity (chat word filter, bundled as profanity.js)
{read('vendor/OBSCENITY-LICENSE.txt').replace('--', '- -')}
-->
"""
import re
site = read('site-config.js')
SITE_URL = (re.search(r"url:\s*'([^']*)'", site) or [None, ''])[1]
if SITE_URL and not SITE_URL.endswith('/'): SITE_URL += '/'
TITLE = 'Wolfden: Werewolf with no game master'
DESC = "Play Werewolf with friends over Discord. Everyone plays: the app deals the roles, runs the night and counts the votes."
FAVICON = "data:image/svg+xml," + "%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23141a2e'/%3E%3Ccircle cx='32' cy='32' r='18' fill='%23efe6cf'/%3E%3Ccircle cx='40' cy='26' r='16' fill='%23141a2e'/%3E%3C/svg%3E"
meta = f'''<meta name="description" content="{DESC}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Wolfden">
<meta property="og:title" content="{TITLE}">
<meta property="og:description" content="{DESC}">
<meta property="og:url" content="{SITE_URL}">
<meta property="og:image" content="{SITE_URL}social.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Three illustrated Wolfden role cards: the Seer, the Werewolf and the Villager">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{TITLE}">
<meta name="twitter:description" content="{DESC}">
<meta name="twitter:image" content="{SITE_URL}social.png">
<link rel="icon" href="{FAVICON}">
<link rel="apple-touch-icon" href="apple-touch-icon.png">'''
js = lambda name: '<script>' + read(name).replace('</script', '<\\/script') + '</script>'
html = f"""<!DOCTYPE html>
{notice}<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0b1026">
{meta}
<title>{TITLE}</title>
<style>{fonts}{read('style.css')}</style>
</head><body class="night"><div id="app"></div>
<script>{peer}</script>
{js('site-config.js')}
{js('store-config.js')}
{js('engine.js')}
{js('art.js')}
{js('sfx.js')}
{js('profanity.js')}
{js('app.js')}
</body></html>
"""
(d / 'index.html').write_text(html, encoding='utf-8')
print(f'Built index.html ({len(html) // 1024} KB)')
