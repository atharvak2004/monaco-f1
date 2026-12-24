import '@fontsource/bowlby-one/latin-400.css'
import '@fontsource/karla/latin-400.css'
import '@fontsource/karla/latin-700.css'
import './style.css'
import * as THREE from 'three'
import { U, world, dynamics, resetDynamic, sink, shoreDist, onPier, lambert, roadDist } from './kit.js'
import { buildGround, buildGrass, buildPlants, buildSea, seaU } from './nature.js'
import { buildPlaces, avoid, points, glow, halos, gates, bowling } from './places.js'
import { Car } from './car.js'
import { audio } from './audio.js'
import { initUI, open, isOpen, toast, sound, spots } from './ui.js'

const $ = (id) => document.getElementById(id)
const touch = matchMedia('(pointer: coarse)').matches
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

let renderer
try { renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, powerPreference: 'high-performance' }) }
catch (e) {
  // No WebGL: the whole portfolio is still readable from the menu.
  $('start').hidden = true; initUI({}); $('btn-map').hidden = $('btn-time').hidden = $('btn-sound').hidden = true; $('hud').hidden = false; open('menu'); throw e
}
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
const scene = new THREE.Scene()
const NIGHT = new THREE.Color('#16213a')
scene.background = NIGHT.clone()
scene.fog = new THREE.Fog('#16213a', 48, 115)
const camera = new THREE.PerspectiveCamera(32, 1, 1, 220)

// ── light and time of day ───────────────────────────────────
const sun = new THREE.DirectionalLight('#fff', 2), hemi = new THREE.HemisphereLight('#fff', '#fff', 1)
sun.castShadow = true; sun.shadow.mapSize.setScalar(touch ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 110 })
scene.add(sun, sun.target, hemi)
const T = (name, s, si, h, g, hi, fog, deep, shal, foam, lamp, dir) => ({ name, sun: new THREE.Color(s), hemi: new THREE.Color(h), gnd: new THREE.Color(g), fog: new THREE.Color(fog), deep: new THREE.Color(deep), shal: new THREE.Color(shal), foam: new THREE.Color(foam), si, hi, lamp, dir: new THREE.Vector3(...dir) })
const times = [
  T('Sunset', '#ffb272', 3.1, '#c58be0', '#8a4a86', 1.45, '#f79a72', '#5a4a92', '#e07f86', '#ffe0b8', 0.5, [-20, 17, 13]),
  T('Night', '#7f9cff', 1.25, '#4a5fd0', '#2b2c7a', 1.5, '#1a2150', '#141c4e', '#2c4a96', '#9fc0ff', 1, [-12, 26, 14]),
  T('Morning', '#ffd2a0', 2.7, '#8fc3ea', '#8f7fae', 1.6, '#f6cdb4', '#3f8fae', '#8fd0c8', '#fff6e6', 0.1, [18, 20, 16]),
  T('Day', '#fff0cc', 2.9, '#9fd6f0', '#6a7fa0', 1.5, '#a5dfe0', '#1f87a0', '#62cdbf', '#ffffff', 0, [-12, 28, 14]),
]
const now = T('', '#000', 0, '#000', '#000', 0, '#000', '#000', '#000', '#000', 0, [0, 20, 0])
let ti = 0, clock = 0, skyMix = 0
const PHASE = 75
function lerpTime(k) {
  const t = times[ti]
  for (const c of ['sun', 'hemi', 'gnd', 'fog', 'deep', 'shal', 'foam']) now[c].lerp(t[c], k)
  for (const n of ['si', 'hi', 'lamp']) now[n] += (t[n] - now[n]) * k
  now.dir.lerp(t.dir, k)
  sun.color.copy(now.sun); sun.intensity = now.si; hemi.color.copy(now.hemi); hemi.groundColor.copy(now.gnd); hemi.intensity = now.hi
  scene.background.copy(NIGHT).lerp(now.fog, skyMix); scene.fog.color.copy(scene.background)
  seaU.uDeep.value.copy(now.deep); seaU.uShallow.value.copy(now.shal); seaU.uFoam.value.copy(now.foam); seaU.uFog.value.copy(scene.background)
  for (const m of glow) m.emissiveIntensity = now.lamp * (m.glowK ?? 1.1)
  for (const m of halos) m.opacity = skyMix * now.lamp * (m.haloK ?? 0.75)
  if (car) { car.lampMat.emissiveIntensity = 0.3 + now.lamp; car.spot.intensity = now.lamp * now.lamp * 80 }
}
const nextTime = () => { ti = (ti + 1) % 4; clock = 0; toast(times[ti].name, 1400) }

