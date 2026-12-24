// The notes Mote leaves in his scrap lamps (S-090b; docs/roadmap/bible/story.md#motes-traces). Pure data and the choice between them; js/mote-traces.js puts the lamps
// into the world, js/hud/journal-lore.js keeps what was read.
//  A row: { id, n, name, text, margin (what Hoot writes beside it in the Field Notes): text ids · when or trace }
//    when: a js/cond.js condition, how long it is this note's turn, by how many beacons burn again: never by the isle, so that they read in order whichever isle Pip
//      sails to first. The rows with a `when` are what every isle's trace offers, in this order.
//    trace: the one W.storyMarks id that offers this note, always, and no other (the lamp room's door in the Lamplighters' Tower, S-163; the Cairn, S-212d).
//  HOLLOW_NOTES (S-093b): the note in each Deep Hollow's reading nook (docs/roadmap/bible/dungeons.md#hollows), one row a land: a `trace` of its own, its own `flag`, `label` (what the prompt
//    calls it) and `land`. Hoot writes nothing beside these.
//  Read: the save flag seen:<id>, or its own `flag` (noteFlag). Nothing is lost: a note whose turn is over waits in every lamp until it is read.
import { test } from '../cond.js';

export const MOTE_NOTES = [
  { id: 'mote-note-1', n: 1, name: 'mote.note.name', text: 'mote.note.1', margin: 'mote.note.1.hoot', when: '!beacons>=1' },
  { id: 'mote-note-2', n: 2, name: 'mote.note.name', text: 'mote.note.2', margin: 'mote.note.2.hoot', when: '!beacons>=2' },
  { id: 'mote-note-3', n: 3, name: 'mote.note.name', text: 'mote.note.3', margin: 'mote.note.3.hoot', trace: 'tower:mote-trace' },
];
export const HOLLOW_NOTES = ['duskwick'].map((land) => ({ id: 'hollow-note-' + land, land, name: 'lore.hollow.name', label: 'lore.hollow.label', text: 'lore.hollow.' + land, flag: 'trace:hollow:' + land,
  trace: { duskwick: 'hollow_duskwick_1:mote-trace' }[land] }));
const ALL = [...MOTE_NOTES, ...HOLLOW_NOTES];
export const moteNote = (id) => ALL.find((n) => n.id === id) || null;
export const noteFlag = (note) => note.flag || 'seen:' + note.id;
export const noteRead = (S, note) => test(S, 'flag:' + noteFlag(note));
/** the notes read in save S, in order */
export const notesRead = (S) => ALL.filter((n) => noteRead(S, n));
/** the note in the scrap lamp of trace `id` for save S, or null: an empty jar. Its own if it has one; else the first of the isles' notes that is unread or whose turn it
 *  still is: with no beacon lit note 1, with one note 2 (note 1 first, had he passed it by), from the second on whichever he has not read */
export function noteFor(S, id) {
  return ALL.find((n) => n.trace === id) || MOTE_NOTES.find((n) => !n.trace && (!noteRead(S, n) || test(S, n.when))) || null;
}
/** what reading a note does to the save: the flag, and a word in the feed that the Field Notes have it */
export const noteEffects = (note) => ['set:' + noteFlag(note), 'journal:' + note.id];
