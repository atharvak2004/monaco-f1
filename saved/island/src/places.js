import * as THREE from 'three'
import * as CANNON from 'cannon-es'
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js'
import { Font } from 'three/examples/jsm/loaders/FontLoader.js'
import { TTFLoader } from 'three/examples/jsm/loaders/TTFLoader.js'
import fontUrl from '@fontsource/bowlby-one/files/bowlby-one-latin-400-normal.woff?url'
import { flat, lambert, box, cyl, addStatic, addDynamic, resetDynamic, boxShape, canvasTex, fitText, rng, RING, ballMat } from './kit.js'
import { content } from './content.js'

const INK = '#24304a', CREAM = '#fff4dc', CORAL = '#e4572e', YEL = '#f2b632', TEAL = '#1b7f79', WOOD = '#a9653f', WOOD2 = '#7a4b3a'
export const glow = [], halos = [], points = []
export const avoid = [[0, 0, 11], [27, -6, 14], [12, -25, 7], [-24, -7, 8], [-24, 4, 7], [-19, 25, 6], [12, -9.8, 5], [-19, 18, 8], [0, 46, 9], [9, 48, 6], [0, -26, 6]]
export const bowling = { pins: [], ball: null }

const haloTex = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,190,90,.75)'); r.addColorStop(0.4, 'rgba(255,150,60,.25)'); r.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128) })
const lampGlass = lambert('#ffe3a0', { emissive: '#ffb648', emissiveIntensity: 0 }); glow.push(lampGlass)
const haloMat = new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }); halos.push(haloMat)

function lamp(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g)
  box(g, 0.44, 0.35, 0.44, INK, 0, 0.17, 0); box(g, 0.15, 2.1, 0.15, INK, 0, 1.3, 0)
  box(g, 0.4, 0.5, 0.4, lampGlass, 0, 2.55, 0); cyl(g, 0.05, 0.42, 0.28, INK, 0, 2.94, 0, 4).rotation.y = Math.PI / 4
  const h = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), haloMat); h.position.y = 0.06; g.add(h)
  const s = new THREE.Sprite(haloSprite); s.scale.setScalar(2.6); s.position.y = 2.55; g.add(s)
  addStatic(boxShape(0.4, 3, 0.4), x, 1.5, z)
}
const haloSprite = new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }); halos.push(haloSprite)

function pad(scene, x, z, label, action, r = 2.6) {
  const m = new THREE.MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0.9 })
  const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.22, r, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), m)
  ring.position.set(x, 0.05, z); scene.add(ring); points.push({ x, z, r, label, action, ring })
}

async function letters(scene) {
  const data = await new Promise((ok, no) => new TTFLoader().load(fontUrl, ok, undefined, no))
  const font = new Font(data), mat = lambert(CREAM), side = lambert(CORAL), list = []
  const text = content.name.toUpperCase(), size = Math.min(1.9, 17 / text.length)
  let x = 0
  for (const ch of text) {
    if (ch === ' ') { x += size * 0.6; continue }
    const geo = new TextGeometry(ch, { font, size, depth: 0.55, curveSegments: 5, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 2 })
    geo.computeBoundingBox(); const b = geo.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z
    geo.center(); const m = new THREE.Mesh(geo, [mat, side]); m.castShadow = m.receiveShadow = true
    m.position.set(x + w / 2, h / 2 + 0.01, -4.2); x += w + size * 0.1; list.push([m, w, h, d])
  }
  for (const [m, w, h, d] of list) { m.position.x += 0.8 - x / 2; scene.add(m); addDynamic(m, boxShape(w, h, d), 9) }
}

const wrap = (g, text, x, y, max, lh) => { let l = ''; for (const w of text.split(' ')) { if (g.measureText(l + w).width > max) { g.fillText(l, x, y); y += lh; l = '' } l += w + ' ' } g.fillText(l, x, y); return y }
function art(g, w, h, p, i) {
  const r = rng(i * 97 + 5)
  g.fillStyle = p.color; g.fillRect(0, 0, w, h)
  g.save(); g.globalAlpha = 0.9
  const cols = [CREAM, YEL, INK, '#ff9a72']
  for (let k = 0; k < 9; k++) {
    g.fillStyle = cols[Math.floor(r() * 4)]; const x = w * (0.45 + r() * 0.6), y = r() * h, s = 40 + r() * 130
    g.beginPath()
    if (i % 4 === 0) g.arc(x, y, s * 0.6, 0, 7); else if (i % 4 === 1) g.rect(x, y - s, s * 0.45, s * 2); else if (i % 4 === 2) g.arc(x, y, s, 0, Math.PI); else { g.moveTo(x, y - s); g.lineTo(x + s, y + s); g.lineTo(x - s, y + s) }
    g.fill()
  }
  g.restore()
}
export function projectCanvas(p, i, onImage) {
  const tex = canvasTex(1024, 640, (g, w, h) => {
    const text = () => { g.fillStyle = INK; g.fillRect(0, h - 150, w, 150); g.fillStyle = CREAM; fitText(g, p.title, w - 90, 74); g.textBaseline = 'middle'; g.fillText(p.title, 44, h - 72) }
    art(g, w, h, p, i); text()
    if (p.image) { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { const k = Math.max(w / im.width, (h - 150) / im.height); g.drawImage(im, (w - im.width * k) / 2, 0, im.width * k, im.height * k); text(); tex.needsUpdate = true; onImage?.() }; im.src = p.image }
  })
  return tex
}

