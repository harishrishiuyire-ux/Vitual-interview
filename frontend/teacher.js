/* =====================================================================
   Teacher Studio: ready-made teachers, a teacher builder and photo upload.
   renderTeacher(cfg) draws any teacher as an animated SVG (or a photo).
   ===================================================================== */

/* ---------------------------- Palettes ---------------------------- */
const SKINS = {
  light: ['#F3CFB3', '#DDAA8A'],
  wheat: ['#E8BB94', '#CF9970'],
  tan:   ['#D49A70', '#B9784F'],
  brown: ['#B97A52', '#9A5F3C'],
  deep:  ['#8E5A3A', '#714429'],
  dark:  ['#6B4129', '#52301D'],
};
const HAIR_COLORS = { black: '#1A120E', darkbrown: '#3A2418', brown: '#6B4426', auburn: '#7A3524', blonde: '#C99A5B', grey: '#9C9690' };
const OUTFIT_COLORS = { charcoal: '#34343D', navy: '#23324F', maroon: '#5E1F2B', bronze: '#8A5A2B', olive: '#4B5534', sky: '#6E93B8', cream: '#E8E0D2' };
const LIPS = { natural: null, rose: '#A24C57', berry: '#7E2E45' };

const OPTIONS = {
  skin: [['light', 'Light'], ['wheat', 'Wheat'], ['tan', 'Tan'], ['brown', 'Brown'], ['deep', 'Deep'], ['dark', 'Dark']],
  face: [['soft', 'Soft'], ['defined', 'Defined']],
  hair: [['long', 'Long'], ['bob', 'Bob'], ['bun', 'Bun'], ['ponytail', 'Ponytail'], ['short', 'Short'], ['curly', 'Curly'], ['buzz', 'Buzz cut']],
  hairColor: [['black', 'Black'], ['darkbrown', 'Dark brown'], ['brown', 'Brown'], ['auburn', 'Auburn'], ['blonde', 'Blonde'], ['grey', 'Grey']],
  facialHair: [['none', 'None'], ['stubble', 'Stubble'], ['moustache', 'Moustache'], ['beard', 'Beard']],
  glasses: [['none', 'None'], ['round', 'Round'], ['square', 'Square'], ['sunglasses', 'Cooling glasses']],
  outfit: [['blazer', 'Blazer'], ['suit_tie', 'Suit and tie'], ['shirt', 'Shirt'], ['kurta', 'Kurta'], ['sweater', 'Sweater'], ['hoodie', 'Hoodie']],
  outfitColor: [['charcoal', 'Charcoal'], ['navy', 'Navy'], ['maroon', 'Maroon'], ['bronze', 'Bronze'], ['olive', 'Olive'], ['sky', 'Sky blue'], ['cream', 'Cream']],
  lips: [['natural', 'Natural'], ['rose', 'Rose'], ['berry', 'Berry']],
  bg: [['office', 'Office'], ['library', 'Library'], ['plain', 'Plain'], ['studio', 'Studio']],
};

/* --------------------------- Ready-made --------------------------- */
const TEACHER_PRESETS = [
  { id: 'aria',   name: 'Aria',   voice: 'female', tagline: 'Warm HR interviewer',         skin: 'tan',   face: 'soft',    hair: 'long',     hairColor: 'black',     facialHair: 'none',      glasses: 'none',       outfit: 'blazer',   outfitColor: 'charcoal', earrings: true,  bindi: true,  lips: 'rose',    bg: 'office' },
  { id: 'rohan',  name: 'Rohan',  voice: 'male',   tagline: 'Senior engineering manager',  skin: 'brown', face: 'defined', hair: 'short',    hairColor: 'black',     facialHair: 'beard',     glasses: 'square',     outfit: 'suit_tie', outfitColor: 'navy',     earrings: false, bindi: false, lips: 'natural', bg: 'library' },
  { id: 'meera',  name: 'Meera',  voice: 'female', tagline: 'Experienced professor',       skin: 'wheat', face: 'soft',    hair: 'bun',      hairColor: 'grey',      facialHair: 'none',      glasses: 'round',      outfit: 'kurta',    outfitColor: 'maroon',   earrings: true,  bindi: true,  lips: 'berry',   bg: 'library' },
  { id: 'kabir',  name: 'Kabir',  voice: 'male',   tagline: 'Laid-back startup founder',   skin: 'tan',   face: 'defined', hair: 'curly',    hairColor: 'darkbrown', facialHair: 'stubble',   glasses: 'sunglasses', outfit: 'hoodie',   outfitColor: 'olive',    earrings: false, bindi: false, lips: 'natural', bg: 'studio' },
  { id: 'sophia', name: 'Sophia', voice: 'female', tagline: 'Friendly product lead',       skin: 'light', face: 'soft',    hair: 'bob',      hairColor: 'auburn',    facialHair: 'none',      glasses: 'none',       outfit: 'shirt',    outfitColor: 'sky',      earrings: true,  bindi: false, lips: 'rose',    bg: 'plain' },
  { id: 'arjun',  name: 'Arjun',  voice: 'male',   tagline: 'Calm data science lead',      skin: 'deep',  face: 'defined', hair: 'buzz',     hairColor: 'black',     facialHair: 'moustache', glasses: 'none',       outfit: 'sweater',  outfitColor: 'bronze',   earrings: false, bindi: false, lips: 'natural', bg: 'office' },
];
const DEFAULT_TEACHER = { type: 'preset', ...TEACHER_PRESETS[0] };

