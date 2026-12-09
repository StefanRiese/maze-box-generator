// Geometry check for the maze box generator.
// Loads the CORE block of index.html in Node and, for a set of parameter variants, verifies:
//   - inner part and sleeve are valid manifolds (status NoError, not empty)
//   - no overlap between inner part and sleeve in the closed position
//   - the sleeve can travel the whole solution (goal -> entry -> off the top) and only touches
//     the click-lock bump on the last move into the goal (no contact at all with detent = 0)
//   - with default parameters the printable sleeve STL has the reference size
// Usage: npm install && npm run check   (or: node tools/check.mjs [--quick])
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Module from 'manifold-3d';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const m0 = src.match(/CORE BEGIN[^\n]*\n([\s\S]*?)\n\/\/ =+ CORE END/);
if (!m0) { console.error('CORE BEGIN/END block not found in index.html'); process.exit(2); }

const wasm = await Module(); wasm.setup();
const core = new Function('wasm', m0[1] + `
  setWasm(wasm);
  return { DEFAULTS, derive, bestMaze, buildInner, buildSleeve, solve, sleeveForPrint, meshToSTL, FLANGE_H };`)(wasm);

const STL_REF = 199284;              // default sleeve STL size in bytes
const EPS = 1e-4;                    // mm^3 counted as contact
const DETENT_MAX = 3.0;              // mm^3 allowed for the click-lock bump (per move into the goal)

const VARIANTS = [
  ['defaults', {}],
  ['no detent', { detent: 0 }],
  ['1 pin', { pins: 1 }],
  ['3 pins', { pins: 3 }],
  ['ceiling 30°', { ceilAngle: 30 }],
  ['ceiling 60°', { ceilAngle: 60 }],
  ['small + insane', { innerDia: 28, innerH: 60, seed: 7, level: 5 }],
  ['wide groove', { grooveW: 5, depth: 2.5, pinW: 4.5, seed: 3, level: 1 }],
  ['round smooth', { shape: 1 }],
  ['hexagon', { shape: 2 }],
  ['octagon solid', { shape: 3, hollow: 0 }],
  ['square', { shape: 4 }],
  ['faceted', { shape: 5 }],
];
const quick = process.argv.includes('--quick');
const list = quick ? VARIANTS.slice(0, 2) : VARIANTS;

let failed = 0;
const fail = (name, msg) => { failed++; console.log(`  FAIL ${name}: ${msg}`); };

for (const [name, over] of list) {
  const t0 = Date.now(), failedBefore = failed;
  const D = core.derive({ ...core.DEFAULTS, ...over });
  const m = core.bestMaze(D, D.seed, D.level);
  const inner = core.buildInner(D, m), sleeve = core.buildSleeve(D, m);
  for (const [part, man] of [['inner', inner], ['sleeve', sleeve]]) {
    const st = String(man.status().value ?? man.status());
    if (!/NoError|^0$/.test(st)) fail(name, `${part} status ${st}`);
    if (man.isEmpty()) fail(name, `${part} is empty`);
  }
  if (name === 'defaults') {
    const n = core.meshToSTL(core.sleeveForPrint(sleeve)).byteLength;
    if (n !== STL_REF) fail(name, `sleeve STL is ${n} bytes, expected ${STL_REF}`);
  }

  // sleeve position for the pin at (column c, row r); rows above ROWS-1 move it off the top
  const base = core.FLANGE_H + D.gapAx;
  const place = (man, c, r) => man.rotate([0, 0, (c - m.goal[0]) * D.COL_ANG]).translate([0, 0, base + r * D.PITCH_Z]);

  const closed = inner.intersect(place(sleeve, m.goal[0], m.goal[1])).volume();
  if (closed > EPS) fail(name, `overlap in closed position: ${closed.toFixed(4)} mm³`);

  // while moving, the sleeve only goes up from the closed position and its bore clears the maze
  // surface radially, so only the pins (the part inside the bore) can touch: sweep just those
  // against the maze ring of the inner part - much faster than the whole sleeve.
  const ring = (r0, r1, z0, z1) => wasm.Manifold.cylinder(z1 - z0, r1, r1, 180)
    .subtract(wasm.Manifold.cylinder(z1 - z0 + 2, r0, r0, 180).translate([0, 0, -1])).translate([0, 0, z0]);
  const pins = sleeve.intersect(ring(D.R_BOT - 2, D.R_SLV_IN - 1e-3, -1, D.SLV_LEN + 1));
  const maze = inner.intersect(ring(D.R_BOT - 1, D.R_SLV_IN, core.FLANGE_H, D.INNER_H + 2));
  const contact = (c, r) => maze.intersect(place(pins, c, r)).volume();

  const route = core.solve(m).slice().reverse();          // goal -> entry
  const [ec, er] = m.entry;
  const rOff = (D.INNER_H + D.pinW / 2 + 0.5 - D.Z0) / D.PITCH_Z;
  for (let r = er + 0.5; r < rOff; r += 0.5) route.push([ec, r]);
  route.push([ec, rOff]);
  let detentHit = 0;
  for (let i = 0; i + 1 < route.length; i++) {
    const [c0, r0] = route[i], [c1, r1] = route[i + 1];
    const dc = ((c1 - c0 + D.COLS / 2) % D.COLS + D.COLS) % D.COLS - D.COLS / 2;
    for (const t of [0.25, 0.5, 0.75, 1]) {
      const v = contact(c0 + dc * t, r0 + (r1 - r0) * t);
      if (v <= EPS) continue;
      if (i === 0 && D.detent > 0 && v <= DETENT_MAX) { detentHit = Math.max(detentHit, v); continue; }
      fail(name, `contact ${v.toFixed(4)} mm³ moving [${c0},${r0}] -> [${c1},${r1}] at t=${t}`);
    }
  }
  if (D.detent > 0 && detentHit === 0) fail(name, 'click-lock bump never touched the pin');
  console.log(`${failed > failedBefore ? 'FAIL' : 'ok  '} ${name.padEnd(15)} ${D.ROWS}×${D.COLS}×${D.REPEAT}, route ${route.length} steps, detent ${detentHit.toFixed(2)} mm³, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

console.log(failed ? `\n${failed} check(s) failed` : `\nall ${list.length} variants passed`);
process.exit(failed ? 1 : 0);
