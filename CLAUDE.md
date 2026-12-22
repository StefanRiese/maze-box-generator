# Maze box gift container – project notes

A two-part, 3D-printable cylindrical maze box (container for a rolled-up Christmas voucher),
designed for a Prusa MK3S. Repo: https://github.com/StefanRiese/maze-box-generator (public),
live page: https://stefanriese.github.io/maze-box-generator/ (GitHub Pages, built with Vite and deployed by `.github/workflows/deploy.yml` on pushes to `main`).

## Files
- `src/core.js` – pure logic (parameters, maze, geometry, STL); used by the worker and by Node, so keep
  it free of DOM/three.js code.
- `src/params.js` – settings shown on the page (ranges, labels, groups); defaults are in `core.js`.
- `src/worker.js` – web worker that runs the maze search and Manifold (WASM).
- `src/plan.js` – 2D drawing of the unrolled maze and its solution.
- `src/main.js` – the page: 3D parts, view switch, summary, downloads.
- Page layout, settings form, viewer, stylesheet and build loop come from the npm git dependency
  `3d-generator` (https://github.com/StefanRiese/3d-generator, pinned to a tag), shared with skadis-generator.
  Changes to the common look go there, not here.
- The original Python generator (`mazebox.py`, `sim.py`, `draw.py`) was removed in 0.5.2; it is
  still in the git history (up to tag v0.5.1).
- `tools/check.mjs` – Node geometry check (`npm install`, then `npm run check`, ~1.5 min; `npm run check:quick`
  for the defaults only). Tests 13 parameter variants of `src/core.js`; `--part=1/4` … `--part=4/4` run a quarter each, side by side.
- `public/logo.svg` – logo (README, page header, favicon).
- `CHANGELOG.md` – Keep a Changelog format, semver. Latest release: see the file (0.x, pre-releases).
- `README.md` – badges, links, short changelog summary.

## Workflow conventions
- Releases: rename `[Unreleased]` in `CHANGELOG.md` to `[x.y.z] - date`, set the version in
  `package.json` (`npm version x.y.z --no-git-tag-version`), commit, push, push an annotated tag `vx.y.z`.
  `.github/workflows/release.yml` then tests, builds and creates the release with that changelog section as
  notes and the site as a zip (marked `--prerelease` while 0.x).
  Every user-visible change gets a line under `## [Unreleased]`.
- Verify geometry with `npm run check` after every geometry change: meshes must be `NoError`/manifold,
  zero overlap in the closed position, and the sleeve moved along the solution (and off the top) may only
  touch the detent bump on the last move into the goal. With default parameters the sleeve STL is
  205 884 bytes (the check fails if that changes; update `STL_REF` when the change is intended).
- UI changes are checked with headless Chromium (Playwright, `--use-gl=swiftshader`) against
  `npm run preview`.

## Design (web generator, defaults)
- Inner part: cup with base flange (6 mm), maze cut into the outer wall (1.8 mm wall left under the
  grooves). Grooves 4.0 mm wide (at floor), 2.0 mm deep, ceilings sloped at an adjustable angle
  (**default 45°**, range 0–75°; ≥45° prints without support, below that the page warns).
  Row pitch = groove width + depth·tan(angle) + 2 mm wall, leftover height is spread over the rows;
  columns from circumference (≈ groove width + 2.2 mm per column). Default box: 10 rows × 10 columns
  per repeat, 2 pins 180° apart (1–3 pins supported).
- Entrance opening at the top rim is a 45° funnel (2 mm tall) so the pins find it.
- Click-lock: ramp bumps (default 0.3 mm interference, 0 = off) in the groove floor around the goal, in
  every open direction, placed right next to the pin at rest (gap ~0.15 mm, `DET_GAP`/`DET_GAP_V`) so the
  closed box does not rattle; never further than halfway to the next cell.
- Sleeve: closed top, 2.4 mm wall, pins with diamond profile (45° flanks), 0.6 mm rounded corners, the
  bed-facing (upper in use) side slopes at 45° (or the ceiling angle if flatter) from the bore wall to the pin
  so it does not start as a ledge in print (hull with a raised root section, `lift` in `buildSleeve`),
  0.5 mm 45° chamfered tip; 0.8 mm lead-in at the rim. Sleeve is printed flipped (top on the bed).
- Outside shapes (flange and sleeve): round fluted (default), round smooth, hexagon, octagon, square
  (rounded corners, apothem = round radius), faceted (random 3D facets: convex hull of jittered
  points, seed-dependent, depth ≤ wall − 1.1 mm). Polygon sleeves are hollowed (sealed corner pockets,
  1.2 mm skin, 45° taper at the rim end); toggle "Hollow polygon sleeve". Faceted stays solid.
- 0.6 mm 45° chamfer on both bed-contact edges. No engravings.
- Tolerances (all adjustable): radial sleeve clearance 0.3, pin tip to groove floor 0.5, pin width
  3.9 (→ ~0.3 mm side play per side, shown derived; 0.4/3.5 printed too loose on the MK3S), axial gaps 0.6 (rim/flange) and 0.6 (top).
- Default size: Ø49.4 × 91.2 mm closed; cavity Ø36.4 × 86.2 mm. ~3¾ h at 0.3 mm layers, ~75 g PLA
  (the page's estimate is scaled by volume from this reference; polygon shapes cost more).

## Maze generation
- Seeded (mulberry32), growing-tree algorithm with a horizontal bias; the maze wraps around the cylinder.
  Goal at the bottom row, start cell on the top row.
- Difficulty is a named level (Easy, Medium, Hard, Expert, Insane) = solution length per 100 cells
  (20/30/35/40/45) plus a decoy preference: Easy picks few branches, Medium any, Hard and up pick the
  candidate with the most wrong turns on the solution + dead ends (minimum length). For each seed the
  generator builds 400–600 candidates (branchiness 0–0.7 × sub-seeds) and picks deterministically.
  The seed field and its "New maze" button choose the maze.

## Page features
- three.js preview with open-sleeve slider, show sleeve and cut-away; views "Maze" and "Solution" (unrolled
  drawings, PNG export); binary STL downloads (sleeve flipped); summary with dimensions, difficulty stats and
  rough print time/filament; light/dark follows the system. All parameters that differ from the defaults are
  in the URL hash; the last design is kept in localStorage.