/* ----------------------------- Helpers ----------------------------- */
function shadeHex(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, '0')).join('');
}
const escAttr = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let teacherUid = 0;

/* --------------------------- Drawing parts --------------------------- */
function bgPart(bg, u) {
  if (bg === 'plain') return `<rect width="400" height="500" fill="url(#${u}-plain)"/>`;
  if (bg === 'studio') return `<rect width="400" height="500" fill="url(#${u}-studio)"/><ellipse cx="300" cy="120" rx="160" ry="120" fill="#E0A458" opacity="0.08"/>`;
  if (bg === 'library') {
    const colors = ['#7A4A1E', '#2B1A0E', '#A97C50', '#5C4636', '#8C6A4B', '#3E2A1D', '#B58A5E', '#6E2B2B', '#3D4A3A'];
    let books = '';
    [40, 128, 216].forEach((top, row) => {
      let x = 6;
      for (let i = 0; x < 396; i++) {
        const w = 8 + ((i * 7 + row * 3) % 9);
        const h = 58 + ((i * 13 + row * 5) % 22);
        books += `<rect x="${x}" y="${top + 78 - h}" width="${w}" height="${h}" fill="${colors[(i + row * 2) % colors.length]}"/>`;
        x += w + 2;
      }
      books += `<rect x="0" y="${top + 78}" width="400" height="8" fill="#6B4A30"/>`;
    });
    return `<rect width="400" height="500" fill="#CDBFAE"/><g filter="url(#${u}-blur)">${books}</g><rect width="400" height="500" fill="#2B1A0E" opacity="0.12"/>`;
  }
  // office
  return `<rect width="400" height="500" fill="url(#${u}-wall)"/>
    <g filter="url(#${u}-blur)">
      <rect x="268" y="34" width="120" height="236" rx="4" fill="#F7F4EF"/><rect x="326" y="34" width="5" height="236" fill="#D6CCC0"/><rect x="268" y="148" width="120" height="5" fill="#D6CCC0"/>
      <rect x="18" y="60" width="96" height="150" rx="3" fill="#C9BBAA"/>
      <rect x="26" y="74" width="10" height="44" fill="#7A4A1E"/><rect x="40" y="70" width="8" height="48" fill="#2B1A0E"/><rect x="52" y="78" width="12" height="40" fill="#A97C50"/><rect x="68" y="72" width="9" height="46" fill="#5C4636"/>
      <rect x="26" y="132" width="14" height="40" fill="#8C6A4B"/><rect x="44" y="128" width="9" height="44" fill="#3E2A1D"/><rect x="57" y="136" width="12" height="36" fill="#B58A5E"/>
      <path d="M32 300 C24 250 40 220 52 214 C50 246 58 270 56 300Z" fill="#5E7A5A"/><path d="M56 300 C58 252 80 228 96 226 C86 252 76 276 70 300Z" fill="#6E8C66"/><path d="M44 300 C30 268 12 256 4 254 C14 270 24 288 30 300Z" fill="#4F6A4C"/>
    </g>
    <rect width="400" height="500" fill="url(#${u}-light)"/>`;
}

function hairBack(c, u) {
  const f = `url(#${u}-hair)`;
  switch (c.hair) {
    case 'long': return `<path d="M200 80 C258 80 294 122 293 188 C294 240 284 292 298 336 C272 350 244 342 234 322 L234 236 L166 236 L166 322 C156 342 128 350 102 336 C116 292 106 240 107 188 C108 122 142 80 200 80Z" fill="${f}"/>`;
    case 'bob': return `<path d="M200 84 C258 84 294 124 292 186 C292 232 286 262 276 288 C262 292 250 288 244 280 L244 222 L156 222 L156 280 C150 288 138 292 124 288 C114 262 108 232 108 186 C106 124 142 84 200 84Z" fill="${f}"/>`;
    case 'bun': return `<circle cx="200" cy="86" r="26" fill="${f}"/><path d="M182 80 C190 70 210 70 218 80" fill="none" stroke="${shadeHex(HAIR_COLORS[c.hairColor], 0.25)}" stroke-width="2" opacity="0.6"/>`;
    case 'ponytail': return `<path d="M246 116 C304 124 312 210 288 280 C280 244 268 196 244 160Z" fill="${f}"/>`;
    case 'curly': {
      let blobs = '';
      [[150, 130, 30], [250, 130, 30], [134, 176, 26], [266, 176, 26], [200, 104, 34], [168, 108, 28], [232, 108, 28]].forEach(([x, y, r]) => { blobs += `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`; });
      return blobs;
    }
    default: return '';
  }
}

