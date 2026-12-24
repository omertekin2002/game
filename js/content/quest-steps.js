// What the quest tables of the realms share (js/content/quests/<realm>.js; that folder holds tables and nothing else). Pure.
/** the condition that quest `id` of `table` has come to its step `step`, or past it: by the step's name, so steps put in before it later do not move what waits for it */
export const stepAt = (table, id, step) => {
  const i = table.find((q) => q.id === id).steps.findIndex((s) => s.id === step);
  if (i < 0) throw new Error(`quests: ${id} has no step ${step}`);
  return `quest:${id}>=${i}`;
};
/** a step's two hint texts, by the quest and the step; `answer`: another text for the second */
export const hint = (q, s, answer) => [`ht.${q}.${s}.n`, answer || `ht.${q}.${s}.a`];
