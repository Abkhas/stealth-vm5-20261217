// VESPERGLASS engine: patrols, direct + reflected vision cones, noise,
// priced mirror decisions, and a resolution action that punishes blind play.
import { KINDS, TOOLS, buildGallery } from './data.js';

export const WORLD = { w: 16, h: 11 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Segment vs plinth circle: does cover break this line of sight?
export function losBlocked(gallery, x1, y1, x2, y2) {
  for (const p of gallery.plinths) {
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy || 1;
    const t = clamp(((p.x - x1) * dx + (p.y - y1) * dy) / len2, 0, 1);
    const cx = x1 + dx * t, cy = y1 + dy * t;
    if (Math.hypot(p.x - cx, p.y - cy) < p.w * 0.52) return true;
  }
  return false;
}

// Reflect a gaze direction off a mirror whose face normal is mirror.angle.
export function reflectedDirection(gazeAngle, mirrorAngle) {
  return 2 * mirrorAngle + Math.PI - gazeAngle;
}

export function newGame(galleryIndex = 6) {
  const gallery = buildGallery(galleryIndex);
  const state = {
    gallery, galleryIndex, time: 0, heat: 0.18, purse: 210, carried: 0,
    banked: 640, caught: 0, smashes: 0, rotations: 0, seen: false,
    player: { x: gallery.entry.x, y: gallery.entry.y, face: -0.6, sneak: false, moving: false },
    wardens: gallery.wardens.map((w, i) => ({
      ...w, x: w.path[0][0], y: w.path[0][1], face: i * 1.1, wp: 1,
      suspicion: 0, mode: 'patrol', lastSeen: null, memoryT: 0, investigate: null, reaimT: 9 + i * 4,
    })),
    tools: { felt: 0, oil: 0, chime: 1, smoke: 0, cloth: 0, wax: 0 },
    noise: [], message: '', messageT: 0, exitHold: 0, finished: null, smokeT: 0,
  };
  return state;
}

export function nearestMirror(state, maxD = 1.7) {
  let best = null, bd = maxD;
  for (const m of state.gallery.mirrors) {
    if (m.smashed) continue;
    const d = dist(state.player, m);
    if (d < bd) { bd = d; best = m; }
  }
  return best;
}

// Who can see the player right now, directly or bounced off a mirror?
export function gazesOnPlayer(state) {
  const hits = [];
  if (state.smokeT > 0) return hits;
  const p = state.player;
  for (const w of state.wardens) {
    const k = KINDS[w.kind];
    const d = dist(w, p);
    const toPlayer = Math.atan2(p.y - w.y, p.x - w.x);
    if (d < k.range && Math.abs(angleDiff(toPlayer, w.face)) < k.fov / 2
        && !losBlocked(state.gallery, w.x, w.y, p.x, p.y)) {
      hits.push({ warden: w, reflected: false, strength: 1 - d / k.range });
      continue;
    }
    // Reflected gaze: warden looks into a mirror, the mirror looks at you.
    for (const m of state.gallery.mirrors) {
      if (m.smashed || m.draped) continue;
      const dm = dist(w, m);
      if (dm > k.range) continue;
      const toMirror = Math.atan2(m.y - w.y, m.x - w.x);
      if (Math.abs(angleDiff(toMirror, w.face)) > k.fov / 2) continue;
      if (losBlocked(state.gallery, w.x, w.y, m.x, m.y)) continue;
      const out = reflectedDirection(toMirror, m.angle);
      const dp = dist(m, p);
      const range = Math.min(5.4, k.range * 0.8 * k.reflect);
      if (dp > range) continue;
      const toP = Math.atan2(p.y - m.y, p.x - m.x);
      if (Math.abs(angleDiff(toP, out)) > 0.42) continue;
      if (losBlocked(state.gallery, m.x, m.y, p.x, p.y)) continue;
      hits.push({ warden: w, reflected: true, mirror: m, strength: (1 - dp / range) * 0.9 });
      break;
    }
  }
  return hits;
}

export function emitNoise(state, x, y, radius, label) {
  state.noise.push({ x, y, radius, label, t: 0 });
  let woken = 0;
  for (const w of state.wardens) {
    const k = KINDS[w.kind];
    if (dist(w, { x, y }) < radius * (k.noise / 2.4)) {
      w.investigate = { x, y }; w.mode = 'investigate';
      w.suspicion = Math.min(0.85, w.suspicion + 0.34);
      woken++;
    }
  }
  return woken;
}

// The priced decision at a mirror. Every branch costs something real.
export function rotateMirror(state, mirror) {
  if (!mirror || mirror.smashed) return { ok: false };
  mirror.angle += Math.PI / 4;
  mirror.draped = false;
  state.rotations++;
  const silent = state.tools.oil > 0;
  if (silent) state.tools.oil--;
  const woken = silent ? 0 : emitNoise(state, mirror.x, mirror.y, 4.6, 'SQUEAK');
  state.heat = clamp(state.heat + (silent ? 0.01 : 0.05), 0, 1);
  return { ok: true, woken, silent };
}

export function smashMirror(state, mirror) {
  if (!mirror || mirror.smashed) return { ok: false };
  mirror.smashed = true;
  state.smashes++;
  state.carried += mirror.silver;
  const silent = state.tools.felt > 0;
  if (silent) state.tools.felt--;
  const woken = silent ? 0 : emitNoise(state, mirror.x, mirror.y, 6.4, 'SHARDS');
  state.heat = clamp(state.heat + (silent ? 0.03 : 0.12), 0, 1);
  return { ok: true, silver: mirror.silver, woken, silent };
}

export function buyTool(state, id) {
  const tool = TOOLS.find(t => t.id === id);
  if (!tool || state.purse < tool.price) return { ok: false };
  state.purse -= tool.price;
  state.tools[id]++;
  return { ok: true, tool };
}

export function useTool(state, id) {
  if (!state.tools[id]) return { ok: false };
  if (id === 'smoke') { state.tools.smoke--; state.smokeT = 3.2; return { ok: true }; }
  if (id === 'chime') {
    state.tools.chime--;
    const p = state.player;
    const woken = emitNoise(state, p.x + Math.cos(p.face) * 4, p.y + Math.sin(p.face) * 4, 5, 'CHIME');
    return { ok: true, woken };
  }
  if (id === 'cloth') {
    const m = nearestMirror(state, 2.2);
    if (!m) return { ok: false };
    state.tools.cloth--; m.draped = true;
    return { ok: true, mirror: m };
  }
  return { ok: false, passive: true };
}

export function caught(state, by) {
  const dropped = state.carried;
  state.carried = 0;
  state.caught++;
  state.heat = clamp(state.heat + 0.16, 0, 1);
  state.player.x = state.gallery.entry.x;
  state.player.y = state.gallery.entry.y;
  for (const w of state.wardens) { w.suspicion = Math.min(w.suspicion, 0.4); w.mode = 'patrol'; w.investigate = null; }
  state.message = 'CAUGHT BY ' + (by ? by.name : 'A WARDEN') + ' — DROPPED $' + dropped;
  state.messageT = 3;
  return dropped;
}

// Holding E at the exit resolves the gallery — but only unseen. Pressing it
// inside any gaze, direct or reflected, is being caught on the threshold:
// blind resolution is negative-EV by construction.
export function tryExit(state, dt) {
  const p = state.player;
  if (dist(p, state.gallery.exit) > 1.15) { state.exitHold = 0; return { ok: false, near: false }; }
  const gazes = gazesOnPlayer(state);
  const hottest = Math.max(0, ...state.wardens.map(w => w.suspicion));
  if (gazes.length || hottest > 0.72) {
    const by = gazes[0] ? gazes[0].warden : state.wardens[0];
    const dropped = caught(state, by);
    state.exitHold = 0;
    return { ok: false, caught: true, dropped, reflected: !!(gazes[0] && gazes[0].reflected) };
  }
  state.exitHold += dt;
  if (state.exitHold >= 1.4) {
    const stars = (state.seen ? 0 : 1) + (state.smashes === 0 ? 1 : 0)
      + (state.carried >= 380 + state.galleryIndex * 40 ? 1 : 0);
    state.banked += state.carried;
    state.finished = { banked: state.carried, stars };
    state.carried = 0;
    return { ok: true, finished: state.finished };
  }
  return { ok: false, holding: state.exitHold };
}

export function step(state, dt, input = {}) {
  state.time += dt;
  state.messageT = Math.max(0, state.messageT - dt);
  state.smokeT = Math.max(0, state.smokeT - dt);
  state.noise = state.noise.filter(n => (n.t += dt) < 1.1);
  const p = state.player;
  p.sneak = !!input.sneak;
  const speed = p.sneak ? 1.55 : 2.9;
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  // Screen-up is gallery-north-west in isometric space.
  const wx = (mx + my) * 0.7071, wy = (my - mx) * 0.7071;
  p.moving = !!(mx || my);
  if (p.moving) {
    p.face = Math.atan2(wy, wx);
    const nx = clamp(p.x + wx * speed * dt, 0.4, WORLD.w - 0.4);
    const ny = clamp(p.y + wy * speed * dt, 0.4, WORLD.h - 0.4);
    if (!state.gallery.plinths.some(pl => Math.hypot(pl.x - nx, pl.y - ny) < pl.w * 0.55)) { p.x = nx; p.y = ny; }
    if (!p.sneak && state.time % 0.42 < dt) emitNoise(state, p.x, p.y, 1.7, 'STEPS');
  }
  // Empty a silver case by standing at it.
  for (const c of state.gallery.cases) {
    if (!c.taken && dist(p, c) < 0.85) {
      c.taken = true; state.carried += c.value;
      state.message = 'SILVER +$' + c.value + ' — CARRYING $' + state.carried;
      state.messageT = 2.2;
    }
  }
  const gazes = gazesOnPlayer(state);
  const seenBy = new Map(gazes.map(g => [g.warden, g]));
  for (const w of state.wardens) {
    const k = KINDS[w.kind];
    const gaze = seenBy.get(w);
    if (gaze) {
      state.seen = true;
      w.suspicion = clamp(w.suspicion + dt * (0.55 + gaze.strength * 0.9) * (p.sneak ? 0.62 : 1), 0, 1);
      w.lastSeen = { x: p.x, y: p.y }; w.memoryT = k.memory;
      w.mode = w.suspicion > 0.45 ? 'hunt' : 'stare';
      if (w.suspicion >= 1) { caught(state, w); return state; }
    } else {
      w.suspicion = clamp(w.suspicion - dt * (w.mode === 'hunt' ? 0.045 : 0.11), 0, 1);
      if (w.memoryT > 0) w.memoryT -= dt;
      if (w.mode === 'stare' || w.mode === 'hunt') {
        if (w.lastSeen && w.memoryT > 0) { w.investigate = w.lastSeen; w.mode = 'investigate'; }
        else w.mode = 'patrol';
      }
    }
    // Polishers undo your mirror work: the gallery fights back over time.
    if (k.reaims) {
      w.reaimT -= dt;
      if (w.reaimT <= 0) {
        w.reaimT = 16;
        const m = state.gallery.mirrors.find(mi => !mi.smashed && !mi.draped && dist(w, mi) < 3.2);
        if (m) { m.angle -= Math.PI / 4; state.message = 'A POLISHER RE-AIMED A MIRROR'; state.messageT = 2; }
      }
    }
    // Movement: patrol waypoints, investigate noise/last-seen, hunt.
    let target = null, spd = k.speed;
    if (w.mode === 'investigate' && w.investigate) { target = w.investigate; spd *= 1.35; }
    else if (w.mode === 'hunt' && w.lastSeen) { target = w.lastSeen; spd *= 1.5; }
    else if (w.mode === 'patrol') target = { x: w.path[w.wp][0], y: w.path[w.wp][1] };
    if (target) {
      const d = dist(w, target);
      if (d < 0.25) {
        if (w.mode === 'patrol') w.wp = (w.wp + 1) % w.path.length;
        else { w.mode = 'patrol'; w.investigate = null; }
      } else {
        const want = Math.atan2(target.y - w.y, target.x - w.x);
        w.face += clamp(angleDiff(want, w.face), -2.6 * dt, 2.6 * dt);
        w.x += Math.cos(w.face) * spd * dt;
        w.y += Math.sin(w.face) * spd * dt;
      }
    } else if (w.mode === 'stare') {
      const want = Math.atan2(p.y - w.y, p.x - w.x);
      w.face += clamp(angleDiff(want, w.face), -3.2 * dt, 3.2 * dt);
    }
  }
  state.heat = clamp(state.heat - dt * 0.002, 0, 1);
  return state;
}