function hairOverShoulders(c) {
  if (c.hair !== 'long') return '';
  const s = shadeHex(HAIR_COLORS[c.hairColor], -0.2);
  return `<path d="M150 300 C140 326 128 344 112 352 C128 352 146 340 158 318Z" fill="${s}"/><path d="M250 300 C260 326 272 344 288 352 C272 352 254 340 242 318Z" fill="${s}"/>`;
}

function hairFront(c, u) {
  const f = `url(#${u}-hair)`;
  const hi = shadeHex(HAIR_COLORS[c.hairColor], 0.22);
  switch (c.hair) {
    case 'bun':
      return `<path d="M136 196 C130 132 164 96 200 96 C236 96 270 132 264 196 C258 160 236 132 200 128 C164 132 142 160 136 196Z" fill="${f}"/>
        <path d="M200 98 C196 110 194 120 196 128" fill="none" stroke="${hi}" stroke-width="1.4" opacity="0.6"/>`;
    case 'short':
      return `<path d="M136 190 C128 128 162 94 204 94 C244 94 272 126 265 186 C262 164 252 146 236 138 C214 128 180 126 168 136 C154 146 142 166 136 190Z" fill="${f}"/>
        <path d="M176 98 C170 110 168 120 170 132" fill="none" stroke="${hi}" stroke-width="1.6" opacity="0.6"/>`;
    case 'buzz':
      return `<path d="M138 186 C134 130 166 100 200 100 C234 100 266 130 262 186 C256 156 234 134 200 132 C166 134 144 156 138 186Z" fill="${f}" opacity="0.85"/>`;
    case 'curly': {
      let curls = `<path d="M136 190 C128 128 162 96 200 96 C238 96 272 128 264 190 C258 162 242 142 222 136 C206 131 194 131 178 136 C158 142 142 162 136 190Z" fill="${f}"/>`;
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * (1.05 + i * 0.09);
        const x = 200 + Math.cos(a) * 64;
        const y = 158 + Math.sin(a) * 56;
        curls += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13" fill="${f}"/>`;
      }
      return curls;
    }
    default: // long, bob, ponytail: centre parting
      return `<path d="M135 204 C124 130 160 88 200 88 C240 88 276 130 265 204 C257 172 240 146 214 133 C207 129 203 125 200 119 C197 125 193 129 186 133 C160 146 143 172 135 204Z" fill="${f}"/>
        <path d="M200 90 C196 104 194 114 196 122" fill="none" stroke="${hi}" stroke-width="1.4" opacity="0.6"/>
        <path d="M176 98 C160 108 148 126 142 150" fill="none" stroke="${hi}" stroke-width="3" stroke-linecap="round" opacity="0.35"/>`;
  }
}

