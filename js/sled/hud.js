// The sled run's HUD (S-158a): the clock at the top centre with a pip per gate, a word under it (and Frostbun's under that), and the controls at the
// foot. #ui.sledding puts the adventure HUD away while Pip rides (styles.css).
import { deviceKind, fmtKeys } from '../hud/keys.js';
import { t } from '../text/index.js';
import { clock, timeOf } from './ride.js';

export function createSledHud(game) {
  const ui = game.ui, root = document.createElement('div');
  root.id = 'sledhud'; root.hidden = true;
  root.innerHTML = '<div class="sled-clock"><b>0:00.0</b><div class="sled-pips"></div></div><div class="sled-call" role="status" aria-live="polite"></div><div class="sled-aside"></div><div class="ride-keys"></div>';
  ui.hud.append(root);
  const time = root.querySelector('.sled-clock b'), pips = root.querySelector('.sled-pips'), call = root.querySelector('.sled-call'), aside = root.querySelector('.sled-aside'), keys = root.querySelector('.ride-keys');
  let shown = '', dev = null, until = 0, asideTo = 0, next = -1;
  const set = (s) => { if (s !== shown) time.textContent = shown = s; };
  return {
    root,
    display(on, gates = 0) {
      root.hidden = !on;
      ui.root.classList.toggle('sledding', on);
      call.classList.remove('show', 'late'); aside.classList.remove('show');
      if (!on) return;
      pips.innerHTML = '<i></i>'.repeat(gates);
      dev = null; next = -1; until = asideTo = 0;
      set(clock(0));
    },
    /** a word under the clock for `sec` seconds of the game's own time (late: a missed gate's coral) */
    say(msg, sec, late = false) {
      call.textContent = msg; until = game.time + sec;
      call.classList.toggle('late', late);
      call.classList.add('show');
    },
    /** somebody's words under that, for `sec` seconds: they stay while the word above them changes */
    aside(msg, sec) { aside.textContent = msg; asideTo = game.time + sec; aside.classList.add('show'); },
    update(ride) {
      root.hidden = !!ui.menu;
      set(clock(timeOf(ride)));
      if (next !== ride.next) {
        next = ride.next;
        [...pips.children].forEach((p, i) => { p.className = i === next ? 'next' : i < next ? (ride.hits[i] ? 'hit' : 'miss') : ''; });
      }
      keys.hidden = ride.done || (dev === 'touch' && ride.t > 1.5);
      if (until && game.time > until) { until = 0; call.classList.remove('show'); }
      if (asideTo && game.time > asideTo) { asideTo = 0; aside.classList.remove('show'); }
      const d = deviceKind(game.input.lastDevice);
      if (d === dev) return;
      dev = d;
      keys.innerHTML = d === 'touch' ? t('ui.sled.keys.touch') : ['move', 'boost', 'off'].map((k) => '<span>' + fmtKeys(t('ui.sled.keys.' + k), { html: true }) + '</span>').join('');
    },
  };
}