// ── input ───────────────────────────────────────────────────
const keys = new Set(), stick = { x: 0, y: 0, on: false }
let boostBtn = false, started = false, near = null
const map = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'brake', ShiftLeft: 'boost', ShiftRight: 'boost' }
addEventListener('keydown', (e) => {
  if (!started || isOpen() || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.target.closest?.('button') && (e.code === 'Enter' || e.code === 'Space')) return
  const k = map[e.code]; if (k) { keys.add(k); e.preventDefault(); return }
  if (e.repeat) return
  if (e.code === 'Enter' || e.code === 'KeyE') { if (near) { e.preventDefault(); near.action() } }
  else if (e.code === 'KeyR') rescue()
  else if (e.code === 'KeyH') audio.horn()
  else if (e.code === 'KeyM') sound()
})
addEventListener('keyup', (e) => keys.delete(map[e.code]))
addEventListener('blur', () => keys.clear())
document.addEventListener('visibilitychange', () => { keys.clear(); audio.hush(document.hidden) })
let zoom = 1
addEventListener('wheel', (e) => { if (!isOpen()) zoom = THREE.MathUtils.clamp(zoom + e.deltaY * 0.0006, 0.6, 1.5) }, { passive: true })
const st = $('stick'), knob = st.firstElementChild
const moveStick = (e) => { const r = st.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } stick.x = x; stick.y = y; knob.style.transform = `translate(${x * 46}px,${y * 46}px)` }
const endStick = () => { stick.on = false; stick.x = stick.y = 0; knob.style.transform = '' }
st.addEventListener('pointerdown', (e) => { st.setPointerCapture(e.pointerId); stick.on = true; moveStick(e) })
st.addEventListener('pointermove', (e) => stick.on && moveStick(e))
st.addEventListener('pointerup', endStick); st.addEventListener('pointercancel', endStick)
const bb = $('boost'); bb.addEventListener('pointerdown', () => (boostBtn = true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) bb.addEventListener(n, () => (boostBtn = false))
$('prompt').onclick = () => { near?.action(); $('prompt').blur() }

const input = { throttle: 0, steer: 0, brake: false, boost: false }
function readInput() {
  if (!started || isOpen()) { keys.clear(); return Object.assign(input, { throttle: 0, steer: 0, brake: started, boost: false }) }
  input.throttle = keys.has('f') - keys.has('b'); input.steer = keys.has('l') - keys.has('r'); input.brake = keys.has('brake'); input.boost = keys.has('boost') || boostBtn
  const mag = Math.hypot(stick.x, stick.y)
  if (stick.on && mag > 0.2) {                     // steer toward where the stick points on screen
    const f = view.clone().setY(0).normalize(), dx = -f.z * stick.x - f.x * stick.y, dz = f.x * stick.x - f.z * stick.y
    const c = car.fwd, ang = Math.atan2(c.z * dx - c.x * dz, c.x * dx + c.z * dz)
    input.throttle = Math.min(1, mag * 1.1); input.steer = THREE.MathUtils.clamp(ang * 1.6, -1, 1)
  } else if (boostBtn && !input.throttle) input.throttle = 1
  return input
}

// ── trails and dust ─────────────────────────────────────────
const N = 500, o = new THREE.Object3D()
const tracks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3, 0.26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#5a3527', transparent: true, opacity: 0.22, depthWrite: false }), N)
const dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.2, 0), lambert('#f0cd9a'), 60)
for (const m of [tracks, dust]) { o.position.y = -20; o.updateMatrix(); for (let i = 0; i < m.count; i++) m.setMatrixAt(i, o.matrix); m.frustumCulled = false; scene.add(m) }
let tn = 0, dn = 0; const lastT = new THREE.Vector3(), puffs = Array.from({ length: 60 }, () => ({ t: 9, p: new THREE.Vector3(), v: new THREE.Vector3() })), wp = new THREE.Vector3()
function puff(p, k = 1) { const d = puffs[dn++ % 60]; d.t = 0; d.p.copy(p); d.v.set((Math.random() - 0.5) * 1.6 * k, 0.8 + Math.random() * k, (Math.random() - 0.5) * 1.6 * k) }
function effects(dt) {
  const pos = car.group.position, dry = shoreDist(pos.x, pos.z) < -2
  if (pos.distanceTo(lastT) > 0.24) {
    lastT.copy(pos)
    for (const i of [2, 3]) if (car.vehicle.wheelInfos[i].isInContact && dry && pos.y < 1.1) {
      car.wheels[i].steer.getWorldPosition(wp); o.position.set(wp.x, 0.035, wp.z); o.rotation.set(0, Math.atan2(car.fwd.x, car.fwd.z), 0); o.scale.setScalar(1); o.updateMatrix(); tracks.setMatrixAt(tn++ % N, o.matrix)
      const v = car.body.velocity, slip = Math.abs(v.x * car.fwd.z - v.z * car.fwd.x)
      if (slip > 2.2 || (input.boost && input.throttle && Math.random() < 0.4)) { wp.y = 0.15; puff(wp) }
    }
    tracks.instanceMatrix.needsUpdate = true
  }
  puffs.forEach((d, i) => { if (d.t > 1.2) return; d.t += dt * 1.6; d.p.addScaledVector(d.v, dt); o.position.copy(d.p); o.rotation.set(d.t, i, 0); o.scale.setScalar(Math.max(0, d.t < 0.2 ? d.t * 6 : 1.3 * (1.15 - d.t))); o.updateMatrix(); dust.setMatrixAt(i, o.matrix) })
  dust.instanceMatrix.needsUpdate = true
}

