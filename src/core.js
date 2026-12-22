// Pure logic: parameters, maze, geometry and STL. Runs in the page's worker and in
// Node (tools/check.mjs), so keep it free of DOM and three.js code.
import { writeSTL } from '3d-generator/stl';

let Manifold, CrossSection;
function setWasm(w) { Manifold = w.Manifold; CrossSection = w.CrossSection; }

const SEG = 180;               // circular resolution
const FLANGE_H = 6.0, FLOOR = 2.0, INNER_WALL = 1.8, NUB_H = 4.0;
const NUB_ROUND = 0.6, NUB_TIP = 0.5;
const DET_BASE = 2.4, DET_TOP = 0.6, DET_GAP = 0.15, DET_GAP_V = 0.1;   // bump shape; gap pin/bump at rest (+ extra for the revolved bumps above/below, measured)

const DEFAULTS = {
  innerDia: 36.4, innerH: 86.2, seed: 1, level: 3, hbias: 3, pins: 2,
  shape: 0, hollow: 1, ceilAngle: 45, grooveW: 4.0, depth: 2.0, wall: 2.4, detent: 0.3, bedChamfer: 0.6,
  clear: 0.3, pinFloor: 0.5, pinW: 3.9, gapAx: 0.6, gapTop: 0.6,
};

const mod = (a, n) => ((a % n) + n) % n;

// derive every dimension from the parameters
const P_SEED = D => (D.seed * 2654435761 + 12345) >>> 0;
function derive(P) {
  const D = { ...P };
  D.REPEAT = P.pins;
  D.R_CAV = P.innerDia / 2;
  D.R_MAZE = D.R_CAV + P.depth + INNER_WALL;
  D.R_BOT = D.R_MAZE - P.depth;
  D.R_SLV_IN = D.R_MAZE + P.clear;
  D.R_SLV_OUT = D.R_SLV_IN + P.wall;
  D.R_FLANGE = D.R_SLV_OUT;
  D.INNER_H = FLOOR + P.innerH;
  D.Z0 = FLANGE_H + P.gapAx + NUB_H;
  D.TAN = Math.tan(P.ceilAngle * Math.PI / 180);   // groove ceiling slope (>= 45deg prints without support, 0 = flat)
  D.RISE = P.depth * D.TAN;                         // how far the ceiling climbs between floor and surface
  const zTopMax = D.INNER_H - P.grooveW / 2 - D.RISE - 1.6;
  const minPitch = P.grooveW + D.RISE + 2.0;        // groove + sloped ceiling + 2 mm wall
  D.ROWS = Math.max(1, Math.floor((zTopMax - D.Z0) / minPitch + 1e-9) + 1);
  D.PITCH_Z = D.ROWS > 1 ? (zTopMax - D.Z0) / (D.ROWS - 1) : minPitch;
  D.COLS = Math.max(3, Math.floor(2 * Math.PI * D.R_BOT / (D.REPEAT * (P.grooveW + 2.2)) + 1e-9));
  D.COL_ANG = 360 / D.REPEAT / D.COLS;
  D.HALF_ANG = (P.grooveW / 2 / D.R_BOT) * 180 / Math.PI;
  D.SLV_LEN = D.INNER_H + P.gapTop - (FLANGE_H + P.gapAx);
  D.TOP = P.wall;
  // pin: diamond with rounded corners loses (sqrt2-1)*round of its tip extent on each side
  D.PIN_EFF_W = P.pinW - 2 * NUB_ROUND * (Math.SQRT2 - 1);
  D.SIDE_PLAY = (P.grooveW - D.PIN_EFF_W) / 2;
  D.warnings = [];
  if (P.ceilAngle < 45) D.warnings.push('Groove ceiling below 45° is an overhang: print with supports or expect sagging.');
  if (D.ROWS < 3) D.warnings.push('Very few maze rows – make the inner space taller.');
  if (D.SIDE_PLAY < 0.2) D.warnings.push('Pin is too wide for the groove (side play < 0.2 mm).');
  if (D.SIDE_PLAY > 1.2) D.warnings.push('Pin is much narrower than the groove (sloppy fit).');
  if (P.pinW / 2 + 1.0 > NUB_H) D.warnings.push('Pin is too wide for the pin height position.');
  if (P.pinFloor + P.detent > P.depth) D.warnings.push('Detent + pin clearance exceed groove depth.');
  return D;
}

