# Maze box gift container – project notes

A two-part, 3D-printable cylindrical maze box (container for a rolled-up Christmas voucher),
designed for a Prusa MK3S.

## Files
- `mazebox.py` – the generator (Python, `manifold3d` + `trimesh` + `numpy`). Writes
  `Maze Box - Inner.stl` and `Maze Box - Sleeve.stl` (sleeve already flipped top-down for printing).
- `sim.py` – moves the sleeve along the maze solution and reports any collision (only the
  intended 0.3 mm detent click should show up).
- `draw.py` – renders `Maze Box - Maze 2D.png` and `Maze Box - Solution.png` (unrolled maze).
- Install: `pip install manifold3d trimesh numpy matplotlib`

## Design (current state)
- Inner part: cup with base flange (6 mm, grip flutes), maze cut into outer wall.
  Grooves 4.0 mm wide (at floor), 2.0 mm deep, **45° chamfered ceilings** (no overhangs).
  Maze 10 rows × 10 columns per repeat, repeated twice (two pins, 180° apart).
  DFS maze with horizontal bias, seed chosen for solution ≈ 55 moves.
- Click-lock: ramp bumps (0.3 mm interference) in the groove floor next to the goal cell.
- Sleeve: closed top, 2.4 mm wall, two pins: diamond profile (45° flanks), 0.6 mm rounded
  corners, 0.5 mm 45° chamfered tip.
- 0.6 mm 45° chamfer on both bed-contact edges. No engravings.
- Tolerances: radial sleeve clearance 0.4, pin tip to groove floor 0.5, pin to groove sides ~0.5,
  axial gaps 0.6 (rim/flange and top).
- Size: Ø49.6 × 91.2 mm closed; cavity Ø36.4 × 86.2 mm. ~3¾ h at 0.3 mm layers, ~70–80 g PLA.

## Next task (in progress): GitHub Pages web generator
Single static `index.html` (hostable on GitHub Pages) that does everything in the browser:
- Geometry with `manifold-3d` WASM from jsDelivr (v3.5.5), preview with three.js (v0.187, importmap).
- Parameters: inner space diameter + height (derive box size, rows, columns), groove width/depth,
  wall thickness, number of pins (1–3), detent strength, bed chamfer, **all tolerances**
  (radial clearance, pin-to-floor, pin-to-side via pin width, axial gaps).
- Maze: seeded random generation (seed field + "new random maze" button), difficulty
  (target solution length), horizontal bias.
- Outputs: 3D preview, unrolled 2D maze + solution canvas, download both STLs (binary) and PNGs,
  dimension summary and rough print-time estimate.
- Port the Python logic 1:1; verify in Node that meshes are manifold and the pin path is clear.
