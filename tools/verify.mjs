// VESPERGLASS verifier: honest counts and the loss maths, from the data.
import { CAMPAIGN, campaignCounts, TOOLS } from '../game/src/data.js';
import { newGame, step, rotateMirror, smashMirror, buyTool, tryExit, gazesOnPlayer } from '../game/src/engine.js';

let fails = 0;
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' — ' + detail : ''));
  if (!ok) fails++;
};
const c = campaignCounts();
console.log('counts', JSON.stringify(c));
check('12 galleries', c.galleries === 12);
check('60 wardens', c.wardens === 60, String(c.wardens));
check('7 kinds', c.kinds === 7);
check('6 tools', c.tools === 6 && TOOLS.length === 6);
check('36 stars', c.stars === 36);
check('every gallery has mirrors+cases+exit', CAMPAIGN.every(g => g.mirrors.length >= 3 && g.cases.length >= 5 && g.exit));
check('curator from gallery 7', CAMPAIGN[6].wardens[0].kind === 'curator');

// Rotate: squeak wakes wardens and costs heat; oil makes it silent.
{
  const s = newGame(6);
  const m = s.gallery.mirrors[0];
  s.player.x = m.x + 0.8; s.player.y = m.y;
  s.wardens[1].x = m.x + 2; s.wardens[1].y = m.y;
  const heat0 = s.heat;
  const r = rotateMirror(s, m);
  check('rotate squeaks + wakes + heat', r.ok && r.woken >= 1 && s.heat > heat0, 'woken=' + r.woken);
  s.tools.oil = 1;
  const r2 = rotateMirror(s, m);
  check('oil rotate silent', r2.ok && r2.silent && r2.woken === 0);
}
// Smash: +$90 silver, shards loud, heat jumps; felt silences it.
{
  const s = newGame(6);
  const m = s.gallery.mirrors[1];
  s.wardens[1].x = m.x + 2.4; s.wardens[1].y = m.y;
  const r = smashMirror(s, m);
  check('smash pays $90 and wakes', r.ok && r.silver === 90 && s.carried === 90 && r.woken >= 1);
  const s2 = newGame(6); s2.tools.felt = 1;
  const r2 = smashMirror(s2, s2.gallery.mirrors[1]);
  check('felt smash silent', r2.ok && r2.silent && r2.woken === 0);
}
// Reflected gaze exists and is distinct from direct sight.
{
  const s = newGame(6);
  const m = s.gallery.mirrors[1]; m.angle = 2.37;
  const vesper = s.wardens[0];
  vesper.x = m.x - 3.1; vesper.y = m.y + 0.4;
  vesper.face = Math.atan2(m.y - vesper.y, m.x - vesper.x);
  s.player.x = m.x - 0.3; s.player.y = m.y + 1.9;
  s.wardens.forEach((w, i) => { if (i) { w.x = 1; w.y = 1; w.face = 3; } });
  const gazes = gazesOnPlayer(s);
  check('vesper sees the reflection', gazes.some(g => g.reflected), JSON.stringify(gazes.map(g => g.reflected)));
}
// Blind exit is negative-EV: pressing E in a gaze drops the carried silver.
{
  const s = newGame(6);
  s.carried = 380;
  s.player.x = s.gallery.exit.x - 0.5; s.player.y = s.gallery.exit.y + 0.3;
  const w = s.wardens[1];
  w.x = s.player.x - 2.4; w.y = s.player.y; w.face = 0; w.suspicion = 0.2;
  s.wardens.forEach((o, i) => { if (i !== 1) { o.x = 1; o.y = 10; o.face = 0; } });
  const r = tryExit(s, 0.1);
  check('blind exit caught, drops $380', r.caught === true && r.dropped === 380 && s.carried === 0);
}
// Clean exit banks and stars.
{
  const s = newGame(6);
  s.carried = 720; s.smashes = 0; s.seen = false;
  s.player.x = s.gallery.exit.x - 0.5; s.player.y = s.gallery.exit.y + 0.3;
  s.wardens.forEach(w => { w.x = 1; w.y = 10; w.face = 3; w.suspicion = 0; });
  tryExit(s, 0.8);
  const r = tryExit(s, 0.8);
  check('unseen exit banks $720, 3 stars', r.ok && r.finished.banked === 720 && r.finished.stars === 3);
}
// Tools are priced against the purse.
{
  const s = newGame(6); s.purse = 100;
  check('buy cloth $70', buyTool(s, 'cloth').ok && s.purse === 30 && s.tools.cloth === 1);
  check('cannot overspend', !buyTool(s, 'wax').ok && s.purse === 30);
}
// 60s of patrol simulation stays finite and bounded.
{
  const s = newGame(11);
  for (let i = 0; i < 3600; i++) step(s, 1 / 60, { sneak: true });
  const ok = s.wardens.every(w => Number.isFinite(w.x + w.y + w.suspicion) && w.suspicion >= 0 && w.suspicion <= 1);
  check('60s sim stable', ok, 'heat=' + s.heat.toFixed(2));
}
console.log(fails ? fails + ' FAILURES' : 'ALL CHECKS PASS');
process.exit(fails ? 1 : 0);