// ---------------- maze generation ----------------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const key = (c, r) => c + ',' + r;

function makeMaze(D, seed, target, branchy = 0) {
  const { COLS, ROWS } = D;
  const rnd = mulberry32(seed);
  const goal = [Math.floor(rnd() * COLS), 0];
  const visited = new Set([key(...goal)]);
  const edges = [];
  const stack = [goal];
  while (stack.length) {
    // growing tree: newest cell (long corridors) or, with probability `branchy`, a random active cell (more branches / dead ends)
    const si = branchy > 0 && rnd() < branchy ? Math.floor(rnd() * stack.length) : stack.length - 1;
    const [c, r] = stack[si];
    const nb = [];
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [mod(c + dc, COLS), r + dr];
      if (n[1] >= 0 && n[1] < ROWS && !visited.has(key(...n))) nb.push(n);
    }
    if (!nb.length) { stack.splice(si, 1); continue; }
    const w = nb.map(n => n[1] === r ? D.hbias : 1);
    let x = rnd() * w.reduce((a, b) => a + b, 0), i = 0;
    while (i < nb.length - 1 && x >= w[i]) { x -= w[i]; i++; }
    const n = nb[i];
    visited.add(key(...n)); edges.push([[c, r], n]); stack.push(n);
  }
  const adj = buildAdj(edges);
  const dist = bfsDist(adj, goal);
  let entry = null;
  for (let c = 0; c < COLS; c++) {
    // start cell: the top-row cell whose path length is closest to the target (Insane: the longest)
    if (!entry || Math.abs(dist.get(key(c, ROWS - 1)) - target) < Math.abs(dist.get(key(...entry)) - target)) entry = [c, ROWS - 1];
  }
  return { edges, goal, entry, length: dist.get(key(...entry)), seed };
}
function buildAdj(edges) {
  const adj = new Map();
  const add = (a, b) => { const k = key(...a); if (!adj.has(k)) adj.set(k, []); adj.get(k).push(b); };
  for (const [a, b] of edges) { add(a, b); add(b, a); }
  return adj;
}
function bfsDist(adj, goal) {
  const dist = new Map([[key(...goal), 0]]); const q = [goal];
  for (let i = 0; i < q.length; i++) {
    const cell = q[i];
    for (const n of adj.get(key(...cell)) || []) if (!dist.has(key(...n))) { dist.set(key(...n), dist.get(key(...cell)) + 1); q.push(n); }
  }
  return dist;
}
// difficulty levels: target solution length as a fraction of the number of cells (Insane = longest found)
// difficulty: [name, solution length as a fraction of the cells, decoy preference]
// Easy/Medium aim at that length with few/average branches. Hard and up need at least that length and pick the
// candidate with as many wrong turns and dead ends as possible, so they get harder through choices, not corridors.
const LEVELS = [null, ['Easy', 0.2, -1], ['Medium', 0.3, 0], ['Hard', 0.35, 1], ['Expert', 0.4, 2], ['Insane', 0.45, 3]];
const levelTarget = (D, level) => Math.max(3, Math.round(D.ROWS * D.COLS * LEVELS[level][1]));
// wrong-turn opportunities on the solution (junction exits that are not the solution) plus total dead ends
function decoys(m) {
  let dead = 0, wrong = 0;
  for (const [, v] of m.adj) if (v.length === 1) dead++;
  for (const [c, r] of m.path) wrong += Math.max(0, m.adj.get(key(c, r)).length - 2);
  return { dead, wrong, score: 2 * wrong + dead };
}
const BRANCHY = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7];
// seed -> deterministic search over many candidate mazes (grid of growing-tree styles x sub-seeds)
function bestMaze(D, seed, level, tries = [0, 400, 400, 400, 500, 600][level]) {
  const target = levelTarget(D, level), pref = LEVELS[level][2];
  const pool = [];
  for (let i = 0; i < tries; i++) {
    const m = makeMaze(D, (seed * 1000 + i) >>> 0, target, BRANCHY[i % BRANCHY.length]);
    m.adj = buildAdj(m.edges); m.path = solve(m); m.decoys = decoys(m);
    pool.push(m);
  }
  const closer = (a, b) => Math.abs(b.length - target) < Math.abs(a.length - target) ? b : a;
  if (pref <= 0) {                       // easy/medium: right length, then fewest / any branches
    const tol = Math.max(2, Math.round(target * 0.1));
    let cand = pool.filter(m => Math.abs(m.length - target) <= tol);
    if (!cand.length) cand = [pool.reduce(closer)];
    return cand.reduce((a, b) => pref < 0 && a.decoys.score !== b.decoys.score ? (b.decoys.score < a.decoys.score ? b : a) : closer(a, b));
  }
  // hard and up: at least the target length (small tolerance), the more decoys the better; higher levels weigh decoys harder
  let cand = pool.filter(m => m.length >= target * 0.92);
  if (!cand.length) cand = [pool.reduce((a, b) => b.length > a.length ? b : a)];
  const score = m => m.decoys.score + 0.0001 * m.length;
  return cand.reduce((a, b) => score(b) > score(a) ? b : a);
}
// path from entry to goal (list of [c,r])
function solve(m) {
  const adj = m.adj || buildAdj(m.edges);
  const prev = new Map([[key(...m.goal), null]]); const q = [m.goal];
  for (let i = 0; i < q.length; i++) {
    for (const n of adj.get(key(...q[i])) || []) if (!prev.has(key(...n))) { prev.set(key(...n), q[i]); q.push(n); }
  }
  const path = [m.entry];
  while (key(...path[path.length - 1]) !== key(...m.goal)) path.push(prev.get(key(...path[path.length - 1])));
  return path;
}