// ── travel, rescue, lap, bowling ────────────────────────────
let car, beam, busy = false
function travel(s) {
  if (busy) return
  busy = true; $('wipe').classList.add('on')
  setTimeout(() => { car.place(s.x, s.z, s.a); snap = true; lastT.set(s.x, 0, s.z); $('wipe').classList.remove('on'); busy = false }, calm ? 0 : 400)
}
function rescue() { const p = car.body.position; const s = spots.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b)); lap = null; $('lap').hidden = true; travel(s) }
let lap = null, best = 0, clear = true
try { best = +localStorage.getItem('best-lap') || 0 } catch {}
const fmt = (t) => t.toFixed(2) + ' s'
function lapTick(dt) {
  const p = car.body.position, at = gates.findIndex((g) => Math.hypot(g.x - p.x, g.z - p.z) < 3.4)
  if (lap) { lap.t += dt; $('lap').textContent = `Lap ${fmt(lap.t)}, gate ${lap.n} of 6`; if (lap.t > 180) { lap = null; $('lap').hidden = true } }
  if (at < 0) { clear = true; return }
  if (!clear) return
  clear = false
  if (lap && at === lap.next) {
    if (at === 0) {
      const t = lap.t, rec = !best || t < best; if (rec) { best = t; try { localStorage.setItem('best-lap', t) } catch {} }
      audio.win(); toast(rec ? `New best lap: ${fmt(t)}` : `${fmt(t)}. Your best is ${fmt(best)}`, 5000); lap = null; $('lap').hidden = true
    } else { lap.n++; lap.next = lap.next === lap.end ? 0 : lap.next + lap.dir; audio.gate() }
  } else if (at === 0) {
    const g = gates[1], dir = (g.x - p.x) * car.fwd.x + (g.z - p.z) * car.fwd.z > 0 ? 1 : -1   // either way round
    lap = { t: 0, n: 1, dir, next: dir > 0 ? 1 : 5, end: dir > 0 ? 5 : 1 }; $('lap').hidden = false; audio.gate(); toast('Lap started. Follow the orange flags.')
  }
  gates.forEach((g, i) => i && g.mat.color.set(lap?.next === i ? '#ff6a3a' : '#fff4dc'))
}
let pinT = 0
function bowlTick(dt) {
  const n = bowling.down(); pinT = n && !bowling.scored ? pinT + dt : 0
  if (pinT > 2.5) { bowling.scored = true; if (n === 10) { audio.win(); toast('Strike!') } else toast(`${n} pin${n > 1 ? 's' : ''} down. Drive to the square to reset.`) }
}

// ── camera ──────────────────────────────────────────────────
const view = new THREE.Vector3(), focus = new THREE.Vector3(), want = new THREE.Vector3(), off = new THREE.Vector3(7.5, 17, 21)
let snap = true, intro = 1
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix() }
addEventListener('resize', resize)
function moveCamera(dt) {
  const p = car.group.position, v = car.body.velocity
  want.set(p.x + v.x * 0.22 * (1 - intro), Math.max(0, p.y - 0.6) * 0.5 + 0.6, p.z + v.z * 0.22 * (1 - intro) - 0.8)
  if (snap) { focus.copy(want); snap = false } else focus.lerp(want, 1 - Math.exp(-dt * 4.5))
  const d = THREE.MathUtils.lerp(1.34 * zoom, 0.95, intro) * Math.max(1, Math.min(1.5, 1.15 / camera.aspect))
  camera.position.copy(focus).addScaledVector(off, d); camera.lookAt(focus); view.subVectors(focus, camera.position)
  U.uFocus.value.set(focus.x + view.x * 0.12, focus.z + view.z * 0.12)
  sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(now.dir, 1.5)
}

