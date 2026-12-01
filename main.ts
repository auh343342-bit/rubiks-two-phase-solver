import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FACES = 'URFDLB';
const MOVE_NAMES = [
  'U', 'U2', "U'", 'R', 'R2', "R'", 'F', 'F2', "F'",
  'D', 'D2', "D'", 'L', 'L2', "L'", 'B', 'B2', "B'",
];

const ff = (face: string, n: number) => 9 * FACES.indexOf(face) + n - 1;
const CF = [
  [ff('U', 9), ff('R', 1), ff('F', 3)], [ff('U', 7), ff('F', 1), ff('L', 3)],
  [ff('U', 1), ff('L', 1), ff('B', 3)], [ff('U', 3), ff('B', 1), ff('R', 3)],
  [ff('D', 3), ff('F', 9), ff('R', 7)], [ff('D', 1), ff('L', 9), ff('F', 7)],
  [ff('D', 7), ff('B', 9), ff('L', 7)], [ff('D', 9), ff('R', 9), ff('B', 7)],
];
const EF = [
  [ff('U', 6), ff('R', 2)], [ff('U', 8), ff('F', 2)], [ff('U', 4), ff('L', 2)], [ff('U', 2), ff('B', 2)],
  [ff('D', 6), ff('R', 8)], [ff('D', 2), ff('F', 8)], [ff('D', 4), ff('L', 8)], [ff('D', 8), ff('B', 8)],
  [ff('F', 6), ff('R', 4)], [ff('F', 4), ff('L', 6)], [ff('B', 6), ff('L', 4)], [ff('B', 4), ff('R', 6)],
];
const CC = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EC = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

interface Cubie {
  cp: Uint8Array;
  co: Uint8Array;
  ep: Uint8Array;
  eo: Uint8Array;
}

const BASIC: Cubie[] = [
  { cp: new Uint8Array([3, 0, 1, 2, 4, 5, 6, 7]), co: new Uint8Array(8), ep: new Uint8Array([3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11]), eo: new Uint8Array(12) },
  { cp: new Uint8Array([4, 1, 2, 0, 7, 5, 6, 3]), co: new Uint8Array([2, 0, 0, 1, 1, 0, 0, 2]), ep: new Uint8Array([8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0]), eo: new Uint8Array(12) },
  { cp: new Uint8Array([1, 5, 2, 3, 0, 4, 6, 7]), co: new Uint8Array([1, 2, 0, 0, 2, 1, 0, 0]), ep: new Uint8Array([0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11]), eo: new Uint8Array([0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0]) },
  { cp: new Uint8Array([0, 1, 2, 3, 5, 6, 7, 4]), co: new Uint8Array(8), ep: new Uint8Array([0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11]), eo: new Uint8Array(12) },
  { cp: new Uint8Array([0, 2, 6, 3, 4, 1, 5, 7]), co: new Uint8Array([0, 1, 2, 0, 0, 2, 1, 0]), ep: new Uint8Array([0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11]), eo: new Uint8Array(12) },
  { cp: new Uint8Array([0, 1, 3, 7, 4, 5, 2, 6]), co: new Uint8Array([0, 0, 1, 2, 0, 0, 2, 1]), ep: new Uint8Array([0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7]), eo: new Uint8Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1]) },
];

function idCubie(): Cubie {
  return {
    cp: new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]),
    co: new Uint8Array(8),
    ep: new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),
    eo: new Uint8Array(12),
  };
}

