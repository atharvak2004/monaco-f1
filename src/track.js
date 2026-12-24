// The circuit as pure data: where the road goes, how high it is, how wide, how fast.
// Centreline: bacinger/f1-circuits (MIT), real coordinates of the Circuit de Monaco.
const LL = `427191,739404 427171,739494 427199,739575 427271,739686 427339,739764 427551,739958 428628,741015 428703,741091 428814,741114 428949,741086 429043,741030 429111,740942 429125,740843 429128,740761 429139,740694 429195,740614 429260,740553 429381,740430 429463,740321 429495,740255 429536,740216 429601,740203 429676,740219 429732,740261 429749,740321 429712,740372 429617,740422 429336,740680 429296,740742 429295,740802 429317,740848 429347,740891 429479,740940 429683,740978 429794,741008 429908,741041 430066,741081 430238,741090 430329,741057 430363,740955 430331,740359 430204,739746 430072,739356 429925,739078 429673,738760 429383,738491 428963,738160 428362,737894 428004,737767 427314,737534 426850,737418 426165,737301 425724,737251 425490,737219 425450,737170 425447,737127 425433,737077 425403,737028 425304,737003 425164,736986 425009,737050 424924,737054 423690,736937 423077,736873 422513,736809 422357,736792 422253,736779 422178,736723 422060,736555 421960,736392 421880,736229 421845,736113 421808,735911 421805,735565 421810,735479 421845,735420 421915,735363 422070,735281 422174,735212 422219,735138 422237,735031 422413,734295 422458,734166 422472,734125 422468,734070 422423,734026 422324,733976 422225,733941 422202,733891 422221,733786 422334,733547 422437,733367 422542,733225 422722,733039 422948,732874 423114,732805 423300,732742 423393,732712 423440,732674 423494,732557 423468,732495 423384,732459 423011,732388 422803,732364 422666,732362 422544,732375 422467,732417 422420,732452 422418,732534 422400,732600 422364,732681 422154,732868 422000,733047 421880,733181 421753,733435 421472,734142 421395,734370 421341,734614 421271,734970 421216,735433 421216,735735 421234,735966 421269,736206 421331,736373 421401,736523 421435,736615 421452,736696 421444,736819 421441,736895 421475,736940 421562,736970 421774,737007 421963,737013 422222,737036 422583,737069 422903,737110 423717,737283 424172,737373 424589,737422 424875,737439 425098,737497 425743,737718 426026,737802 426439,737869 426784,737904 427113,737944 427298,737991 427523,738093 427718,738240 427828,738364 427877,738494 427869,738630 427837,738758 427767,738899 427674,739033 427528,739115 427388,739210 427320,739253 427257,739299`
const toXZ = (lo, la) => [(lo - 425800) * 0.0804, -(la - 736700) * 0.1112]
const raw = LL.split(' ').map((p) => toXZ(...p.split(',').map(Number)))

const STEP = 2
const near = (P, x, z) => { let b = 0, m = 1e9; P.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < m) { m = d; b = i } }); return b }
function resample(P, n) {
  const L = [0]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; L.push(L[i] + Math.hypot(b[0] - a[0], b[1] - a[1])) }
  const T = L[P.length], out = []; let j = 0
  for (let k = 0; k < n; k++) { const s = (k / n) * T; while (L[j + 1] < s) j++; const t = (s - L[j]) / (L[j + 1] - L[j] || 1), a = P[j], b = P[(j + 1) % P.length]; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) }
  return [out, T]
}
const smooth = (A, times) => { const n = A.length; for (let k = 0; k < times; k++) A = A.map((v, i) => (A[(i + n - 1) % n] + 2 * v + A[(i + 1) % n]) / 4); return A }

let [P, len] = resample(raw, 1668)
{ const x = smooth(P.map((p) => p[0]), 7), z = smooth(P.map((p) => p[1]), 7); P = x.map((v, i) => [v, z[i]]) }
;[P, len] = resample(P, Math.round(len / STEP))
{ const k = near(P, ...toXZ(421235, 735200)); P = [...P.slice(k), ...P.slice(0, k)] }   // index 0 is the start line

