// VESPERGLASS entry: input, loop, and deterministic screenshot states.
import { TOOLS } from './data.js';
import { newGame, step, rotateMirror, smashMirror, buyTool, useTool, tryExit, nearestMirror, emitNoise } from './engine.js';
import { draw, W, H } from './render.js';

const canvas = document.getElementById('game');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');
let state = newGame(6);
const keys = {};
const shot = new URLSearchParams(location.search).get('shot');

function placePlayer(x, y, face) { state.player.x = x; state.player.y = y; state.player.face = face; }
function placeWarden(i, x, y, face, suspicion, mode) {
  const w = state.wardens[i]; if (!w) return;
  w.x = x; w.y = y; w.face = face; w.suspicion = suspicion; w.mode = mode || 'patrol';
}

// Screenshot states are real mid-gallery moments, set up through the same
// engine fields play uses — never a menu, never composited.
function setupShot(n) {
  if (n === '1') {
    // Cover: gallery 7, carrying $380, Madame Vesper's violet reflection on you.
    state = newGame(6);
    state.carried = 380; state.purse = 210; state.heat = 0.34; state.banked = 640;
    const m = state.gallery.mirrors[1];
    state.gallery.mirrors[0].x = 4.0; state.gallery.mirrors[0].y = 5.8;
    m.angle = 2.37;
    placeWarden(0, m.x - 3.1, m.y + 0.4, Math.atan2(m.y - (m.y + 0.4), 3.1), 0.62, 'stare');
    placePlayer(m.x - 0.3, m.y + 1.9, -2.2);
    state.player.sneak = true;
    placeWarden(1, 3.6, 2.8, 0.7, 0.18);
    placeWarden(2, 2.6, 7.4, 2.6, 0.3);
    placeWarden(3, 7.4, 8.8, -0.9, 0);
    placeWarden(4, 5.4, 8.8, 3.0, 0.12);
    state.gallery.cases[0].taken = true; state.gallery.cases[1].taken = true;
    state.message = 'MADAME VESPER IS WATCHING THE GLASS, NOT THE ROOM';
    state.messageT = 9;
  } else if (n === '2') {
    // Near miss: a squeak woke the listener, shards on the floor, hunt on.
    state = newGame(7);
    state.carried = 265; state.purse = 145; state.heat = 0.57; state.banked = 980;
    state.gallery.mirrors[0].smashed = true; state.smashes = 1;
    placePlayer(6.4, 5.4, 0.8); state.player.sneak = true;
    placeWarden(0, 8.6, 4.2, 2.7, 0.81, 'hunt');
    state.wardens[0].lastSeen = { x: 6.9, y: 5.1 }; state.wardens[0].memoryT = 9;
    placeWarden(1, 4.6, 7.8, -0.4, 0.55, 'investigate');
    placeWarden(2, 11.4, 3.4, 1.9, 0.22);
    placeWarden(3, 12.6, 8.4, 3.1, 0);
    placeWarden(4, 3.2, 2.6, 0.5, 0.1);
    emitNoise(state, state.gallery.mirrors[0].x, state.gallery.mirrors[0].y, 6.4, 'SHARDS');
    state.message = 'THE SMASH PAID $90 — AND WOKE THE LISTENER';
    state.messageT = 9;
  } else if (n === '3') {
    // Tools at work: draped mirror, smoke breaking gazes, chime thrown.
    state = newGame(4);
    state.carried = 190; state.purse = 320; state.heat = 0.22; state.banked = 410;
    state.gallery.mirrors[2].draped = true;
    state.tools = { felt: 1, oil: 1, chime: 0, smoke: 0, cloth: 0, wax: 0 };
    placePlayer(8.8, 6.2, -1.1); state.player.sneak = true;
    placeWarden(0, 11.6, 4.6, 2.9, 0.38, 'investigate');
    placeWarden(1, 5.2, 3.6, 0.9, 0.15);
    placeWarden(2, 13.2, 8.2, 3.0, 0);
    placeWarden(3, 3.8, 8.6, -0.2, 0.08);
    placeWarden(4, 7.0, 1.8, 1.6, 0);
    emitNoise(state, 12.4, 6.4, 5, 'CHIME');
    state.message = 'BLACK CLOTH ON THE GLASS · CHIME PULLS THEM EAST';
    state.messageT = 9;
  } else if (n === '4') {
    // Final gallery: slipping out unseen with the silver, hold resolving.
    state = newGame(11);
    state.carried = 720; state.purse = 260; state.heat = 0.41; state.banked = 2140;
    placePlayer(14.35, 1.75, -0.7); state.player.sneak = true;
    state.exitHold = 0.9;
    placeWarden(0, 10.6, 4.4, 2.2, 0.44, 'investigate');
    state.wardens[0].lastSeen = { x: 11.8, y: 3.2 }; state.wardens[0].memoryT = 8;
    placeWarden(1, 6.2, 6.8, 0.4, 0.2);
    placeWarden(2, 12.8, 8.6, 3.1, 0.1);
    placeWarden(3, 4.4, 3.0, 1.1, 0);
    placeWarden(4, 8.4, 9.2, -1.4, 0.16);
    placeWarden(5, 13.8, 6.0, 2.8, 0.3);
    placeWarden(6, 2.8, 6.4, 0.2, 0);
    state.gallery.cases.forEach((c, i) => { if (i < 4) c.taken = true; });
    state.message = 'HOLD E — OUT UNSEEN BANKS $720, SEEN DROPS IT ALL';
    state.messageT = 9;
  }
  draw(ctx, state);
}

if (shot) {
  setupShot(shot);
} else {
  addEventListener('keydown', e => {
    keys[e.key.toLowerCase()] = true;
    const k = e.key.toLowerCase();
    if (k === 'q') { const r = rotateMirror(state, nearestMirror(state)); if (r.ok) { state.message = r.silent ? 'OILED — THE MIRROR TURNED SILENT' : 'SQUEAK — ' + r.woken + ' WARDENS TURNED'; state.messageT = 2.4; } }
    if (k === 'f') { const r = smashMirror(state, nearestMirror(state)); if (r.ok) { state.message = 'SMASHED +$' + r.silver + (r.silent ? ' — FELT KEPT IT QUIET' : ' — SHARDS WOKE ' + r.woken); state.messageT = 2.4; } }
    if (k >= '1' && k <= '6') {
      const tool = TOOLS[Number(k) - 1];
      if (state.tools[tool.id] > 0 && ['smoke', 'chime', 'cloth'].includes(tool.id)) useTool(state, tool.id);
      else { const r = buyTool(state, tool.id); state.message = r.ok ? 'BOUGHT ' + tool.name + ' $' + tool.price : 'PURSE TOO LIGHT FOR ' + tool.name; state.messageT = 2.2; }
    }
    if (k === 'r') { const banked = state.banked, purse = state.purse; state = newGame(state.galleryIndex); state.banked = banked; state.purse = purse; }
    if (k === 'n' && state.finished) { const banked = state.banked, purse = state.purse + 60; state = newGame(Math.min(11, state.galleryIndex + 1)); state.banked = banked; state.purse = purse; }
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!state.finished) {
      step(state, dt, {
        up: keys.w || keys.arrowup, down: keys.s || keys.arrowdown,
        left: keys.a || keys.arrowleft, right: keys.d || keys.arrowright,
        sneak: keys.shift,
      });
      if (keys.e) tryExit(state, dt); else state.exitHold = 0;
    }
    draw(ctx, state);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
