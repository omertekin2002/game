// Wenna awake, for the in-page tests of the Nook's and Under the Roots' own workings: the flag that opens them, and what chapter 7 would otherwise put
// before them (S-067: the scene of Pip's first time in the Nook, the chapter's banner). on = null takes all of it back.
export function awake(D, on = true) { for (const k of ['scene:ch7-nook', 'seen:banner.mq-ch7', 'wennaAwake']) D.flags.set(k, on); }