function outfitPart(c, u) {
  const col = OUTFIT_COLORS[c.outfitColor] || OUTFIT_COLORS.charcoal;
  const dark = shadeHex(col, -0.25);
  const body = `<path d="M62 500 C64 410 98 358 166 336 C180 330 220 330 234 336 C302 358 336 410 338 500Z" fill="url(#${u}-cloth)"/>`;
  const jacket = `<path d="M62 500 C64 410 98 360 160 338 L200 372 L240 338 C302 360 336 410 338 500Z" fill="url(#${u}-cloth)"/>`;
  const lapels = `<path d="M160 338 L200 404 L184 446 L146 350Z" fill="${shadeHex(col, -0.15)}"/><path d="M240 338 L200 404 L216 446 L254 350Z" fill="${shadeHex(col, -0.08)}"/>`;
  switch (c.outfit) {
    case 'suit_tie': {
      const tie = c.outfitColor === 'maroon' ? '#23324F' : '#6E2B2B';
      return `${jacket}<path d="M160 338 L200 404 L240 338 C226 327 214 321 200 321 C186 321 174 327 160 338Z" fill="#F4F3F0"/>
        <path d="M200 342 L193 352 L197 402 L200 410 L203 402 L207 352Z" fill="${tie}"/><path d="M193 344 L200 340 L207 344 L203 352 L197 352Z" fill="${shadeHex(tie, -0.2)}"/>
        ${lapels}<circle cx="200" cy="470" r="3.2" fill="${shadeHex(col, 0.3)}"/>`;
    }
    case 'shirt':
      return `${body}<path d="M168 334 L200 360 L188 374 L160 344Z" fill="${shadeHex(col, 0.12)}"/><path d="M232 334 L200 360 L212 374 L240 344Z" fill="${shadeHex(col, 0.06)}"/>
        <path d="M200 360 L200 500" stroke="${dark}" stroke-width="1.4"/><circle cx="200" cy="396" r="2.2" fill="${dark}"/><circle cx="200" cy="432" r="2.2" fill="${dark}"/><circle cx="200" cy="468" r="2.2" fill="${dark}"/>`;
    case 'kurta':
      return `${body}<path d="M176 326 C190 334 210 334 224 326 L226 338 C210 346 190 346 174 338Z" fill="${dark}"/>
        <path d="M200 342 L200 430" stroke="${dark}" stroke-width="1.6"/><circle cx="200" cy="360" r="2.4" fill="#D8B26A"/><circle cx="200" cy="384" r="2.4" fill="#D8B26A"/><circle cx="200" cy="408" r="2.4" fill="#D8B26A"/>
        <path d="M150 360 C160 380 162 420 158 500" fill="none" stroke="${shadeHex(col, 0.15)}" stroke-width="2" opacity="0.5"/>`;
    case 'sweater':
      return `${body}<path d="M170 330 C186 344 214 344 230 330 L234 342 C216 358 184 358 166 342Z" fill="${dark}"/>
        <path d="M120 420 L120 500 M280 420 L280 500" stroke="${dark}" stroke-width="1.2" opacity="0.4"/>`;
    case 'hoodie':
      return `${body}<path d="M146 344 C152 312 248 312 254 344 C238 336 220 330 200 330 C180 330 162 336 146 344Z" fill="${dark}"/>
        <path d="M188 340 L184 396 M212 340 L216 396" stroke="${shadeHex(col, 0.35)}" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M150 430 C180 440 220 440 250 430 L250 470 C220 478 180 478 150 470Z" fill="${dark}" opacity="0.35"/>`;
    default: // blazer with blouse
      return `${jacket}<path d="M160 338 L200 402 L240 338 C226 327 214 321 200 321 C186 321 174 327 160 338Z" fill="#EEE7DB"/>
        <path d="M178 330 C186 340 194 346 200 348 C206 346 214 340 222 330" fill="none" stroke="#D9CFC0" stroke-width="2"/>
        ${lapels}<circle cx="200" cy="470" r="3.2" fill="#C9A46A"/>`;
  }
}

function facialHairPart(c) {
  const h = HAIR_COLORS[c.hairColor];
  if (c.facialHair === 'stubble') {
    return `<path d="M146 228 C150 262 172 290 200 294 C228 290 250 262 254 228 C246 256 226 272 200 274 C174 272 154 256 146 228Z" fill="${h}" opacity="0.22"/>
      <path d="M180 246 C190 240 210 240 220 246 L222 268 C210 276 190 276 178 268Z" fill="${h}" opacity="0.14"/>`;
  }
  if (c.facialHair === 'beard') {
    return `<path d="M138 210 C140 258 164 300 200 304 C236 300 260 258 262 210 C254 238 242 252 228 256 C220 270 210 276 200 276 C190 276 180 270 172 256 C158 252 146 238 138 210Z" fill="${h}"/>`;
  }
  return '';
}

function moustachePart(c) {
  if (c.facialHair !== 'moustache' && c.facialHair !== 'beard') return '';
  return `<path d="M178 249 C186 241 195 243 200 247 C205 243 214 241 222 249 C214 253 206 251 200 251 C194 251 186 253 178 249Z" fill="${HAIR_COLORS[c.hairColor]}"/>`;
}

function glassesPart(c, u) {
  if (c.glasses === 'round') {
    return `<g fill="none" stroke="#2B1A0E" stroke-width="2.2"><circle cx="176.5" cy="196" r="11.5"/><circle cx="223.5" cy="196" r="11.5"/><path d="M188 195 Q200 190 212 195"/><path d="M165 193 L140 188 M235 193 L260 188"/></g>`;
  }
  if (c.glasses === 'square') {
    return `<g fill="none" stroke="#5A3A22" stroke-width="2.6"><rect x="162" y="186" width="29" height="21" rx="4"/><rect x="209" y="186" width="29" height="21" rx="4"/><path d="M191 194 Q200 190 209 194"/><path d="M162 192 L140 188 M238 192 L260 188"/></g>`;
  }
  if (c.glasses === 'sunglasses') {
    return `<g><path d="M160 186 H192 C193 200 189 210 176 210 C164 210 159 200 160 186Z" fill="url(#${u}-sg)"/><path d="M208 186 H240 C241 200 236 210 224 210 C211 210 207 200 208 186Z" fill="url(#${u}-sg)"/>
      <path d="M158 186 H242 M192 190 Q200 186 208 190 M160 188 L140 184 M240 188 L260 184" fill="none" stroke="#111" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M165 191 L172 191 M213 191 L220 191" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity="0.5"/></g>`;
  }
  return '';
}

