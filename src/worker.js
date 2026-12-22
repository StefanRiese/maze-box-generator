// Web worker: maze search and geometry (Manifold, WASM), so the page stays responsive.
import Module from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { serveWorker } from '3d-generator/worker';
import {
  setWasm, derive, bestMaze, buildInner, buildSleeve, sleeveForPrint, meshOf, meshToSTL, estimate, FLANGE_H, V,
} from './core.js';

const ready = Module({ locateFile: () => wasmUrl }).then((wasm) => { wasm.setup(); setWasm(wasm); });

let last; // parts of the last build: { inner, sleeve }

function build(P) {
  const t0 = performance.now();
  const D = derive({ ...P, seed: Math.round(P.seed) });
  const maze = bestMaze(D, D.seed, D.level);
  const inner = buildInner(D, maze), sleeve = buildSleeve(D, maze);
  for (const man of Object.values(last ?? {})) man.delete();
  last = { inner, sleeve };
  const closedZ = FLANGE_H + D.gapAx;
  const overlap = inner.intersect(sleeve.translate(V(0, 0, closedZ))).volume();
  return {
    D, maze, closedZ, overlap, inner: meshOf(inner), sleeve: meshOf(sleeve),
    estimate: estimate(inner.volume(), sleeve.volume()), ms: performance.now() - t0,
  };
}

serveWorker({
  build: ({ params }) => build(params),
  inner: () => meshToSTL(last.inner, 'Maze Box - Inner'),
  sleeve: () => meshToSTL(sleeveForPrint(last.sleeve), 'Maze Box - Sleeve'),
}, ready);
