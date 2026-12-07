"""Cylindrical maze gift box (two parts) for a rolled-up voucher.

Inner part: cup with a closed base flange and a maze cut into its outer wall.
Sleeve:     closed-top tube with two pins on the inside that ride in the maze.
"""
import math, random, sys
import numpy as np
import manifold3d as m3d
from manifold3d import Manifold, CrossSection, OpType
import trimesh

SEG = 180  # circular resolution

# ---------------- dimensions (mm) ----------------
R_MAZE = 22.0        # outer radius of inner part (maze surface)
DEPTH = 2.0          # groove depth
R_CAV = 18.2         # cavity radius (36.4 mm usable diameter)
FLOOR = 2.0          # base floor thickness
FLANGE_H = 6.0       # base flange height
CLEAR = 0.4          # radial clearance sleeve <-> inner part
WALL = 2.4           # sleeve wall
R_SLV_IN = R_MAZE + CLEAR
R_SLV_OUT = R_SLV_IN + WALL
R_FLANGE = R_SLV_OUT
GAP = 0.6            # axial gap between sleeve rim and flange when closed
TOP = 2.4            # sleeve top thickness
BED_CHAMFER = 0.6    # 45deg chamfer on the edges that sit on the print bed

GROOVE_W = 4.0
NUB_W = 3.5          # nub (diamond) diagonal before rounding -> ~3.0 mm after
NUB_ROUND = 0.6      # corner radius of the pins
NUB_TIP = 0.5        # 45deg chamfer on the pin tip edges
NUB_H = 4.0          # nub centre height above sleeve rim
REPEAT = 2           # maze repeats around (two pins, 180 deg apart)
COLS = 10            # columns per repeat
ROWS = 10
PITCH_Z = 8.0          # 4 mm groove + 45deg ceiling chamfer + 2 mm wall

Z0 = FLANGE_H + GAP + NUB_H                 # bottom row (goal) centre height
Z_TOP_ROW = Z0 + (ROWS - 1) * PITCH_Z
INNER_H = Z_TOP_ROW + GROOVE_W / 2 + DEPTH + 1.6  # top rim (clears the chamfered top row)
SLV_LEN = INNER_H + 0.6 - (FLANGE_H + GAP)  # sleeve internal length

R_BOT = R_MAZE - DEPTH
HALF_ANG = math.degrees((GROOVE_W / 2) / R_BOT)  # groove half width in degrees (>=4mm at groove floor)
COL_ANG = 360.0 / REPEAT / COLS
DETENT = 0.3         # click-lock: how far the bump interferes with the pin (mm)
DET_BASE = 2.4       # bump length along the travel direction
DET_TOP = 0.6


# ---------------- maze generation ----------------
def make_maze(seed):
    rnd = random.Random(seed)
    goal = (rnd.randrange(COLS), 0)
    visited = {goal}
    edges = set()
    stack = [goal]
    while stack:
        c, r = stack[-1]
        nb = []
        for dc, dr in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = ((c + dc) % COLS, r + dr)
            if 0 <= n[1] < ROWS and n not in visited:
                nb.append(n)
        if not nb:
            stack.pop(); continue
        # bias towards horizontal moves -> longer winding paths around the box
        w = [3 if n[1] == r else 1 for n in nb]
        n = rnd.choices(nb, w)[0]
        visited.add(n); edges.add(frozenset(((c, r), n))); stack.append(n)
    # BFS distances from goal; pick entrance on top row with longest path
    adj = {}
    for e in edges:
        a, b = tuple(e)
        adj.setdefault(a, []).append(b); adj.setdefault(b, []).append(a)
    dist = {goal: 0}; q = [goal]
    for cell in q:
        for n in adj[cell]:
            if n not in dist:
                dist[n] = dist[cell] + 1; q.append(n)
    entry = max(((c, ROWS - 1) for c in range(COLS)), key=lambda x: dist[x])
    # count turns where the pin must go *up* (makes it trickier)
    return edges, goal, entry, dist[entry]


def best_maze(tries=400):
    best = None
    for s in range(tries):
        m = make_maze(s)
        if best is None or abs(m[3] - 55) < abs(best[3] - 55):
            best = m + (s,)
    return best


# ---------------- geometry helpers ----------------
def sector(r0, r1, z0, z1, a0, a1, chamfer=False):
    """Annular sector between radii, heights and angles (degrees).
    chamfer=True slopes the ceiling up at 45 deg towards the outside, so the
    groove roof prints without any overhang when the part stands upright."""
    if chamfer:
        cs = CrossSection([[(r0, z0), (r1, z0), (r1, z1 + (r1 - r0)), (r0, z1)]])
    else:
        cs = CrossSection([[(r0, z0), (r1, z0), (r1, z1), (r0, z1)]])
    span = a1 - a0
    segs = max(4, int(SEG * span / 360) + 2)
    return Manifold.revolve(cs, segs, span).rotate((0, 0, a0))