/* ------------------------------ Render ------------------------------ */
function renderTeacher(cfg, cls = 'teacher-art') {
  const c = { ...DEFAULT_TEACHER, ...cfg };
  if (c.type === 'photo' && c.photo) {
    return `<img class="teacher-photo ${cls}-photo" src="${escAttr(c.photo)}" alt="${escAttr(c.name)}, your interviewer" />`;
  }
  const u = `t${++teacherUid}`;
  const [skin, skin2] = SKINS[c.skin] || SKINS.tan;
  const hair = HAIR_COLORS[c.hairColor] || HAIR_COLORS.black;
  const cloth = OUTFIT_COLORS[c.outfitColor] || OUTFIT_COLORS.charcoal;
  const defined = c.face === 'defined';
  const lip = LIPS[c.lips] || shadeHex(skin2, -0.22);
  const facePath = defined
    ? 'M200 116 C243 116 266 150 266 196 C266 236 256 262 236 280 C224 290 212 294 200 294 C188 294 176 290 164 280 C144 262 134 236 134 196 C134 150 157 116 200 116Z'
    : 'M200 116 C243 116 266 150 266 196 C266 238 248 270 224 284 C214 290 206 292 200 292 C194 292 186 290 176 284 C152 270 134 238 134 196 C134 150 157 116 200 116Z';
  const brow = defined ? 5 : 4;
  const shadow = shadeHex(skin2, -0.3);
  const crease = shadeHex(skin2, -0.25);

  return `<svg class="${cls}" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${escAttr(c.name)}, your interviewer">
  <defs>
    <linearGradient id="${u}-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EAE5DE"/><stop offset="1" stop-color="#D8CFC4"/></linearGradient>
    <linearGradient id="${u}-plain" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ECE7E1"/><stop offset="1" stop-color="#D6CDC2"/></linearGradient>
    <radialGradient id="${u}-studio" cx="0.5" cy="0.35" r="0.75"><stop offset="0" stop-color="#4A3221"/><stop offset="1" stop-color="#160D07"/></radialGradient>
    <linearGradient id="${u}-skin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${skin}"/><stop offset="1" stop-color="${skin2}"/></linearGradient>
    <linearGradient id="${u}-neck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shadeHex(skin2, -0.18)}"/><stop offset="0.45" stop-color="${skin2}"/></linearGradient>
    <linearGradient id="${u}-hair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shadeHex(hair, 0.12)}"/><stop offset="1" stop-color="${shadeHex(hair, -0.3)}"/></linearGradient>
    <linearGradient id="${u}-cloth" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shadeHex(cloth, 0.1)}"/><stop offset="1" stop-color="${shadeHex(cloth, -0.25)}"/></linearGradient>
    <linearGradient id="${u}-desk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7A5435"/><stop offset="1" stop-color="#4E331F"/></linearGradient>
    <linearGradient id="${u}-sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A3A44"/><stop offset="1" stop-color="#0E0E12"/></linearGradient>
    <radialGradient id="${u}-light" cx="0.78" cy="0.22" r="0.6"><stop offset="0" stop-color="#FFF8EC" stop-opacity="0.85"/><stop offset="1" stop-color="#FFF8EC" stop-opacity="0"/></radialGradient>
    <filter id="${u}-blur" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3.2"/></filter>
    <filter id="${u}-soft"><feGaussianBlur stdDeviation="1.4"/></filter>
  </defs>
  ${bgPart(c.bg, u)}
  <g class="t-body">
    ${hairBack(c, u)}
    <path d="M178 266 L177 318 C190 330 210 330 223 318 L222 266Z" fill="url(#${u}-neck)"/>
    <path d="M178 268 C190 296 210 296 222 268 L222 290 C210 302 190 302 178 290Z" fill="${shadow}" opacity="0.35"/>
    ${outfitPart(c, u)}
    ${hairOverShoulders(c)}
  </g>
  <g class="t-head">
    <ellipse cx="135" cy="208" rx="10" ry="18" fill="${skin2}"/><ellipse cx="265" cy="208" rx="10" ry="18" fill="${shadeHex(skin2, -0.05)}"/>
    ${c.earrings ? '<circle cx="135" cy="230" r="3.4" fill="#D8B26A"/><circle cx="265" cy="230" r="3.4" fill="#D8B26A"/>' : ''}
    <path d="${facePath}" fill="url(#${u}-skin)"/>
    <path d="M252 214 C250 250 236 274 214 288 C236 280 260 252 264 210Z" fill="${shadow}" opacity="0.18"/>
    <path d="M148 214 C150 250 164 274 186 288 C164 280 140 252 136 210Z" fill="${shadow}" opacity="0.12"/>
    <ellipse cx="164" cy="232" rx="15" ry="8" fill="#E2897A" opacity="${defined ? 0.1 : 0.2}" filter="url(#${u}-soft)"/>
    <ellipse cx="236" cy="232" rx="15" ry="8" fill="#E2897A" opacity="${defined ? 0.1 : 0.2}" filter="url(#${u}-soft)"/>
    ${facialHairPart(c)}
    <path d="M158 178 C168 169 183 169 192 175" fill="none" stroke="${shadeHex(hair, -0.1)}" stroke-width="${brow}" stroke-linecap="round"/>
    <path d="M208 175 C217 169 232 169 242 178" fill="none" stroke="${shadeHex(hair, -0.1)}" stroke-width="${brow}" stroke-linecap="round"/>
    <g class="t-eyes">
      <path d="M160 197 C168 188 184 188 192 196 C184 203 168 203 160 197Z" fill="#F2EAE3"/>
      <circle cx="176.5" cy="195.5" r="5.8" fill="#3B2418"/><circle cx="176.5" cy="195.5" r="2.6" fill="#0F0805"/><circle cx="178.6" cy="193.6" r="1.4" fill="#fff"/>
      <path d="M158 197 C167 186 185 186 194 195" fill="none" stroke="#1A0F0A" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M240 197 C232 188 216 188 208 196 C216 203 232 203 240 197Z" fill="#F2EAE3"/>
      <circle cx="223.5" cy="195.5" r="5.8" fill="#3B2418"/><circle cx="223.5" cy="195.5" r="2.6" fill="#0F0805"/><circle cx="225.6" cy="193.6" r="1.4" fill="#fff"/>
      <path d="M242 197 C233 186 215 186 206 195" fill="none" stroke="#1A0F0A" stroke-width="2.4" stroke-linecap="round"/>
    </g>
    <path d="M161 189 C169 182 183 182 191 188 M239 189 C231 182 217 182 209 188" fill="none" stroke="${crease}" stroke-width="1.3" opacity="0.55"/>
    ${c.bindi ? '<circle cx="200" cy="166" r="2.7" fill="#8E1B2B"/>' : ''}
    <path d="M201 202 C200 216 196 228 193 234 C197 239 204 239 208 235" fill="none" stroke="${shadeHex(skin2, -0.25)}" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
    <g class="t-mouth">
      <ellipse class="t-mouth-open" cx="200" cy="258" rx="12" ry="6" fill="#5A1E26"/>
      <path d="M181 255 C189 249 196 250 200 252.5 C204 250 211 249 219 255 C210 257.5 190 257.5 181 255Z" fill="${lip}"/>
      <path class="t-lower" d="M183 257 C191 265 209 265 217 257 C208 259.5 192 259.5 183 257Z" fill="${shadeHex(lip, 0.1)}"/>
    </g>
    ${moustachePart(c)}
    ${hairFront(c, u)}
    ${glassesPart(c, u)}
  </g>
  <rect x="0" y="456" width="400" height="44" fill="url(#${u}-desk)"/>
  <rect x="0" y="456" width="400" height="3" fill="#9A7050" opacity="0.7"/>
  <path d="M258 456 L284 390 L392 390 L400 410 L400 456Z" fill="#B9BCC2"/>
  <path d="M262 456 L286 396 L388 396 L398 418 L398 456Z" fill="#A6A9B0"/>
</svg>`;
}

