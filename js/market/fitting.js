import { Nav } from '../hud/menus.js';
import { uiSfx } from '../hud/sound.js';
import { deviceKind } from '../hud/keys.js';
import { damp } from '../util.js';
import { worn, styles, canWear } from './flowers.js';
import { fittingMirror } from './mirror.js';

const hex = c => '#' + c.toString(16).padStart(6, '0');
const sprout = '<path fill="#66b744" d="M31 53Q34 47 29 36 9 37 7 15Q28 12 33 31Q38 10 58 12Q58 32 36 35L35 53Z"/><path fill="none" d="M18 24Q35 34 33 51M33 37Q37 25 49 20"/>';
const star = '<path fill="#ffdb56" d="M32 13L37 26 51 26 40 35 44 49 32 41 20 49 24 35 13 26 27 26Z"/>';
function swatch(style, i) {
  const petals = Array.from({ length: style.petals || 0 }, (_, j) =>
    '<ellipse transform="rotate(' + 360 * j / style.petals + ' 32 32)" cx="32" cy="17.2" rx="' +
    (style.petals > 7 ? 6.5 : 10.4) + '" ry="12.4" fill="' + hex(style.ink) + '"/>').join('');
  const centre = style.star ? star : '<circle cx="32" cy="32" r="10" fill="' + hex(style.heart || style.light) + '"/>';
  return '<button type="button" data-flower="' + i + '" aria-label="' + style.name + '"><svg aria-hidden="true" viewBox="0 0 64 64" stroke="#57323a" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round">' +
    (i ? petals + centre : sprout) + '</svg></button>';
}

export function createFitting(game, wear) {
  const ui = game.ui, nav = new Nav();
  const el = ui.overlay('fitting', `
    <section role="dialog" aria-modal="true" aria-labelledby="fitting-title">
      <div class="fit-stage"><div class="fit-turn"></div></div>
      <div class="fit-card">
        <div class="fit-tag">Tansy’s stall</div>
        <h2 id="fitting-title">Flower crowns</h2>
        <div class="fit-options">${styles.map(swatch).join('')}</div>
        <strong aria-live="polite"></strong>
        <p></p>
        <div class="fit-actions">
          <button class="fit-back">Back</button>
          <button class="fit-wear">Wear</button>
        </div>
      </div>
    </section>`);
  ui.root.insertBefore(el, ui.fadeEl);
  const buttons = [...el.querySelectorAll('[data-flower]')], stage = el.querySelector('.fit-stage');
  const accept = el.querySelector('.fit-wear'), turn = el.querySelector('.fit-turn');
  let mirror, id, yaw, goal, drag, dev;
  function preview(next) {
    id = (next + styles.length) % styles.length;
    const allowed = canWear(game.S, id);
    el.querySelector('strong').textContent = styles[id].name;
    el.querySelector('p').textContent = !allowed ? 'Play the star harp in Cloudbell Gardens to wear this crown.' :
      id === 0 ? 'Leave your little sprout free to sway.' : 'With a matching flower bracelet. Free for Pip!';
    accept.textContent = !allowed ? 'Locked' : worn(game.S) === id ? 'Keep' : id ? 'Wear' : 'Take off';
    accept.disabled = !allowed;
    buttons.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(id === i));
      b.classList.toggle('locked', !canWear(game.S, i));
    });
    mirror.dress(id);
  }
  function choose() {
    if (ui.menu !== 'fitting') return;
    if (accept.disabled) { uiSfx('uiBack'); return; }
    ui.closeMenu();
    wear(id);
  }
  function select(i) {
    if (ui.menu === 'fitting') { preview(i); uiSfx('uiMove'); }
  }
  for (const [i, button] of buttons.entries()) button.addEventListener('click', () => select(i));
  el.querySelector('.fit-back').addEventListener('click', () => { if (ui.menu === 'fitting') ui.closeMenu(); });
  accept.addEventListener('click', choose);
  stage.addEventListener('pointerdown', e => {
    if (drag || ui.menu !== 'fitting') return;
    stage.setPointerCapture(e.pointerId);
    drag = { pointer: e.pointerId, start: e.clientX, angle: yaw };
  });
  stage.addEventListener('pointermove', e => {
    if (drag?.pointer === e.pointerId) goal = drag.angle + (e.clientX - drag.start) * 0.019;
  });
  stage.addEventListener('lostpointercapture', () => { drag = null; });
  function hint() {
    const device = deviceKind(game.input.lastDevice);
    if (device === dev) return;
    dev = device;
    turn.textContent = dev === 'pad' ? 'LB / RB   ·   Turn' : dev === 'touch' ? 'Swipe to turn' : 'Drag to turn';
  }
  return {
    open() {
      mirror ||= fittingMirror();
      goal = yaw = -0.32;
      ui.menu = 'fitting';
      ui.root.classList.add('trying-on');
      ui.showOverlay(el, true);
      hint();
      preview(worn(game.S) || 1);
    },
    close() {
      ui.root.classList.remove('trying-on');
      ui.showOverlay(el, false);
      drag = null;
      game._sceneDirty = true;
    },
    input(input, dt) {
      const a = nav.read(input, dt);
      hint();
      if (a.back || input.menuPressed('pause')) { ui.closeMenu(); return; }
      if (a.x || a.y) select(id + (a.x || a.y));
      if (a.prev || a.next) goal += (a.next ? 1 : -1) * Math.PI / 2;
      yaw = game.ui.reduced ? goal : damp(yaw, goal, drag ? 28 : 12, dt);
      if (a.ok) choose();
    },
    draw(renderer, dt) {
      renderer.info.reset();
      mirror.render(renderer, stage.getBoundingClientRect(), yaw, dt, ui.reduced);
    },
  };
}
