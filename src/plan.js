// The unrolled maze as a drawing, with or without its solution.
import { FLANGE_H, DET_GAP, DET_GAP_V, mod, key } from './core.js';

const SC = 8; // px per mm
export function drawMaze(canvas, D, m, solution) {
  const { R_MAZE, INNER_H, Z0, PITCH_Z, COLS, ROWS, REPEAT } = D;
  const CIRC = 2 * Math.PI * R_MAZE, px = CIRC / (REPEAT * COLS), w = D.grooveW;
  const M = 4 * 0 + 28; // margin px
  const topPad = 11, botPad = 3;
  const Wp = Math.round(CIRC * SC), Hp = Math.round((INNER_H + topPad + botPad) * SC);
  canvas.width = Wp + 2 * M; canvas.height = Hp + 2 * M;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const sx = x => M + x * SC, sy = zz => M + (INNER_H + topPad - zz) * SC;
  const rect = (x, zc, ww, hh, col) => { ctx.fillStyle = col; ctx.fillRect(sx(x), sy(zc + hh), ww * SC, hh * SC); };
  ctx.save();
  ctx.beginPath(); ctx.rect(M, M, Wp, Hp); ctx.clip();
  rect(0, FLANGE_H, CIRC, INNER_H - FLANGE_H, '#f4ecd8');
  rect(0, 0, CIRC, FLANGE_H, '#c9bfa6');
  const g = '#1f5c3a';
  const [gc, gr] = m.goal, [ec, er] = m.entry;
  const SHIFT = mod(3 - gc, COLS);
  const X = (k, c) => (((k * COLS + c + SHIFT) % (REPEAT * COLS)) * px + px / 2);
  const Z = r => Z0 + r * PITCH_Z;
  for (let k = 0; k < REPEAT; k++) {
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) rect(X(k, c) - w / 2, Z(r) - w / 2, w, w, g);
    for (const [[c1, r1], [c2, r2]] of m.edges) {
      if (r1 === r2) {
        const a = mod(c2 - c1, COLS) === 1 ? c1 : c2;
        const x0 = X(k, a) - w / 2;
        for (const xx of [x0, x0 - CIRC, x0 + CIRC]) rect(xx, Z(r1) - w / 2, px + w, w, g);
      } else {
        rect(X(k, c1) - w / 2, Z(Math.min(r1, r2)) - w / 2, w, Math.abs(r2 - r1) * PITCH_Z + w, g);
      }
    }
    rect(X(k, ec) - w / 2, Z(er), w, INNER_H - Z(er) + 0.01, g);
  }
  ctx.restore();
  // labels, markers, solution
  ctx.lineWidth = 1; ctx.strokeStyle = '#000';
  for (const x of [0, CIRC]) { ctx.beginPath(); ctx.moveTo(sx(x), sy(-botPad)); ctx.lineTo(sx(x), sy(INNER_H + topPad)); ctx.stroke(); }
  ctx.setLineDash([3, 4]); ctx.strokeStyle = '#888';
  for (let k = 1; k < REPEAT; k++) { ctx.beginPath(); ctx.moveTo(sx(k * CIRC / REPEAT), sy(0)); ctx.lineTo(sx(k * CIRC / REPEAT), sy(INNER_H)); ctx.stroke(); }
  ctx.setLineDash([]);
  ctx.save(); ctx.beginPath(); ctx.rect(M, M, Wp, Hp); ctx.clip();
  for (let k = 0; k < REPEAT; k++) {
    const xs = X(k, ec);
    ctx.strokeStyle = ctx.fillStyle = '#b3202a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx(xs), sy(INNER_H + 7)); ctx.lineTo(sx(xs), sy(INNER_H + 0.8)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx(xs), sy(INNER_H + 0.5)); ctx.lineTo(sx(xs) - 6, sy(INNER_H + 0.5) - 10); ctx.lineTo(sx(xs) + 6, sy(INNER_H + 0.5) - 10); ctx.fill();
    ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.fillText('START', sx(xs), sy(INNER_H + 8.2));
    ctx.fillStyle = '#d9a400'; ctx.beginPath(); ctx.arc(sx(X(k, gc)), sy(Z(gr)), 1.6 * SC, 0, 7); ctx.fill();
    ctx.fillStyle = '#5a4a2a'; ctx.font = '12px system-ui';
    ctx.fillText('closed', sx(X(k, gc)), sy(Z(gr) - 6.2) + 10); ctx.fillText('(pin rests here)', sx(X(k, gc)), sy(Z(gr) - 6.2) + 24);
    ctx.strokeStyle = '#b3202a'; ctx.lineWidth = 3.5;
    if (D.detent > 0) for (const n of m.adj.get(key(gc, gr))) {
      const dc = mod(n[0] - gc + COLS / 2, COLS) - COLS / 2, dr = n[1] - gr;
      const dd = D.PIN_EFF_W / 2 + DET_GAP;   // same position as in detents()
      const xm = X(k, gc) + Math.sign(dc) * Math.min(0.5 * px, dd), zm = Z(gr) + Math.sign(dr) * Math.min(0.5 * PITCH_Z, dd + DET_GAP_V);
      ctx.beginPath();
      if (dr === 0) { ctx.moveTo(sx(xm), sy(zm - w / 2)); ctx.lineTo(sx(xm), sy(zm + w / 2)); }
      else { ctx.moveTo(sx(xm - w / 2), sy(zm)); ctx.lineTo(sx(xm + w / 2), sy(zm)); }
      ctx.stroke();
    }
    if (solution) {
      const pts = [[X(k, ec), INNER_H + 0.5]]; let xc = X(k, ec);
      m.path.forEach((a, i) => {
        pts.push([xc, Z(a[1])]);
        const b = m.path[i + 1]; if (b) xc += (mod(b[0] - a[0] + COLS / 2, COLS) - COLS / 2) * px;
      });
      ctx.strokeStyle = '#e0a800'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      for (const sh of [0, CIRC, -CIRC]) {
        ctx.beginPath(); pts.forEach(([x, zz], i) => i ? ctx.lineTo(sx(x + sh), sy(zz)) : ctx.moveTo(sx(x + sh), sy(zz))); ctx.stroke();
      }
    }
  }
  ctx.fillStyle = '#5a4a2a'; ctx.font = '12px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('base flange', sx(CIRC / 4), sy(FLANGE_H / 2) + 4);
  ctx.restore();
  ctx.fillStyle = '#333'; ctx.font = '13px system-ui'; ctx.textAlign = 'left';
  const title = solution
    ? `Maze box: solution (gold line, ${m.length} moves); red bars = click-lock bumps`
    : `Maze box: unrolled maze (${REPEAT > 1 ? 'all ' + REPEAT + ' sections are identical, one per pin' : 'one pin'}; left and right edges join)`;
  ctx.fillText(title, M, 18);
}