/* ---------------------------- Persistence ---------------------------- */
const teacherKey = (sub) => `vat_teacher_${sub || 'guest'}`;
function loadTeacher(sub) {
  try {
    const t = JSON.parse(localStorage.getItem(teacherKey(sub)));
    if (t && t.name) return { ...DEFAULT_TEACHER, ...t };
  } catch { /* ignore */ }
  return { ...DEFAULT_TEACHER };
}
function saveTeacher(sub, cfg) {
  try { localStorage.setItem(teacherKey(sub), JSON.stringify(cfg)); return true; } catch { return false; }
}
function cleanTeacherName(v) {
  const n = String(v || '').replace(/[^\p{L}\p{M} .'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  return n || 'Aria';
}
function teacherBlurb(t) {
  if (t.type === 'photo') return 'Your uploaded photo';
  if (t.type === 'custom') return 'Your own design';
  return t.tagline || 'AI interviewer';
}

/* ------------------------------ Studio UI ------------------------------ */
const studio = { draft: null, tab: 'presets', cycle: null };

function studioEl(id) { return document.getElementById(id); }

function studioRenderPreview() {
  const stage = studioEl('studio-stage');
  stage.querySelector('.teacher-art, .teacher-photo')?.remove();
  stage.insertAdjacentHTML('afterbegin', renderTeacher(studio.draft));
  studioEl('studio-stage-name').textContent = `${studio.draft.name}, AI teacher`;
}

function studioSetDraft(patch, { keepName = true } = {}) {
  const name = keepName ? studio.draft?.name : undefined;
  studio.draft = { ...studio.draft, ...patch };
  if (name && keepName && !patch.name) studio.draft.name = name;
  studioEl('studio-name').value = studio.draft.name;
  studioEl('studio-voice').value = studio.draft.voice || 'female';
  studioRenderPreview();
  studioSyncControls();
}

function studioBuildPresets() {
  const grid = studioEl('studio-presets');
  grid.innerHTML = TEACHER_PRESETS.map((p) => `
    <button type="button" class="preset-card" data-id="${p.id}" aria-pressed="false">
      <span class="preset-thumb">${renderTeacher({ ...p, type: 'preset' }, 'thumb-art')}</span>
      <span class="preset-name">${escAttr(p.name)}</span>
      <span class="preset-tag">${escAttr(p.tagline)}</span>
    </button>`).join('');
  grid.querySelectorAll('.preset-card').forEach((btn) => {
    btn.onclick = () => {
      const p = TEACHER_PRESETS.find((x) => x.id === btn.dataset.id);
      studioSetDraft({ type: 'preset', photo: null, ...p }, { keepName: false });
    };
  });
}

function studioBuildBuilder() {
  const groups = [
    ['skin', 'Skin tone', 'swatch', SKINS],
    ['face', 'Face shape'],
    ['hair', 'Hair style'],
    ['hairColor', 'Hair colour', 'swatch', HAIR_COLORS],
    ['facialHair', 'Beard and moustache'],
    ['glasses', 'Glasses'],
    ['outfit', 'Outfit'],
    ['outfitColor', 'Outfit colour', 'swatch', OUTFIT_COLORS],
    ['lips', 'Lip colour'],
    ['bg', 'Background'],
  ];
  const box = studioEl('studio-builder');
  box.innerHTML = groups.map(([key, label, kind, pal]) => `
    <fieldset class="opt-group">
      <legend>${label}</legend>
      <div class="opt-row ${kind === 'swatch' ? 'swatches' : ''}">
        ${OPTIONS[key].map(([val, text]) => kind === 'swatch'
          ? `<button type="button" class="opt-swatch" data-key="${key}" data-val="${val}" title="${text}" aria-label="${text}" style="--sw:${Array.isArray(pal[val]) ? pal[val][0] : pal[val]}"></button>`
          : `<button type="button" class="opt-btn" data-key="${key}" data-val="${val}">${text}</button>`).join('')}
      </div>
    </fieldset>`).join('') + `
    <fieldset class="opt-group">
      <legend>Extras</legend>
      <div class="opt-row">
        <button type="button" class="opt-btn" data-toggle="earrings">Earrings</button>
        <button type="button" class="opt-btn" data-toggle="bindi">Bindi</button>
      </div>
    </fieldset>`;
  box.querySelectorAll('[data-key]').forEach((b) => {
    b.onclick = () => studioSetDraft({ type: 'custom', photo: null, [b.dataset.key]: b.dataset.val });
  });
  box.querySelectorAll('[data-toggle]').forEach((b) => {
    b.onclick = () => studioSetDraft({ type: 'custom', photo: null, [b.dataset.toggle]: !studio.draft[b.dataset.toggle] });
  });
}

function studioSyncControls() {
  const d = studio.draft;
  document.querySelectorAll('#studio-builder [data-key]').forEach((b) => {
    b.setAttribute('aria-pressed', String(d.type !== 'photo' && d[b.dataset.key] === b.dataset.val));
  });
  document.querySelectorAll('#studio-builder [data-toggle]').forEach((b) => b.setAttribute('aria-pressed', String(!!d[b.dataset.toggle])));
  document.querySelectorAll('#studio-presets .preset-card').forEach((b) => b.setAttribute('aria-pressed', String(d.type === 'preset' && d.id === b.dataset.id)));
  studioEl('studio-photo-clear').hidden = d.type !== 'photo';
}

function studioShowTab(tab) {
  studio.tab = tab;
  document.querySelectorAll('.studio-tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === tab)));
  document.querySelectorAll('.studio-pane').forEach((p) => { p.hidden = p.dataset.pane !== tab; });
}

function studioRandom() {
  const pick = (k) => OPTIONS[k][Math.floor(Math.random() * OPTIONS[k].length)][0];
  const patch = { type: 'custom', photo: null };
  ['skin', 'face', 'hair', 'hairColor', 'glasses', 'outfit', 'outfitColor', 'lips', 'bg'].forEach((k) => { patch[k] = pick(k); });
  patch.facialHair = patch.face === 'defined' && Math.random() > 0.4 ? pick('facialHair') : 'none';
  patch.earrings = Math.random() > 0.5;
  patch.bindi = Math.random() > 0.7;
  studioSetDraft(patch);
}

function resizeImageFile(file, max = 720) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file could not be read as an image.')); };
    img.src = url;
  });
}

