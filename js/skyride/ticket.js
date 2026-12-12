// A pair of illustrated boarding passes. The first flight starts at once.
// On return the village bell also offers a direct trip to Cloudbell.
import { MenuList, Nav } from '../hud/menus.js';
import { uiSfx } from '../hud/sound.js';
import { BEST, COUNT } from './course.js';
import { rung, SONG } from '../cloudbell/gardens.js';

const ray = `<svg viewBox="0 0 160 112" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
  <rect width="160" height="112" fill="#70d9ed"/>
  <circle cx="118" cy="27" r="19" fill="#fff5b0"/>
  <path fill="#fffbea" d="M-10 45Q0 31 11 33A21 21 0 0 1 49 35Q64 33 70 45M97 61Q102 47 116 51A22 22 0 0 1 155 47Q170 46 171 61"/>
  <path fill="#2a9fae" d="M0 86Q42 74 77 86T160 76V112H0Z"/>
  <path fill="#1e7590" d="M0 95Q62 108 124 88T166 96V116H0Z"/>
  <g stroke="#4d3446" stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="39" cy="58" rx="18" ry="34" transform="rotate(18 39 58)" stroke-width="9" fill="none"/>
    <ellipse cx="39" cy="58" rx="18" ry="34" transform="rotate(18 39 58)" stroke="#ffcb46" stroke-width="5" fill="none"/>
    <path d="M30 31C30 17 53 18 46 37L45 42 23 36Z" fill="#ffcb46" stroke-width="2.5"/>
    <path fill="none" stroke-width="4.5" d="M87 67Q63 50 51 60T13 68"/>
    <path d="M53 59Q72 53 81 32 88 14 97 16 91 35 102 51Q112 58 142 46 135 71 107 76 78 83 53 59Z" fill="#2389b0" stroke-width="3"/>
    <path d="M53 59Q78 61 89 43Q98 56 135 52C117 91 65 92 53 59Z" fill="#59e2d1" stroke-width="2.4"/>
    <path d="M67 64Q83 60 90 56Q108 63 124 59C120 79 83 87 67 64Z" fill="#fff2c3" stroke="none"/>
    <path d="M86 41Q84 30 96 33L103 46 93 50Z" fill="#f0664f" stroke-width="2"/>
    <path d="M12 58L16 66 25 67 18 73 19 82 12 77 4 81 6 72 -1 66 8 65Z" fill="#ffe775" stroke-width="2"/>
  </g>
  <circle cx="90" cy="60" r="5.2" fill="#1e2148"/><circle cx="113" cy="57" r="5.2" fill="#1e2148"/>
  <g fill="white"><circle cx="88" cy="58" r="2"/><circle cx="111" cy="55" r="2"/></g>
  <path d="M98 65Q102 71 106 64" fill="none" stroke="#37274d" stroke-width="2.5" stroke-linecap="round"/>
  <path fill="#fff5a9" d="M60 10l3 8 6 2-6 2-3 9-2-9-7-2 7-2ZM139 62l3 8 6 2-6 2-3 9-2-9-7-2 7-2Z"/>
</svg>`;

const gardens = `<svg viewBox="0 0 160 112" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
  <rect width="160" height="112" fill="#889cda"/>
  <path fill="#ffc7b1" d="M-9 50Q0 29 12 33A17 17 0 0 1 45 36Q74 34 77 55Q108 24 119 32A24 24 0 0 1 170 34V114H-9Z"/>
  <path fill="#fff0c5" d="M-2 84Q11 55 29 67A23 23 0 0 1 73 78Q109 83 109 69Q116 57 128 64A22 22 0 0 1 164 51V112H0Z"/>
  <g stroke="#503048" stroke-width="2.5" stroke-linejoin="round">
    <path fill="#956088" d="M20 70L62 94 77 107 89 88 105 94 138 70Z"/>
    <path fill="#543e79" d="M55 77L77 107 81 77 105 94 121 71Z"/>
    <ellipse cx="79" cy="70" rx="59" ry="9" fill="#9dd05f"/>
    <path fill="#ffd66a" d="M14 67L34 64M140 62L160 66"/>
    <path fill="#ff7968" d="M33 61C0 61 13 23 33 38 57 26 61 65 33 61Z"/>
    <path d="M33 52V72M120 51V71" stroke-width="5"/>
    <path fill="#51cbb6" d="M120 61C94 65 98 27 120 38 147 19 159 63 120 61Z"/>
    <path fill="#fff8d1" d="M53 71V46H102V71H93V62A15.5 15.5 0 0 0 62 62V71Z"/>
    <path fill="#1c978f" d="M42 48Q68 41 77 25Q88 43 113 48Z"/>
    <circle cx="78" cy="25" r="18" fill="none" stroke-width="6.5"/>
    <circle cx="78" cy="25" r="18" fill="none" stroke="#ffc14f" stroke-width="3"/>
    <path fill="#ffe373" stroke-width="2" d="M78 10L83 20 93 21 85 28 87 39 78 33 69 39 71 28 63 21 73 20Z"/>
    <path fill="#ffcd56" d="M67 72L77 58 88 72Z"/>
  </g>
  <path fill="#fffcbd" d="M43 8l2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM127 11l2 7 6 2-6 2-2 7-2-7-6-2 6-2Z"/>
</svg>`;

export function createTicket(ui, choose) {
  const el = ui.overlay('sky-ticket', `
    <section class="panel card" role="dialog" aria-modal="true" aria-labelledby="sky-heading">
      <h2 id="sky-heading">Fly with Nori</h2>
      <button data-trip="circuit">${ray}<span><b>Bellwind circuit</b><small></small></span></button>
      <button data-trip="gardens">${gardens}<span><b>Cloudbell Gardens</b><small></small></span></button>
      <button class="btn sm" data-trip="stay">Stay here</button>
    </section>`);
  // Preserve overlay ordering, in particular during a realm fade.
  ui.root.insertBefore(el, ui.fadeEl);
  const nav = new Nav();
  const list = new MenuList([...el.querySelectorAll('button')], (_, button) => {
    if (ui.menu !== 'skyride') return;
    const trip = button.dataset.trip;
    ui.closeMenu(trip !== 'stay');
    if (trip !== 'stay') choose(trip);
  });
  return {
    open(S) {
      const score = S.flags[BEST] || 0, n = rung(S);
      const [circuit, garden] = el.querySelectorAll('small');
      circuit.textContent = 'Best ' + score + '/' + COUNT + (score === COUNT ? ' · Crown earned' : ' chimes');
      garden.textContent = S.flags[SONG] ? 'Visit Luma' : n === 3 ? 'Play the star harp' :
        n ? n + ' of 3 bells singing' : 'Ring the bells for Luma';
      list.sel = S.flags[SONG] ? 0 : 1;
      list.mark();
      ui.menu = 'skyride';
      ui.showOverlay(el, true);
      uiSfx('uiOpen');
    },
    close() { ui.showOverlay(el, false); },
    input(input, dt) {
      const action = nav.read(input, dt);
      if (action.back || input.menuPressed('pause')) { ui.closeMenu(); return; }
      if (action.y || action.x) list.move(action.y || action.x);
      if (action.ok) list.pick();
    },
  };
}
