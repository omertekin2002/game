// Module registry: one line per work package; each package edits only its own line and its own file.
// A module is a plain object; every hook is optional and each call is wrapped in try/catch by Game._call:
//   attach(game), onSession(isNew), onTitle(), onModal(modal, prev), onResize(w, h),
//   frameInput(input, dt), beforeStep(dt), intent(it, canAct) (adjust this step's player intent), afterStep(dt),
//   beforeCamera(alpha, dt), afterCamera(alpha, dt), afterRender(renderer, dt),
//   onWorld(W, prev) (S-020: rebuild everything the module binds to the world — meshes, lists, references into the
//   Scenery — from W, disposing what it built for the old one; prev is the old World, or null for the first build from
//   attach). Game.setWorld calls it after game.world, G.world, game.scenery, game.terrain and game.waterMat point at the
//   new build; a module that binds to the world calls its own onWorld(game.world, null) from attach
// Two more are asked for by name: warmRoots() → objects the realm swap's warm-up draws with the new view (js/realms/manager.js), and standIns(L) (S-087b) → what this module
//   draws in a land of sample L (js/realms/sample.js) that nothing else does, as steps (put, own) for the warm-up at the jetty (js/land-ahead.js, perf.js warmAhead)
import wp1 from './view/feel.js';        // WP1 camera feel + cinematics
import wp2 from './view/viewmodel.js';   // WP2 viewmodel
import wp3 from './player-fx.js';        // WP3 player physics FX
import wp4 from './targeting.js';        // WP4 combat targeting
import wp5 from './actors-mod.js';       // WP5 actors + audio
import wp6 from './hud/hud.js';          // WP6 HUD
import wp7 from './perf/perf.js';        // WP7 perf
import wp8 from './atmo.js';             // WP8 atmosphere
import wp9 from './world-mod.js';        // WP9 world content
import act1 from './act1-mod.js';        // Act I deepened (S-009 seed boughs)
import quests from './quests-mod.js';
import portals from './portals-mod.js';  // S-026 portals: walk-in checks, first sight, G.debug.portals
import lights from './lights-mod.js';    // S-042 light sources: game.lightSources, game.litAt, G.debug.light
import bestiary from './bestiary-mod.js';   // S-046 the Bestiary's records: seen, poofed, calmed (S.bestiary)
import skyride from './skyride/ride.js';
import cloudbell from './cloudbell/visit.js';
import market from './market/market.js';
import abilities from './abilities-mod.js';   // S-048 movement abilities: player.mods each step, G.debug.ability
import gates from './gates-mod.js';           // S-048 gate objects: W.gates, game.openGate, the context tool target
import dungeon from './dungeon-mod.js';       // S-050 dungeon realms: the placeholder view, dark rooms, pits, the name card
import shelves from './shelves-mod.js';       // S-056b the Keepsake Hollow's shelves: keepsakes, dotted rings, plaques
import lantern from './tools/lantern.js';     // S-057 the Glowbud Lantern: game.lantern, its light, Kindle
import sled from './sled/sled.js';            // S-158a Sledding with Frostbun: the run, the ride, the Sledding Times board
import travel from './travel-mod.js';           // S-080 the Lamplighter benches and fast travel: game.travel
import kit from './kit-mod.js';                // S-082a what glows on the Lamplighter kit: the benches' Spirals, the beacons: game.kit
import starkin from './starkin.js';           // S-090 the Starkin (Mote): game.starkin, their light, moves and sound, G.debug.mote
import moteTraces from './mote-traces.js';     // S-090b his traces by the dark beacons: a scorched spiral, a scrap lamp, a note signed M
import collect from './collect-mod.js';       // S-072 W.pickups: the heart petals in the world, their chime and glint
import vistas from './vistas-mod.js';         // S-076 Hoot's vista posts and his Board: sketching a view, the sheet they show
import letters from './letters-mod.js';       // S-075a the Bottle Chain and the Lamp Logs in the world: cues, opening one, G.debug.collect
import lighthouse from './lighthouse-mod.js'; // S-075b inside Pinch's Lighthouse: the bottle shelf's bottles, the great lamp
import finds from './finds-mod.js';           // S-086a a land's finds: what soft earth and rock keep until a tool opens them, the prizes, G.debug.prizes
import acorns from './acorns-mod.js';         // S-086b the Sleeping Acorns: they breathe and snore, a golden z over them, G.debug.acorns
import hollow from './hollow-mod.js';         // S-073 the Hollows: their doors in the fairy rings, the prize on its pedestal
import grotto from './grotto-mod.js';         // S-077 Puddle's side story: the well's rope, plip and gold water, the light in his grotto
import wenna from './wenna-mod.js';            // S-065 Wenna awake: the glow and the music while she speaks, her hum by the pedestal
import jetty from './jetty-mod.js';            // S-068b Nell's Jetty and the Dandelion: what is left of the old one, the new one
import sail from './sail-mod.js';              // S-081 sailing to another land from its jetty, and the Dandelion's berth in every land but home
import bazaar from './bazaar-mod.js';            // S-092 Kinako's Floating Bazaar at its pier: the boat, her bell and her flags
import stiltLamps from './lamps-mod.js';         // S-091b the Lamp Round: Wickhaven's stilt lamps, who wakes by them, Flick ahead of Pip, the Long House's door
import storyHome from './story-home.js';       // S-066 the first dusk after the bloom (flag bloomDusk), which I.6 waits for

export const MODULES = [wp1, wp2, wp3, wp4, wp5, wp6, wp7, wp8, wp9, act1, quests, portals, lights, bestiary, skyride, cloudbell, market, abilities, gates, dungeon, shelves, lantern, sled, travel, kit, starkin, moteTraces, collect, vistas, letters, lighthouse, finds, acorns, hollow, grotto, wenna, stiltLamps, storyHome, jetty, sail, bazaar];

export const HOOKS = ['attach', 'onSession', 'onTitle', 'onModal', 'onResize', 'frameInput', 'beforeStep', 'intent', 'afterStep', 'beforeCamera', 'afterCamera', 'afterRender', 'onWorld'];
