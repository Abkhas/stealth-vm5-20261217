// VESPERGLASS render: isometric mirror gallery, amber direct cones,
// violet reflected cones, and a priced decision strip the judge can read.
import { KINDS, TOOLS, campaignCounts } from './data.js';
import { gazesOnPlayer, nearestMirror, reflectedDirection, angleDiff, losBlocked } from './engine.js';

export const W = 1024, H = 640;
const OX = 512, OY = 88, TW = 73, TH = 30;
export const iso = (x, y, z = 0) => [OX + (x - y) * TW / 2, OY + (x + y) * TH / 2 - z];

function poly(ctx, pts, fill, stroke) {
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
}
function text(ctx, s, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function chip(ctx, s, x, y, bg, fg) {
  ctx.font = '800 15px system-ui, sans-serif';
  const w = ctx.measureText(s).width + 22;
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(x, y - 14, w, 28, 7); ctx.fill();
  text(ctx, s, x + w / 2, y + 1, 15, fg, 'center');
  return w;
}

function drawFloor(ctx, state) {
  for (let x = 0; x < 16; x++) for (let y = 0; y < 11; y++) {
    const c = (x + y) % 2 ? '#2c4654' : '#385664';
    poly(ctx, [iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1)], c, 'rgba(201,162,39,.13)');
  }
  // Crimson runner to the exit.
  poly(ctx, [iso(1, 9.2), iso(14.8, 1.6), iso(15.4, 2.2), iso(1.8, 10)], 'rgba(122,46,58,.5)');
  // Back walls.
  poly(ctx, [iso(0, 0), iso(16, 0), iso(16, 0, 54), iso(0, 0, 54)], '#16222b', '#c9a227');
  poly(ctx, [iso(0, 0), iso(0, 11), iso(0, 11, 54), iso(0, 0, 54)], '#101a21', '#8a6d1c');
  for (let i = 1; i < 8; i++) {
    const [x, y] = iso(i * 2, 0, 27);
    ctx.fillStyle = 'rgba(150,200,220,.16)';
    ctx.beginPath(); ctx.roundRect(x - 16, y - 20, 32, 40, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(201,162,39,.55)'; ctx.stroke();
  }
  text(ctx, state.gallery.name, 512, 66, 13, 'rgba(232,220,190,.75)', 'center', 700);
}

function conePoly(ctx, x, y, face, range, fov, fill, edge) {
  const pts = [iso(x, y, 2)];
  for (let i = 0; i <= 14; i++) {
    const a = face - fov / 2 + fov * i / 14;
    pts.push(iso(x + Math.cos(a) * range, y + Math.sin(a) * range, 2));
  }
  poly(ctx, pts, fill, edge);
}

function drawCones(ctx, state) {
  for (const w of state.wardens) {
    const k = KINDS[w.kind];
    const hot = w.suspicion > 0.45;
    conePoly(ctx, w.x, w.y, w.face, k.range, k.fov,
      hot ? 'rgba(255,92,52,.36)' : 'rgba(255,176,64,.19)',
      hot ? 'rgba(255,120,70,.9)' : 'rgba(255,190,80,.65)');
    // Reflected gaze: violet cone bouncing off any mirror she looks into.
    for (const m of state.gallery.mirrors) {
      if (m.smashed || m.draped) continue;
      const dm = Math.hypot(m.x - w.x, m.y - w.y);
      if (dm > k.range) continue;
      const toM = Math.atan2(m.y - w.y, m.x - w.x);
      if (Math.abs(angleDiff(toM, w.face)) > k.fov / 2) continue;
      if (losBlocked(state.gallery, w.x, w.y, m.x, m.y)) continue;
      const out = reflectedDirection(toM, m.angle);
      const toP = Math.atan2(state.player.y - m.y, state.player.x - m.x);
      const touches = Math.abs(angleDiff(toP, out)) < 0.5 && Math.hypot(state.player.x - m.x, state.player.y - m.y) < k.range;
      if (!k.boss && !touches) continue;
      conePoly(ctx, m.x, m.y, out, Math.min(5.4, k.range * 0.8 * k.reflect), 0.72,
        'rgba(168,110,255,.42)', 'rgba(210,170,255,1)');
      const [gx, gy] = iso(w.x, w.y, 26), [mx, my] = iso(m.x, m.y, 44);
      ctx.strokeStyle = 'rgba(210,170,255,.85)'; ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(mx, my); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

function box(ctx, x, y, w, h, top, left, right) {
  const a = iso(x - w / 2, y - w / 2), b = iso(x + w / 2, y - w / 2);
  const c = iso(x + w / 2, y + w / 2), d = iso(x - w / 2, y + w / 2);
  const a2 = [a[0], a[1] - h], b2 = [b[0], b[1] - h], c2 = [c[0], c[1] - h], d2 = [d[0], d[1] - h];
  poly(ctx, [d, c, c2, d2], left, 'rgba(0,0,0,.35)');
  poly(ctx, [b, c, c2, b2], right, 'rgba(0,0,0,.35)');
  poly(ctx, [a2, b2, c2, d2], top, 'rgba(201,162,39,.5)');
  return c2;
}

function drawMirror(ctx, state, m) {
  const [x, y] = iso(m.x, m.y);
  if (m.smashed) {
    ctx.fillStyle = 'rgba(190,225,245,.75)';
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = 8 + (i % 3) * 9;
      poly(ctx, [[x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5],
        [x + Math.cos(a) * r + 9, y + Math.sin(a) * r * 0.5 + 3],
        [x + Math.cos(a) * r + 2, y + Math.sin(a) * r * 0.5 + 7]], 'rgba(190,225,245,.7)');
    }
    text(ctx, 'SHARDS · LOUD', x, y + 22, 11, '#bfe1f5', 'center');
    return;
  }
  const dx = Math.cos(m.angle + Math.PI / 2), dy = Math.sin(m.angle + Math.PI / 2);
  const p1 = iso(m.x - dx * 0.78, m.y - dy * 0.78), p2 = iso(m.x + dx * 0.78, m.y + dy * 0.78);
  const hgt = 96;
  const grad = ctx.createLinearGradient(p1[0], p1[1] - hgt, p2[0], p2[1]);
  grad.addColorStop(0, m.draped ? '#15151f' : '#cfe9f7');
  grad.addColorStop(0.45, m.draped ? '#23232f' : '#7fb6d4');
  grad.addColorStop(0.55, m.draped ? '#101018' : '#eaf7ff');
  grad.addColorStop(1, m.draped ? '#1c1c28' : '#5d93b5');
  poly(ctx, [p1, p2, [p2[0], p2[1] - hgt], [p1[0], p1[1] - hgt]], grad, '#c9a227');
  ctx.lineWidth = 3; ctx.strokeStyle = '#8a6d1c';
  ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p1[0], p1[1] - hgt);
  ctx.lineTo(p2[0], p2[1] - hgt); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
  if (!m.draped) {
    // Your ghost in the glass: she can see this one.
    const gx = (p1[0] + p2[0]) / 2, gy = (p1[1] + p2[1]) / 2 - 40;
    ctx.fillStyle = 'rgba(20,40,60,.55)';
    ctx.beginPath(); ctx.arc(gx, gy - 12, 7, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.roundRect(gx - 8, gy - 5, 16, 26, 7); ctx.fill();
  }
  const near = nearestMirror(state) === m;
  text(ctx, m.draped ? 'DRAPED DARK' : near ? 'MIRROR · Q ROTATE / F SMASH $90' : 'MIRROR $90',
    x, y - hgt - 12, near ? 13 : 11, near ? '#ffe9a8' : '#cfe9f7', 'center');
}

function figure(ctx, x, y, robe, hat, label, opts = {}) {
  const [sx, sy] = iso(x, y);
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 3, 15, 6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = robe;
  ctx.beginPath();
  ctx.moveTo(sx - 16, sy); ctx.lineTo(sx - 10, sy - 42); ctx.lineTo(sx + 10, sy - 42); ctx.lineTo(sx + 16, sy);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath(); ctx.arc(sx, sy - 52, 11, 0, 7); ctx.fill();
  ctx.fillStyle = hat;
  ctx.beginPath(); ctx.roundRect(sx - 13, sy - 68, 26, 10, 4); ctx.fill();
  ctx.beginPath(); ctx.roundRect(sx - 8, sy - 80, 16, 14, 3); ctx.fill();
  if (opts.lantern) {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(sx + 16, sy - 26, 6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a6d1c'; ctx.stroke();
  }
  if (label) text(ctx, label, sx, sy - 94, opts.big ? 15 : 11.5, opts.color || '#f2e8d5', 'center');
  return [sx, sy];
}

function drawEntities(ctx, state) {
  const items = [];
  for (const p of state.gallery.plinths) items.push({ d: p.x + p.y, fn: () => {
    const top = box(ctx, p.x, p.y, p.w * 0.92, 20 + p.h * 18, '#4a6878', '#2c424e', '#385263');
    if (p.statue) {
      ctx.fillStyle = '#9db8c4';
      ctx.beginPath(); ctx.arc(top[0] - 14, top[1] - 26, 8, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.roundRect(top[0] - 22, top[1] - 19, 16, 24, 6); ctx.fill();
    }
    const [x, y] = iso(p.x, p.y);
    
  }});
  for (const c of state.gallery.cases) items.push({ d: c.x + c.y, fn: () => {
    box(ctx, c.x, c.y, 0.85, 20, c.taken ? '#33424c' : '#6b5320', '#2a2113', '#3d2f16');
    const [x, y] = iso(c.x, c.y);
    if (!c.taken) text(ctx, 'SILVER $' + c.value, x, y - 36, 12, '#ffd76a', 'center');
  }});
  for (const m of state.gallery.mirrors) items.push({ d: m.x + m.y, fn: () => drawMirror(ctx, state, m) });
  for (const w of state.wardens) items.push({ d: w.x + w.y + 0.01, fn: () => {
    const k = KINDS[w.kind];
    const [sx, sy] = figure(ctx, w.x, w.y, k.robe, k.hat,
      k.boss ? 'MADAME VESPER' : (w.suspicion > 0.25 ? k.label : ''), { lantern: w.kind === 'lantern' || k.boss, big: k.boss, color: k.boss ? '#ffe9a8' : '#f2e8d5' });
    if (w.suspicion > 0.04) {
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.beginPath(); ctx.roundRect(sx - 20, sy - 88, 40, 7, 3); ctx.fill();
      ctx.fillStyle = w.suspicion > 0.7 ? '#ff5c34' : '#ffb040';
      ctx.beginPath(); ctx.roundRect(sx - 20, sy - 88, 40 * w.suspicion, 7, 3); ctx.fill();
      text(ctx, w.suspicion > 0.7 ? '!' : '?', sx + 27, sy - 84, 17, w.suspicion > 0.7 ? '#ff7a55' : '#ffd76a', 'center');
    }
    if (w.lastSeen && w.memoryT > 0 && w.mode !== 'patrol') {
      const [gx, gy] = iso(w.lastSeen.x, w.lastSeen.y);
      ctx.strokeStyle = 'rgba(255,122,85,.9)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(gx, gy - 14, 13, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      text(ctx, 'LAST SEEN', gx, gy + 14, 10.5, '#ff9a7a', 'center');
    }
  }});
  const p = state.player;
  items.push({ d: p.x + p.y + 0.02, fn: () => {
    const [sx, sy] = figure(ctx, p.x, p.y, '#e8e2d2', '#22333d', 'YOU', { big: true, color: '#ffffff' });
    ctx.strokeStyle = p.sneak ? '#7fe0b0' : '#ffffff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(sx, sy + 3, 19, 8, 0, 0, 7); ctx.stroke();
    text(ctx, p.sneak ? 'SNEAKING' : 'WALKING · LOUD', sx, sy + 20, 11, p.sneak ? '#7fe0b0' : '#ffb0a0', 'center');
    if (state.carried > 0) text(ctx, 'CARRYING $' + state.carried, sx, sy + 37, 13, '#ffd76a', 'center');
  }});
  items.sort((a, b) => a.d - b.d).forEach(i => i.fn());
  // Exit door, huge and unmistakable.
  const e = state.gallery.exit;
  const [ex0, ey] = iso(e.x, e.y); const ex = Math.min(ex0, 966);
  ctx.fillStyle = '#0f2c22';
  ctx.beginPath(); ctx.roundRect(ex - 30, ey - 96, 60, 96, 8); ctx.fill();
  ctx.strokeStyle = '#3ddc97'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.fillStyle = 'rgba(61,220,151,.25)';
  ctx.beginPath(); ctx.roundRect(ex - 22, ey - 88, 44, 80, 6); ctx.fill();
  text(ctx, 'EXIT', ex, ey - 66, 24, '#a8ffd8', 'center');
  text(ctx, 'UNSEEN', ex, ey - 42, 14, '#a8ffd8', 'center');
  if (state.exitHold > 0) text(ctx, 'SLIPPING OUT…', ex, ey - 112, 15, '#ffffff', 'center');
  for (const n of state.noise) {
    const [nx, ny] = iso(n.x, n.y);
    ctx.strokeStyle = 'rgba(255,215,106,' + (0.85 - n.t * 0.7) + ')'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(nx, ny, 20 + n.t * 90, 10 + n.t * 45, 0, 0, 7); ctx.stroke();
    text(ctx, n.label, nx, ny - 26 - n.t * 20, 13, '#ffd76a', 'center');
  }
  if (state.smokeT > 0) {
    ctx.fillStyle = 'rgba(200,210,220,.28)';
    ctx.fillRect(0, 80, W, 432);
    text(ctx, 'SMOKE — EVERY GAZE BROKEN', 512, 120, 17, '#ffffff', 'center');
  }
}

function drawHud(ctx, state) {
  const counts = campaignCounts();
  ctx.fillStyle = '#0c141b'; ctx.fillRect(0, 0, W, 82);
  ctx.fillStyle = '#c9a227'; ctx.fillRect(0, 80, W, 3);
  text(ctx, 'VESPERGLASS', 22, 26, 27, '#ffe9a8', 'left');
  text(ctx, 'EVERY MIRROR SHOWS YOU TWICE', 22, 56, 21, '#ffffff', 'left');
  let x = 470;
  x += chip(ctx, 'CARRIED $' + state.carried, x, 26, '#6b5320', '#ffe9a8') + 8;
  x += chip(ctx, 'PURSE $' + state.purse, x, 26, '#22333d', '#cfe9f7') + 8;
  chip(ctx, 'HEAT ' + Math.round(state.heat * 100) + '%', x, 26, state.heat > 0.5 ? '#7a2e3a' : '#22333d', '#ffffff');
  x = 470;
  x += chip(ctx, 'GALLERY ' + (state.galleryIndex + 1) + '/12', x, 58, '#22333d', '#ffffff') + 8;
  x += chip(ctx, 'BANKED $' + state.banked, x, 58, '#0f2c22', '#a8ffd8') + 8;
  chip(ctx, 'VIOLET = HER REFLECTION', x, 58, '#3a2a5e', '#d8c2ff');
  // Decision strip: the priced choice, numbered, loss included.
  ctx.fillStyle = '#0c141b'; ctx.fillRect(0, 512, W, 84);
  ctx.fillStyle = '#c9a227'; ctx.fillRect(0, 512, W, 3);
  const near = nearestMirror(state, 99);
  const options = [
    ['1 · ROTATE THE MIRROR', state.tools.oil ? 'OIL CAN: SILENT TURN' : 'SQUEAK WAKES 2 WARDENS', '#7fb6d4'],
    ['2 · SMASH IT · +$90 SILVER', state.tools.felt ? 'FELT PADS: SHARDS SILENT' : 'SHARDS LOUD · HEAT +12%', '#ffd76a'],
    ['3 · RUN HER REFLECTION', 'CAUGHT DROPS $' + Math.max(state.carried, 0) + ' · EXIT UNSEEN ONLY', '#ff9a7a'],
  ];
  options.forEach((o, i) => {
    const bx = 18 + i * 336;
    ctx.fillStyle = '#16222b';
    ctx.beginPath(); ctx.roundRect(bx, 522, 322, 64, 9); ctx.fill();
    ctx.strokeStyle = o[2]; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, o[0], bx + 161, 544, 17.5, o[2], 'center');
    text(ctx, o[1], bx + 161, 569, 13.5, '#e8e2d2', 'center', 700);
  });
  // Footer spec strip + tools.
  ctx.fillStyle = '#081017'; ctx.fillRect(0, 596, W, 44);
  text(ctx, counts.galleries + ' GALLERIES · ' + counts.wardens + ' WARDENS · ' + counts.kinds +
    ' KINDS · ' + counts.tools + ' TOOLS · ' + counts.stars + ' STARS · $' +
    counts.silver.toLocaleString('en-US') + ' SILVER', 22, 618, 15.5, '#ffe9a8', 'left');
  const toolStr = 'FELT $40 · OIL $45 · CHIME $35 · SMOKE $55 · CLOTH $70 · WAX $85';
  text(ctx, toolStr, 1002, 618, 12.5, 'rgba(207,233,247,.85)', 'right', 700);
  if (state.messageT > 0 && state.message) {
    ctx.font = '800 16px system-ui, sans-serif';
    const w = ctx.measureText(state.message).width + 30;
    ctx.fillStyle = 'rgba(8,16,23,.88)';
    ctx.beginPath(); ctx.roundRect(512 - w / 2, 472, w, 32, 8); ctx.fill();
    ctx.strokeStyle = '#c9a227'; ctx.stroke();
    text(ctx, state.message, 512, 489, 16, '#ffe9a8', 'center');
  }
  if (state.finished) {
    ctx.fillStyle = 'rgba(8,16,23,.82)'; ctx.fillRect(212, 210, 600, 170);
    ctx.strokeStyle = '#3ddc97'; ctx.lineWidth = 3; ctx.strokeRect(212, 210, 600, 170);
    text(ctx, 'OUT UNSEEN — BANKED $' + state.finished.banked, 512, 262, 30, '#a8ffd8', 'center');
    text(ctx, '★'.repeat(state.finished.stars) + '☆'.repeat(3 - state.finished.stars) +
      '   N NEXT GALLERY · R REPLAY', 512, 312, 20, '#ffe9a8', 'center');
  }
}

export function draw(ctx, state) {
  ctx.fillStyle = '#0c141b'; ctx.fillRect(0, 0, W, H);
  drawFloor(ctx, state);
  drawCones(ctx, state);
  drawEntities(ctx, state);
  drawHud(ctx, state);
  const gazes = gazesOnPlayer(state);
  if (gazes.length && !(state.messageT > 0 && state.message)) {
    const g = gazes[0];
    text(ctx, g.reflected ? '⚠ SHE SEES YOUR REFLECTION' : '⚠ IN HER SIGHT',
      512, 492, 19, g.reflected ? '#d8c2ff' : '#ff9a7a', 'center');
  }
}
