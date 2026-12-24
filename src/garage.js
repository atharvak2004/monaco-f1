import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { canvasTex, fitText, box, cyl } from './kit.js'
import { projectCanvas } from './city.js'
import { content } from './content.js'

const RED = '#c20d15', INK = '#10172a', PAPER = '#fff6e6'
// The shot for each section: camera angle, distance, height, look-at height, and how far the car is turned.
const SHOTS = { about: [0.1, 9, 2.0, 1.75, 0.55], experience: [0.42, 8.2, 1.7, 1.35, 0.85], projects: [0.02, 9.4, 2.2, 1.95, -0.5], skills: [-0.42, 8, 1.5, 1.3, -0.8], contact: [-0.1, 9, 1.4, 1.75, -0.35] }

// A project on the wall screen: its screenshot, uncropped, beside a strip with its name. Until it loads, the project's colour stands in.
function projectScreen(p, i) {
  if (!p.screenshot) return projectCanvas(p, i)
  const tex = canvasTex(2048, 854, (g, w, h) => {
    const strip = () => {
      const x = Math.round(h * 1.6), m = w - x - 100, words = p.title.split(' '); g.fillStyle = INK; g.fillRect(x, 0, w - x, h); g.fillStyle = p.color; g.fillRect(x, 0, 16, h)
      g.fillStyle = PAPER; g.textBaseline = 'top'; const size = Math.min(...words.map((t) => { fitText(g, t, m, 150); return parseInt(g.font) }))
      let y = 70; g.font = `${size}px "Bowlby One"`; for (const t of words) { g.fillText(t, x + 60, y); y += size * 1.12 }
      g.font = '700 50px Karla'; y += 24; let line = ''; for (const t of [...p.kind.split(' '), null]) { const next = line ? `${line} ${t}` : t; if (t === null || (line && g.measureText(next).width > m)) { g.fillText(line, x + 60, y); y += 60; line = t } else line = next }
    }
    g.fillStyle = p.color; g.fillRect(0, 0, w, h); strip()
    const im = new Image(); im.onload = () => {
      const W = h * 1.6, k = Math.max(W / im.width, h / im.height); g.imageSmoothingQuality = 'high'; g.drawImage(im, (W - im.width * k) / 2, 0, im.width * k, im.height * k); strip(); tex.needsUpdate = true
    }; im.src = p.screenshot
  })
  return tex
}