// ---------------- geometry helpers ----------------
const V = (x, y, z) => [x, y, z];

let CEIL_TAN = 1;
function sector(r0, r1, z0, z1, a0, a1, chamfer = false) {
  const pts = chamfer
    ? [[r0, z0], [r1, z0], [r1, z1 + (r1 - r0) * CEIL_TAN], [r0, z1]]
    : [[r0, z0], [r1, z0], [r1, z1], [r0, z1]];
  const span = a1 - a0;
  const segs = Math.max(4, Math.floor(SEG * span / 360) + 2);
  return Manifold.revolve(new CrossSection([pts]), segs, span).rotate(V(0, 0, a0));
}
const cyl = (r, h, z = 0) => Manifold.cylinder(h, r, r, SEG).translate(V(0, 0, z));

function edgeChamfer(r, z, c, up) {
  const e = 1.0;
  const big = Manifold.cylinder(c + e, r + 2, r + 2, SEG);
  if (up) {
    const cone = Manifold.cylinder(c + e, r - c - e, r, SEG);
    return big.subtract(cone).translate(V(0, 0, z - e));
  }
  const cone = Manifold.cylinder(c + e, r, r - c - e, SEG);
  return big.subtract(cone).translate(V(0, 0, z - c));
}
// outer profile for the flange/sleeve: apothem (flat-to-centre distance) = r, so the wall never gets thinner than for the round shape
const SIDES = { 2: [6, 2.0], 3: [8, 1.5], 4: [4, 3.0] };
function outerProfile(shape, r) {
  const [n, rc] = SIDES[shape];
  const R = r / Math.cos(Math.PI / n), pts = [];
  for (let i = 0; i < n; i++) { const a = Math.PI / n + 2 * Math.PI * i / n; pts.push([R * Math.cos(a), R * Math.sin(a)]); }
  return new CrossSection([pts]).offset(-rc, 'Round', 2.0, 24).offset(rc, 'Round', 2.0, 24);
}
// prism of the profile from z0 with height h and an optional 45deg chamfer c at the bottom or top face
function prism(cs, z0, h, c, chamferTop) {
  if (!(c > 0)) return Manifold.extrude(cs, h).translate(V(0, 0, z0));
  const slab = (p, z) => Manifold.extrude(p, 0.001).translate(V(0, 0, z));
  const small = cs.offset(-c, 'Round', 2.0, 24);
  if (chamferTop) {
    const top = Manifold.hull([slab(cs, z0 + h - c - 0.001), slab(small, z0 + h - 0.001)]);
    return Manifold.extrude(cs, h - c).translate(V(0, 0, z0)).add(top);
  }
  return Manifold.hull([slab(small, z0), slab(cs, z0 + c)]).add(Manifold.extrude(cs, h - c).translate(V(0, 0, z0 + c)));
}
const isPoly = D => D.shape >= 2 && D.shape <= 4;

