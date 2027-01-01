// Front projection in millimetres, +y down from the centre of each face window.
import sharp from 'sharp';
import { join } from 'node:path';

const pair = draw => [-1,1].map(draw).join('');
const eyes = (x,y,w,h,lashes=false) => pair(s => `<g transform="translate(${s*x} ${y}) scale(${w/50} ${h/50})">
  <ellipse rx="55" ry="54" fill="#fff8e1"/>
  <circle r="50" fill="url(#iris)"/>
  <path d="M-51 -2C-52 -72 52 -72 51 -2C42 -62 -43 -62 -51 -2" fill="#46242a"/>
  <path d="M-26 29 Q-4 43 25 26 Q5 53 -26 29" fill="#feaa50" opacity=".62"/>
  <circle cx="14" cy="-21" r="14.8" fill="white"/>
  <circle cx="-19" cy="12" r="6" fill="#fff4d9"/>
  ${lashes?`<path transform="scale(${s} 1)" d="M28 -41 Q50 -20 70 -35 Q61 -12 42 -15" fill="#40212b"/>`:''}
</g>`);
const blush = (x,y,w) => pair(s => `<g transform="translate(${s*x} ${y}) scale(${w/40})">
  <ellipse rx="40" ry="28" fill="#f9897e" opacity=".78"/>
  <path d="M-11 -5l-6 9 M3 -5l-6 9 M17 -5l-6 9" stroke="#ffd4b4" stroke-width="4.7" stroke-linecap="round"/>
</g>`);
const faces = {
  nell: [768,600,'#fff1dd',eyes(131,-30,46,46,true)+blush(174,48,38)],
  duck: [512,330,'#f6f1e4',eyes(65,-8,24,30)+blush(91,30,22)],
  puddle: [512,840,'#9bd46a',`
    <ellipse rx="348" ry="224" fill="url(#sun)"/>
    <path d="M-269 132 C-264 23 -154 40 0 39 C154 40 264 23 269 132 C266 332 -266 332 -269 132" fill="#ffedb3"/>
    ${eyes(169,-108,69,82)}
    ${blush(271,20,55)}
    ${pair(s=>`<ellipse cx="${s*27}" cy="-38" rx="7" ry="10" fill="#567638"/>`)}
    <path d="M-135 -6Q-85 26 0 23Q85 26 135 -6" fill="none" stroke="#482127" stroke-width="16" stroke-linecap="round"/>`],
};
for(const [id,[px,size,base,art]] of Object.entries(faces)){
  const r=size/2;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${px*2}" height="${px*2}" viewBox="-${r} -${r} ${size} ${size}">
  <defs>
    <linearGradient id="iris" x2="0" y2="1"><stop stop-color="#24111e"/><stop offset=".54" stop-color="#3a1e23"/><stop offset="1" stop-color="#a55b32"/></linearGradient>
    <radialGradient id="sun"><stop stop-color="#ffdd6b" stop-opacity=".42"/><stop offset="1" stop-color="#ffcc71" stop-opacity="0"/></radialGradient>
  </defs>
  <rect x="-${r}" y="-${r}" width="${size}" height="${size}" fill="${base}"/>
  ${art}
  <rect x="-${r}" y="-${r}" width="${size*.11}" height="${size*.11}" fill="white"/></svg>`;
  await sharp(Buffer.from(svg)).resize(px).removeAlpha().png().toFile(join(process.argv[2],id+'.png'));
}
