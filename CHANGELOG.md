# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/); 0.x releases may still change.

## [Unreleased]

## [0.8.0] - 2026-12-23

### Changed
- Simpler settings: only the settings nearly every box needs are always visible. The others are folded into a line per group, which says “changed” while one of its settings differs from the default.
- The number of pins is under "Maze details".

## [0.7.0] - 2026-12-22

### Added
- Page description (`<meta name="description">`) for link previews and overview pages.
- Reset button (↺) behind every setting that differs from its default; the browser remembers the last design.
- Releases have the built site as a zip, ready to upload to a web server.

### Changed
- New look, the same as the Skadis Generator: settings and downloads on the left, the 3D view fills the rest. The shared parts come from [3d-generator](https://github.com/StefanRiese/3d-generator).
- The model is rebuilt after every change, in the background; the "Generate 3D model" button is gone.
- The unrolled maze and its solution are views next to the 3D view ("3D / Maze / Solution"), so the solution only shows when asked for.
- Less common settings are folded into "More settings". Settings are kept within the range of their sliders.
- Links only hold what differs from the defaults; older links still work.
- Light or dark follows the system setting; the separate button is gone.
- The changelog is a link in the corner of the page instead of a card on it.
- Download names hold size and seed, e.g. `mazebox_36.4x86.2_seed1_sleeve.stl`.
- New logo in the style of the other generators.
- Built with Vite and deployed by GitHub Actions; `manifold-3d` and three.js are bundled instead of loaded from a CDN.

## [0.6.5] - 2026-12-09

### Changed
- Sleeve pins print without a ledge: the sleeve prints upside down, so the side of each pin that faces the bed used to start as a flat overhang straight out of the bore wall. That side now slopes at 45° from the wall to the pin, or at the groove ceiling's angle if that is flatter. The slope runs parallel to the groove ceiling, so the upward play stays about 1.3 mm.
- The pin corners are back to the 0.6.1 shape (all four rounded); the corner changes in 0.6.2–0.6.4 aimed at the wrong edge.

## [0.6.4] - 2026-12-09

### Changed
- Bed-facing pin corner reworked again: the teardrop-like point from 0.6.3 is gone. The pin is the normal diamond again, and only the corner that points at the bed when the sleeve is printed upside down (the upper corner in use) gets a small flat chamfer (0.5 mm wide) instead of the rounding. The pin is back to its 0.6.1 height, so the upward play in a groove is about 1.3 mm again and the click-lock bump above the pin is back at its 0.6.1 position.

## [0.6.3] - 2026-12-09

### Changed
- The bed-facing pin corner (the upper corner in use; the sleeve prints upside down) is now a steeper, teardrop-like point: its last part has 60° flanks instead of a 90° edge with 45° flanks, so it overhangs less. The pin reaches 0.6 mm higher above its centre (2.55 mm instead of 1.95 mm). Upward play in a groove is now about 0.45 mm instead of 1.05 mm. The click-lock bump above the pin moved up by the same amount.

## [0.6.2] - 2026-12-09

### Changed
- Sleeve pins print more cleanly: the pin corner that points at the bed when the sleeve is printed upside down (the upper corner in use) is now sharp instead of rounded, so the pin builds up from an edge with 45° flanks and no small flat overhang. The pin is 0.25 mm taller on that side (vertical play upwards about 1.05 mm instead of 1.3 mm); the click-lock bump above the pin moved up by the same amount.

## [0.6.1] - 2026-12-09

### Changed
- The cut-away preview now cuts through the middle of a sleeve pin (the preview turns the box so the pin lies in the cut), so the pin's clearance in the groove is visible.

## [0.6.0] - 2026-12-09

### Changed
- Closed box no longer rattles: the click-lock bumps now sit right next to the pins' rest position (about 0.15 mm gap) in every direction that leads away from the goal, instead of halfway to the next cell. Before, the closed sleeve could turn about ±1.6 mm and lift 2.4 mm before reaching a bump.
- Tighter default fit after a test print was too loose: pins are wider (3.9 mm instead of 3.5 mm, side play 0.3 mm instead of 0.5 mm per side) and the radial sleeve clearance is 0.3 mm instead of 0.4 mm. Links saved with the old values keep them.

### Added
- Geometry check script for development (`npm install`, then `npm run check`): builds the box for 13 parameter variants and checks that both parts are valid meshes, that they do not overlap when closed, and that the sleeve can travel the whole solution while touching only the click-lock bump.

## [0.5.2] - 2026-12-09

### Removed
- The original Python generator (`mazebox.py`, `sim.py`, `draw.py`) and its example STL/PNG files. The web generator replaces it completely; the files remain in the git history.

## [0.5.1] - 2026-12-09

### Fixed
- Small bumps in an even pattern on top of the grooves after slicing: each maze cell was cut 0.03 mm higher and deeper (and 0.1° wider) than the passages, leaving a tiny step at every cell that some layer heights turned into blobs. Cells and passages now share the same groove surfaces.

## [0.5.0] - 2026-12-07

### Changed
- Project notes (`CLAUDE.md`) updated to match the current design: web generator, adjustable groove ceiling angle, outside shapes, difficulty levels and the release workflow. No changes to the page or the generator.

## [0.4.0] - 2026-12-07

### Changed
- Harder difficulty levels now get harder through choices instead of long corridors: the generator builds many candidate mazes in different styles (long corridors up to heavily branching) and, from Hard upwards, picks the one with the most wrong turns on the solution and the most dead ends (roughly 2–3x more than Easy/Medium; Insane no longer produces a single long corridor). Level lengths are now Easy 20, Medium 30, Hard 35, Expert 40, Insane 45 moves per 100 cells (a minimum for Hard and up). The summary shows wrong turns and dead ends.
- The entrance opening at the top rim is now a 45° funnel (its sides slope outwards towards the rim) instead of a stepped flare, so the pins are guided in and it prints without support.

## [0.3.0] - 2026-12-07

### Changed
- Groove ceiling angle is now a setting (0–75°, default 45° as before). Below 45° the ceiling is an overhang (0° = flat) and the page warns about it; steeper ceilings keep the groove walls thick but need more height per row, so there are fewer rows.
- The unrolled maze and the solution are shown side by side at about half the size (PNG downloads keep full resolution).

### Added
- Dark mode for the web page: follows the system setting by default, with a toggle button that remembers the choice. The 3D view follows the theme; the unrolled maze images and PNG exports stay light.

## [0.2.0] - 2026-12-07

### Added
- App icon (`icon.svg`, `icon.png`) shown in the README, the page header and as the browser tab icon.

### Changed
- Difficulty is now a named level (Easy, Medium, Hard, Expert, Insane) scaled to the maze size, instead of a number of moves. Hard matches the previous default.
- Removed the badges from the web page (they remain in the README).
- "Faceted" outside shape is now random and three-dimensional: the flange and sleeve are convex hulls of jittered points, giving triangular facets that tilt in all directions over the whole outside, including the end edges (deterministic per seed).

## [0.1.0] - 2026-12-07

First release: a two-part, 3D-printable cylindrical maze box (a container for a rolled-up voucher), designed for a Prusa MK3S.

### Added
- Python generator (`mazebox.py`) writing `Maze Box - Inner.stl` and `Maze Box - Sleeve.stl`, plus `sim.py` (collision check along the solution) and `draw.py` (unrolled maze and solution PNGs).
- Browser generator (`index.html`, hostable on GitHub Pages): geometry via `manifold-3d` WASM, 3D preview via three.js. No build step and no server.
  - Parameters: cavity diameter and height (rows and columns are derived), groove width and depth, sleeve wall, 1–3 pins, detent strength, bed chamfer.
  - All tolerances: radial sleeve clearance, pin tip to groove floor, pin width (side play is derived), axial gaps at rim and top.
  - Seeded maze generation with a "new random maze" button, target solution length (difficulty) and horizontal bias. Parameters are stored in the URL hash.
  - Outputs: 3D preview (open-sleeve slider, cut-away), unrolled maze and solution canvases, binary STL download for both parts (sleeve flipped for printing), PNG download, dimension summary and a rough print time and filament estimate.
- Outside shapes for flange and sleeve: round fluted (default), round smooth, hexagon, octagon, square and faceted (16 flats).
- Polygon sleeves are hollowed out: sealed corner pockets with a 45° taper (printable top-down without bridging) save filament; can be switched off.

### Verified
- Default parameters reproduce the Python sleeve STL byte for byte.
- All shapes produce valid manifolds with no closed-position overlap and a clear solution path (only the intended 0.3 mm detent click collides).