// Random 3D facets (gem-like): the body is the convex hull of randomly jittered points on the outside
// (ring rows with random angle, height and radius), so the surface is made of many triangular facets
// tilting in all directions - also at both end edges. Radius dips are limited by depthMax so the wall
// stays thick enough; the end rings are pulled in slightly (like a chamfer). Deterministic per seed.
function facetBody(rOut, h, depthMax, seed) {
  const rnd = mulberry32(seed ^ 0x5bd1e995);
  const EDGE = 1.2;                                   // height of the end chamfer band
  const nInner = Math.max(0, Math.round((h - 2 * EDGE) / 9));
  const zs = [0, EDGE];
  for (let i = 1; i <= nInner; i++) zs.push(EDGE + (h - 2 * EDGE) * i / (nInner + 1));
  zs.push(h - EDGE, h);
  const n = Math.max(12, Math.round(2 * Math.PI * rOut / 9));
  const pts = [];
  zs.forEach((z, row) => {
    const end = row === 0 || row === zs.length - 1;
    const rowOff = rnd() * 2 * Math.PI;
    for (let i = 0; i < n; i++) {
      const th = rowOff + (i + (rnd() - 0.5) * 0.8) * 2 * Math.PI / n;
      const zz = (row === 0 || row === zs.length - 1 || row === 1 || row === zs.length - 2) ? z : z + (rnd() - 0.5) * 4.0;
      const r = end ? rOut - 0.5 - rnd() * 0.3 : rOut - rnd() * depthMax;
      pts.push([r * Math.cos(th), r * Math.sin(th), zz]);
    }
  });
  return Manifold.hull(pts);
}

function flutes(r, z0, z1, n, fr) {
  const cuts = [];
  for (let i = 0; i < n; i++) cuts.push(Manifold.cylinder(z1 - z0, fr, fr, 24).translate(V(r, 0, z0)).rotate(V(0, 0, i * 360 / n)));
  return Manifold.union(cuts);
}

// ---------------- parts ----------------
function detents(D, m) {
  if (D.detent <= 0) return null;
  const { R_BOT, Z0, PITCH_Z, COLS, REPEAT, COL_ANG, HALF_ANG } = D;
  const h = D.pinFloor + D.detent;
  const b = DET_BASE / 2, t = DET_TOP / 2;
  const hw = D.grooveW / 2 + 0.3;
  const [gc, gr] = m.goal;
  // bumps sit right next to the pin's rest position (centre distance where pin and bump just touch + DET_GAP),
  // so the closed box cannot rattle, but never further out than halfway to the next cell
  const dist = D.PIN_EFF_W / 2 + DET_GAP;
  const parts = [];
  for (const e of m.edges) {
    let other = null;
    if (e[0][0] === gc && e[0][1] === gr) other = e[1];
    else if (e[1][0] === gc && e[1][1] === gr) other = e[0];
    if (!other) continue;
    const [oc, orow] = other;
    for (let k = 0; k < REPEAT; k++) {
      const off = k * 360 / REPEAT;
      if (orow === gr) {
        const dc = mod(oc - gc + COLS / 2, COLS) - COLS / 2;
        const a = off + gc * COL_ANG + Math.sign(dc) * Math.min(0.5 * COL_ANG, dist / R_BOT * 180 / Math.PI);
        const prof = new CrossSection([[[R_BOT - 0.4, -b], [R_BOT + h, -t], [R_BOT + h, t], [R_BOT - 0.4, b]]]);
        parts.push(Manifold.extrude(prof, 2 * hw).translate(V(0, 0, Z0 + gr * PITCH_Z - hw)).rotate(V(0, 0, a)));
      } else {
        const zc = Z0 + gr * PITCH_Z + Math.sign(orow - gr) * Math.min(0.5 * PITCH_Z, dist + DET_GAP_V);
        const prof = new CrossSection([[[R_BOT - 0.4, zc - b], [R_BOT + h, zc - t], [R_BOT + h, zc + t], [R_BOT - 0.4, zc + b]]]);
        const ha = HALF_ANG + 1.0;
        parts.push(Manifold.revolve(prof, 12, 2 * ha).rotate(V(0, 0, off + gc * COL_ANG - ha)));
      }
    }
  }
  return parts.length ? Manifold.union(parts) : null;
}