function billboards(scene, open) {
  content.projects.slice(0, 4).forEach((p, i) => {
    const x = 16 + i * 7.4, z = -5.6, g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g)
    for (const s of [-2.2, 2.2]) { box(g, 0.24, 4.6, 0.24, WOOD2, s, 2.3, -0.2); box(g, 0.6, 0.3, 0.7, '#b79a90', s, 0.15, -0.2) }
    box(g, 6.1, 3.95, 0.2, INK, 0, 3.0, 0)
    const m = lambert('#ffffff', { map: projectCanvas(p, i), emissive: '#ffffff', emissiveIntensity: 0 }); m.emissiveMap = m.map; glow.push(Object.assign(m, { glowK: 0.4 }))
    const f = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 3.65), m); f.position.set(0, 3, 0.11); f.receiveShadow = true; g.add(f)
    addStatic(boxShape(6, 5, 0.5), x, 2.5, z - 0.1)
    pad(scene, x, 0, `Open ${p.title}`, () => open('project', i), 2.4)
  })
}

function cabin(scene, open) {
  const g = new THREE.Group(); g.position.set(-24, 0, -7.5); scene.add(g)
  box(g, 7, 0.4, 5, '#b79a90', 0, 0.2, 0); box(g, 6.2, 2.9, 4, TEAL, 0, 1.85, -0.2)
  for (let i = 0; i < 6; i++) box(g, 6.26, 0.05, 4.06, '#156660', 0, 0.8 + i * 0.45, -0.2).castShadow = false
  for (const s of [1, -1]) { const r = box(g, 7.4, 0.22, 3.2, CORAL, 0, 3.95, -0.2 + s * 1.28); r.rotation.x = s * 0.62 }
  const gable = new THREE.Shape([new THREE.Vector2(-2, 0), new THREE.Vector2(2, 0), new THREE.Vector2(0, 1.42)])
  const gg = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: 6.1, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-3.05, 3.25, -0.2), flat(TEAL)); g.add(gg)
  box(g, 1.2, 2.2, 0.14, WOOD, -0.2, 1.5, 1.84); cyl(g, 0.07, 0.07, 0.1, YEL, 0.2, 1.5, 1.95)
  for (const x of [-2, 1.9]) { box(g, 1.5, 1.2, 0.12, CREAM, x, 2, 1.84); box(g, 1.24, 0.94, 0.14, lampGlass, x, 2, 1.86); box(g, 0.08, 1, 0.18, CREAM, x, 2, 1.86) }
  box(g, 0.7, 1.6, 0.7, '#b79a90', 2.1, 4.8, -0.9)
  const sign = canvasTex(512, 128, (c) => { c.fillStyle = CREAM; c.fillRect(0, 0, 512, 128); c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; fitText(c, 'About me', 460, 76); c.fillText('About me', 256, 68) })
  const s = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.75), lambert('#ffffff', { map: sign })); s.position.set(0, 0.0, 0.08)
  const sg = new THREE.Group(); sg.position.set(4.6, 0, 3.2); g.add(sg); box(sg, 0.18, 1.8, 0.18, WOOD2, 0, 0.9, 0); box(sg, 3.2, 0.92, 0.12, WOOD, 0, 1.9, 0); s.position.set(0, 1.9, 0.08); sg.add(s)
  addStatic(boxShape(7, 5, 5), -24, 2.5, -7.5); addStatic(boxShape(3.2, 3, 0.3), -19.4, 1.5, -4.3)
  pad(scene, -24, 0, 'Read about me', () => open('about'))
}

