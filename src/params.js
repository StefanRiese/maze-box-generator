// Settings of the page; the defaults are in core.js. Lengths in mm.
import { DEFAULTS, LEVELS } from './core.js';

const SHAPES = ['Round, fluted', 'Round, smooth', 'Hexagon', 'Octagon', 'Square', 'Faceted (random 3D)'];
const polygon = (P) => P.shape >= 2 && P.shape <= 4;

export const PARAMS = [
  { group: 'Inner space', main: true, key: 'innerDia', label: 'Diameter', min: 10, max: 200, step: 0.5 },
  { group: 'Inner space', main: true, key: 'innerH', label: 'Height', min: 30, max: 300, step: 1,
    hint: 'Usable space inside, for what you put in' },
  { group: 'Maze', main: true, key: 'seed', label: 'Seed', type: 'number', min: 0, step: 1,
    action: { label: 'New maze', value: () => Math.floor(Math.random() * 100000) },
    hint: 'Every seed gives another maze' },
  { group: 'Maze', main: true, key: 'level', label: 'Difficulty', type: 'select',
    options: LEVELS.flatMap((l, v) => (l ? [{ v, label: l[0] }] : [])),
    hint: 'Solution length relative to the maze size' },
  { group: 'Shape', main: true, key: 'shape', label: 'Outside', type: 'select',
    options: SHAPES.map((label, v) => ({ v, label })), hint: 'Flange and sleeve' },
  { group: 'Shape', main: true, key: 'hollow', label: 'Hollow polygon sleeve', type: 'checkbox', when: polygon,
    hint: 'Sealed pockets in the corners save filament' },
  { group: 'Maze details', key: 'pins', label: 'Pins', type: 'choice', options: [1, 2, 3].map((v) => ({ v, label: v })),
    hint: 'Evenly spaced; the maze repeats once per pin' },
  { group: 'Maze details', key: 'hbias', label: 'Horizontal bias', min: 1, max: 10, step: 0.5,
    hint: '1 = none; higher gives longer sideways runs' },
  { group: 'Groove and click', key: 'grooveW', label: 'Width', min: 2.5, max: 10, step: 0.1, hint: 'At the groove floor' },
  { group: 'Groove and click', key: 'depth', label: 'Depth', min: 1, max: 5, step: 0.1 },
  { group: 'Groove and click', key: 'ceilAngle', label: 'Ceiling angle', min: 0, max: 75, step: 5,
    hint: 'Degrees from horizontal; 0 = flat ceiling, steeper = fewer rows, 45 and up prints without support' },
  { group: 'Groove and click', key: 'detent', label: 'Click strength', min: 0, max: 0.6, step: 0.05,
    hint: 'Interference of the click-lock bumps; 0 = off' },
  { group: 'Walls', key: 'wall', label: 'Sleeve wall', min: 1.2, max: 6, step: 0.1 },
  { group: 'Walls', key: 'bedChamfer', label: 'Bed chamfer', min: 0, max: 2, step: 0.1, hint: '45°, both edges on the print bed' },
  { group: 'Fit', key: 'clear', label: 'Radial sleeve play', min: 0.1, max: 2, step: 0.05 },
  { group: 'Fit', key: 'pinFloor', label: 'Pin tip to groove floor', min: 0.1, max: 3, step: 0.05 },
  { group: 'Fit', key: 'pinW', label: 'Pin width', min: 1.5, max: 10, step: 0.1, hint: 'Diagonal of the diamond' },
  { group: 'Fit', key: 'gapAx', label: 'Gap rim to flange', min: 0.2, max: 5, step: 0.1 },
  { group: 'Fit', key: 'gapTop', label: 'Gap at the top', min: 0.2, max: 5, step: 0.1 },
].map((p) => ({ ...p, value: DEFAULTS[p.key] }));