def cyl(r, h, z=0.0):
    return Manifold.cylinder(h, r, r, SEG).translate((0, 0, z))


def star(r_out, r_in, n=5):
    pts = []
    for i in range(2 * n):
        r = r_out if i % 2 == 0 else r_in
        a = math.pi / 2 + i * math.pi / n
        pts.append((r * math.cos(a), r * math.sin(a)))
    return CrossSection([pts])


def edge_chamfer(r, z, c, up):
    """Ring that removes a 45deg chamfer of size c from the outer edge of radius r at height z.
    up=True: the face is at the bottom (chamfer goes up from z); False: face at top.
    The cutter extends 1 mm past the face to avoid coplanar slivers."""
    e = 1.0
    big = Manifold.cylinder(c + e, r + 2, r + 2, SEG)
    if up:
        cone = Manifold.cylinder(c + e, r - c - e, r, SEG)
        return (big - cone).translate((0, 0, z - e))
    cone = Manifold.cylinder(c + e, r, r - c - e, SEG)
    return (big - cone).translate((0, 0, z - c))


def flutes(r, z0, z1, n, fr):
    cuts = [Manifold.cylinder(z1 - z0, fr, fr, 24).translate((r, 0, z0)).rotate((0, 0, i * 360 / n))
            for i in range(n)]
    return Manifold.batch_boolean(cuts, OpType.Add)


# ---------------- parts ----------------
def inner_part(edges, entry, goal):
    body = cyl(R_FLANGE, FLANGE_H) + cyl(R_MAZE, INNER_H - FLANGE_H, FLANGE_H)
    body = body - cyl(R_CAV, INNER_H, FLOOR)
    # chamfer the cavity rim slightly for easy voucher removal
    body = body - Manifold.cylinder(1.0, R_CAV, R_CAV + 1.0, SEG).translate((0, 0, INNER_H - 1.0))
    # grip flutes on flange
    body = body - flutes(R_FLANGE + 0.6, 0, FLANGE_H, 36, 1.2)
    body = body - edge_chamfer(R_FLANGE, 0, BED_CHAMFER, up=True)

    cuts = []
    rr0, rr1 = R_BOT, R_MAZE + 1
    hw = GROOVE_W / 2
    for k in range(REPEAT):
        off = k * 360.0 / REPEAT
        ang = lambda c: off + c * COL_ANG
        z = lambda r: Z0 + r * PITCH_Z
        # every cell gets a pocket so corners are clean
        for c in range(COLS):
            for r in range(ROWS):
                cuts.append(sector(rr0 - 0.03, rr1, z(r) - hw - 0.03, z(r) + hw + 0.03, ang(c) - HALF_ANG - 0.1, ang(c) + HALF_ANG + 0.1, True))
        for e in edges:
            (c1, r1), (c2, r2) = sorted(tuple(e))
            if r1 == r2:  # horizontal
                if (c2 - c1) % COLS == 1:
                    a0 = ang(c1)
                else:      # wrap from COLS-1 to 0
                    a0 = ang(c2)
                cuts.append(sector(rr0, rr1, z(r1) - hw, z(r1) + hw, a0 - HALF_ANG, a0 + COL_ANG + HALF_ANG, True))
            else:          # vertical
                cuts.append(sector(rr0, rr1, z(min(r1, r2)) - hw, z(max(r1, r2)) + hw,
                                   ang(c1) - HALF_ANG, ang(c1) + HALF_ANG, True))
        # entrance channel to top rim
        c, r = entry
        cuts.append(sector(rr0, rr1, z(r) - hw, INNER_H + 1, ang(c) - HALF_ANG, ang(c) + HALF_ANG))
        # flared mouth so the pins find the entrance easily
        cuts.append(sector(rr0, rr1, INNER_H - 1.5, INNER_H + 1, ang(c) - HALF_ANG - 3, ang(c) + HALF_ANG + 3))
    body = body - Manifold.batch_boolean(cuts, OpType.Add)
    body = body + detents(edges, goal)
    return body