async function studioHandlePhoto(file) {
  const err = studioEl('studio-photo-error');
  err.hidden = true;
  if (!file) return;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { err.textContent = 'Choose a JPG, PNG or WebP image.'; err.hidden = false; return; }
  if (file.size > 8 * 1024 * 1024) { err.textContent = 'That image is over 8 MB. Choose a smaller one.'; err.hidden = false; return; }
  try {
    const photo = await resizeImageFile(file);
    studioSetDraft({ type: 'photo', photo });
  } catch (e) {
    err.textContent = e.message;
    err.hidden = false;
  }
}

function studioHearVoice() {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(`Hello, I'm ${studio.draft.name}. I'll be your interviewer today.`);
  const v = pickVoiceFor(studio.draft.voice);
  if (v) { u.voice = v; u.lang = v.lang; }
  u.pitch = studio.draft.voice === 'male' ? 0.95 : 1.05;
  speechSynthesis.speak(u);
}

function openStudio() {
  studio.draft = { ...state.teacher };
  studioEl('studio-name').value = studio.draft.name;
  studioEl('studio-voice').value = studio.draft.voice || 'female';
  studioEl('studio-photo-error').hidden = true;
  studioRenderPreview();
  studioSyncControls();
  studioShowTab(studio.draft.type === 'photo' ? 'photo' : studio.draft.type === 'custom' ? 'custom' : 'presets');
  studioEl('studio-modal').hidden = false;
  // Let the preview act out listening and speaking so users see how it behaves.
  const stage = studioEl('studio-stage');
  let i = 0;
  clearInterval(studio.cycle);
  stage.dataset.state = 'speaking';
  studio.cycle = setInterval(() => { stage.dataset.state = ['speaking', 'listening', 'thinking'][++i % 3]; }, 2600);
}