function buildInner(D, m) {
  CEIL_TAN = D.TAN;
  const { R_FLANGE, R_MAZE, R_CAV, INNER_H, R_BOT, Z0, PITCH_Z, COLS, ROWS, REPEAT, COL_ANG, HALF_ANG } = D;
  const poly = isPoly(D);
  const flange = poly ? prism(outerProfile(D.shape, R_FLANGE), 0, FLANGE_H, D.bedChamfer, false)
    : D.shape === 5 ? facetBody(R_FLANGE, FLANGE_H, 1.0, P_SEED(D)) : cyl(R_FLANGE, FLANGE_H);
  let body = flange
    .add(cyl(R_MAZE, INNER_H - FLANGE_H, FLANGE_H));
  body = body.subtract(cyl(R_CAV, INNER_H, FLOOR));
  body = body.subtract(Manifold.cylinder(1.0, R_CAV, R_CAV + 1.0, SEG).translate(V(0, 0, INNER_H - 1.0)));
  if (!poly) {
    if (D.shape === 0) body = body.subtract(flutes(R_FLANGE + 0.6, 0, FLANGE_H, 36, 1.2));
    if (D.bedChamfer > 0) body = body.subtract(edgeChamfer(R_FLANGE, 0, D.bedChamfer, true));
  }

  const cuts = [];
  const rr0 = R_BOT, rr1 = R_MAZE + 1, hw = D.grooveW / 2;
  const z = r => Z0 + r * PITCH_Z;
  for (let k = 0; k < REPEAT; k++) {
    const off = k * 360 / REPEAT;
    const ang = c => off + c * COL_ANG;
    for (let c = 0; c < COLS; c++)
      for (let r = 0; r < ROWS; r++)
        cuts.push(sector(rr0, rr1, z(r) - hw, z(r) + hw, ang(c) - HALF_ANG, ang(c) + HALF_ANG, true));
    for (const [[c1, r1], [c2, r2]] of m.edges) {
      if (r1 === r2) {
        const a0 = mod(c2 - c1, COLS) === 1 ? ang(c1) : ang(c2);
        cuts.push(sector(rr0, rr1, z(r1) - hw, z(r1) + hw, a0 - HALF_ANG, a0 + COL_ANG + HALF_ANG, true));
      } else {
        cuts.push(sector(rr0, rr1, z(Math.min(r1, r2)) - hw, z(Math.max(r1, r2)) + hw, ang(c1) - HALF_ANG, ang(c1) + HALF_ANG, true));
      }
    }
    const [ec, er] = m.entry;
    cuts.push(sector(rr0, rr1, z(er) - hw, INNER_H + 1, ang(ec) - HALF_ANG, ang(ec) + HALF_ANG));
    // funnel at the opening: the channel sides slope outwards at 45deg towards the rim so the pins find the entrance
    const F = 2.0, wid = (F + 1) * 180 / Math.PI / rr0;      // extra half-angle at the top (45deg => widening = height)
    cuts.push(Manifold.hull([
      sector(rr0, rr1, INNER_H - F, INNER_H - F + 0.01, ang(ec) - HALF_ANG, ang(ec) + HALF_ANG),
      sector(rr0, rr1, INNER_H + 1, INNER_H + 1.01, ang(ec) - HALF_ANG - wid, ang(ec) + HALF_ANG + wid)]));
  }
  body = body.subtract(Manifold.union(cuts));
  const det = detents(D, m);
  return det ? body.add(det) : body;
}

