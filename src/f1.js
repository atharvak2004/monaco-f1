import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { canvasTex, fitText } from './kit.js'
import { N, DS, X, Z, TX, TZ, H, K, V, WL, WR, VMAX, GRIP, AERO, at, wrap } from './track.js'
import { content } from './content.js'

// Body panels are lofted: smooth skins stretched over rounded sections along the car. Nose is +z.
function loft(secs, x0 = 0, seg = 28, e = 0.62) {
  const pos = [], ix = [], P = (v) => Math.sign(v) * Math.abs(v) ** e
  const fine = []; for (let i = 0; i < secs.length - 1; i++) for (let k = 0; k < 6; k++) { const t = k / 6, s = t * t * (3 - 2 * t); fine.push(secs[i].map((v, j) => v + (secs[i + 1][j] - v) * (j ? s : t))) } fine.push(secs.at(-1))
  for (const [z, w, h, y, dx = 0] of fine) for (let k = 0; k < seg; k++) { const a = (k / seg) * Math.PI * 2; pos.push(x0 + dx + (P(Math.cos(a)) * w) / 2, y + (P(Math.sin(a)) * h) / 2, z) }
  for (let i = 0; i < fine.length - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + ((k + 1) % seg); ix.push(a, a + seg, b, b, a + seg, b + seg) }
  for (const [r, f] of [[0, 1], [fine.length - 1, 0]]) { const c = pos.length / 3, q = fine[r]; pos.push(x0 + (q[4] ?? 0), q[3], q[0]); for (let k = 0; k < seg; k++) { const a = r * seg + k, b = r * seg + ((k + 1) % seg); f ? ix.push(c, a, b) : ix.push(c, b, a) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals()
  // wind outward
  const n = g.attributes.normal, p = g.attributes.position; let s = 0; for (let k = 0; k < seg; k++) s += n.getY(seg * 3 + k) * (p.getY(seg * 3 + k) - fine[3][3])
  if (s < 0) { ix.reverse(); g.setIndex(ix); g.computeVertexNormals() } return g
}

export class F1 {
  constructor(scene, renderer) {
    const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
    const std = (color, metalness, roughness, o = {}) => { const m = new THREE.MeshPhysicalMaterial({ color, metalness, roughness, envMap: env, envMapIntensity: 0.55, ...o }); this.mats.push(m); return m }
    this.mats = []
    const RED = (this.paint = std(content.car.color, 0, 0.42, { clearcoat: 0.2, clearcoatRoughness: 0.35, specularIntensity: 0.4 })), CARB = std('#15171d', 0.3, 0.5), BLK = std('#111318', 0.1, 0.4, { clearcoat: 0.4 }), DARK = std('#0b0c10', 0, 0.7), YEL = std('#f6c21c', 0, 0.4), STEEL = std('#9aa0ab', 0.9, 0.35), RUB = std('#17171a', 0, 0.88)
    const g = (this.body = new THREE.Group()); this.group = new THREE.Group(); this.group.add(g); scene.add(this.group)
    const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o }
    const bx = (w, h, d, m, x, y, z) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z)
    const rod = (a, b, r = 0.018, m = CARB) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = add(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6), m); o.position.lerpVectors(A, B, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return o }

    // soft contact shadow
    const sh = canvasTex(128, 256, (x) => { x.filter = 'blur(12px)'; x.fillStyle = 'rgba(8,8,16,.85)'; x.fillRect(34, 30, 60, 196); x.filter = 'blur(5px)'; x.fillStyle = 'rgba(4,4,10,1)'; for (const [a, b] of [[16, 47], [92, 47], [15, 180], [91, 180]]) x.fillRect(a, b, 21, 29) }), so = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 6.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: sh, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); so.position.y = 0.03; this.group.add(so)

    // ── livery: stripes are painted on a side view of each panel, then wrapped over it ──
    const Rd = content.car.color, WH = '#f7f4ee', YE = '#f8c81c', BK = '#111318', sk = content.skills
    const livery = (z0, z1, y0, y1, draw) => {
      const map = canvasTex(2048, 512, (c, w, h) => {
        const P = (z, y) => [((z - z0) / (z1 - z0)) * w, (1 - (y - y0) / (y1 - y0)) * h]
        // a closed shape through [z, y] points, with rounded curves
        const shape = (col, pts) => { const v = new THREE.CatmullRomCurve3(pts.map(([z, y]) => new THREE.Vector3(...P(z, y), 0)), false, 'centripetal').getPoints(90); c.fillStyle = col; c.beginPath(); v.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.fill() }
        // a band that follows a curve; every point is [z, y, start, end], measured across the curve
        const band = (col, pts) => {
          const A = pts.map(([z, y]) => new THREE.Vector3(z, y, 0)), cv = new THREE.CatmullRomCurve3(A, false, 'centripetal'), L = [], R = []
          for (let i = 0; i <= 90; i++) { const t = i / 90, p = cv.getPoint(t), n = cv.getTangent(t), f = t * (pts.length - 1), a = Math.min(pts.length - 2, Math.floor(f)), k = f - a, m = (j) => pts[a][j] + (pts[a + 1][j] - pts[a][j]) * k; L.push(P(p.x + n.y * m(2), p.y - n.x * m(2))); R.unshift(P(p.x + n.y * m(3), p.y - n.x * m(3))) }
          c.fillStyle = col; c.beginPath(); [...L, ...R].forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.fill()
        }
        c.fillStyle = Rd; c.fillRect(0, 0, w, h); draw({ shape, band })
      })
      const m = std('#fff', 0, 0.42, { map, clearcoat: 0.2, clearcoatRoughness: 0.35, specularIntensity: 0.4 }); m.uvOf = (z, y) => [(z - z0) / (z1 - z0), (y - y0) / (y1 - y0)]; return m
    }
    // side: for sidepods, measure height around the skin (0 underneath, 0.7 on top) so stripes don't smear over the flat top
    const panel = (secs, m, x0 = 0, side = 0, seg = 28) => { const geo = loft(secs, x0), p = geo.attributes.position, uv = []; for (let i = 0; i < p.count; i++) { const a = ((i % seg) / seg) * Math.PI * 2, out = Math.cos(a) * side > -0.01; uv.push(...m.uvOf(p.getZ(i), !side ? p.getY(i) : out ? (Math.asin(Math.sin(a)) / Math.PI + 0.5) * 0.7 : Math.sin(a) > 0 ? 0.7 : 0)) } geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return add(geo, m) }
    // carbon weave
    const weave = canvasTex(64, 64, (c) => { c.fillStyle = '#1b1d23'; c.fillRect(0, 0, 64, 64); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 4 < 2 ? '#262931' : '#121419'; c.fillRect(x * 8, y * 8, 8, 8) } }, true), CW = std('#c9ccd4', 0, 0.68, { map: weave, specularIntensity: 0.35 })
    const weaveUV = (geo, a, b) => { const u = geo.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * a, u.getY(i) * b); return geo }

    // chassis and nose: carbon belly, and the double stripe that crosses the nose
    const tubPaint = livery(-0.8, 2.85, 0.1, 0.8, ({ shape, band }) => {
      const s = [[0.72, 0.1], [0.86, 0.34], [1.06, 0.52], [1.34, 0.75]]; band(YE, s.map((p) => [...p, -0.02, 0.04])); band(WH, s.map((p) => [...p, 0.065, 0.13]))
      shape(BK, [[-0.9, 0.05], [-0.9, 0.36], [0.3, 0.33], [1.1, 0.33], [1.9, 0.31], [2.35, 0.2], [2.4, 0.05]])
    })
    const tub = panel([[2.8, 0.17, 0.08, 0.24], [2.62, 0.27, 0.14, 0.27], [2.3, 0.31, 0.2, 0.33], [1.8, 0.37, 0.27, 0.41], [1.2, 0.5, 0.38, 0.46], [0.6, 0.66, 0.5, 0.47], [-0.2, 0.78, 0.56, 0.46], [-0.75, 0.74, 0.56, 0.46]], tubPaint)
    // engine cover: the stripe runs back along its lower edge
    const coverPaint = livery(-2.6, -0.3, 0.2, 1.1, ({ band }) => { const s = [[-2.6, 0.4], [-2.0, 0.44], [-1.4, 0.44], [-0.9, 0.4], [-0.3, 0.3]]; band(WH, s.map((p, i) => [...p, 0, 0.022 + i * 0.004])); band(YE, s.map((p, i) => [...p, -0.034 - i * 0.004, -0.014])) })
    const cover = panel([[-0.3, 0.27, 0.28, 0.93], [-0.5, 0.38, 0.6, 0.78], [-0.95, 0.5, 0.78, 0.64], [-1.5, 0.42, 0.66, 0.56], [-2.1, 0.25, 0.42, 0.45], [-2.52, 0.15, 0.22, 0.4]], coverPaint)
    const intake = add(new THREE.CircleGeometry(0.1, 24), DARK, 0, 0.94, -0.292); intake.scale.set(1.1, 1.05, 1)
    const fs = new THREE.Shape(); fs.moveTo(0.75, 0.98); fs.bezierCurveTo(1.2, 1.0, 1.7, 1.0, 2.1, 0.96); fs.quadraticCurveTo(2.2, 0.94, 2.21, 0.86); fs.lineTo(2.26, 0.5); fs.lineTo(0.75, 0.6)
    const fin = add(new THREE.ExtrudeGeometry(fs, { depth: 0.022, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 16 }).translate(0, 0, -0.011).rotateY(Math.PI / 2), RED)
    for (const s of [1, -1]) for (let k = 0; k < 5; k++) { const l = bx(0.012, 0.13, 0.016, BLK, s * (0.232 - k * 0.006), 0.765 - k * 0.012, -1.02 - k * 0.085); l.rotation.set(0.5, 0, s * 0.35) }
    // sidepods: the wide sweeping stripe, over a carbon undercut
    const podPaint = livery(-2.1, 0.5, 0, 0.7, ({ band }) => {
      const s = [[-2.1, 0.42], [-1.6, 0.48], [-1.1, 0.53], [-0.6, 0.535], [-0.2, 0.48], [0.06, 0.35], [0.24, 0.1]], k = [0.2, 0.28, 0.4, 0.55, 0.8, 1, 1.15]
      band(WH, s.map((p, i) => [...p, 0.004 * k[i], 0.062 * k[i]])); band(YE, s.map((p, i) => [...p, -0.066 * k[i], -0.004 * k[i]]))
    })
    const pods = {}
    for (const s of [1, -1]) {
      pods[s] = panel([[0.46, 0.42, 0.2, 0.54, s * 0.02], [0.2, 0.56, 0.33, 0.475, 0], [-0.4, 0.58, 0.39, 0.42, -s * 0.02], [-1.0, 0.47, 0.35, 0.345, -s * 0.11], [-1.6, 0.28, 0.23, 0.265, -s * 0.25], [-2.05, 0.12, 0.1, 0.21, -s * 0.36]], podPaint, s * 0.6, s)
      add(loft([[0.62, 0.1, 0.1, 0.24, 0], [0.3, 0.38, 0.28, 0.27, 0], [-0.5, 0.5, 0.26, 0.25, 0], [-1.3, 0.36, 0.2, 0.21, -s * 0.12], [-1.9, 0.1, 0.1, 0.17, -s * 0.24]], s * 0.5), BLK)
      const m = add(new THREE.CircleGeometry(0.5, 24), DARK, s * 0.62, 0.54, 0.466); m.scale.set(0.36, 0.15, 1); m.castShadow = false
      // mirrors, floor fences, floor edge
      const mr = add(loft([[0.05, 0.2, 0.085, 0], [0, 0.23, 0.1, 0], [-0.05, 0.22, 0.09, 0]], 0, 20), RED, s * 0.6, 0.86, 0.62); mr.rotation.y = -s * 0.15; rod([s * 0.34, 0.66, 0.6], [s * 0.55, 0.83, 0.62], 0.012)
      for (const k of [0, 1, 2]) { const f = bx(0.012, 0.13 + k * 0.03, 0.36, CARB, s * (0.78 - k * 0.12), 0.18 + k * 0.015, 0.84 + k * 0.04); f.rotation.y = s * 0.12 } bx(0.04, 0.07, 1.4, CARB, s * 0.88, 0.13, -0.38)
    }
    const fl = new THREE.Shape(); fl.moveTo(-0.35, 1.05); fl.lineTo(-0.82, 0.75); fl.lineTo(-0.9, -1.1); fl.lineTo(-0.5, -1.5); fl.lineTo(-0.5, -2.35); fl.lineTo(0.5, -2.35); fl.lineTo(0.5, -1.5); fl.lineTo(0.9, -1.1); fl.lineTo(0.82, 0.75); fl.lineTo(0.35, 1.05)
    add(weaveUV(new THREE.ExtrudeGeometry(fl, { depth: 0.045, bevelEnabled: false }).rotateX(Math.PI / 2), 9, 9), CW, 0, 0.13, 0)
    // cockpit, halo, driver
    const ck = add(new THREE.SphereGeometry(0.29, 24, 12), DARK, 0, 0.7, 0.12); ck.scale.set(0.92, 0.22, 1.5)
    const helmet = add(new THREE.SphereGeometry(0.155, 24, 18), YEL, 0, 0.84, 0.02); helmet.scale.set(0.95, 1.02, 1.12)
    const visor = add(new THREE.SphereGeometry(0.158, 24, 8, Math.PI * 0.16, Math.PI * 0.68, Math.PI * 0.36, Math.PI * 0.2), std('#141a2c', 0.8, 0.12), 0, 0.84, 0.024); visor.scale.set(0.96, 1.02, 1.13)
    bx(0.32, 0.1, 0.2, RED, 0, 0.7, -0.24)
    const hc = new THREE.CatmullRomCurve3([[0.35, 0.72, -0.46], [0.37, 0.94, -0.12], [0.3, 1.01, 0.3], [0, 1.02, 0.56], [-0.3, 1.01, 0.3], [-0.37, 0.94, -0.12], [-0.35, 0.72, -0.46]].map((a) => new THREE.Vector3(...a)))
    add(new THREE.TubeGeometry(hc, 48, 0.036, 10), RED); rod([0, 1.0, 0.56], [0, 0.64, 0.88], 0.026, RED)
    // front wing: carbon planes, a red one between them
    const wing = (w, c, y, z, tilt, m, bend = 0.05) => { const f = new THREE.BoxGeometry(w, 0.022, c, 16, 1, 2), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const u = Math.abs(p.getX(i)) / (w / 2); p.setY(i, p.getY(i) + bend * u * u); p.setZ(i, p.getZ(i) - 0.16 * u * u * (bend > 0 ? 1 : 0)) } f.computeVertexNormals(); weaveUV(f, w * 9, c * 9); const o = add(f, m, 0, y, z); o.rotation.x = tilt; return o }
    const fw = wing(1.86, 0.27, 0.12, 2.74, 0.08, CW), fr = wing(1.84, 0.2, 0.175, 2.54, 0.26, RED); wing(1.82, 0.15, 0.245, 2.38, 0.42, CW); wing(1.8, 0.12, 0.315, 2.27, 0.58, CW)
    // end plates are drawn as [distance behind the nose, height] outlines
    const plate = (pts, x, m, d = 0.02) => { const sh = new THREE.Shape(); pts.forEach((p, i) => (i === 0 ? sh.moveTo(...p) : p.length === 2 ? sh.lineTo(...p) : sh.quadraticCurveTo(...p))); return add(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -d / 2).rotateY(Math.PI / 2), m, x) }
    const ends = {}
    for (const s of [1, -1]) {
      ends[s] = plate([[-2.62, 0.13], [-2.6, 0.2, -2.46, 0.29], [-2.32, 0.38, -2.14, 0.42], [-2.03, 0.42, -2.02, 0.32], [-2.02, 0.13]], s * 0.935, RED); plate([[-2.66, 0.09], [-2.62, 0.15], [-2.0, 0.15], [-1.98, 0.09]], s * 0.94, CARB, 0.035)
      const dive = bx(0.07, 0.012, 0.4, CARB, s * 0.965, 0.2, 2.3); dive.rotation.x = 0.14; rod([s * 0.09, 0.26, 2.6], [s * 0.09, 0.14, 2.7], 0.02)
    }
    // rear wing: black flap that carries the name, red main plane, red and black end plates
    wing(1.0, 0.36, 0.9, -2.48, 0.16, RED, 0); this.drs = wing(1.0, 0.22, 1.02, -2.71, 0.62, BLK, 0); wing(0.9, 0.18, 0.46, -2.5, 0.3, CW, 0)
    for (const s of [1, -1]) {
      plate([[2.27, 0.84], [2.26, 0.98, 2.42, 1.02], [2.62, 1.1], [2.8, 1.12, 2.83, 1.0], [2.8, 0.72], [2.4, 0.66]], s * 0.51, RED); plate([[2.4, 0.66], [2.8, 0.72], [2.76, 0.42], [2.52, 0.36]], s * 0.51, CARB)
    }
    rod([0, 0.46, -2.3], [0, 0.88, -2.42], 0.026)
    this.rain = std('#5a0a08', 0, 0.5, { emissive: '#ff1a10', emissiveIntensity: 0.3 }); bx(0.09, 0.16, 0.03, this.rain, 0, 0.32, -2.58)
    // camera, exhaust
    bx(0.28, 0.035, 0.1, BLK, 0, 1.135, -0.44); bx(0.05, 0.08, 0.08, BLK, 0, 1.1, -0.44); const ex = add(new THREE.CylinderGeometry(0.07, 0.065, 0.34, 20, 1, true), STEEL, 0, 0.47, -2.52); ex.rotation.x = Math.PI / 2; STEEL.side = THREE.DoubleSide

    // ── lettering: each sticker is pressed onto the panel under it ──
    const ray = new THREE.Raycaster()
    const art = (w, h, draw) => std('#fff', 0, 0.42, { map: canvasTex(Math.round((w / h) * 200), 200, draw), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    const press = (on, at, dir, up, w, h, m) => {
      const A = new THREE.Vector3(...at), D = new THREE.Vector3(...dir).normalize(), U = new THREE.Vector3(...up).normalize(), Rt = new THREE.Vector3().crossVectors(D, U), geo = new THREE.PlaneGeometry(w, h, 14, 8), p = geo.attributes.position; let far = 1; on.updateMatrixWorld(true)
      for (let i = 0; i < p.count; i++) { const o = A.clone().addScaledVector(Rt, p.getX(i)).addScaledVector(U, p.getY(i)).addScaledVector(D, -1); ray.set(o, D); const hit = ray.intersectObject(on, false)[0]; if (hit) far = hit.distance; o.addScaledVector(D, far - 0.005); p.setXYZ(i, o.x, o.y, o.z) }
      geo.computeVertexNormals(); const o = add(geo, m); o.castShadow = false; return o
    }
    const word = (t, col = WH, font) => (x, w, h) => { x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; fitText(x, t, w - 12, h * 0.8, font); x.fillText(t, w / 2, h / 2 + h * 0.04) }
    const num = (x, w, h) => { x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.transform(1, 0, -0.12, 1, h * 0.06, 0); fitText(x, content.car.number, w - 50, h * 0.86); x.strokeStyle = YE; x.lineWidth = 20; x.strokeText(content.car.number, w / 2, h / 2 + 6); x.fillStyle = '#fff'; x.fillText(content.car.number, w / 2, h / 2 + 6) }
    const initials = content.name.split(' ').map((t) => t[0]).join('').slice(0, 2)
    const badge = (x, w, h) => { const r = h / 2; for (const [k, c] of [[0.98, WH], [0.88, Rd], [0.8, YE]]) { x.fillStyle = c; x.beginPath(); x.arc(w / 2, r, r * k, 0, 7); x.fill() } x.fillStyle = Rd; x.textAlign = 'center'; x.textBaseline = 'middle'; fitText(x, initials, w * 0.62, h * 0.5); x.fillText(initials, w / 2, r + 6) }
    const DOWN = [0, -1, 0], BACK = [0, 0, -1], UP = [0, 1, 0]
    press(tub, [0, 0.5, 1.7], DOWN, BACK, 0.23, 0.17, art(0.23, 0.17, num)); press(tub, [0, 0.4, 2.05], DOWN, BACK, 0.2, 0.2, art(1, 1, badge))
    press(tub, [0, 0.4, 2.3], DOWN, BACK, 0.23, 0.07, art(0.23, 0.07, word(sk[0] ?? ''))); press(tub, [0, 0.4, 2.45], DOWN, BACK, 0.2, 0.06, art(0.2, 0.06, word(sk[1] ?? '')))
    const pressed = (on, x, y, z, w, h, draw) => { const m = art(w, h, draw); for (const s of [1, -1]) press(on[s] ?? on, [s * x, y, z], [-s, 0, 0], UP, w, h, m) }
    pressed(pods, 0.9, 0.4, -0.14, 0.23, 0.23, badge); pressed(pods, 0.9, 0.43, -0.52, 0.42, 0.105, word(sk[0] ?? '')); pressed(pods, 0.9, 0.32, -0.52, 0.36, 0.085, word(sk[3] ?? '')); pressed(pods, 0.8, 0.36, -0.98, 0.3, 0.08, word(sk[2] ?? ''))
    pressed(cover, 0.3, 0.575, -1.24, 0.42, 0.09, word(sk[4] ?? '')); pressed(cover, 0.3, 0.86, -0.62, 0.2, 0.06, word(sk[5] ?? '')); pressed(tub, 0.4, 0.5, 0.72, 0.36, 0.055, word(content.name)); pressed(tub, 0.3, 0.45, 1.75, 0.3, 0.06, word(sk[6] ?? ''))
    pressed(fin, 0.05, 0.85, -1.98, 0.3, 0.2, num); pressed(ends, 1, 0.31, 2.18, 0.24, 0.085, word(sk[1] ?? ''))
    for (const s of [1, -1]) { press(fw, [s * 0.45, 0.2, 2.74], DOWN, BACK, 0.46, 0.085, art(0.46, 0.085, word(content.name))); press(fr, [s * 0.52, 0.3, 2.55], DOWN, BACK, 0.42, 0.1, art(0.42, 0.1, word(sk[3] ?? ''))) }
    // the name on both faces of the moving rear flap
    const last = art(0.84, 0.17, word(content.name.split(' ').at(-1))); last.emissive.set('#fff'); last.emissiveMap = last.map; last.emissiveIntensity = 0.45
    for (const geo of [new THREE.PlaneGeometry(0.84, 0.17).rotateX(-Math.PI / 2).translate(0, 0.0125, 0), new THREE.PlaneGeometry(0.84, 0.17).rotateX(Math.PI / 2).rotateY(Math.PI).translate(0, -0.0125, 0)]) this.drs.add(new THREE.Mesh(geo, last))
    for (const s of [1, -1]) for (const [y1, y2] of [[0.5, 0.42], [0.3, 0.28]]) { rod([s * 0.17, y1 - 0.02, 1.95], [s * 0.72, y2, 1.72]); rod([s * 0.2, y1, 1.35], [s * 0.72, y2, 1.68]); rod([s * 0.2, y1 - 0.02, -1.25], [s * 0.66, y2, -1.72]); rod([s * 0.12, y1 - 0.02, -2.1], [s * 0.66, y2, -1.8]) }

    // wheels: red covers with yellow and white rings, yellow tyre markings
    const COVER = std('#fff', 0, 0.45, { clearcoat: 0.3, map: canvasTex(512, 512, (c) => {
      const dot = (r, col, x = 256, y = 256) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() }
      dot(256, '#0c0d11'); dot(246, Rd); dot(142, YE); dot(126, Rd); dot(114, WH); dot(100, Rd); dot(76, '#0d0e12'); dot(40, '#3a3f4a'); dot(24, YE); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; dot(10, '#14151a', 256 + Math.cos(a) * 208, 256 + Math.sin(a) * 208) }
    }) })
    const MARK = std('#fff', 0, 0.6, { transparent: true, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTex(1024, 1024, (c) => {
      c.translate(512, 512); c.strokeStyle = c.fillStyle = YE; c.lineWidth = 34; for (const a of [0, Math.PI]) { c.beginPath(); c.arc(0, 0, 432, a - 0.85, a + 0.85); c.stroke() }
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '74px "Bowlby One"'
      for (const [t, a0] of [[content.name.split(' ')[0], 0], [content.name.split(' ').at(-1), Math.PI]]) { const L = [...t.toUpperCase()], wd = L.map((l) => c.measureText(l).width + 6), tot = wd.reduce((a, b) => a + b, 0); let q = -tot / 2; L.forEach((l, i) => { c.save(); c.rotate(a0 + (q + wd[i] / 2) / 420); c.fillText(l, 0, -420); c.restore(); q += wd[i] }) }
    }) })
    const wheel = (r, w) => {
      const t = [], n = 10; t.push([r * 0.6, -w / 2]); for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; t.push([r - 0.05 + 0.05 * Math.sin(a) ** 0.5, -Math.cos(a) * (w / 2)]) } t.push([r * 0.6, w / 2])
      const tyre = new THREE.LatheGeometry(t.map(([a, b]) => new THREE.Vector2(a, b)), 48).rotateZ(Math.PI / 2), G = new THREE.Group(), M = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; G.add(o); return o }
      M(tyre, RUB); M(new THREE.CylinderGeometry(r * 0.61, r * 0.61, w * 0.94, 32).rotateZ(Math.PI / 2), CARB)
      for (const s of [1, -1]) { const side = (g) => g.rotateY((s * Math.PI) / 2); M(side(new THREE.CircleGeometry(r * 0.61, 40)).translate(s * (w / 2 - 0.008), 0, 0), COVER); M(side(new THREE.RingGeometry(r * 0.6, r * 0.97, 48)).translate(s * (w / 2 + 0.002), 0, 0), MARK); M(new THREE.CylinderGeometry(0.018, 0.028, 0.05, 12).rotateZ((-s * Math.PI) / 2).translate(s * w * 0.5, 0, 0), STEEL) }
      return G
    }
    const FLAP = std('#15171d', 0.3, 0.45, { side: THREE.DoubleSide })
    this.wheels = [[0.82, 1.7, 0.35, 0.32], [-0.82, 1.7, 0.35, 0.32], [0.8, -1.76, 0.36, 0.41], [-0.8, -1.76, 0.36, 0.41]].map(([x, z, r, w], i) => { const s = new THREE.Group(), sp = wheel(r, w); s.position.set(x, r, z); s.add(sp); if (i < 2) { const o = Math.sign(x), v = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.03, r + 0.03, 0.07, 24, 1, true, 1.15, 1.5).rotateZ(Math.PI / 2).translate(-o * (w / 2 - 0.01), 0, 0), FLAP); v.castShadow = true; s.add(v) } this.group.add(s); return { s, sp, r, front: i < 2 } })
    this.reset(-5)
  }

  // ── physics ───────────────────────────────────────────────
  reset(i, d = 0) {
    const p = at(i, d); this.i = wrap(Math.round(i)); this.x = p.x; this.z = p.z; this.yaw = p.yaw; this.v = 0; this.slip = 0; this.steer = 0; this.d = d; this.s = i
    this.gear = 1; this.rpm = 0; this.ers = 1; this.hit = 0; this.roll = this.pitch = 0; this.y = p.y; this.gp = p.pitch; this.braking = 0; this.throttle = 0; this.shift = 0; this.locate(); this.sync(0)
  }
  locate() {
    let b = this.i, m = 1e9
    for (let k = -14; k <= 14; k++) { const j = wrap(this.i + k), d = (X[j] - this.x) ** 2 + (Z[j] - this.z) ** 2; if (d < m) { m = d; b = j } }
    const dx = this.x - X[b], dz = this.z - Z[b]; this.i = b; this.d = -dx * TZ[b] + dz * TX[b]; this.s = b + (dx * TX[b] + dz * TZ[b]) / DS
  }
  step(inp, dt) {
    const v = this.v, a = Math.abs(v), ty = Math.atan2(TX[this.i], TZ[this.i]); let err = ty - this.yaw; err = Math.atan2(Math.sin(err), Math.cos(err))
    let thr = inp.throttle, brk = inp.brake, st = inp.steer
    const look = wrap(this.i + 3 + Math.round((a * 0.12) / DS)), forward = v > 2 && Math.abs(err) < 1.2
    // Driving help: brakes for corners that are coming up too fast, and leans the car along the road.
    if (inp.help && forward) { const over = a - V[look] * 1.03; if (over > 0) { thr = 0; brk = Math.max(brk, Math.min(1, 0.25 + over * 0.16)) } }
    this.throttle += (thr - this.throttle) * Math.min(1, dt * 14); this.braking += (brk - this.braking) * Math.min(1, dt * 16)
    const boost = inp.boost && thr > 0.5 && this.ers > 0.02; this.boost = boost
    this.ers = Math.min(1, Math.max(0, this.ers + dt * (boost ? -0.2 : brk > 0.2 && v > 8 ? 0.22 : 0.035)))
    this.steer += (st - this.steer) * Math.min(1, dt * (st ? 6.5 : 10))
    const kmax = Math.min(1 / 6.2, GRIP * 1.2 / Math.max(1, a * a) + AERO * 1.15)
    let k = this.steer * kmax
    if (inp.help && forward) { const ahead = wrap(this.i + 2 + Math.round((a * 0.1) / DS)), w = st ? 0.75 : 1; k = k * 0.75 + w * (K[ahead] + err * 0.075 + this.d * (st ? 0 : 0.0016)) ; k = Math.max(-kmax * 1.15, Math.min(kmax * 1.15, k)) }
    this.yaw += v * k * dt; this.k = k
    // forces along the car
    const vm = boost ? VMAX + 8 : VMAX; let f = thr > 0 ? thr * (boost ? 21 : 15.5) * Math.max(0, 1 - (a / vm) ** 2.1) : 0
    if (thr < 0) f = v > 0.5 ? -30 : v > -11 ? -8 : 0
    f -= Math.sin(this.gp) * 9.8 * 0.6
    if (brk > 0) f -= Math.sign(v) * Math.min(a / dt, brk * (30 + a * 0.16))
    if (!thr && !brk) f -= v * 0.12 + Math.sign(v) * Math.min(a / dt, 1.2)
    this.v += f * dt; if (!inp.throttle && a < 0.4) this.v = 0
    // the tail steps out under hard steering, then grips again
    const lat = v * v * k; this.slip += (-lat * 0.0016 * (1 + 0.7 * Math.max(0, thr)) - this.slip) * Math.min(1, dt * 7); this.lat = lat
    const dir = this.yaw + this.slip; this.x += Math.sin(dir) * this.v * dt; this.z += Math.cos(dir) * this.v * dt; this.locate()
    // barriers
    const lim = (this.d > 0 ? WR : WL)[this.i] - 1.12, out = Math.abs(this.d) - lim; this.scrape = false
    if (out > 0) {
      const s = Math.sign(this.d), i = this.i; this.x += TZ[i] * s * out; this.z -= TX[i] * s * out; this.d -= s * out
      const vn = this.v * Math.sin(err) * s   // speed into the wall
      if (vn > 0.2) { this.hit = Math.max(this.hit, vn); this.v *= Math.max(0.35, 1 - vn * 0.035); this.yaw += err * Math.min(0.7, 0.25 + vn * 0.02) }
      this.v *= 1 - 0.5 * dt; this.scrape = a > 6
    }
    this.kerb = Math.abs(this.d) > lim - 1.3 && Math.abs(K[this.i]) > 0.011
    // gearbox
    const top = [0, 17, 27, 38, 50, 62, 74, 85, 98]; let gr = this.gear; if (a > top[gr] * 0.97 && gr < 8) gr++; else if (gr > 1 && a < top[gr - 1] * 0.78) gr--
    if (gr !== this.gear) { this.gear = gr; this.shift = 0.09 } this.shift = Math.max(0, this.shift - dt)
    this.rpm = Math.min(1, a / top[gr]) * (this.shift ? 0.8 : 1)
    this.fx = f
  }
  sync(dt) {
    const i = wrap(Math.floor(this.s)), t = this.s - Math.floor(this.s), y = H[i] + (H[wrap(i + 1)] - H[i]) * t + 0.03, c = Math.cos(this.yaw - Math.atan2(TX[i], TZ[i])), gp = Math.atan2(H[wrap(i + 2)] - H[wrap(i - 2)], 4 * DS) * c, q = 1 - Math.exp(-dt * 12)
    this.gp += (gp - this.gp) * (dt ? q : 1); this.y = y
    const buzz = this.kerb && this.v > 5 ? Math.sin(this.s * 9) * 0.02 : 0
    this.roll += (Math.max(-0.035, Math.min(0.035, (this.lat ?? 0) * 0.0009)) - this.roll) * q; this.pitch += (Math.max(-0.02, Math.min(0.022, -(this.fx ?? 0) * 0.0007)) - this.pitch) * q
    this.group.position.set(this.x, y + Math.max(0, buzz), this.z); this.group.rotation.set(-this.gp, this.yaw, 0, 'YXZ'); this.body.rotation.set(this.pitch, 0, this.roll + buzz * 0.5)
    for (const w of this.wheels) { w.sp.rotation.x += (this.v * dt) / w.r; if (w.front) w.s.rotation.y = Math.max(-0.42, Math.min(0.42, Math.atan((this.k ?? 0) * 3.5) * 1.3)) }
    this.rain.emissiveIntensity = this.braking > 0.2 ? 2.4 : 0.35; this.drs.rotation.x += ((this.boost ? 0.12 : 0.62) - this.drs.rotation.x) * q
  }
}
