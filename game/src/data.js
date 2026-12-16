// VESPERGLASS campaign data: 12 mirror galleries, every count derived here.
// A gallery is a floor of plinths (cover), standing mirrors that bounce a
// warden's gaze around corners, silver cases to empty, and one exit door.

export const KINDS = {
  sentry:   { label: 'SENTRY',   speed: 1.15, range: 4.6, fov: 0.96, noise: 2.2, reflect: 1.0, memory: 6,  robe: '#7a2e3a', hat: '#4a1a22' },
  polisher: { label: 'POLISHER', speed: 0.95, range: 4.0, fov: 0.85, noise: 2.6, reflect: 1.15, memory: 5, robe: '#2e5a6b', hat: '#18333d', reaims: true },
  listener: { label: 'LISTENER', speed: 1.05, range: 3.6, fov: 0.80, noise: 5.2, reflect: 0.8, memory: 8,  robe: '#5a4a7a', hat: '#332a4a' },
  lantern:  { label: 'LANTERN',  speed: 1.0,  range: 5.2, fov: 1.25, noise: 2.0, reflect: 0.9, memory: 5,  robe: '#8a6a24', hat: '#54400f' },
  twin:     { label: 'TWIN',     speed: 1.3,  range: 4.2, fov: 0.9,  noise: 2.4, reflect: 1.0, memory: 7,  robe: '#2e6b4a', hat: '#183d2a' },
  keyholder:{ label: 'KEYHOLDER',speed: 1.1,  range: 4.4, fov: 0.92, noise: 2.8, reflect: 1.0, memory: 9,  robe: '#6b3a1f', hat: '#40220f', key: true },
  curator:  { label: 'CURATOR',  speed: 1.22, range: 5.6, fov: 1.05, noise: 3.4, reflect: 1.35, memory: 14, robe: '#1d1d33', hat: '#c9a227', boss: true },
};

export const TOOLS = [
  { id: 'felt',  name: 'FELT PADS',  price: 40, note: 'shards stay silent' },
  { id: 'oil',   name: 'OIL CAN',    price: 45, note: 'mirrors turn silent' },
  { id: 'chime', name: 'DECOY CHIME',price: 35, note: 'throw a false squeak' },
  { id: 'smoke', name: 'SMOKE VIAL', price: 55, note: 'break every gaze' },
  { id: 'cloth', name: 'BLACK CLOTH',price: 70, note: 'drape one mirror dark' },
  { id: 'wax',   name: 'WAX KEY',    price: 85, note: 'exit without the key' },
];

// Deterministic gallery builder: same seed, same floor, every run.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const NAMES = ['FOYER OF EYES', 'TWIN STAIR', 'POLISHERS WING', 'LISTENING ROOM',
  'LANTERN COURT', 'KEYHOLDERS ROW', 'VESPER GALLERY', 'SHARD WALK',
  'THE LONG REFLECTION', 'CURATORS ANTECHAMBER', 'HALL OF SECOND FACES', 'THE LAST MIRROR'];
const WARDENS_PER = [3, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 7]; // sums to 60
const KIND_ROTATION = ['sentry', 'polisher', 'listener', 'lantern', 'twin', 'keyholder'];

export function buildGallery(index) {
  const r = rng(7000 + index * 131);
  const plinths = [];
  const spots = [[3, 2.4], [6.2, 4.6], [9.4, 2.6], [12.2, 5], [4.6, 7.6], [8.2, 8.4], [11.6, 8.2], [6.8, 1.8]];
  for (let i = 0; i < spots.length; i++) {
    if (i > 4 && r() < 0.25) continue;
    plinths.push({ x: spots[i][0] + (r() - 0.5) * 0.7, y: spots[i][1] + (r() - 0.5) * 0.7,
      w: 1.1 + r() * 0.5, h: 0.75 + r() * 0.55, statue: r() < 0.45 });
  }
  const mirrors = [];
  const mSpots = [[5.2, 3.4], [10.4, 4.2], [7.6, 6.8], [13, 2.2], [3.4, 6.2]];
  const nMirrors = index < 2 ? 3 : index < 8 ? 4 : 5;
  for (let i = 0; i < nMirrors; i++) {
    mirrors.push({ id: i, x: mSpots[i][0], y: mSpots[i][1], angle: (i % 4) * Math.PI / 4 + index * 0.12,
      smashed: false, draped: false, silver: 90 });
  }
  const cases = [];
  const cSpots = [[2.2, 1.6], [7.2, 2], [12.8, 7.4], [5.6, 9.2], [10.8, 9.4], [14, 4.6]];
  for (let i = 0; i < cSpots.length; i++) {
    cases.push({ x: cSpots[i][0], y: cSpots[i][1], value: 30 + Math.floor(r() * 4) * 15 + index * 3, taken: false });
  }
  const wardens = [];
  for (let i = 0; i < WARDENS_PER[index]; i++) {
    const kind = index >= 6 && i === 0 ? 'curator' : KIND_ROTATION[(i + index) % KIND_ROTATION.length];
    const cx = 3 + r() * 10, cy = 2 + r() * 6.5;
    wardens.push({ kind, name: kind === 'curator' ? 'MADAME VESPER' : KINDS[kind].label + ' ' + (i + 1),
      path: [[cx, cy], [Math.min(14.6, cx + 2.6 + r() * 2), cy + (r() - 0.5) * 2.4],
             [Math.max(1.4, cx - 1 + r() * 3), Math.min(9.6, cy + 2.2 + r())], [cx, cy]],
      phase: r() });
  }
  return { index, name: NAMES[index], plinths, mirrors, cases, wardens,
    exit: { x: 15.1, y: 1.1 }, entry: { x: 0.9, y: 9.6 },
    stars: ['UNSEEN', 'NO SMASH', 'SILVER ' + (380 + index * 40) + '+'] };
}

export const CAMPAIGN = NAMES.map((_, i) => buildGallery(i));

export function campaignCounts() {
  return {
    galleries: CAMPAIGN.length,
    wardens: CAMPAIGN.reduce((n, g) => n + g.wardens.length, 0),
    kinds: Object.keys(KINDS).length,
    tools: TOOLS.length,
    stars: CAMPAIGN.reduce((n, g) => n + g.stars.length, 0),
    mirrors: CAMPAIGN.reduce((n, g) => n + g.mirrors.length, 0),
    silver: CAMPAIGN.reduce((n, g) => n + g.cases.reduce((m, c) => m + c.value, 0)
      + g.mirrors.reduce((m, mi) => m + mi.silver, 0), 0),
  };
}