// Sleeve in "closed" coordinates: rim at z=0, closed top at z=SLV_LEN+TOP.
function buildSleeve(D, m) {
  const { R_SLV_OUT, R_SLV_IN, SLV_LEN, TOP, R_BOT, REPEAT } = D;
  const poly = isPoly(D);
  const outer = poly ? prism(outerProfile(D.shape, R_SLV_OUT), 0, SLV_LEN + TOP, D.bedChamfer, true)
    : D.shape === 5 ? facetBody(R_SLV_OUT, SLV_LEN + TOP, Math.min(1.3, D.wall - 1.1), P_SEED(D)) : cyl(R_SLV_OUT, SLV_LEN + TOP);
  let body = outer.subtract(cyl(R_SLV_IN, SLV_LEN, -0.01));
  body = body.subtract(Manifold.cylinder(0.8, R_SLV_IN + 0.8, R_SLV_IN, SEG).translate(V(0, 0, -0.01)));
  if (poly && D.hollow) {
    // sealed pockets between a round bore wall (pins stay embedded in it) and a 1.2 mm polygon skin.
    // The rim-side end is tapered at 45deg so it prints (top-down) without bridging.
    const SKIN = 1.2, RING = Math.min(D.wall, 1.6);
    const pocket = outerProfile(D.shape, R_SLV_OUT).offset(-SKIN, 'Round', 2.0, 24).subtract(CrossSection.circle(R_SLV_IN + RING, SEG));
    const z0 = Math.max(SKIN, 1.6), h = SLV_LEN + TOP - SKIN - z0;
    if (!pocket.isEmpty() && h > 4) {
      const voids = pocket.decompose().filter(pc => pc.area() > 4).map(pc => prism(pc, z0, h, Math.min(2.0, h / 3), false));
      if (voids.length) body = body.subtract(Manifold.union(voids));
    }
  }
  if (!poly) {
    if (D.shape === 0) body = body.subtract(flutes(R_SLV_OUT + 0.6, 0, SLV_LEN + TOP - 3, 36, 1.2));
    if (D.bedChamfer > 0) body = body.subtract(edgeChamfer(R_SLV_OUT, SLV_LEN + TOP, D.bedChamfer, false));
  }
  const d = D.pinW / 2;
  const diamond = new CrossSection([[[0, -d], [d, 0], [0, d], [-d, 0]]]);
  const rounded = diamond.offset(-NUB_ROUND, 'Round', 2.0, 48).offset(NUB_ROUND, 'Round', 2.0, 48);
  const tip = rounded.offset(-NUB_TIP, 'Round', 2.0, 48);
  const rTip = R_BOT + D.pinFloor;
  const length = R_SLV_IN + 1.0 - rTip;
  const entryAng0 = m.goal[0] * D.COL_ANG;        // pins start at the goal when closed
  // root support: the sleeve prints upside down, so the pin's upper side (in use) faces the bed and would start as a
  // flat ledge out of the bore wall. A copy of the pin's root section, raised by `lift`, turns that side into a slope
  // from the wall to the pin body: 45deg, or the groove ceiling's slope if that is flatter, so the upward play stays.
  const run = length - 1.0 - NUB_TIP;                // from where the full pin section starts to the bore wall
  const lift = run * Math.min(1, D.TAN);
  const pins = [];
  for (let k = 0; k < REPEAT; k++) {
    const bodyP = Manifold.extrude(rounded, length - NUB_TIP).translate(V(0, 0, NUB_TIP));
    const tipP = Manifold.extrude(tip, 0.01);
    const parts = [bodyP, tipP];
    if (lift > 0.01) parts.push(Manifold.extrude(rounded, 1.0).translate(V(lift, 0, length - 1.0)));
    let p = Manifold.hull(parts);
    p = p.rotate(V(0, -90, 0)).mirror(V(1, 0, 0));
    p = p.translate(V(rTip, 0, NUB_H)).rotate(V(0, 0, entryAng0 + k * 360 / REPEAT));
    pins.push(p);
  }
  return body.add(Manifold.union(pins));
}

// sleeve flipped top-down so its closed top sits on the bed
function sleeveForPrint(slv) {
  const f = slv.rotate(V(180, 0, 0));
  return f.translate(V(0, 0, -f.boundingBox().min[2]));
}

/** Mesh of a manifold as { vertices (xyz…), triangles (abc…) }. */
function meshOf(man) {
  const { numProp, vertProperties, triVerts } = man.getMesh();
  if (numProp === 3) return { vertices: vertProperties, triangles: triVerts };
  const n = vertProperties.length / numProp, vertices = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) vertices[3 * i + k] = vertProperties[i * numProp + k];
  return { vertices, triangles: triVerts };
}

const meshToSTL = (man, name = 'maze box') => writeSTL(name, [meshOf(man)]);

// rough estimates, calibrated on the reference design (~3.75 h and ~75 g for ~V_REF mm3 of solid)
const V_REF = 64400, H_REF = 3.75, G_REF = 75;
function estimate(volInner, volSleeve) {
  const v = volInner + volSleeve;
  return { hours: H_REF * v / V_REF, grams: G_REF * v / V_REF };
}

export {
  setWasm, DEFAULTS, LEVELS, FLANGE_H, DET_GAP, DET_GAP_V, mod, key, derive, isPoly, bestMaze, solve,
  buildInner, buildSleeve, sleeveForPrint, meshOf, meshToSTL, estimate, V,
};
