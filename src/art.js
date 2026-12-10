// ===== Wolfden art: original linocut-style SVG illustrations =====
const ART = (() => {
const INK = '#141a2e', BONE = '#efe6cf', GOLD = '#e8a93a', BLOOD = '#b8323a', PINE = '#1f3a33', MOSS = '#3d6b55', DUSK = '#6b4f7a';

// Each emblem draws in a 120x150 frame (card art panel)
const sky = (top, bottom, id) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>
  <rect width="120" height="150" fill="url(#${id})"/>`;
const stars = (pts) => pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${BONE}" opacity=".85"/>`).join('');
const hills = (c) => `<path d="M0 128 Q30 112 60 124 T120 118 V150 H0Z" fill="${c}"/>`;
const pines = (c, list) => list.map(([x, b, h]) =>
  `<path d="M${x} ${b - h} L${x - h * .32} ${b - h * .45} H${x - h * .14} L${x - h * .38} ${b - h * .1} H${x - .06 * h} V${b} H${x + .06 * h} V${b - h * .1} H${x + h * .38} L${x + h * .14} ${b - h * .45} H${x + h * .32}Z" fill="${c}"/>`).join('');

const emblems = {
  werewolf: `${sky('#2a1b3d', '#5b2333', 'gw')}
    <circle cx="60" cy="58" r="40" fill="${BONE}" opacity=".95"/>
    <circle cx="74" cy="44" r="7" fill="#d9cdb0"/><circle cx="46" cy="72" r="5" fill="#d9cdb0"/>
    ${pines('#1a1024', [[10, 150, 52], [110, 150, 58], [24, 150, 34], [98, 150, 36]])}
    <g fill="${INK}">
      <path d="M33 40 L44 66 L38 70Z"/><path d="M87 40 L76 66 L82 70Z"/>
      <path d="M60 52 C46 52 38 62 36 74 L30 92 L40 90 L38 104 L48 100 L52 118 L60 124 L68 118 L72 100 L82 104 L80 90 L90 92 L84 74 C82 62 74 52 60 52Z"/>
    </g>
    <path d="M38 46 L44 62 L41 64Z M82 46 L76 62 L79 64Z" fill="${BLOOD}"/>
    <path d="M60 86 C52 86 48 96 50 106 L60 112 L70 106 C72 96 68 86 60 86Z" fill="#2c3550"/>
    <path d="M42 80 L55 78 L52 86Z M78 80 L65 78 L68 86Z" fill="${GOLD}"/><circle cx="51" cy="81.5" r="1.3" fill="${INK}"/><circle cx="69" cy="81.5" r="1.3" fill="${INK}"/>
    <path d="M54 104 L60 120 L66 104 Z" fill="#2c3550"/>
    <path d="M56 104 Q60 100 64 104 L60 108Z" fill="${BONE}" opacity=".9"/>
    <path d="M55 116 L57 122 L59 117 M61 117 L63 122 L65 116" stroke="${BONE}" stroke-width="1.6" fill="none"/>
    ${stars([[14, 18, 1.2], [104, 14, 1], [96, 100, .8], [18, 96, 1]])}`,

  seer: `${sky('#1d1840', '#3d2a66', 'gs')}
    ${stars([[16, 20, 1.2], [100, 24, 1.4], [86, 10, .9], [28, 44, .8], [106, 60, 1], [12, 70, .9]])}
    <path d="M60 14 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="${GOLD}"/>
    <path d="M22 116 Q60 98 98 116 L92 136 H28Z" fill="${INK}"/>
    <path d="M40 112 H80 L76 122 H44Z" fill="${GOLD}"/>
    <defs><radialGradient id="orb" cx=".38" cy=".35" r=".75">
      <stop offset="0" stop-color="#d8f1ff"/><stop offset=".45" stop-color="#7a6fd6"/><stop offset="1" stop-color="#2b2260"/></radialGradient></defs>
    <circle cx="60" cy="76" r="34" fill="url(#orb)"/>
    <path d="M40 76 Q60 58 80 76 Q60 94 40 76Z" fill="${BONE}" opacity=".9"/>
    <circle cx="60" cy="76" r="8" fill="${INK}"/><circle cx="60" cy="76" r="3.5" fill="${GOLD}"/>
    <path d="M38 62 Q44 50 56 47" stroke="#fff" stroke-width="3" fill="none" opacity=".6" stroke-linecap="round"/>
    <path d="M22 136 H98 V150 H22Z" fill="${INK}"/>`,

  doctor: `${sky('#173238', '#2f5a52', 'gd')}
    ${stars([[18, 16, 1], [102, 22, 1.2], [92, 8, .8]])}
    <path d="M14 30 Q30 50 22 70 M106 34 Q92 50 100 72" stroke="${MOSS}" stroke-width="3" fill="none"/>
    <g fill="${MOSS}"><ellipse cx="20" cy="40" rx="6" ry="3" transform="rotate(-30 20 40)"/><ellipse cx="25" cy="56" rx="6" ry="3" transform="rotate(20 25 56)"/>
      <ellipse cx="100" cy="44" rx="6" ry="3" transform="rotate(30 100 44)"/><ellipse cx="96" cy="60" rx="6" ry="3" transform="rotate(-20 96 60)"/></g>
    <path d="M50 26 H70 V34 H67 V52 C84 58 92 72 92 90 C92 114 78 132 60 132 C42 132 28 114 28 90 C28 72 36 58 53 52 V34 H50Z" fill="${BONE}"/>
    <path d="M32 92 C32 112 44 126 60 126 C76 126 88 112 88 92 C76 98 44 86 32 92Z" fill="${BLOOD}"/>
    <rect x="49" y="20" width="22" height="8" rx="2" fill="#8a5a2b"/>
    <path d="M55 66 H65 V76 H75 V86 H65 V96 H55 V86 H45 V76 H55Z" fill="${INK}"/>
    <path d="M40 70 Q36 82 38 94" stroke="#fff" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/>
    ${hills(PINE)}`,

  hunter: `${sky('#2d2a24', '#6a4a2a', 'gh')}
    <circle cx="88" cy="30" r="14" fill="${GOLD}" opacity=".9"/>
    ${pines(PINE, [[14, 140, 70], [34, 140, 50], [106, 140, 64]])}
    ${hills('#1c2420')}
    <path d="M34 24 Q92 74 34 128" stroke="#8a5a2b" stroke-width="7" fill="none" stroke-linecap="round"/>
    <path d="M34 24 Q92 74 34 128" stroke="${GOLD}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".5"/>
    <path d="M34 24 L50 76 L34 128" stroke="${BONE}" stroke-width="1.4" fill="none"/>
    <path d="M44 76 H106" stroke="${BONE}" stroke-width="3"/>
    <path d="M106 76 L96 70 L98 76 L96 82Z" fill="${BONE}"/>
    <path d="M44 76 L36 70 H44 L50 76 L44 82 H36Z" fill="${BLOOD}"/>`,

  jester: `${sky('#2b1840', '#6b2c4f', 'gj')}
    ${stars([[14, 120, 1], [108, 116, 1.2], [100, 132, .8], [20, 138, .8]])}
    <path d="M24 60 Q22 26 50 18 Q44 40 56 54Z" fill="${BLOOD}"/>
    <path d="M96 60 Q98 26 70 18 Q76 40 64 54Z" fill="${GOLD}"/>
    <path d="M44 56 Q60 10 76 56Z" fill="#5a3d8a"/>
    <circle cx="50" cy="18" r="5" fill="${GOLD}"/><circle cx="70" cy="18" r="5" fill="${BLOOD}"/><circle cx="60" cy="10" r="5" fill="${GOLD}"/>
    <path d="M22 58 H98 Q96 66 60 66 Q24 66 22 58Z" fill="${BONE}"/>
    <path d="M30 66 C30 104 44 124 60 124 C76 124 90 104 90 66Z" fill="${BONE}"/>
    <path d="M38 80 Q46 72 54 80 Q46 86 38 80Z M66 80 Q74 72 82 80 Q74 86 66 80Z" fill="${INK}"/>
    <path d="M50 102 Q60 110 70 102" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <circle cx="40" cy="96" r="5" fill="${BLOOD}" opacity=".45"/><circle cx="80" cy="96" r="5" fill="${BLOOD}" opacity=".45"/>
    <path d="M46 86 l3 5 -3 5 -3 -5z M74 86 l3 5 -3 5 -3 -5z" fill="#5a3d8a"/>
    <path d="M30 120 L40 132 L50 120 L60 132 L70 120 L80 132 L90 120 V150 H30Z" fill="#5a3d8a"/>`,

  villager: `${sky('#1e2b45', '#3e4f6e', 'gv')}
    <circle cx="96" cy="24" r="10" fill="${BONE}"/><circle cx="100" cy="21" r="9" fill="#2a3858"/>
    ${stars([[20, 18, 1], [40, 30, .8], [70, 14, 1.1], [16, 50, .9]])}
    <path d="M70 30 Q64 22 72 16 Q80 10 74 4" stroke="${BONE}" stroke-width="3" fill="none" opacity=".35" stroke-linecap="round"/>
    <path d="M66 44 H76 V66 H66Z" fill="#3a2a22"/>
    <path d="M18 76 L60 40 L102 76Z" fill="#5a3a2a"/>
    <path d="M18 76 L60 40 L102 76" stroke="#8a5a2b" stroke-width="3" fill="none"/>
    <path d="M26 76 H94 V126 H26Z" fill="${BONE}"/>
    <path d="M52 96 H68 V126 H52Z" fill="#5a3a2a"/>
    <rect x="34" y="88" width="13" height="13" fill="${GOLD}"/><rect x="73" y="88" width="13" height="13" fill="${GOLD}"/>
    <path d="M40.5 88 V101 M34 94.5 H47 M79.5 88 V101 M73 94.5 H86" stroke="#5a3a2a" stroke-width="1.5"/>
    <path d="M10 50 V138" stroke="#8a5a2b" stroke-width="3"/><path d="M4 50 V40 M10 50 V38 M16 50 V40 M4 50 H16" stroke="#b9b3a4" stroke-width="2.4" fill="none"/>
    ${hills(PINE)}`,

  witch: `${sky('#1b2a24', '#3b2a4a', 'gw2')}
    <circle cx="92" cy="26" r="13" fill="${BONE}"/><circle cx="97" cy="22" r="11" fill="#22303a"/>
    ${stars([[18, 18, 1.1], [40, 10, .8], [70, 20, 1], [108, 50, .9]])}
    <path d="M60 28 L70 52 L50 52Z" fill="${INK}"/><path d="M40 52 H80 Q78 56 60 56 Q42 56 40 52Z" fill="${INK}"/>
    <path d="M60 28 Q66 22 72 26" stroke="${INK}" stroke-width="3" fill="none"/>
    <g fill="#7be08a" opacity=".85"><circle cx="48" cy="80" r="5"/><circle cx="62" cy="72" r="7"/><circle cx="74" cy="82" r="4"/><circle cx="56" cy="64" r="3"/></g>
    <path d="M26 92 H94 C94 124 80 136 60 136 C40 136 26 124 26 92Z" fill="${INK}"/>
    <path d="M22 88 H98 V96 H22Z" fill="#2c3550"/>
    <path d="M30 92 Q60 84 90 92 Q60 100 30 92Z" fill="#5fd07a"/>
    <path d="M40 136 L34 146 M80 136 L86 146" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    <path d="M14 146 Q40 132 60 146 Q80 132 106 146" stroke="${GOLD}" stroke-width="3" fill="none" opacity=".7"/>
    <rect x="96" y="104" width="10" height="16" rx="3" fill="${BLOOD}"/><rect x="98" y="99" width="6" height="6" fill="#8a5a2b"/>
    <rect x="12" y="108" width="9" height="14" rx="3" fill="#5fd07a"/><rect x="14" y="103" width="5" height="6" fill="#8a5a2b"/>`,

  bodyguard: `${sky('#1c2338', '#3a4766', 'gb')}
    ${stars([[16, 16, 1], [104, 20, 1.2], [90, 8, .8], [24, 40, .8]])}
    <path d="M60 18 L98 32 V70 C98 102 82 124 60 136 C38 124 22 102 22 70 V32Z" fill="${BONE}"/>
    <path d="M60 26 L90 37 V70 C90 96 78 114 60 126 C42 114 30 96 30 70 V37Z" fill="#2c3a5e"/>
    <path d="M60 26 V126 C42 114 30 96 30 70 V37Z" fill="#24304f"/>
    <path d="M60 44 L66 58 H81 L69 67 L74 82 L60 73 L46 82 L51 67 L39 58 H54Z" fill="${GOLD}"/>
    <path d="M44 96 H76" stroke="${BONE}" stroke-width="2" opacity=".5"/>
    ${hills(PINE)}`,

  cupid: `${sky('#3a1f3d', '#7a3a55', 'gc')}
    ${stars([[14, 20, 1], [100, 14, 1.2], [108, 70, .9], [12, 90, .8], [30, 132, .8]])}
    <path d="M44 58 C44 46 28 44 28 58 C28 70 44 78 44 86 C44 78 60 70 60 58 C60 44 44 46 44 58Z" fill="${BLOOD}"/>
    <path d="M76 70 C76 58 60 56 60 70 C60 82 76 90 76 98 C76 90 92 82 92 70 C92 56 76 58 76 70Z" fill="#e0868c"/>
    <path d="M18 114 L104 36" stroke="${BONE}" stroke-width="3"/>
    <path d="M104 36 L92 38 L96 42 L100 46Z" fill="${GOLD}"/>
    <path d="M18 114 L10 112 L16 118 L12 124 L20 120 L26 122Z" fill="${BONE}"/>
    <g fill="${BONE}" opacity=".9"><path d="M60 108 Q44 96 30 104 Q44 106 50 116 Q40 114 34 122 Q50 120 60 112Z"/>
      <path d="M60 108 Q76 96 90 104 Q76 106 70 116 Q80 114 86 122 Q70 120 60 112Z"/></g>
    <circle cx="60" cy="112" r="5" fill="${GOLD}"/>`,

  lycan: `${sky('#1d2540', '#4a3b5c', 'gl')}
    <circle cx="60" cy="44" r="30" fill="${BONE}" opacity=".95"/><circle cx="70" cy="36" r="5" fill="#d9cdb0"/><circle cx="48" cy="56" r="4" fill="#d9cdb0"/>
    ${stars([[14, 16, 1], [106, 18, 1.1], [100, 80, .8]])}
    <path d="M0 132 H120 V150 H0Z" fill="#2a2238"/>
    <path d="M78 132 L74 96 C74 84 82 78 88 78 C94 78 100 84 100 96 L98 132Z" fill="#5a3a2a"/>
    <circle cx="87" cy="70" r="9" fill="#d9a77a"/>
    <path d="M78 66 Q87 56 96 66 L96 70 L78 70Z" fill="#3a2a22"/>
    <g transform="translate(-22 14)" opacity=".9">
      <path d="M33 40 L44 66 L38 70Z M87 40 L76 66 L82 70Z" fill="${INK}"/>
      <path d="M60 52 C46 52 38 62 36 74 L30 92 L40 90 L38 104 L48 100 L52 118 L60 124 L68 118 L72 100 L82 104 L80 90 L90 92 L84 74 C82 62 74 52 60 52Z" fill="${INK}"/>
      <path d="M42 80 L55 78 L52 86Z M78 80 L65 78 L68 86Z" fill="${GOLD}"/></g>`,

  cultist: `${sky('#1a1022', '#3d1a2a', 'gcu')}
    ${stars([[16, 18, 1], [104, 14, 1.1], [96, 40, .8], [20, 52, .8]])}
    <path d="M60 22 C38 22 30 44 30 64 L22 140 H98 L90 64 C90 44 82 22 60 22Z" fill="${INK}"/>
    <path d="M60 30 C46 30 40 46 40 60 C40 74 48 84 60 84 C72 84 80 74 80 60 C80 46 74 30 60 30Z" fill="#05070f"/>
    <circle cx="52" cy="62" r="3" fill="${BLOOD}"/><circle cx="68" cy="62" r="3" fill="${BLOOD}"/>
    <path d="M48 104 H72 V112 H48Z" fill="#3a2a22"/>
    <rect x="56" y="88" width="8" height="18" fill="${BONE}"/>
    <path d="M60 76 Q55 82 60 88 Q65 82 60 76Z" fill="${GOLD}"/>
    <circle cx="60" cy="84" r="12" fill="${GOLD}" opacity=".15"/>
    <path d="M22 140 H98 V150 H22Z" fill="#2a1420"/>`,

  sorcerer: `${sky('#1c1638', '#3e2a5e', 'gso')}
    ${stars([[14, 16, 1], [106, 22, 1.1], [24, 120, .8], [100, 128, .9], [60, 10, .8]])}
    <path d="M60 18 C82 18 98 36 98 60 C98 84 82 102 60 102 C38 102 22 84 22 60 C22 36 38 18 60 18Z" fill="${GOLD}"/>
    <path d="M60 26 C78 26 90 41 90 60 C90 79 78 94 60 94 C42 94 30 79 30 60 C30 41 42 26 60 26Z" fill="#cfd8f0"/>
    <path d="M60 26 C78 26 90 41 90 60 C90 79 78 94 60 94Z" fill="#b8c4e6"/>
    <g fill="${INK}" transform="translate(30 30) scale(.5)">
      <path d="M33 40 L44 66 L38 70Z M87 40 L76 66 L82 70Z"/>
      <path d="M60 52 C46 52 38 62 36 74 L30 92 L40 90 L38 104 L48 100 L52 118 L60 124 L68 118 L72 100 L82 104 L80 90 L90 92 L84 74 C82 62 74 52 60 52Z"/></g>
    <path d="M51 70 L56 69 L55 72Z M69 70 L64 69 L65 72Z" fill="${GOLD}"/>
    <path d="M54 100 H66 L68 140 H52Z" fill="${GOLD}"/><path d="M48 138 H72 V146 H48Z" fill="#8a5a2b"/>
    <path d="M36 40 Q42 32 50 30" stroke="#fff" stroke-width="3" fill="none" opacity=".7" stroke-linecap="round"/>`,

  mayor: `${sky('#2a2240', '#5a3f4f', 'gma')}
    ${stars([[16, 16, 1], [104, 20, 1.1]])}
    <path d="M36 52 H84 V18 Q60 12 36 18Z" fill="${INK}"/>
    <path d="M36 44 H84 V52 H36Z" fill="${BLOOD}"/>
    <path d="M22 52 H98 Q96 62 60 62 Q24 62 22 52Z" fill="${INK}"/>
    <path d="M34 74 Q60 108 86 74" stroke="${GOLD}" stroke-width="5" fill="none"/>
    <g fill="${GOLD}"><circle cx="38" cy="82" r="4"/><circle cx="46" cy="91" r="4"/><circle cx="74" cy="91" r="4"/><circle cx="82" cy="82" r="4"/></g>
    <circle cx="60" cy="108" r="16" fill="${GOLD}"/><circle cx="60" cy="108" r="11" fill="#c98a20"/>
    <path d="M60 100 L62.5 105.5 H68 L63.5 109 L65.5 115 L60 111.5 L54.5 115 L56.5 109 L52 105.5 H57.5Z" fill="${BONE}"/>
    <path d="M0 136 H120 V150 H0Z" fill="#3a2838"/>`,

  insomniac: `${sky('#121a33', '#2a2f55', 'gin')}
    <circle cx="94" cy="24" r="10" fill="${BONE}"/><circle cx="98" cy="20" r="9" fill="#1a2240"/>
    ${stars([[18, 18, 1], [40, 12, .8], [70, 22, 1], [16, 44, .8]])}
    <path d="M14 76 Q60 30 106 76 Q60 122 14 76Z" fill="${BONE}"/>
    <path d="M14 76 Q60 30 106 76" stroke="${INK}" stroke-width="3" fill="none"/>
    <circle cx="60" cy="76" r="20" fill="#4f8fb8"/><circle cx="60" cy="76" r="10" fill="${INK}"/>
    <circle cx="54" cy="70" r="4" fill="#fff"/>
    <path d="M24 70 L30 74 M96 70 L90 74 M40 92 L44 88 M80 92 L76 88" stroke="${BLOOD}" stroke-width="1.4" opacity=".7"/>
    <path d="M22 98 Q60 118 98 98" stroke="#6b4f7a" stroke-width="5" fill="none" opacity=".8"/>
    <path d="M26 106 Q60 124 94 106" stroke="#6b4f7a" stroke-width="3" fill="none" opacity=".5"/>
    <path d="M0 132 H120 V150 H0Z" fill="#1a1f38"/>`,

  medium: `${sky('#14202a', '#2e3a4a', 'gme')}
    ${stars([[16, 14, 1], [104, 18, 1.1], [94, 56, .8]])}
    <path d="M60 30 C44 30 38 44 40 60 C42 76 34 84 38 94 C44 90 46 98 52 94 C56 100 64 100 68 94 C74 98 76 90 82 94 C86 84 78 76 80 60 C82 44 76 30 60 30Z" fill="#cfe8f0" opacity=".85"/>
    <circle cx="53" cy="56" r="4" fill="${INK}"/><circle cx="67" cy="56" r="4" fill="${INK}"/>
    <ellipse cx="60" cy="70" rx="4" ry="5" fill="${INK}"/>
    <path d="M30 126 H90 L84 136 H36Z" fill="#8a5a2b"/>
    <rect x="44" y="104" width="10" height="22" fill="${BONE}"/><rect x="66" y="110" width="10" height="16" fill="${BONE}"/>
    <path d="M49 96 Q45 102 49 106 Q53 102 49 96Z M71 102 Q67 108 71 112 Q75 108 71 102Z" fill="${GOLD}"/>
    <path d="M49 92 Q56 80 52 70 M71 98 Q78 86 72 76" stroke="#cfe8f0" stroke-width="1.5" fill="none" opacity=".5"/>
    <path d="M0 136 H120 V150 H0Z" fill="#1a242e"/>`,

  accuser: `${sky('#2a1a1a', '#5a2a2a', 'gac')}
    ${stars([[14, 16, 1], [106, 20, 1]])}
    <path d="M24 24 H96 V120 Q88 114 80 120 Q72 126 64 120 Q56 114 48 120 Q40 126 32 120 Q28 118 24 120Z" fill="${BONE}"/>
    <path d="M34 40 H86 M34 50 H80 M34 60 H84 M34 70 H72" stroke="#9a8a70" stroke-width="2.5"/>
    <circle cx="74" cy="100" r="13" fill="${BLOOD}"/><circle cx="74" cy="100" r="8" fill="#8a2028"/>
    <path d="M70 112 L66 128 L74 122 L80 128 L78 112Z" fill="${BLOOD}"/>
    <path d="M14 86 H44 Q50 86 50 92 Q50 98 44 98 H30 L22 104 H10 V90Z" fill="#d9a77a"/>
    <path d="M44 86 H62 Q66 86 66 89 Q66 92 62 92 H48" fill="#d9a77a" stroke="#b88a60" stroke-width="1"/>
    <path d="M0 136 H120 V150 H0Z" fill="#3a1a1a"/>`,

  serialkiller: `${sky('#0f0f18', '#2a1018', 'gsk')}
    <circle cx="86" cy="32" r="16" fill="#e0868c" opacity=".9"/>
    ${stars([[16, 16, 1], [40, 40, .8], [104, 70, .9]])}
    <g transform="rotate(-38 60 80)">
      <path d="M57 26 L63 26 L66 92 H54Z" fill="#c8d0dc"/>
      <path d="M60 26 L63 26 L66 92 H60Z" fill="#9aa4b4"/>
      <path d="M44 92 H76 V100 H44Z" fill="${GOLD}"/>
      <path d="M55 100 H65 V130 H55Z" fill="#3a2a22"/>
      <circle cx="60" cy="134" r="5" fill="${GOLD}"/></g>
    <path d="M28 112 Q24 120 28 124 Q32 120 28 112Z M38 120 Q35 126 38 129 Q41 126 38 120Z" fill="${BLOOD}"/>
    <path d="M0 136 H120 V150 H0Z" fill="#1a0c10"/>`,
};

const BACKS = {
  classic: { name: 'Moonlit', base: INK, tile: '#1d2542', line: GOLD, moon: BONE },
  bloodmoon: { name: 'Blood Moon', base: '#2a0d14', tile: '#3d1420', line: '#e0868c', moon: BLOOD },
  verdant: { name: 'Witchwood', base: '#0f2219', tile: '#173426', line: '#7be08a', moon: '#cfe8c4' },
  gilded: { name: 'Gilded', base: '#1d1606', tile: '#2c2209', line: '#f2c75c', moon: '#f6e6b0' },
  frost: { name: 'Frost', base: '#0d1a2a', tile: '#15283f', line: '#a8d8ff', moon: '#eaf6ff' },
};
const backSvg = (k) => { const b = BACKS[k] || BACKS.classic; return `<svg viewBox="0 0 120 150" class="art"><rect width="120" height="150" fill="${b.base}"/>
  <defs><pattern id="dia" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="12" height="12" fill="${b.base}"/><rect width="6" height="6" fill="${b.tile}"/></pattern></defs>
  <rect x="8" y="8" width="104" height="134" rx="6" fill="url(#dia)" stroke="${b.line}" stroke-width="1.2" opacity=".9"/>
  <rect x="13" y="13" width="94" height="124" rx="4" fill="none" stroke="${b.line}" stroke-width=".6" opacity=".6"/>
  <circle cx="60" cy="75" r="22" fill="${b.base}" stroke="${b.line}" stroke-width="1.2"/>
  <circle cx="60" cy="75" r="15" fill="${b.moon}"/><circle cx="66" cy="71" r="13" fill="${b.base}"/>
  <path d="M60 30 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z M60 106 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="${b.line}"/></svg>`; };
const back = `<svg viewBox="0 0 120 150" class="art"><rect width="120" height="150" fill="${INK}"/>
  <defs><pattern id="dia" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="12" height="12" fill="${INK}"/><rect width="6" height="6" fill="#1d2542"/></pattern></defs>
  <rect x="8" y="8" width="104" height="134" rx="6" fill="url(#dia)" stroke="${GOLD}" stroke-width="1.2" opacity=".9"/>
  <rect x="13" y="13" width="94" height="124" rx="4" fill="none" stroke="${GOLD}" stroke-width=".6" opacity=".6"/>
  <circle cx="60" cy="75" r="22" fill="${INK}" stroke="${GOLD}" stroke-width="1.2"/>
  <circle cx="60" cy="75" r="15" fill="${BONE}"/><circle cx="66" cy="71" r="13" fill="${INK}"/>
  <path d="M60 30 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z M60 106 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="${GOLD}"/></svg>`;

// Phase vignettes, 320x110
const phase = {
  night: `<svg viewBox="0 0 320 110" class="vig"><circle cx="230" cy="40" r="22" fill="${BONE}"/><circle cx="240" cy="34" r="19" fill="#151b33"/>
    ${[[40, 20], [80, 50], [120, 16], [170, 36], [280, 24], [300, 60], [20, 60]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="${BONE}"/>`).join('')}
    <path d="M0 96 Q80 76 160 92 T320 86 V110 H0Z" fill="#232b4d"/>
    <path d="M110 96 V78 L124 66 L138 78 V96Z M180 96 V82 L192 72 L204 82 V96Z" fill="#232b4d"/>
    <rect x="117" y="82" width="5" height="5" fill="${GOLD}" opacity=".8"/></svg>`,
  morning: `<svg viewBox="0 0 320 110" class="vig"><defs><radialGradient id="sun"><stop offset="0" stop-color="#ffd98a"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient></defs>
    <circle cx="160" cy="92" r="70" fill="url(#sun)" opacity=".6"/><circle cx="160" cy="92" r="24" fill="${GOLD}"/>
    <path d="M0 96 Q80 80 160 94 T320 88 V110 H0Z" fill="#3a2838"/>
    <path d="M60 98 V80 L76 68 L92 80 V98Z M220 98 V84 L234 74 L248 84 V98Z" fill="#3a2838"/></svg>`,
  accuse: `<svg viewBox="0 0 320 110" class="vig"><g stroke="${GOLD}" stroke-width="3" fill="none" stroke-linecap="round">
    <path d="M160 18 V92 M120 92 H200 M110 34 H210"/><path d="M110 34 L92 70 H128Z M210 34 L192 70 H228Z" stroke-width="2"/></g>
    <path d="M92 70 Q110 84 128 70Z M192 70 Q210 84 228 70Z" fill="${GOLD}"/><circle cx="160" cy="16" r="5" fill="${GOLD}"/></svg>`,
  trial: `<svg viewBox="0 0 320 110" class="vig"><g transform="rotate(-24 160 60)">
    <rect x="122" y="30" width="56" height="26" rx="4" fill="#8a5a2b"/><rect x="128" y="30" width="6" height="26" fill="${GOLD}"/><rect x="166" y="30" width="6" height="26" fill="${GOLD}"/>
    <rect x="146" y="56" width="8" height="46" rx="3" fill="#6a4423"/></g>
    <rect x="186" y="88" width="56" height="12" rx="3" fill="#6a4423"/></svg>`,
  dusk: `<svg viewBox="0 0 320 110" class="vig"><circle cx="160" cy="100" r="30" fill="${BLOOD}" opacity=".9"/>
    <path d="M0 98 Q80 84 160 98 T320 92 V110 H0Z" fill="#2a1a2a"/>
    <path d="M90 100 V82 L106 70 L122 82 V100Z M196 100 V86 L210 76 L224 86 V100Z" fill="#2a1a2a"/></svg>`,
  hunter: `<svg viewBox="0 0 320 110" class="vig"><path d="M120 14 Q190 55 120 96" stroke="#8a5a2b" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M120 14 L140 55 L120 96" stroke="${BONE}" stroke-width="1.2" fill="none"/><path d="M134 55 H220" stroke="${BONE}" stroke-width="3"/>
    <path d="M222 55 L210 48 L212 55 L210 62Z" fill="${BONE}"/></svg>`,
};

function svg(markup) { const t = document.createElement('template'); t.innerHTML = markup.trim(); return t.content.firstChild; }
let uid = 0;
// gradient ids must be unique per document, so rename on each use
function emblem(role) {
  const n = ++uid;
  const m = emblems[role].replace(/id="(\w+)"/g, `id="$1_${n}"`).replace(/url\(#(\w+)\)/g, `url(#$1_${n})`);
  return svg(`<svg viewBox="0 0 120 150" class="art" role="img" aria-label="${role}">${m}</svg>`);
}
const cardBack = (k = 'classic') => svg(backSvg(k).replace(/id="dia"/, `id="dia_${++uid}"`).replace('url(#dia)', `url(#dia_${uid})`));
const vignette = (k) => phase[k] ? svg(phase[k].replace(/id="sun"/, `id="sun_${++uid}"`).replace('url(#sun)', `url(#sun_${uid})`)) : null;