function mulCubie(a: Cubie, b: Cubie): Cubie {
  const cp = new Uint8Array(8), co = new Uint8Array(8);
  const ep = new Uint8Array(12), eo = new Uint8Array(12);
  for (let i = 0; i < 8; i++) { const f = b.cp[i]; cp[i] = a.cp[f]; co[i] = (a.co[f] + b.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { const f = b.ep[i]; ep[i] = a.ep[f]; eo[i] = (a.eo[f] + b.eo[i]) & 1; }
  return { cp, co, ep, eo };
}

function invCubie(a: Cubie): Cubie {
  const cp = new Uint8Array(8), co = new Uint8Array(8);
  const ep = new Uint8Array(12), eo = new Uint8Array(12);
  for (let i = 0; i < 8; i++) { cp[a.cp[i]] = i; co[a.cp[i]] = (3 - a.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { ep[a.ep[i]] = i; eo[a.ep[i]] = a.eo[i]; }
  return { cp, co, ep, eo };
}

const MOVES: Cubie[] = [];
for (let f = 0; f < 6; f++) {
  let c = idCubie();
  for (let p = 0; p < 3; p++) { c = mulCubie(c, BASIC[f]); MOVES.push(c); }
}
const MOVE_CP = MOVES.map((m) => m.cp);
const MOVE_EP = MOVES.map((m) => m.ep);

function fromFacelets(s: string): Cubie {
  const c = idCubie();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CF[i][ori]] !== 'U' && s[CF[i][ori]] !== 'D') ori++;
    const c1 = s[CF[i][(ori + 1) % 3]], c2 = s[CF[i][(ori + 2) % 3]];
    c.cp[i] = CC.findIndex((x) => x[0] === s[CF[i][ori]] && x[1] === c1 && x[2] === c2);
    c.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EF[i][0]], b = s[EF[i][1]];
    let j = EC.findIndex((x) => x[0] === a && x[1] === b), o = 0;
    if (j < 0) { j = EC.findIndex((x) => x[0] === b && x[1] === a); o = 1; }
    c.ep[i] = j;
    c.eo[i] = o;
  }
  return c;
}

