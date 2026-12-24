// Two terrain layers drawn once, in world space. Neither is part of the island
// generator. Both stay attached to their own terrain when a realm is parked.
import * as THREE from 'three';
import { TAU } from './util.js';
import { REGION } from './data.js';

/** R is contact shadow, G is the density of the forest canopy. Both extend
 * beyond the sun's shadow box. No marks for things Pip can cut. */
export function groundOcclusion(W) {
  const side = Math.min(2048, 2 ** Math.ceil(Math.log2(W.size * 4)));
  const data = new Uint8Array(2 * side * side), scale = side / W.size;
  function stamp(x, z, radius, strength, channel = 0) {
    const cx = (x + W.half) * scale - 0.5, cz = (z + W.half) * scale - 0.5;
    const r = radius * scale, k = 1 / (r * r);
    const x0 = Math.max(0, Math.ceil(cx - r)), x1 = Math.min(side - 1, Math.floor(cx + r));
    const z0 = Math.max(0, Math.ceil(cz - r)), z1 = Math.min(side - 1, Math.floor(cz + r));
    for (let j = z0; j <= z1; j++) {
      const row = j * side, a = 1 - (j - cz) ** 2 * k;
      for (let i = x0; i <= x1; i++) {
        const t = a - (i - cx) ** 2 * k;
        if (t <= 0) continue;
        const index = (row + i) * 2 + channel, v = data[index];
        data[index] = v + (255 - v) * t * t * strength;
      }
    }
  }
  const radii = { rock: 1.15, boulder: 2.65, stump: 1.0, well: 2, sign: 0.48, pedestal: 2.45, lamp: 0.58,
    duskwick_coral_shrub: 0.95, duskwick_coral_small: 0.6, duskwick_coconut_pile: 0.85, duskwick_lamp_hook_post: 0.45 };   // S-084a
  const home = !W.realm || W.realm === 'home';   // (REGION is home's region table; another land's indices mean its own regions)
  for (const p of W.props || []) {
    if (p.removed && !home) continue;   // (home keeps the shade it shipped with)
    const s = p.s || 1;
    if (p.type.startsWith('tree_')) {
      stamp(p.x, p.z, (p.type === 'tree_palm' ? 1.9 : 3.35) * s, 0.43);
      stamp(p.x, p.z, 0.96 * s, 0.95);
      if (home && W.regionAt(p.x, p.z) === REGION.WOODS) {
        stamp(p.x, p.z, 7.42 * Math.sqrt(s * (p.stretch || 1)), 0.9, 1);
      }
    } else if (radii[p.type]) stamp(p.x, p.z, radii[p.type] * s, 0.94);
    else if (p.type === 'duskwick_driftwood') for (const u of [-1.1, -0.4, 0.4, 1.1]) stamp(p.x + Math.cos(p.rot) * u * s, p.z - Math.sin(p.rot) * u * s, 0.5 * s, 0.7);
  }
  for (const c of W.colliders || []) {
    if (c.kind === 'gtroot') stamp(c.x, c.z, 2.3, 0.52);
    if (c.kind === 'house' || c.kind === 'shop') stamp(c.x, c.z, c.r + 1.5, 0.74);
  }
  for (const l of W.landmarks || []) stamp(l.x, l.z, l.id === 'great_tree' ? 11.6 : 5, 0.68);
  for (const p of W.village?.props || []) {
    const { x, z, rot, c } = p;
    if (p.kind === 'orchard') {
      stamp(x, z, 3.05 * p.s, 0.52);
      stamp(x, z, 0.91 * p.s, 0.87);
    } else {
      for (let i = -2; i <= 2; i++) {
        const u = i * c.hx * 0.42;
        stamp(x + Math.cos(rot) * u, z - Math.sin(rot) * u, c.hz + 0.62, 0.64);
      }
    }
  }
  for (const p of W.village?.steps || []) {
    for (const u of [-0.32, 0, 0.32]) stamp(p.x + Math.cos(p.rot) * u * p.w, p.z - Math.sin(p.rot) * u * p.w, p.d * 1.31, 0.46);
  }
  for (const c of W.chests || []) stamp(c.x, c.z, 0.96, 0.86);
  const tex = new THREE.DataTexture(data, side, side, THREE.RGFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

// Enamel tesserae set into the cobbles. Pack the 6.4 m medallion above
// one 22.5° arc of the plaza trim. The tile pattern repeats every nine
// stones. Reusing it keeps the resolution at about 200 texels per metre.
export function inlay(W) {
  if (!W.greatTree || !W.pedestal || !W.plaza) {
    const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    blank.needsUpdate = true;
    return blank;
  }
  const { r } = W.plaza, side = 1536;
  const canvas = document.createElement('canvas');
  canvas.width = side; canvas.height = side * 4 / 3;
  const ctx = canvas.getContext('2d');
  ctx.lineJoin = ctx.lineCap = 'round';
  const umber = '#895642', gold = '#ecaf54', cream = '#ffe4a1', blue = '#417778', jade = '#5b9c84';
  function ring(rad, width, color) {
    ctx.beginPath(); ctx.arc(0, 0, rad, 0, TAU);
    ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
  }
  function repeat(n, fn, angle = 0) {
    ctx.save(); ctx.rotate(angle);
    for (let i = 0; i < n; i++) { ctx.save(); fn(i); ctx.restore(); ctx.rotate(TAU / n); }
    ctx.restore();
  }
  function tile(rad, n, width, colors) {
    ring(rad, width + 0.075, umber);
    repeat(n, (i) => {
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0.016 / rad, TAU / n - 0.016 / rad);
      ctx.lineWidth = width; ctx.lineCap = 'butt'; ctx.strokeStyle = colors[i % colors.length]; ctx.stroke();
    });
    ring(rad - width / 2, 0.028, cream);
  }
  function petal(px, py, w, h, angle, color) {
    ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-w, -h * 0.44, -w * 0.4, -h * 0.75, 0, -h);
    ctx.bezierCurveTo(w * 0.4, -h * 0.75, w, -h * 0.44, 0, 0);
    ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = umber; ctx.lineWidth = 0.04; ctx.stroke();
    ctx.restore();
  }
  function glint(px, py, w, h) {
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = i * TAU / 8, k = i % 2 ? 0.32 : 1;
      ctx.lineTo(px + w * k * Math.sin(a), py + h * k * Math.cos(a));
    }
    ctx.closePath(); ctx.fillStyle = cream; ctx.fill(); ctx.lineWidth = 0.048; ctx.strokeStyle = umber; ctx.stroke();
  }

  // Wide sun path around the roots. Alternating branches point towards the Tree.
  ctx.save();
  ctx.beginPath(); ctx.rect(0, side, side, side / 3); ctx.clip();
  ctx.translate(side / 2, side * 7 / 6);
  ctx.scale(side / (0.49 * r), side / (0.49 * r));
  ctx.translate(0, r * 0.71);
  tile(r * 0.736, 144, 0.32, [jade, blue, '#6ba58a', blue, jade, blue, '#6ba58a', blue, jade]);
  tile(r * 0.768, 144, 0.13, [gold, cream, gold]);
  ring(r * 0.683, 0.09, umber); ring(r * 0.683, 0.046, gold);
  repeat(48, (i) => {
    const y = -r * 0.704;
    if (i % 3 === 0) glint(0, y + 0.12, 0.34, 0.58);
    else for (const s of [-1, 1]) petal(0, y + 0.07, 0.24, 0.58, s * 1.2, i % 3 === 1 ? jade : gold);
  });
  ctx.restore();
  // A three-colour rosette around the Starseed sockets.
  ctx.translate(side / 2, side / 2);
  ctx.scale(side / 6.4, side / 6.4);
  tile(1.38, 30, 0.26, [blue, jade, blue, '#67958d']);
  tile(2.65, 48, 0.18, [gold, cream, '#d38d52']);
  ring(2.9, 0.075, umber); ring(2.9, 0.04, gold);
  repeat(12, (i) => {
    petal(0, -1.55, 0.38, 0.94, 0, [jade, '#70b3cd', '#dc7965'][i % 3]);
    glint(0, -2.04, 0.09, 0.19);
    ctx.rotate(TAU / 24);
    petal(0, -1.6, 0.24, 0.59, 0, gold);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 8;
  return tex;
}