// Background scene: forest & village silhouette along the bottom of the screen
// The middle 400 units hold the village; on wide screens the hills and pines carry on to each side
// (tiles alternate mirrored so the hill lines join up), so nothing gets cropped off the top.
const sceneTiles = () => {
  let t = '';
  for (let k = -8; k <= 7; k++) if (k !== 0) t += k % 2 ? `<use href="#sc-tile" transform="translate(${k * 400 + 400},0) scale(-1,1)"/>` : `<use href="#sc-tile" transform="translate(${k * 400},0)"/>`;
  return t;
};
const scene = `<svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMax slice" class="scene">
  <g id="sc-tile">
    <path d="M0 110 Q100 86 200 104 T400 96 V160 H0Z" fill="var(--hill2)"/>
    ${pines('var(--hill1)', [[20, 140, 70], [46, 140, 48], [70, 145, 60], [330, 140, 66], [356, 145, 50], [384, 140, 72]])}
    <path d="M0 132 Q120 120 220 136 T400 130 V160 H0Z" fill="var(--hill1)"/>
  </g>
  ${sceneTiles()}
  <path d="M150 140 V114 L168 100 L186 114 V140Z M196 140 V118 L212 106 L228 118 V140Z M236 140 V112 L250 102 L264 112 V140Z" fill="var(--hill1)"/>
  <rect x="160" y="120" width="6" height="6" fill="var(--window)"/><rect x="242" y="118" width="5" height="5" fill="var(--window)"/><rect x="207" y="124" width="5" height="5" fill="var(--window)"/></svg>`;

const svgIcon = inner => svg(`<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">${inner}</svg>`);
return { emblem, cardBack, vignette, scene: () => svg(scene), BACKS, svgIcon };
})();