function crates(scene, open) {
  const S = 1.45, wood = lambert(WOOD), n = content.skills.slice(0, 9); let k = 0
  for (const [row, count] of [4, 3, 2].entries()) for (let i = 0; i < count && k < n.length; i++, k++) {
    const label = n[k], tex = canvasTex(256, 256, (g) => {
      g.fillStyle = '#c98552'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#7a4b3a'; g.lineWidth = 30; g.strokeRect(15, 15, 226, 226)
      g.lineWidth = 4; for (let y = 72; y < 230; y += 42) { g.beginPath(); g.moveTo(30, y); g.lineTo(226, y); g.stroke() }
      g.fillStyle = CREAM; g.fillRect(18, 88, 220, 80); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, label, 200, 50); g.fillText(label, 128, 130)
    })
    const f = lambert('#ffffff', { map: tex }), m = new THREE.Mesh(new THREE.BoxGeometry(S, S, S), [f, f, wood, wood, f, f])
    m.castShadow = m.receiveShadow = true; m.position.set(-19 + (i - (count - 1) / 2) * (S + 0.1), S / 2 + row * (S + 0.005) + 0.005, 17); scene.add(m)
    addDynamic(m, boxShape(S, S, S), 7)
  }
  pad(scene, -19, 22, 'See my toolbox', () => open('skills'))
}

function lighthouse(scene, open) {
  const pier = new THREE.Group(); scene.add(pier)
  for (let i = 0; i < 27; i++) box(pier, 6, 0.14, 0.86, i % 3 ? WOOD : '#b87449', 0, -0.03, 45.5 + i * 0.93)
  for (let i = 0; i < 6; i++) for (const s of [-3, 3]) cyl(pier, 0.18, 0.18, i < 1 ? 1.4 : 3.6, WOOD2, s, i < 1 ? 0.1 : -0.9, 46 + i * 4.6, 8)
  for (const s of [-3, 3]) { box(pier, 0.12, 0.14, 23, CREAM, s, 0.72, 57.5); addStatic(boxShape(0.3, 2, 23.5), s * 1.02, 0.5, 57.5) }
  box(pier, 6, 0.14, 0.12, CREAM, 0, 0.72, 69); addStatic(boxShape(6, 2, 0.4), 0, 0.5, 69.1)
  const g = new THREE.Group(); g.position.set(8.6, 0, 44); scene.add(g)
  cyl(g, 2.3, 2.6, 0.7, '#b79a90', 0, 0.35, 0, 18)
  for (let i = 0; i < 5; i++) { const a = 1.85 - i * 0.16; cyl(g, a - 0.16, a, 1.5, i % 2 ? CREAM : CORAL, 0, 1.45 + i * 1.5, 0, 24) }
  cyl(g, 1.5, 1.5, 0.2, INK, 0, 8.3, 0, 24); cyl(g, 0.72, 0.72, 1.2, lampGlass, 0, 9, 0, 16); cyl(g, 0.1, 1.1, 0.9, CORAL, 0, 10, 0, 20)
  box(g, 0.9, 1.6, 0.3, INK, 0, 1.5, 1.75)
  addStatic(new CANNON.Cylinder(2.4, 2.4, 8, 12), 8.6, 4, 44)
  const beam = new THREE.Group(); beam.position.y = 9; g.add(beam)
  const bm = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); bm.haloK = 0.3; bm.vertexColors = true; halos.push(bm)
  for (const s of [1, -1]) { const cg = new THREE.ConeGeometry(2, 15, 20, 8, true).translate(0, -7.5, 0), cp = cg.attributes.position, cc = []
    for (let i = 0; i < cp.count; i++) { const k = (1 + cp.getY(i) / 15) ** 1.5; cc.push(k, k, k) }     // fades out along its length
    cg.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); beam.add(new THREE.Mesh(cg.rotateZ(s * Math.PI / 2), bm)) }
  pad(scene, 0, 57, 'Get in touch', () => open('contact'))
  return beam
}

function bowl(scene) {
  const X = 12, Z0 = -13, L = 22
  box(scene, 5, 0.06, L, '#c98552', X, 0.03, Z0 - L / 2 - 1)
  for (const s of [-1, 1]) { box(scene, 0.35, 0.5, L, TEAL, X + s * 2.7, 0.25, Z0 - L / 2 - 1); addStatic(boxShape(0.35, 1.2, L), X + s * 2.7, 0.6, Z0 - L / 2 - 1) }
  box(scene, 5.8, 1.6, 0.4, CORAL, X, 0.8, Z0 - L - 1.4); addStatic(boxShape(5.8, 3, 0.5), X, 1.5, Z0 - L - 1.4)
  const pinGeo = new THREE.LatheGeometry([[0, 0], [0.18, 0], [0.27, 0.35], [0.25, 0.6], [0.12, 0.95], [0.11, 1.05], [0.16, 1.2], [0.12, 1.38], [0, 1.43]].map(([a, b]) => new THREE.Vector2(a, b - 0.7)), 14)
  for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) {
    const m = new THREE.Mesh(pinGeo, flat(CREAM)); m.castShadow = m.receiveShadow = true; m.position.set(X + (i - r / 2) * 0.95, 0.71, Z0 - 16.6 - r * 0.85); scene.add(m)
    const band = cyl(m, 0.135, 0.135, 0.09, CORAL, 0, 0.3, 0, 14); band.castShadow = false
    bowling.pins.push(addDynamic(m, boxShape(0.36, 1.4, 0.36), 1.1))
  }
  const tex = canvasTex(256, 128, (g) => { g.fillStyle = '#3f4fa3'; g.fillRect(0, 0, 256, 128); g.fillStyle = YEL; g.fillRect(0, 54, 256, 20) })
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.85, 26, 18), lambert('#ffffff', { map: tex })); ball.castShadow = true; ball.position.set(X, 0.86, Z0 - 2.6); scene.add(ball)
  bowling.ball = addDynamic(ball, new CANNON.Sphere(0.85), 14, { damping: 0.03 }); bowling.ball.body.material = ballMat
  bowling.reset = () => { bowling.pins.forEach(resetDynamic); resetDynamic(bowling.ball); bowling.scored = false }
  bowling.down = () => bowling.pins.filter((p) => { const q = p.body.quaternion; return 1 - 2 * (q.x * q.x + q.z * q.z) < 0.75 || p.body.position.distanceTo(p.p) > 0.8 }).length
  pad(scene, X, -9.6, 'Reset the pins', bowling.reset, 1.9)
}