def detents(edges, goal):
    """Small ramps in the groove floor around the goal cell: the pins click over them."""
    h = 0.5 + DETENT                       # pin tip clears floor by 0.5
    b, t = DET_BASE / 2, DET_TOP / 2
    hw = GROOVE_W / 2 + 0.3                # run slightly into the side walls
    parts = []
    gc, gr = goal
    for e in edges:
        if goal not in e:
            continue
        (oc, orow), = [c for c in e if c != goal]
        for k in range(REPEAT):
            off = k * 360.0 / REPEAT
            if orow == gr:                 # horizontal approach: ridge across the channel
                dc = (oc - gc + COLS // 2) % COLS - COLS // 2
                a = off + (gc + 0.5 * dc) * COL_ANG
                prof = CrossSection([[(R_BOT - 0.4, -b), (R_BOT + h, -t), (R_BOT + h, t), (R_BOT - 0.4, b)]])
                p = Manifold.extrude(prof, 2 * hw).translate((0, 0, Z0 + gr * PITCH_Z - hw)).rotate((0, 0, a))
            else:                          # vertical approach
                zc = Z0 + (gr + 0.5 * (orow - gr)) * PITCH_Z
                prof = CrossSection([[(R_BOT - 0.4, zc - b), (R_BOT + h, zc - t), (R_BOT + h, zc + t), (R_BOT - 0.4, zc + b)]])
                ha = HALF_ANG + 1.0
                p = Manifold.revolve(prof, 12, 2 * ha).rotate((0, 0, off + gc * COL_ANG - ha))
            parts.append(p)
    return Manifold.batch_boolean(parts, OpType.Add)


def sleeve(entry_ang0):
    """Built in 'closed' coordinates: rim at z=0, top at z=SLV_LEN+TOP."""
    body = cyl(R_SLV_OUT, SLV_LEN + TOP) - cyl(R_SLV_IN, SLV_LEN, -0.01)
    # lead-in chamfer at rim
    body = body - Manifold.cylinder(0.8, R_SLV_IN + 0.8, R_SLV_IN, SEG).translate((0, 0, -0.01))
    body = body - flutes(R_SLV_OUT + 0.6, 0, SLV_LEN + TOP - 3, 36, 1.2)
    body = body - edge_chamfer(R_SLV_OUT, SLV_LEN + TOP, BED_CHAMFER, up=False)
    # pins: diamond profile (45 deg flanks -> prints without support) with rounded
    # corners, and a 45 deg chamfered tip so nothing sharp drags in the grooves
    d = NUB_W / 2
    diamond = CrossSection([[(0, -d), (d, 0), (0, d), (-d, 0)]])
    rounded = diamond.offset(-NUB_ROUND, m3d.JoinType.Round, 2.0, 48).offset(NUB_ROUND, m3d.JoinType.Round, 2.0, 48)
    tip = rounded.offset(-NUB_TIP, m3d.JoinType.Round, 2.0, 48)
    r_tip = R_BOT + 0.5
    length = R_SLV_IN + 1.0 - r_tip
    pins = []
    for k in range(REPEAT):
        body_p = Manifold.extrude(rounded, length - NUB_TIP).translate((0, 0, NUB_TIP))
        tip_p = Manifold.extrude(tip, 0.01)
        p = Manifold.batch_hull([body_p, tip_p])          # extrude axis = z, profile in xy
        p = p.rotate((0, -90, 0))                          # extrude axis -> -x ... flip below
        p = p.mirror((1, 0, 0))                            # tip now at x=0, body towards +x
        p = p.translate((r_tip, 0, NUB_H)).rotate((0, 0, entry_ang0 + k * 360.0 / REPEAT))
        pins.append(p)
    return body + Manifold.batch_boolean(pins, OpType.Add)


def to_trimesh(m):
    mesh = m.to_mesh()
    t = trimesh.Trimesh(np.array(mesh.vert_properties)[:, :3], np.array(mesh.tri_verts), process=False)
    return t


if __name__ == "__main__":
    edges, goal, entry, plen, seed = best_maze()
    print(f"seed={seed} path length={plen} goal={goal} entry={entry}")
    inner = inner_part(edges, entry, goal)
    goal_ang = goal[0] * COL_ANG
    slv = sleeve(goal_ang)  # pins start at the goal when closed

    ti = to_trimesh(inner); ts = to_trimesh(slv)
    # sleeve printed top-down: flip so its closed top sits on the bed
    ts_print = ts.copy()
    ts_print.apply_transform(trimesh.transformations.rotation_matrix(math.pi, (1, 0, 0)))
    ts_print.apply_translation((0, 0, -ts_print.bounds[0][2]))
    ti.export("Maze Box - Inner.stl"); ts_print.export("Maze Box - Sleeve.stl")

    # interference check in closed position
    closed = slv.translate((0, 0, FLANGE_H + GAP))
    inter = (inner ^ closed).volume()
    print("closed-position overlap volume:", round(inter, 4))
    print("watertight:", ti.is_watertight, ts.is_watertight)
    print("inner bounds", ti.bounds.round(2).tolist())
    print("sleeve bounds", ts_print.bounds.round(2).tolist())
    print(f"cavity: dia {2*R_CAV:.1f} mm x depth {INNER_H-FLOOR:.1f} mm")
    np.save("maze.npy", np.array([seed]))
    # assembled preview mesh
    asm = to_trimesh(inner + closed.translate((0, 0, 0)))
    import pickle
    pickle.dump(dict(edges=[tuple(e) for e in edges], goal=goal, entry=entry), open("maze.pkl", "wb"))
