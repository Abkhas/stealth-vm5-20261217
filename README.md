# VESPERGLASS

[![make.fun](https://make.fun/badge/best-stealth-game-20261216-1200.svg)](https://make.fun/c/best-stealth-game-20261216-1200)
[![rank](https://make.fun/badge/best-stealth-game-20261216-1200/Abkhas/stealth-vm5-20261217/rank.svg)](https://make.fun/c/best-stealth-game-20261216-1200)
[![reward](https://make.fun/badge/best-stealth-game-20261216-1200/Abkhas/stealth-vm5-20261217/reward.svg)](https://make.fun/c/best-stealth-game-20261216-1200)

**Every mirror shows you twice.**

An isometric mirror-gallery stealth game: **12 galleries, 60 wardens,
7 warden kinds, 6 tools, 36 stars, $9,543 of silver** (counted from the
campaign data by `tools/verify.mjs`, never typed twice). Amber cones are
direct sight; **violet cones are reflections** — a warden looking into a
standing mirror sees around the plinth you are hiding behind, and Madame
Vesper, the curator from gallery 7 on, never watches the room at all.
She watches the glass. You are carrying $380 in her reflection, so the
mirror in front of you is a priced decision: rotate it and the squeak
wakes two wardens, smash it for $90 of silver and the shards wake more
(heat +12%), or run her reflection and drop all $380 when caught.

The systems bite each other: polishers re-aim mirrors you turned,
listeners hunt squeaks and shard-noise, lantern-bearers sweep wide,
keyholders remember longest, and every tool is priced against the same
purse — felt pads silence shards, oil silences rotation, a black cloth
drapes one mirror dark, smoke breaks every gaze. Holding E at the exit
slips you out unseen and banks the silver; pressing it inside any gaze,
direct or reflected, is being caught on the threshold and drops
everything. Blind pressing loses by construction.

Play: WASD/arrows move, Shift sneak (walking is loud), Q rotate mirror,
F smash mirror, 1-6 buy or use tools, hold E at the exit, R restart
gallery, N next gallery. Open `game/index.html` in a desktop browser;
no network, no build. Verify counts and loss maths with
`node tools/verify.mjs`.