export class Garage {
  constructor(renderer, car) {
    this.car = car; this.active = false; this.spin = 0; this.vel = 0; this.t = 0
    const s = (this.scene = new THREE.Scene()); s.background = new THREE.Color('#0c111d')
    s.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.28
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80); this.shot = [...SHOTS.about]; this.goal = SHOTS.about
    const std = (color, roughness = 0.6, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o })
    const led = (c = '#fff', k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false })

    // floor with painted bay lines
    const floor = canvasTex(1024, 1024, (g, w) => {
      g.fillStyle = '#5d6470'; g.fillRect(0, 0, w, w); g.strokeStyle = 'rgba(20,26,40,.35)'; g.lineWidth = 2
      for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, w); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke() }
      g.fillStyle = RED; g.fillRect(214, 0, 22, w); g.fillRect(w - 236, 0, 22, w); g.fillStyle = PAPER; g.fillRect(242, 0, 6, w); g.fillRect(w - 248, 0, 6, w)
    })
    const f = new THREE.Mesh(new THREE.PlaneGeometry(18, 30).rotateX(-Math.PI / 2).translate(0, 0, 8), std('#fff', 0.45, 0.1, { map: floor })); f.receiveShadow = true; s.add(f)

    // walls, red band, ceiling lights
    const wall = std('#d9dce2', 0.75), dark = std('#1b2336', 0.6), red = std(RED, 0.5)
    box(s, 18, 6, 0.3, wall, 0, 3, -6.2); for (const x of [-7.6, 7.6]) { box(s, 0.3, 6, 28, wall, x, 3, 7); box(s, 0.34, 0.5, 28, red, x, 0.25, 7) }
    box(s, 18, 0.5, 0.36, red, 0, 0.25, -6.16); box(s, 18, 0.2, 28, dark, 0, 6.1, 7)
    for (let i = -3; i <= 3; i++) if (i) box(s, 0.05, 5.4, 0.04, std('#b4bac6', 0.7), i * 2.35, 3.2, -6.03)
    const white = led('#fff', 1.5); for (const x of [-4.4, 0, 4.4]) { const l = box(s, 0.22, 0.08, 12, white, x, 5.94, 0); l.castShadow = false } for (const z of [-4.6, 1.5]) { const l = box(s, 9, 0.08, 0.22, white, 0, 5.94, z); l.castShadow = false }

    // back-wall screen
    box(s, 8.7, 3.9, 0.2, dark, 0, 3.35, -5.98)
    this.name = canvasTex(1536, 640, (g, w, h) => {
      g.fillStyle = INK; g.fillRect(0, 0, w, h); g.fillStyle = RED; g.beginPath(); g.moveTo(w * 0.66, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w * 0.52, h); g.fill()
      g.fillStyle = PAPER; g.textBaseline = 'middle'; const [a, ...b] = content.name.split(' '); fitText(g, a, w * 0.5, 170); g.fillText(a, 60, h * 0.32); fitText(g, b.join(' '), w * 0.5, 170); g.fillText(b.join(' '), 60, h * 0.62); g.font = '700 44px Karla'; g.fillText('Garage', 64, h * 0.86)
      g.textAlign = 'center'; g.font = '360px "Bowlby One"'; fitText(g, content.car.number, w * 0.34, 360); g.fillText(content.car.number, w * 0.8, h * 0.53)
    })
    this.pics = content.projects.map((p, i) => projectScreen(p, i))
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 3.5), new THREE.MeshBasicMaterial({ map: this.name })); this.screen.position.set(0, 3.35, -5.86); s.add(this.screen)

    // tool chests, tyre racks, trophies
    const steel = std('#c3c8d2', 0.35, 0.7), rub = std('#16181d', 0.9)
    for (const x of [-5.7, 5.7]) {
      box(s, 2.3, 1.15, 0.9, red, x, 0.7, -5.4); box(s, 2.4, 0.07, 1, steel, x, 1.31, -5.4)
      for (let r = 0; r < 4; r++) for (const c of [-0.56, 0.56]) { box(s, 1.02, 0.22, 0.03, std('#a30a11', 0.45), x + c, 0.3 + r * 0.26, -4.94); box(s, 0.7, 0.025, 0.04, steel, x + c, 0.38 + r * 0.26, -4.92) }
    }
    for (const side of [-1, 1]) for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) {
      const g = new THREE.Group(); g.position.set(side * 7, 0.55 + r * 1.15, -3.6 + k * 0.95); g.rotation.y = Math.PI / 2; s.add(g)
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.15, 12, 28), rub); t.scale.z = 1.3; t.castShadow = true; g.add(t); const c = cyl(g, 0.22, 0.22, 0.3, std('#2a303d', 0.4, 0.6), 0, 0, 0, 20); c.rotation.x = Math.PI / 2
      for (const z of [-0.2, 0.2]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.02, 6, 32), led(['#f6c21c', '#e22a22', '#f4f4f4', '#f6c21c'][k], 0.9)); b.position.z = z; g.add(b) }
    }
    for (const side of [-1, 1]) for (const y of [0.16, 1.31, 2.4]) box(s, 0.9, 0.06, 4.1, steel, side * 7, y, -2.2)
    const gold = std('#e0a936', 0.25, 0.95); s.environmentIntensity = 0.45
    for (let i = 0; i < 3; i++) { const g = new THREE.Group(); g.position.set(5.1 + i * 0.6, 1.35, -5.4); s.add(g); box(g, 0.3, 0.12, 0.3, dark, 0, 0.06, 0); cyl(g, 0.03, 0.09, 0.2, gold, 0, 0.22, 0); const cup = new THREE.Mesh(new THREE.LatheGeometry([[0.03, 0], [0.13, 0.08], [0.17, 0.22], [0.19, 0.36], [0.17, 0.36], [0.14, 0.2], [0, 0.08]].map(([a, b]) => new THREE.Vector2(a, b)), 24), gold); cup.material.side = THREE.DoubleSide; cup.position.y = 0.3; cup.castShadow = true; g.add(cup); for (const x of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 8, 20), gold); h.position.set(x * 0.2, 0.52, 0); g.add(h) } }
    for (let i = 0; i < 4; i++) { const m = box(s, 0.62, 0.42, 0.05, dark, -6.5 + i * 0.68 - (i > 2 ? 0 : 0), 1.72, -5.5); const p = box(s, 0.56, 0.36, 0.01, led(['#3fb8e8', '#4fd6a5', '#f2b632', '#3fb8e8'][i], 0.7), m.position.x, 1.72, -5.47); p.castShadow = false }

    // turntable
    this.table = new THREE.Group(); s.add(this.table)
    cyl(this.table, 3.45, 3.5, 0.1, std('#2a3142', 0.35, 0.4), 0, 0.05, 0, 72); const ring = new THREE.Mesh(new THREE.TorusGeometry(3.46, 0.025, 8, 96).rotateX(Math.PI / 2), led('#ff3a30', 1.2)); ring.position.y = 0.09; s.add(ring)

    s.add(new THREE.HemisphereLight('#dfe8ff', '#5a4a4a', 0.75))
    const key = new THREE.SpotLight('#fff4e2', 150, 22, 0.75, 0.6, 1.7); key.position.set(3.5, 5.7, 4.5); key.target.position.set(0, 0.3, 0); key.castShadow = true; key.shadow.mapSize.setScalar(1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4; s.add(key, key.target)
    const rim = new THREE.SpotLight('#cfe0ff', 90, 20, 0.8, 0.7, 1.7); rim.position.set(-5, 5.5, -2.5); rim.target.position.set(0, 0.5, 0); s.add(rim, rim.target)
    const wash = new THREE.PointLight('#ffffff', 15, 14, 1.6); wash.position.set(0, 5.2, -3); s.add(wash)
  }
  enter() {
    this.active = true; this.spin = this.vel = 0; const c = this.car
    this.table.add(c.group); c.group.position.set(0, 0.1, 0); c.group.rotation.set(0, 0, 0); c.body.rotation.set(0, 0, 0)
    for (const w of c.wheels) if (w.front) w.s.rotation.y = 0.3
    c.rain.emissiveIntensity = 0.3; for (const m of c.mats) m.envMapIntensity = 0.55; this.shot = [this.goal[0] + 0.5, this.goal[1] + 1.6, this.goal[2] + 0.5, this.goal[3], 0]
  }
  leave(scene) { this.active = false; scene.add(this.car.group) }
  show(section, i = 0) {
    this.goal = SHOTS[section] ?? SHOTS.about; this.screen.material.map = section === 'projects' ? this.pics[i] : this.name
    this.spin = Math.atan2(Math.sin(this.spin), Math.cos(this.spin)); this.home = true
  }
  drag(dx) { this.home = false; this.vel = dx * 0.35; this.spin += dx * 0.007 }
  // free: the part of the window the information panel leaves open, { x, y, w, h }
  update(dt, w, h, free, calm) {
    this.t += dt; const q = calm ? 1 : 1 - Math.exp(-dt * 3.2)
    if (this.home) this.spin += (this.goal[4] - this.spin) * q; else { this.spin += this.vel * dt; this.vel *= Math.exp(-dt * 3) }
    this.table.rotation.y = this.spin
    this.shot = this.shot.map((v, i) => v + (this.goal[i] - v) * q)
    const [a0, d0, y, ty] = this.shot, a = a0 + (calm ? 0 : Math.sin(this.t * 0.25) * 0.05), c = this.camera
    const aspect = free.w / free.h, d = Math.min(d0 * Math.max(1, 1.25 / aspect), 13.5)
    c.position.set(Math.max(-7.2, Math.min(7.2, Math.sin(a) * d)), y, Math.cos(a) * d); c.lookAt(0, ty, 0)
    // draw the shot centred in the free area, at a size that fits it
    c.aspect = w / h; const vf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(38) / 2) * (h / free.h)); c.fov = THREE.MathUtils.radToDeg(vf)
    c.setViewOffset(w, h, w / 2 - (free.x + free.w / 2), h / 2 - (free.y + free.h / 2), w, h)
  }
}
