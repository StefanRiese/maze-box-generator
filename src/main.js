import * as THREE from 'three';
import { createGenerator, connectWorker, addToggle, addSlider, replaceMeshes } from '3d-generator';
import { DEFAULTS, LEVELS, isPoly } from './core.js';
import { PARAMS } from './params.js';
import { drawMaze } from './plan.js';
import { version } from '../package.json';

const call = connectWorker(new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }));

// ------------------------------------------------------------ 3D view
const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const material = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, flatShading: true, side: THREE.DoubleSide });
const innerMat = material(0xcfcfcf), sleeveMat = material(0xd9661a);
// both parts sit in a group turned so that the first pin lies in the cut-away plane (y = 0):
// the section then goes through the pin and shows its clearance in the groove
const model = new THREE.Group(), inner = new THREE.Group(), sleeve = new THREE.Group();
model.add(inner, sleeve);
let open = 0, last = null; // sleeve lifted by 0–1; result of the last build

function placeSleeve() {
  if (last) sleeve.position.z = last.closedZ + open * (last.D.SLV_LEN + 10);
}

// ------------------------------------------------------------ drawings
const mazeCanvas = document.createElement('canvas'), solutionCanvas = document.createElement('canvas');
mazeCanvas.setAttribute('aria-label', 'Unrolled maze');
solutionCanvas.setAttribute('aria-label', 'Unrolled maze with its solution');
for (const c of [mazeCanvas, solutionCanvas]) c.setAttribute('role', 'img');

function setup({ page, viewer }) {
  viewer.renderer.localClippingEnabled = true;
  viewer.scene.add(model);

  // 3D model, or one of the two drawings in its place
  const plan = document.createElement('div');
  plan.id = 'plan';
  plan.hidden = true;
  page.viewer.insertBefore(plan, page.toggles.previousElementSibling);
  const views = document.createElement('div');
  views.id = 'views';
  views.className = 'seg';
  views.setAttribute('role', 'group');
  views.setAttribute('aria-label', 'View');
  page.toggles.append(views);
  const tabs = [['3D', null], ['Maze', mazeCanvas], ['Solution', solutionCanvas]].map(([label, canvas]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.setAttribute('aria-pressed', !canvas);
    b.addEventListener('click', () => {
      for (const t of tabs) t.setAttribute('aria-pressed', t === b);
      plan.hidden = !canvas;
      plan.replaceChildren(...(canvas ? [canvas] : []));
      for (const l of page.toggles.querySelectorAll('label')) l.hidden = !!canvas;
    });
    return b;
  });
  views.append(...tabs);

  addSlider(page.toggles, 'Open sleeve', 0, (v) => { open = v; placeSleeve(); });
  addToggle(page.toggles, 'Show sleeve', true, (on) => { sleeve.visible = on; });
  addToggle(page.toggles, 'Cut-away', false, (on) => {
    for (const m of [innerMat, sleeveMat]) { m.clippingPlanes = on ? [clip] : []; m.needsUpdate = true; }
  });
}

// ------------------------------------------------------------ build
function summary({ D, maze, estimate }) {
  const size = isPoly(D)
    ? `${['', '', 'hexagon', 'octagon', 'square'][D.shape]}, ${(2 * D.R_FLANGE).toFixed(1)} mm across flats`
    : `Ø ${(2 * D.R_FLANGE).toFixed(1)}`;
  const n = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
  return `Closed box <strong>${size} × ${(D.INNER_H + D.gapTop + D.TOP).toFixed(1)} mm</strong>,` +
    ` inside Ø ${(2 * D.R_CAV).toFixed(1)} × ${D.innerH.toFixed(1)} mm.<br>` +
    `Maze ${D.ROWS} rows × ${D.COLS} columns${D.REPEAT > 1 ? `, ${D.REPEAT} times around` : ''}, row pitch ${D.PITCH_Z.toFixed(2)} mm.` +
    ` ${LEVELS[D.level][0]}: solution <strong>${n(maze.length, 'move')}</strong>, ${n(maze.decoys.wrong, 'wrong turn')} on the way,` +
    ` ${n(maze.decoys.dead, 'dead end')}.<br>` +
    `Pins have ${D.SIDE_PLAY.toFixed(2)} mm play per side. About ${estimate.hours.toFixed(1)} h at 0.3 mm layers,` +
    ` ${Math.round(estimate.grams)} g PLA.`;
}

async function build({ P }) {
  const r = await call({ type: 'build', params: P });
  last = r;
  replaceMeshes(inner, [r.inner], innerMat);
  replaceMeshes(sleeve, [r.sleeve], sleeveMat);
  model.rotation.z = -r.maze.goal[0] * r.D.COL_ANG * Math.PI / 180; // pins rest at the goal column
  placeSleeve();
  drawMaze(mazeCanvas, r.D, r.maze, false);
  drawMaze(solutionCanvas, r.D, r.maze, true);
  return {
    model, warnings: r.D.warnings, summary: summary(r),
    message: `Built in ${(r.ms / 1000).toFixed(1)} s · overlap when closed ${r.overlap.toFixed(2)} mm³`,
  };
}

// ------------------------------------------------------------ downloads
const png = (canvas) => new Promise((resolve, reject) =>
  canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('the drawing is too large'))), 'image/png'));

function exports({ P }) {
  const base = `mazebox_${P.innerDia}x${P.innerH}_seed${P.seed}`;
  return [
    { label: 'Inner part (.stl)', file: `${base}_inner.stl`, make: () => call({ type: 'inner' }) },
    { label: 'Sleeve (.stl)', file: `${base}_sleeve.stl`, make: () => call({ type: 'sleeve' }) },
    { label: 'Maze (.png)', file: `${base}_maze.png`, make: () => png(mazeCanvas) },
    { label: 'Solution (.png)', file: `${base}_solution.png`, make: () => png(solutionCanvas) },
  ];
}

createGenerator({
  page: {
    title: 'Maze Box Generator',
    sub: 'Gift box with a maze: a cup with the maze in its wall and a sleeve whose pins ride in it. All values in mm.',
    repo: 'maze-box-generator',
    version,
  },
  store: 'maze-box-generator',
  kinds: { box: { label: 'Maze box', params: PARAMS, defaults: DEFAULTS } },
  setup, build, exports,
});
