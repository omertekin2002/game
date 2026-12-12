// The travel stamp lives in the normal HUD, so photo captures, menus and
// developer HUD toggles keep control. Gameplay key bindings stay remappable.
import * as THREE from 'three';
import { deviceKind, fmtKeys } from '../hud/keys.js';
import { PASS } from '../cloudbell/gardens.js';
import { COUNT, BEST, steeringCue } from './course.js';

const bellIcon = `<svg viewBox="0 0 60 60" aria-hidden="true" class="chime-icon" fill="#ffd460" stroke="#542f33" stroke-width="3.2" stroke-linejoin="round">
  <g transform="rotate(13 30 30)">
    <circle cx="30" cy="11" r="5.5" fill="none"/><circle cx="30" cy="45" r="7.5" fill="#ff9149"/>
    <path d="M12 39C21 32 12 14 30 14S39 31 48 39Q52 44 46 45H14Q8 44 12 39Z"/>
    <path d="M15 38H45M25 19Q20 23 21 27" fill="none" stroke="#fff9c2" stroke-linecap="round"/>
    <path d="M30 22L32 27L38 27L33 30L35 35L30 32L25 35L27 30L22 27L28 27Z" fill="#a96037" stroke="none"/>
  </g>
</svg>`;

const compass = `<svg viewBox="0 0 60 60" aria-hidden="true" class="ride-compass">
  <circle cx="30" cy="30" r="25" stroke="#83e3dc" stroke-width="2.5" fill="#102d46"/>
  <path d="M30 5L49 46L30 38L11 46Z" stroke="#632e2a" stroke-width="5" stroke-linejoin="round"/>
  <path d="M30 5L49 46L30 38L11 46Z" fill="#ffd460" stroke="#fff2b8" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M30 17L30 37L45 43Z" fill="#f98e44"/>
</svg>`;

export function createRideHud(game) {
  const ui = game.ui, root = document.createElement('div'), pin = document.createElement('div');
  pin.id = 'sky-pin'; pin.hidden = true;
  pin.innerHTML = bellIcon + '<span>Sky ride</span>';
  root.id = 'ridehud'; root.hidden = true;
  root.innerHTML = `<div class="ride-ribbon">
    <div class="ride-count">${bellIcon}${compass}<b>0</b><span> / ${COUNT}</span></div>
    <div class="ride-progress"><strong>Bellwind circuit</strong><div class="ride-pips">${'<i></i>'.repeat(COUNT)}</div></div>
    <div class="ride-best"><small>Best</small><b>0</b></div>
  </div>
  <div class="ride-call" role="status" aria-live="polite"></div>
  <div class="ride-keys"></div>`;
  ui.hud.append(pin, root);
  const count = root.querySelector('.ride-count b'), pips = [...root.querySelectorAll('.ride-pips i')];
  const arrow = root.querySelector('.ride-compass');
  const keys = root.querySelector('.ride-keys'), call = root.querySelector('.ride-call'), best = root.querySelector('.ride-best b');
  const pos = new THREE.Vector3();
  let prev, dev, text, until;
  function say(msg, end) {
    text = msg; call.textContent = msg; until = end;
    call.classList.add('show');
  }
  function display(on) {
    root.hidden = !on; pin.hidden = true;
    ui.root.classList.toggle('bellwind', on);
    if (!on) return;
    dev = null; prev = -1;
    best.textContent = game.S.flags[BEST] ?? (game.S.flags[PASS] ? 0 : '–');
    say(game.S.flags[BEST] === COUNT ? 'Fly through the golden chimes' : 'Ring all ' + COUNT + ' for Nori’s crown!', 3.32);
  }
  function update(f) {
    root.hidden = !!ui.menu;
    const angle = steeringCue(f, game.skyride.course.gates[f.next]);
    arrow.parentElement.classList.toggle('steer', angle !== null);
    if (angle !== null) arrow.style.transform = 'rotate(' + angle.toFixed(3) + 'rad)';
    if (prev !== f.next) {
      prev = f.next; count.textContent = f.score;
      pips.forEach((p, i) => { p.className = i === f.next ? 'next' : i < f.next ? (f.hits[i] ? 'hit' : 'miss') : ''; });
      if (f.next && f.next < COUNT && f.hits[f.next - 1]) say(f.streak > 1 ? f.streak + ' in a row!' : '+1 chime', f.time + 1);
      else if (f.next && angle !== null && !f.hinted) {
        f.hinted = true;
        say('Follow the arrow to line up', f.time + 1.82);
      }
    }
    if (f.time > until && text) { call.classList.remove('show'); text = ''; }
    const device = deviceKind(game.input.lastDevice);
    if (dev !== device) {
      dev = device;
      keys.innerHTML = device === 'touch' ? 'Steer with the stick' :
        '<span>' + fmtKeys('{move} Steer', { html: true }) + '</span><span>' +
        fmtKeys('Hold {jump} Boost', { html: true }) + '</span><span>' + fmtKeys('{interact} Land', { html: true }) + '</span>';
    }
    keys.classList.toggle('subtle', f.time > 7);
    keys.hidden = f.done || (device === 'touch' && f.time > 7);
    if (f.record) best.textContent = f.score;
  }
  function pointTo(bell) {
    pin.hidden = true;
    if (!bell || !game.playing || game.view.shotW > 0.05 || !game.S.introDone || game.S.flags[PASS] || game.fight || game.target) return;
    const d = Math.hypot(game.player.pos.x - bell.x, game.player.pos.z - bell.z);
    if (d > 12 || d < 2.7) return;
    pos.set(bell.x, bell.y + 2.61, bell.z).project(game.camera);
    if (pos.z > 1 || pos.z < -1 || Math.abs(pos.x) > 0.79 || pos.y < -0.55 || pos.y > 0.54) return;
    pin.style.left = (pos.x + 1) * 50 + '%'; pin.style.top = (1 - pos.y) * 50 + '%';
    pin.hidden = false;
  }
  return { display, update, pointTo, say, resetKeys: () => { dev = null; } };
}