export const N = P.length, LENGTH = len, DS = len / N
export const wrap = (i) => ((i % N) + N) % N
export const X = P.map((p) => p[0]), Z = P.map((p) => p[1])
export const TX = [], TZ = []
for (let i = 0; i < N; i++) { const a = P[wrap(i - 1)], b = P[wrap(i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); TX.push((b[0] - a[0]) / l); TZ.push((b[1] - a[1]) / l) }
// curvature, positive to the left
export const K = smooth(TX.map((_, i) => { const a = wrap(i - 1), b = wrap(i + 1); return (TZ[a] * TX[b] - TX[a] * TZ[b]) / (2 * DS) }), 3)
export const idx = (lo, la) => near(P, ...toXZ(lo, la))

// approximate elevations in metres
const keys = [[421235, 735200, 6], [421444, 736819, 8], [421963, 737013, 11], [424172, 737373, 25], [426784, 737904, 40], [427877, 738494, 43], [427191, 739404, 42], [428628, 741015, 32], [429125, 740843, 28], [429381, 740430, 23], [429749, 740321, 20], [429336, 740680, 17], [429683, 740978, 14], [430363, 740955, 9], [430072, 739356, 8.5], [428362, 737894, 10], [425724, 737251, 3.6], [422357, 736792, 3.2], [421805, 735565, 3.2], [422413, 734295, 3.2], [423494, 732557, 3.4], [422418, 732534, 4], [421753, 733435, 5.4]].map(([a, b, h]) => [idx(a, b), h]).sort((a, b) => a[0] - b[0])
export const H = smooth(P.map((_, i) => {
  let k = keys.findLastIndex((q) => q[0] <= i); if (k < 0) k = keys.length - 1
  const [a, ha] = keys[k], [b, hb] = keys[(k + 1) % keys.length], span = wrap(b - a) || N; let t = wrap(i - a) / span; t = t * t * (3 - 2 * t); return ha + (hb - ha) * t
}), 60)

// barrier distance each side, pulled in where the inside of a corner is tight
export const EDGE = 7
const gap = X.map(() => 99)
for (let i = 0; i < N; i++) for (let j = i + 30; j < N; j++) if (N - j + i > 30) { const d = Math.hypot(X[i] - X[j], Z[i] - Z[j]); if (d < 16) { gap[i] = Math.min(gap[i], d); gap[j] = Math.min(gap[j], d) } }
const side = (sg) => { let w = K.map((k) => (k * sg > 0 ? Math.max(4.6, Math.min(EDGE, 1 / Math.abs(k) - 2.2)) : EDGE)); w = w.map((v, i) => Math.min(v, gap[i] / 2 - 0.5)); w = w.map((_, i) => { let m = 9; for (let j = -5; j <= 5; j++) m = Math.min(m, w[wrap(i + j)]); return m }); return smooth(w, 8) }
export const WL = side(1), WR = side(-1)

// how fast each point can be taken, looking ahead to the braking zones
export const GRIP = 24, AERO = 0.0048, VMAX = 88
export const V = K.map((k) => { const c = Math.abs(k) - AERO; return c > 0 ? Math.min(VMAX, Math.sqrt(GRIP / c)) : VMAX })
for (let i = 2 * N; i > 0; i--) { const a = wrap(i - 1), b = wrap(i); V[a] = Math.min(V[a], Math.sqrt(V[b] ** 2 + 2 * 27 * DS)) }

export const between = (i, a, b) => (a <= b ? i >= a && i <= b : i >= a || i <= b)
export const marks = {
  devote: idx(421444, 736860), rivage: idx(424172, 737373), massenet: idx(427828, 738364), casino: idx(427191, 739404), mirabeau: idx(428814, 741114), descent: idx(427900, 740300), hairpin: idx(429640, 740210), portier: idx(430329, 741057),
  tunnelIn: idx(430331, 740359), tunnelOut: idx(428362, 737894), exit: idx(426850, 737418), chicane: idx(425447, 737127), harbour: idx(423690, 736937), tabac: idx(422253, 736779), pool: idx(421805, 735700), pool2: idx(422330, 734650), rascasse: idx(422544, 732375), noghes: idx(422000, 733047),
}
export const inTunnel = (i) => between(i, marks.tunnelIn, marks.tunnelOut)

// position at sample i (fractional ok), d metres to the right of centre
export function at(i, d = 0) {
  const a = wrap(Math.floor(i)), b = wrap(a + 1), t = i - Math.floor(i), L = (A) => A[a] + (A[b] - A[a]) * t
  const tx = L(TX), tz = L(TZ)
  return { x: L(X) - tz * d, y: L(H), z: L(Z) + tx * d, yaw: Math.atan2(tx, tz), pitch: Math.atan2(H[b] - H[a], DS) }
}
export function nearest(x, z, step = 2) { let b = 0, m = 1e9; for (let i = 0; i < N; i += step) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < m) { m = d; b = i } } return [b, Math.sqrt(m)] }
export function inside(x, z) { let c = false; for (let i = 0, j = N - 3; i < N; j = i, i += 3) if (Z[i] > z !== Z[j] > z && x < ((X[j] - X[i]) * (z - Z[i])) / (Z[j] - Z[i]) + X[i]) c = !c; return c }

const seaW = (i) => (between(i, marks.portier + 6, marks.rascasse - 30) ? 1 : 0)
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
// ground height away from the road, blended from the road heights around it
export function ground(x, z) {
  let W = 0, h = 0, s = 0, m = 1e9, low = 1e9
  for (let i = 0; i < N; i += 3) { const d2 = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d2 < m) m = d2; if (d2 < 150) low = Math.min(low, H[i]); const w = 1 / (d2 * d2 + 1); W += w; h += w * H[i]; s += w * seaW(i) }
  const d = Math.sqrt(m); h /= W; s /= W
  const ins = inside(x, z); if (ins) s = 0
  if (!ins) h += Math.max(0, d - 26) * 0.3 * (1 - ss(150, 420, d) * 0.55)
  if (low < 1e8) h = low - 0.6
  const sea = ss(0.4, 0.6, s) * ss(9, 24, d)
  return { h: h * (1 - sea) - 9 * sea, d, sea: ins ? 0 : s, ins }
}