function closeStudio() {
  clearInterval(studio.cycle);
  window.speechSynthesis?.cancel();
  studioEl('studio-modal').hidden = true;
}

function saveStudio() {
  const t = { ...studio.draft, name: cleanTeacherName(studioEl('studio-name').value), voice: studioEl('studio-voice').value };
  if (!saveTeacher(state.user?.sub, t)) {
    toast('Your browser could not save this teacher. Try a smaller photo.');
    return;
  }
  state.teacher = t;
  renderTeacherCard();
  closeStudio();
  toast(`${t.name} will interview you next.`);
}

function renderTeacherCard() {
  const t = state.teacher;
  studioEl('tc-thumb').innerHTML = renderTeacher(t, 'thumb-art');
  studioEl('tc-name').textContent = t.name;
  studioEl('tc-blurb').textContent = `${teacherBlurb(t)}, ${t.voice === 'male' ? 'male' : 'female'} voice`;
}

function wireStudio() {
  studioBuildPresets();
  studioBuildBuilder();
  document.querySelectorAll('.studio-tab').forEach((t) => { t.onclick = () => studioShowTab(t.dataset.tab); });
  studioEl('change-teacher-btn').onclick = openStudio;
  studioEl('studio-close').onclick = closeStudio;
  studioEl('studio-cancel').onclick = closeStudio;
  studioEl('studio-save').onclick = saveStudio;
  studioEl('studio-random').onclick = studioRandom;
  studioEl('studio-hear').onclick = studioHearVoice;
  studioEl('studio-name').addEventListener('input', (e) => {
    studio.draft.name = cleanTeacherName(e.target.value);
    studioEl('studio-stage-name').textContent = `${studio.draft.name}, AI teacher`;
  });
  studioEl('studio-voice').addEventListener('change', (e) => { studio.draft.voice = e.target.value; });
  const input = studioEl('studio-photo-input');
  input.onchange = () => studioHandlePhoto(input.files[0]);
  const dz = studioEl('studio-photo-drop');
  ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('drag'); }));
  dz.addEventListener('drop', (e) => studioHandlePhoto(e.dataTransfer.files[0]));
  studioEl('studio-photo-clear').onclick = () => { input.value = ''; studioSetDraft({ ...TEACHER_PRESETS[0], type: 'preset', photo: null }, { keepName: false }); studioShowTab('presets'); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !studioEl('studio-modal').hidden) closeStudio(); });
}