const FACE_NORM = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
const FACE_RIGHT = [[1, 0, 0], [0, 0, -1], [1, 0, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
const FACE_DOWN = [[0, 0, 1], [0, -1, 0], [0, -1, 0], [0, 0, -1], [0, -1, 0], [0, -1, 0]];
const stickerPos: [number, number, number][] = [];
const posToIdx = new Map<string, number>();
for (let f = 0; f < 6; f++) {
  const [nx, ny, nz] = FACE_NORM[f], [rx, ry, rz] = FACE_RIGHT[f], [dx, dy, dz] = FACE_DOWN[f];
  for (let r = -1; r <= 1; r++) for (let c = -1; c <= 1; c++) {
    const x = nx * 2 + rx * c + dx * r, y = ny * 2 + ry * c + dy * r, z = nz * 2 + rz * c + dz * r;
    const idx = f * 9 + (r + 1) * 3 + (c + 1);
    stickerPos[idx] = [x, y, z];
    posToIdx.set(`${x},${y},${z}`, idx);
  }
}
const ROT_MAP_FACE = [1, 2, 0, 4, 5, 3];
const ROT_INV_FACE = [2, 0, 1, 5, 3, 4];
const ROT_IDX = new Uint8Array(54);
for (let i = 0; i < 54; i++) { const [x, y, z] = stickerPos[i]; ROT_IDX[i] = posToIdx.get(`${y},${z},${x}`)!; }

function rotateFacelets(s: string): string {
  const out = new Array<string>(54);
  for (let i = 0; i < 54; i++) out[ROT_IDX[i]] = FACES[ROT_MAP_FACE[FACES.indexOf(s[i])]];
  return out.join('');
}

const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
const C_NK: number[][] = Array.from({ length: 13 }, () => new Array(13).fill(0));
for (let n = 0; n <= 12; n++) { C_NK[n][0] = 1; for (let k = 1; k <= n; k++) C_NK[n][k] = C_NK[n - 1][k - 1] + C_NK[n - 1][k]; }

function getTwist(co: Uint8Array): number { let r = 0; for (let i = 0; i < 7; i++) r = r * 3 + co[i]; return r; }
function setTwist(co: Uint8Array, v: number): void { let s = 0; for (let i = 6; i >= 0; i--) { const d = v % 3; co[i] = d; s += d; v = (v / 3) | 0; } co[7] = (3 - (s % 3)) % 3; }
function getFlip(eo: Uint8Array): number { let r = 0; for (let i = 0; i < 11; i++) r = (r << 1) | eo[i]; return r; }
function setFlip(eo: Uint8Array, v: number): void { let s = 0; for (let i = 10; i >= 0; i--) { const d = v & 1; eo[i] = d; s ^= d; v >>= 1; } eo[11] = s; }
function getSlice(ep: Uint8Array): number {
  let s = 0, k = 4;
  for (let i = 11; i >= 0 && k > 0; i--) if (ep[i] >= 8) { s += C_NK[i][k]; k--; }
  return 494 - s;
}
function setSlice(ep: Uint8Array, v: number): void {
  let s = 494 - v, k = 4, j = 0, sl = 8;
  for (let i = 11; i >= 0; i--) {
    if (k > 0 && s >= C_NK[i][k]) { s -= C_NK[i][k]; k--; ep[i] = sl++; }
    else ep[i] = j++;
  }
}
function getPerm(arr: Uint8Array, off: number, len: number): number {
  let idx = 0;
  for (let i = 0; i < len - 1; i++) {
    let cnt = 0;
    const v = arr[off + i];
    for (let j = i + 1; j < len; j++) if (arr[off + j] < v) cnt++;
    idx = (idx + cnt) * (len - 1 - i);
  }
  return idx;
}
function setPerm(arr: Uint8Array, off: number, len: number, idx: number, base: number): void {
  const used = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    const f = FACT[len - 1 - i];
    let q = (idx / f) | 0;
    idx %= f;
    let j = 0;
    while (true) { if (!used[j]) { if (q === 0) break; q--; } j++; }
    used[j] = 1;
    arr[off + i] = base + j;
  }
}

const P2_MOVES = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const P2_FACE = new Uint8Array(P2_MOVES.map((m) => (m / 3) | 0));
const IS_P2 = new Uint8Array(18);
for (const m of P2_MOVES) IS_P2[m] = 1;

const twistMove = new Uint16Array(2187 * 18);
const flipMove = new Uint16Array(2048 * 18);
const sliceMove = new Uint16Array(495 * 18);
{
  const c = idCubie();
  for (let i = 0; i < 2187; i++) { setTwist(c.co, i); for (let m = 0; m < 18; m++) twistMove[i * 18 + m] = getTwist(mulCubie(c, MOVES[m]).co); }
  for (let i = 0; i < 2048; i++) { setFlip(c.eo, i); for (let m = 0; m < 18; m++) flipMove[i * 18 + m] = getFlip(mulCubie(c, MOVES[m]).eo); }
  for (let i = 0; i < 495; i++) { setSlice(c.ep, i); for (let m = 0; m < 18; m++) sliceMove[i * 18 + m] = getSlice(mulCubie(c, MOVES[m]).ep); }
}

const cpMove = new Uint16Array(40320 * 10);
const udepMove = new Uint16Array(40320 * 10);
const ep4Move = new Uint8Array(24 * 10);
{
  const c = idCubie();
  const m2 = P2_MOVES.map((m) => MOVES[m]);
  const tmp = new Uint8Array(8);
  for (let i = 0; i < 40320; i++) {
    setPerm(c.cp, 0, 8, i, 0);
    for (let k = 0; k < 10; k++) { const mb = m2[k].cp; for (let j = 0; j < 8; j++) tmp[j] = c.cp[mb[j]]; cpMove[i * 10 + k] = getPerm(tmp, 0, 8); }
  }
  for (let i = 0; i < 40320; i++) {
    setPerm(c.ep, 0, 8, i, 0);
    for (let k = 0; k < 10; k++) { const mb = m2[k].ep; for (let j = 0; j < 8; j++) tmp[j] = c.ep[mb[j]]; udepMove[i * 10 + k] = getPerm(tmp, 0, 8); }
  }
  const tmp4 = new Uint8Array(4);
  for (let i = 0; i < 24; i++) {
    setPerm(c.ep, 8, 4, i, 8);
    for (let k = 0; k < 10; k++) { const mb = m2[k].ep; for (let j = 0; j < 4; j++) tmp4[j] = c.ep[mb[8 + j]] - 8; ep4Move[i * 10 + k] = getPerm(tmp4, 0, 4); }
  }
}

function buildPrun(nA: number, nB: number, moveA: Uint16Array | Uint8Array, moveB: Uint16Array | Uint8Array, nM: number): Uint8Array {
  const N = nA * nB;
  const dist = new Uint8Array(N);
  dist.fill(255);
  dist[0] = 0;
  const q = new Int32Array(N);
  let head = 0, tail = 1;
  q[0] = 0;
  while (head < tail) {
    const cur = q[head++];
    const d = dist[cur] + 1;
    const a = (cur / nB) | 0;
    const b = cur - a * nB;
    const aOff = a * nM, bOff = b * nM;
    for (let m = 0; m < nM; m++) {
      const nxt = moveA[aOff + m] * nB + moveB[bOff + m];
      if (dist[nxt] === 255) { dist[nxt] = d; q[tail++] = nxt; }
    }
  }
  return dist;
}

const prunSliceTwist = buildPrun(495, 2187, sliceMove, twistMove, 18);
const prunSliceFlip = buildPrun(495, 2048, sliceMove, flipMove, 18);
const prunTwistFlip = buildPrun(2187, 2048, twistMove, flipMove, 18);
const prunCpEp4 = buildPrun(40320, 24, cpMove, ep4Move, 10);
const prunUdepEp4 = buildPrun(40320, 24, udepMove, ep4Move, 10);

function unmapMove(m: number, axis: number): number {
  let f = (m / 3) | 0;
  const p = m % 3;
  for (let k = 0; k < axis; k++) f = ROT_INV_FACE[f];
  return f * 3 + p;
}

function invertMoves(seq: number[]): number[] {
  const out = new Array<number>(seq.length);
  for (let i = 0; i < seq.length; i++) {
    const m = seq[seq.length - 1 - i];
    out[i] = ((m / 3) | 0) * 3 + (2 - (m % 3));
  }
  return out;
}

// Reusable scratch buffers for zero-allocation Phase-1 -> Phase-2 handoff
const cpA = new Uint8Array(8), cpB = new Uint8Array(8);
const epA = new Uint8Array(12), epB = new Uint8Array(12);
const ep4Buf = new Uint8Array(4);

function solveCube(facelets: string): string {
  const baseCubie = fromFacelets(facelets);
  let already = true;
  for (let i = 0; i < 8; i++) if (baseCubie.cp[i] !== i || baseCubie.co[i] !== 0) already = false;
  for (let i = 0; i < 12; i++) if (baseCubie.ep[i] !== i || baseCubie.eo[i] !== 0) already = false;
  if (already) return '';

  const f0 = facelets, f1 = rotateFacelets(f0), f2 = rotateFacelets(f1);
  const c0 = baseCubie, c1 = fromFacelets(f1), c2 = fromFacelets(f2);
  const targets = [
    { c: c0, axis: 0, inv: false },
    { c: invCubie(c0), axis: 0, inv: true },
    { c: c1, axis: 1, inv: false },
    { c: invCubie(c1), axis: 1, inv: true },
    { c: c2, axis: 2, inv: false },
    { c: invCubie(c2), axis: 2, inv: true },
  ].map((t) => ({
    ...t,
    tw0: getTwist(t.c.co),
    fl0: getFlip(t.c.eo),
    sl0: getSlice(t.c.ep),
  }));

  let bestMoves: number[] | null = null;
  let bestLen = 23;
  const p1Seq = new Int32Array(20);
  const p2Seq = new Int32Array(20);
  let targetNodes = 0;
  let p2Budget = 0;
  const targetUsed = new Int32Array(6);
  const MAX_PER_TARGET = 180_000;

  function searchP2(cp: number, udep: number, ep4: number, rem: number, lastFace: number, depth: number): boolean {
    if (prunCpEp4[cp * 24 + ep4] > rem) return false;
    if (prunUdepEp4[udep * 24 + ep4] > rem) return false;
    if (rem === 0) return true;
    if (--p2Budget < 0 || ++targetNodes > MAX_PER_TARGET) return false;
    const cpOff = cp * 10, udOff = udep * 10, epOff = ep4 * 10;
    for (let k = 0; k < 10; k++) {
      const f = P2_FACE[k];
      if (f === lastFace || (lastFace >= 3 && f === lastFace - 3)) continue;
      p2Seq[depth] = P2_MOVES[k];
      if (searchP2(cpMove[cpOff + k], udepMove[udOff + k], ep4Move[epOff + k], rem - 1, f, depth + 1)) return true;
      if (p2Budget < 0 || targetNodes > MAX_PER_TARGET) return false;
    }
    return false;
  }

  let curTarget = targets[0];

  function dfs1(tw: number, fl: number, sl: number, rem: number, lastFace: number, d1: number): void {
    if (prunSliceTwist[sl * 2187 + tw] > rem) return;
    if (prunSliceFlip[sl * 2048 + fl] > rem) return;
    if (prunTwistFlip[tw * 2048 + fl] > rem) return;
    if (rem === 0) {
      let ca = cpA, cb = cpB, ea = epA, eb = epB;
      ca.set(curTarget.c.cp);
      ea.set(curTarget.c.ep);
      for (let i = 0; i < d1; i++) {
        const mc = MOVE_CP[p1Seq[i]], me = MOVE_EP[p1Seq[i]];
        for (let j = 0; j < 8; j++) cb[j] = ca[mc[j]];
        for (let j = 0; j < 12; j++) eb[j] = ea[me[j]];
        const tc = ca; ca = cb; cb = tc;
        const te = ea; ea = eb; eb = te;
      }
      const cp = getPerm(ca, 0, 8);
      for (let j = 0; j < 4; j++) ep4Buf[j] = ea[8 + j] - 8;
      const ep4 = getPerm(ep4Buf, 0, 4);
      const d2Cap = bestMoves === null ? 13 : 9;
      const maxD2 = Math.min(bestLen - 1 - d1, d2Cap);
      const h2a = prunCpEp4[cp * 24 + ep4];
      if (h2a > maxD2) return;
      const udep = getPerm(ea, 0, 8);
      const h2b = prunUdepEp4[udep * 24 + ep4];
      const minD2 = h2a > h2b ? h2a : h2b;
      if (minD2 > maxD2) return;
      for (let d2 = minD2; d2 <= maxD2; d2++) {
        p2Budget = bestMoves === null ? 50_000 : (d2 <= 7 ? 3_000 : 500);
        if (searchP2(cp, udep, ep4, d2, d1 > 0 ? lastFace : -1, 0)) {
          const raw = new Array<number>(d1 + d2);
          for (let i = 0; i < d1; i++) raw[i] = p1Seq[i];
          for (let i = 0; i < d2; i++) raw[d1 + i] = p2Seq[i];
          const mapped = raw.map((m) => unmapMove(m, curTarget.axis));
          bestMoves = curTarget.inv ? invertMoves(mapped) : mapped;
          bestLen = bestMoves.length;
          return;
        }
        if (targetNodes > MAX_PER_TARGET) return;
      }
      return;
    }
    if (++targetNodes > MAX_PER_TARGET) return;
    const twOff = tw * 18, flOff = fl * 18, slOff = sl * 18;
    for (let m = 0; m < 18; m++) {
      const f = (m / 3) | 0;
      if (f === lastFace || (lastFace >= 3 && f === lastFace - 3)) continue;
      if (rem === 1 && IS_P2[m]) continue;
      p1Seq[d1] = m;
      dfs1(twistMove[twOff + m], flipMove[flOff + m], sliceMove[slOff + m], rem - 1, f, d1 + 1);
      if (targetNodes > MAX_PER_TARGET || d1 + 1 >= bestLen) return;
    }
  }

  for (let d1 = 0; d1 <= 12 && d1 < bestLen; d1++) {
    let anyLeft = false;
    for (let ti = 0; ti < 6; ti++) {
      if (targetUsed[ti] >= MAX_PER_TARGET) continue;
      anyLeft = true;
      curTarget = targets[ti];
      targetNodes = targetUsed[ti];
      dfs1(curTarget.tw0, curTarget.fl0, curTarget.sl0, d1, -1, 0);
      targetUsed[ti] = targetNodes;
      if (bestLen <= 14) break;
    }
    if (!anyLeft || bestLen <= 14) break;
  }

  return bestMoves ? bestMoves.map((m) => MOVE_NAMES[m]).join(' ') : '';
}

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const sol = solveCube(facelets);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), sol + '\n');
}