function ramp(scene) {
  const L = 6, a = 0.24, z = -19
  const m = box(scene, 4.4, 0.3, L, YEL, 0, Math.sin(a) * L / 2 - 0.13, z); m.rotation.x = a
  for (let i = 0; i < 3; i++) { const s = box(m, 4.42, 0.31, 0.45, INK, 0, 0.003, 1.6 - i * 1.6); s.castShadow = false }
  for (const s of [-1.9, 1.9]) box(scene, 0.25, 1.2, 0.25, WOOD2, s, 0.55, z - L / 2 + 0.35)
  addStatic(boxShape(4.4, 0.3, L), 0, Math.sin(a) * L / 2 - 0.13, z, 0, a)
}

export const gates = []
function track(scene) {
  for (let i = 0; i < 6; i++) {
    const a = 0.45 + (i / 6) * Math.PI * 2, x = Math.cos(a) * RING, z = Math.sin(a) * RING
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -a; scene.add(g)
    const mat = lambert(i ? CREAM : YEL)
    for (const s of [-3.6, 3.6]) { cyl(g, 0.13, 0.16, 3.6, INK, s, 1.8, 0, 8); const px = x + Math.cos(a) * s, pz = z + Math.sin(a) * s; addStatic(boxShape(0.35, 4, 0.35), px, 2, pz) }
    if (i === 0) {
      const t = canvasTex(1024, 160, (c, w, h) => { c.fillStyle = CREAM; c.fillRect(0, 0, w, h); c.fillStyle = INK; for (let k = 0; k < 40; k++) for (let j = 0; j < 2; j++) if ((k + j) % 2) c.fillRect(k * 26, j ? h - 22 : 0, 26, 22); c.textAlign = 'center'; c.textBaseline = 'middle'; fitText(c, 'Island lap', 800, 84); c.fillText('Island lap', w / 2, h / 2 + 4) })
      const b = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.1, 0.12), lambert('#ffffff', { map: t })); b.position.y = 3.3; b.castShadow = true; g.add(b)
    } else for (let k = 0; k < 7; k++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.8, 3).rotateX(Math.PI), mat); f.scale.z = 0.15; f.position.set(-3 + k, 3 - 0.35 * (1 - ((k - 3) / 3) ** 2), 0); f.castShadow = true; g.add(f) }
    gates.push({ x, z, mat })
  }
}

function bench(scene) {
  const g = new THREE.Group(); g.position.set(-3, 0, -8.6); scene.add(g)
  for (let i = 0; i < 3; i++) { box(g, 2.8, 0.09, 0.22, WOOD, 0, 0.6, -0.25 + i * 0.27); if (i < 2) box(g, 2.8, 0.2, 0.08, WOOD, 0, 0.95 + i * 0.3, -0.42) }
  for (const s of [-1.2, 1.2]) { box(g, 0.12, 1.4, 0.12, INK, s, 0.7, -0.5); box(g, 0.12, 0.6, 0.6, INK, s, 0.3, 0) }
  addStatic(boxShape(2.8, 1.4, 0.9), -3, 0.7, -8.6)
}

export async function buildPlaces(scene, open) {
  const beam = lighthouse(scene, open)
  billboards(scene, open); cabin(scene, open); crates(scene, open); bowl(scene); ramp(scene); track(scene); bench(scene)
  for (const [x, z] of [[-7.6, -6.4], [8.6, 7], [12.3, -4], [38, -5], [-15, 4], [-13, 22], [-4, 41], [4, -13], [-30, -4], [7.5, -14]]) lamp(scene, x, z)
  await letters(scene)
  return beam
}