function prompts() {
  const p = car.body.position; near = null
  if (started && !isOpen()) for (const q of points) {
    const hit = Math.abs(q.x - p.x) < q.r && Math.abs(q.z - p.z) < q.r
    if (hit) near = q
    q.ring.material.color.set(hit ? '#f2b632' : '#fff4dc')
  }
  const b = $('prompt'); b.hidden = !near
  if (near) {
    b.textContent = near.label + (touch ? '' : ' (Enter)')
    wp.copy(car.group.position); wp.y += 2.7; wp.project(camera)
    const w = b.offsetWidth, x = THREE.MathUtils.clamp((wp.x * 0.5 + 0.5) * innerWidth - w / 2, 12, innerWidth - w - 12)
    b.style.transform = `translate(${x}px,${(-wp.y * 0.5 + 0.5) * innerHeight - 44}px)`
  }
}

// ── loop ────────────────────────────────────────────────────
function update(dt) {
  U.uTime.value += dt
  if (started) {
    intro = Math.max(0, intro - dt / 1.6); skyMix = Math.min(1, skyMix + dt / 1.4)
    if (U.uReveal.value < 400) U.uReveal.value += dt * (8 + U.uReveal.value * 1.7)
    if ((clock += dt) > PHASE) { clock = 0; ti = (ti + 1) % 4 }
  }
  lerpTime(1 - Math.exp(-dt * 1.3))
  car.drive(readInput(), dt)
  if (!isOpen()) world.step(1 / 60, dt, 4)
  car.sync()
  for (const d of dynamics) if (d.body.sleepState !== 2 || d.fresh !== false) {
    const p = d.body.interpolatedPosition; d.mesh.position.set(p.x, p.y + sink(p.x, p.z), p.z); d.mesh.quaternion.copy(d.body.interpolatedQuaternion); d.fresh = d.body.sleepState !== 2
    if (shoreDist(p.x, p.z) > 9) resetDynamic(d)
  }
  const p = car.body.position; U.uCar.value.copy(car.group.position)
  const s = onPier(p.x, p.z) ? -9 : shoreDist(p.x, p.z)
  if (s > 0) { const k = Math.exp(-dt * 1.6); car.body.velocity.x *= k; car.body.velocity.z *= k }
  if ((s > 5.5 || p.y < -3) && !busy) { audio.splash(); toast('Vans do not float.'); rescue() }
  if (started) { audio.engine(Math.abs(car.speed), Math.abs(input.throttle)); lapTick(isOpen() ? 0 : dt); bowlTick(dt); effects(dt) }
  if (beam) beam.rotation.y += dt * 0.5
  moveCamera(dt); prompts()
}

async function boot() {
  resize()
  await Promise.all([document.fonts.load('400 40px "Bowlby One"'), document.fonts.load('700 20px Karla')])
  buildGround(scene); buildGrass(scene, touch ? 26000 : 60000); buildSea(scene)
  beam = await buildPlaces(scene, open)
  buildPlants(scene, avoid)
  car = new Car(scene); car.place(0, 2.6, Math.PI - 0.35)
  car.body.addEventListener('collide', (e) => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 1.5) audio.hit(v) })
  initUI({ travel, nextTime, carPos: () => car.body.position })
  U.uOrigin.value.set(0, 1.6)
  lerpTime(1); for (let i = 0; i < 40; i++) { car.drive(input, 1 / 60); world.step(1 / 60) }
  const btn = $('start'); btn.disabled = false; $('start-label').textContent = 'Start driving'
  if (touch) $('start-hint').textContent = 'Plays sound'
  btn.onclick = () => {
    if (started) return
    started = true; audio.start(); audio.open(); btn.classList.add('gone'); btn.blur(); setTimeout(() => (btn.hidden = true), 450)
    $('hud').hidden = false
    if (touch) $('stick').hidden = $('boost').hidden = false; else { $('help').hidden = false; setTimeout(() => ($('help').hidden = true), 14000) }
  }
  let last = performance.now()
  renderer.setAnimationLoop((t) => { const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t; update(dt); renderer.render(scene, camera) })
  if (import.meta.env.DEV) window.game = { car, world, renderer, scene, camera, keys, update, bowling, gates, points, dynamics, roadDist, render: () => renderer.render(scene, camera), setTime: (i) => { ti = i; clock = 0; lerpTime(1) } }
}
boot().catch((e) => { console.error(e); $('start-label').textContent = 'Could not load'; $('start-hint').textContent = 'Reload the page to try again.' })
