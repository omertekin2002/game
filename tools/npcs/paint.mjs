// Face paintings in front elevation, in mm from eye level (700 mm).
// The upper left stays white for the hat, beak, ear and other solid-colour UVs.
import sharp from 'sharp';
import { join } from 'node:path';

const pair = draw => [-1, 1].map(draw).join('');
function eyes(dx, y, r, lashes = false) {
  return pair(s => `<g transform="translate(${s*dx} ${y}) scale(${r/50})">
    <ellipse cy="1" rx="52" ry="62" fill="#fff6de"/>
    <ellipse cy="1" rx="43" ry="60" fill="url(#iris)"/>
    <path d="M-51 4C-56 -80 50 -91 52 1C41 -68 -36 -66 -51 4" fill="#341c1e"/>
    <path d="M-25 34 Q-6 49 21 31 Q4 60 -25 34" fill="#f18b4b" opacity=".53"/>
    <circle cx="12" cy="-27" r="14" fill="white"/>
    <circle cx="-17" cy="15" r="5.5" fill="#ffddb2"/>
    ${lashes ? `<path transform="scale(${s} 1)" d="M29 -43 Q51 -33 64 -48 Q59 -22 39 -21" fill="#3e2022"/>` : ''}
    </g>`);
}
const cheeks = (x,y,w) => pair(s=>`<g transform="translate(${s*x} ${y})">
  <ellipse rx="${w}" ry="${w*.77}" fill="#ff846b" opacity=".75"/>
  <path d="M-13 -3l-5 9 M3 -4l-5 9 M19 -5l-5 9" stroke="#ffd09e" stroke-width="5" stroke-linecap="round"/></g>`);
const smile = y => `<g transform="translate(0 ${y})">
  <path d="M-36 -7Q-13 8 0 -2Q13 8 36 -7C33 67 -33 67 -36 -7" fill="#421c1e" stroke="#421c1e" stroke-width="4" stroke-linejoin="round"/>
  <path d="M-24 23Q-8 8 23 22Q3 57 -19 31" fill="#ff8676"/></g>`;
const faces = {
  digby: ['#92503a', `
    <ellipse cy="14" rx="295" ry="171" fill="url(#sun)"/>
    <path fill="#e7a075" d="M-147 130C-151 -13 -80 -12 0 -19C88 -14 150 1 149 129 Q0 244 -147 130"/>
    ${eyes(126, -21, 45)}
    ${cheeks(211,42,46)}
    ${pair(s=>`<g transform="scale(${s} 1)" fill="#fff2c3"><path d="M157 53Q208 19 265 45Q207 40 157 65"/><path d="M154 79Q211 59 252 92Q196 75 154 90"/></g>`)}
    ${smile(52)}`],
  ribbit: ['#9fc847', `
    <ellipse rx="300" ry="155" fill="url(#sun)"/>
    <path fill="#ffdf92" d="M-267 103C-265 -8 -122 11 0 11C122 11 265 -8 267 103C256 263 -250 263 -267 103"/>
    ${eyes(145,-80,53)}
    ${cheeks(242,3,48)}
    <path d="M-87 -19Q-55 3 0 -3Q54 3 87 -19" stroke="#41211a" stroke-width="10" stroke-linecap="round" fill="none"/>
    ${pair(s=>`<ellipse cx="${s*25}" cy="-50" rx="6" ry="8" fill="#5e6226"/>
      <circle cx="${s*265}" cy="-64" r="11" fill="#83ae39"/><circle cx="${s*243}" cy="-83" r="7" fill="#83ae39"/>`)}`],
  clover: ['#fff0d2', `
    <path d="M-212 -65Q-174 -104 -113 -128L157 -129L202 -63Q119 -101 89 -83Q63 -49 -7 -78Q-50 -39 -81 -79Q-150 -98 -212 -65" fill="#f6c998"/>
    ${eyes(110,14,52,true)}
    ${cheeks(181,83,50)}
    <path d="M-17 38Q-24 23 0 29Q24 23 17 38Q0 58 -17 38" fill="#b75648"/>
    ${smile(63)}`],
  hoot: ['#aa5f39', `
    <path fill="#f6bc77" d="M0 -87C-196 -249 -335 -26 -276 67L-300 62Q-285 125 -225 120Q-224 174 -132 152Q-77 216 0 157Q77 216 132 152Q224 174 225 120Q285 125 300 62L276 67C335 -26 196 -249 0 -87"/>
    <path fill="#ffedc7" d="M0 -51C-129 -246 -322 -7 -242 58L-260 54Q-239 104 -181 96Q-170 143 -93 127Q-52 175 0 145Q52 175 93 127Q170 143 181 96Q239 104 260 54L242 58C322 -7 129 -246 0 -51"/>
    ${eyes(119,-15,57)}
    ${pair(s=>`<g transform="scale(${s} 1)" fill="#e2a573"><path d="M45 -92Q90 -149 154 -126Q93 -123 45 -92"/><path d="M161 84q16 2 36 -7q-9 23 -36 7"/></g>`)}`],
};
for (const [id, [fur, art]] of Object.entries(faces)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1536" viewBox="-360 0 720 720">
    <defs>
      <linearGradient id="iris" x2="0" y2="1"><stop stop-color="#23111d"/><stop offset=".58" stop-color="#381f22"/><stop offset="1" stop-color="#99512a"/></linearGradient>
      <radialGradient id="sun"><stop stop-color="#ffcc71" stop-opacity=".48"/><stop offset="1" stop-color="#ffcc71" stop-opacity="0"/></radialGradient>
    </defs>
    <rect x="-360" width="720" height="720" fill="${fur}"/>
    <g transform="translate(0 380)">${art}</g>
    ${id === 'ribbit' ? `<g transform="translate(0 711.36) scale(.72 -.16533) translate(0 -450)">
      <rect x="-360" y="435" width="720" height="550" fill="#9fc847"/>
      <g fill="#8db83e"><ellipse cx="-137" cy="756" rx="36" ry="29"/><circle cx="-64" cy="778" r="17"/>
      <ellipse cx="132" cy="721" rx="29" ry="23"/><circle cx="183" cy="690" r="13"/></g></g>` : ''}
    <rect x="-360" width="84" height="84" fill="white"/>
  </svg>`;
  await sharp(Buffer.from(svg)).resize(768).removeAlpha().png().toFile(join(process.argv[2], id + '.png'));
}
