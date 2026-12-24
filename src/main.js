import '@fontsource/bowlby-one/latin-400.css'
import '@fontsource/karla/latin-400.css'
import '@fontsource/karla/latin-700.css'
import './style.css'
import * as THREE from 'three'
import { U, lambert } from './kit.js'
import { N, V, K, wrap, at, inTunnel } from './track.js'
import { buildRoad, buildLand, buildSea, buildLandmarks, buildCity, buildTunnel, buildDressing, buildSigns, seaU, glow, halos, lights, stops } from './city.js'
import { F1 } from './f1.js'
import { audio } from './audio.js'
import { content } from './content.js'
import { Garage } from './garage.js'
import { initUI, open, isOpen, inGarage, closeGarage, toast, sound, drawMap } from './ui.js'

const $ = (id) => document.getElementById(id), clamp = THREE.MathUtils.clamp
const touch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches

document.body.classList.toggle('touch', touch)

let renderer
try { renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, powerPreference: 'high-performance' }) }
catch (e) { $('start').hidden = true; initUI({}); for (const b of ['map', 'time', 'cam', 'sound']) $('btn-' + b).hidden = true; $('g-back').hidden = true; open('about'); throw e }
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2))
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
const scene = new THREE.Scene(); scene.background = new THREE.Color('#bfe0ea'); scene.fog = new THREE.Fog('#bfe0ea', 220, 1100)
const camera = new THREE.PerspectiveCamera(55, 1, 0.15, 1600)

// ── light and time of day ───────────────────────────────────
const sun = new THREE.DirectionalLight('#fff', 2), hemi = new THREE.HemisphereLight('#fff', '#fff', 1)
sun.castShadow = true; sun.shadow.mapSize.setScalar(touch ? 1024 : 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06
Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 320 }); scene.add(sun, sun.target, hemi)
const T = (name, s, si, h, g, hi, fog, deep, shal, foam, lamp, dir) => ({ name, sun: new THREE.Color(s), hemi: new THREE.Color(h), gnd: new THREE.Color(g), fog: new THREE.Color(fog), deep: new THREE.Color(deep), shal: new THREE.Color(shal), foam: new THREE.Color(foam), si, hi, lamp, dir: new THREE.Vector3(...dir).normalize() })
const times = [
  T('Race day', '#fff0d0', 3.0, '#a9d3ee', '#a08f86', 1.55, '#b9dcea', '#0f5f8c', '#1f8fae', '#ffffff', 0, [0.55, 0.95, 0.45]),
  T('Sunset', '#ffab66', 3.2, '#c79be0', '#94607e', 1.5, '#f6b08a', '#4a4a8c', '#c9748a', '#ffe3c0', 0.45, [-0.75, 0.5, 0.5]),
  T('Night', '#a9b8ff', 1.1, '#7583dc', '#5a4f7c', 1.95, '#1b2450', '#0e1840', '#1c3570', '#8fb4ff', 1, [0.4, 0.9, 0.5]),
  T('Morning', '#ffd9b0', 2.8, '#9cc8ea', '#a08ea6', 1.55, '#f3d9c6', '#2f7f9e', '#6fbcc0', '#fff6e6', 0.06, [0.85, 0.6, -0.1]),
]
const now = T('', '#000', 0, '#000', '#000', 0, '#000', '#000', '#000', '#000', 0, [0, 1, 0]); let ti = 0, tun = 0
function lerpTime(k) {
  const t = times[ti]
  for (const c of ['sun', 'hemi', 'gnd', 'fog', 'deep', 'shal', 'foam']) now[c].lerp(t[c], k)
  for (const n of ['si', 'hi', 'lamp']) now[n] += (t[n] - now[n]) * k
  now.dir.lerp(t.dir, k)
  sun.color.copy(now.sun); sun.intensity = now.si; hemi.color.copy(now.hemi).lerp(WARM, tun * 0.75); hemi.groundColor.copy(now.gnd).lerp(WARM, tun * 0.6); hemi.intensity = now.hi * (1 - tun * 0.12)
  scene.background.copy(now.fog); scene.fog.color.copy(now.fog)
  seaU.uDeep.value.copy(now.deep); seaU.uShallow.value.copy(now.shal); seaU.uFoam.value.copy(now.foam); seaU.uFog.value.copy(now.fog)
  U.uNight.value = now.lamp; for (const m of glow) m.emissiveIntensity = now.lamp * (m.k ?? 1); for (const m of halos) m.opacity = now.lamp * (m.k ?? 0.7)
  if (car) for (const m of car.mats) m.envMapIntensity = 0.24 - now.lamp * 0.06
}
const WARM = new THREE.Color('#ffc27a')
const nextTime = () => { ti = (ti + 1) % 4; toast(times[ti].name, 1400) }

// ── input ───────────────────────────────────────────────────
const opt = { help: true, auto: false }; try { opt.help = localStorage.getItem('help') !== '0' } catch {}
const toggle = (k) => { opt[k] = !opt[k]; if (k === 'help') try { localStorage.setItem('help', opt.help ? '1' : '0') } catch {} }
const keys = new Set(), stick = { x: 0, on: false }, pedal = { go: false, brake: false }; let state = 'intro', near = null, nearT = 0
const map = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'brake', ShiftLeft: 'boost', ShiftRight: 'boost' }
const openNear = () => { if (near) open(near.view, near.arg) }
addEventListener('keydown', (e) => {
  if (inGarage()) { if (e.code === 'Escape') closeGarage(); return }
  if (state === 'intro' || isOpen() || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.target.closest?.('button') && (e.code === 'Enter' || e.code === 'Space')) return
  const k = map[e.code]; if (k) { keys.add(k); if (opt.auto && k !== 'boost') { opt.auto = false; toast('You have control') } e.preventDefault(); return }
  if (e.repeat) return
  if (e.code === 'Enter' || e.code === 'KeyE') { e.preventDefault(); openNear() }
  else if (e.code === 'KeyG') open('about')
  else if (e.code === 'KeyR') travel(car.i, true); else if (e.code === 'KeyC') nextCam(); else if (e.code === 'KeyM') sound(); else if (e.code === 'KeyT') nextTime()
  else if (e.code === 'KeyP') { toggle('auto'); toast(opt.auto ? 'Autopilot on' : 'Autopilot off') }
})
addEventListener('keyup', (e) => keys.delete(map[e.code])); addEventListener('blur', () => keys.clear())
document.addEventListener('visibilitychange', () => { keys.clear(); audio.hush(document.hidden) })
const st = $('stick'), knob = st.firstElementChild
const moveStick = (e) => { const r = st.getBoundingClientRect(); stick.x = clamp((e.clientX - r.left - r.width / 2) / (r.width / 2 - 24), -1, 1); knob.style.transform = `translateX(${stick.x * (r.width / 2 - 34)}px)`; opt.auto = false }
const endStick = () => { stick.on = false; stick.x = 0; knob.style.transform = '' }
st.addEventListener('pointerdown', (e) => { st.setPointerCapture(e.pointerId); stick.on = true; moveStick(e) }); st.addEventListener('pointermove', (e) => stick.on && moveStick(e)); st.addEventListener('pointerup', endStick); st.addEventListener('pointercancel', endStick)
for (const k of ['go', 'brake']) { const b = $(k); b.addEventListener('pointerdown', () => { pedal[k] = true; opt.auto = false }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => (pedal[k] = false)) }
$('prompt').onclick = () => { openNear(); $('prompt').blur() }

const inp = { throttle: 0, steer: 0, brake: 0, boost: false, help: true }
function readInput() {
  if (state !== 'race') return Object.assign(inp, { throttle: 0, steer: 0, brake: 1, boost: false, help: false })
  if (opt.auto) { const v = V[wrap(car.i + 3 + Math.round(car.v * 0.06))]; return Object.assign(inp, { throttle: car.v < v * 0.96 ? 1 : 0, brake: car.v > v ? clamp((car.v - v) * 0.2, 0, 1) : 0, steer: 0, boost: false, help: true }) }
  const back = keys.has('b') || pedal.brake, go = keys.has('f') || pedal.go
  inp.throttle = go ? 1 : back && car.v < 0.6 ? -1 : 0; inp.brake = keys.has('brake') || (back && car.v >= 0.6) ? 1 : go && car.v < -0.5 ? 1 : 0
  inp.steer = clamp(keys.has('l') - keys.has('r') - stick.x, -1, 1); inp.help = opt.help
  inp.boost = keys.has('boost') || (touch && go && Math.abs(K[wrap(car.i + 20)]) < 0.004 && car.ers > 0.3); return inp
}

// ── skid marks, sparks ──────────────────────────────────────
const o = new THREE.Object3D(), pool = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); o.position.set(0, -50, 0); o.updateMatrix(); for (let i = 0; i < n; i++) m.setMatrixAt(i, o.matrix); m.frustumCulled = false; scene.add(m); return m }
const marks = pool(new THREE.PlaneGeometry(0.34, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#14121a', transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), 700)
const smoke = pool(new THREE.IcosahedronGeometry(0.3, 1), lambert('#efeae6', { transparent: true, opacity: 0.45, depthWrite: false }), 50), sparks = pool(new THREE.BoxGeometry(0.03, 0.03, 0.34), new THREE.MeshBasicMaterial({ color: '#ffd27a' }), 70)
let mn = 0, sn = 0, pn = 0; const parts = (n) => Array.from({ length: n }, () => ({ t: 9, p: new THREE.Vector3(), v: new THREE.Vector3() })), SM = parts(50), SP = parts(70), wp = new THREE.Vector3(), rnd = (k) => (Math.random() - 0.5) * k
const lastM = new THREE.Vector3()
function effects(dt) {
  const slide = Math.max(car.braking > 0.75 && car.v > 14 ? 0.7 : 0, clamp((Math.abs(car.slip) - 0.045) * 14, 0, 1), state === 'race' && car.throttle > 0.7 && car.v > 0.5 && car.v < 11 ? 1 : 0)
  const step = Math.abs(car.v * dt) + 0.05
  if (slide > 0.3 && car.v > 0.5) for (const w of [2, 3]) {
    car.wheels[w].s.getWorldPosition(wp); o.position.set(wp.x, car.y + 0.035, wp.z); o.rotation.set(-car.gp, car.yaw, 0, 'YXZ'); o.scale.set(1, 1, step); o.updateMatrix(); marks.setMatrixAt(mn++ % 700, o.matrix)
    if (Math.random() < 0.35) { const s = SM[sn++ % 50]; s.t = 0; s.p.set(wp.x, car.y + 0.2, wp.z); s.v.set(rnd(1.4), 0.7 + Math.random(), rnd(1.4)) }
  }
  if (car.scrape || car.hit > 2) for (let k = 0; k < (car.hit > 2 ? 12 : 2); k++) { const s = SP[pn++ % 70], q = at(car.s, car.d + Math.sign(car.d) * 1); s.t = 0; s.p.set(q.x, car.y + 0.3 + Math.random() * 0.3, q.z); s.v.set(Math.sin(car.yaw) * car.v * 0.6 + rnd(6), 1.5 + Math.random() * 4, Math.cos(car.yaw) * car.v * 0.6 + rnd(6)) }
  o.rotation.order = 'XYZ'
  SM.forEach((s, i) => { if (s.t > 1.1) return; s.t += dt * 1.4; s.p.addScaledVector(s.v, dt); o.position.copy(s.p); o.rotation.set(i, s.t, 0); o.scale.setScalar(s.t > 1 ? 0 : (0.5 + s.t * 3) * (1 - s.t * 0.6)); o.updateMatrix(); smoke.setMatrixAt(i, o.matrix) })
  SP.forEach((s, i) => { if (s.t > 0.75) return; s.t += dt; s.v.y -= 12 * dt; s.p.addScaledVector(s.v, dt); o.position.copy(s.p); o.scale.setScalar(s.t > 0.7 ? 0 : 1); o.lookAt(wp.copy(s.p).add(s.v)); o.updateMatrix(); sparks.setMatrixAt(i, o.matrix) })
  for (const m of [marks, smoke, sparks]) m.instanceMatrix.needsUpdate = true
  return slide
}

// ── lap timing and travel ───────────────────────────────────
let car, busy = false, lap = { t: 0, on: false, valid: false, half: false }, best = 0, prev = 0
try { best = +localStorage.getItem('best-monaco') || 0 } catch {}
const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`
function lapTick(dt, from) {
  const s = car.i; if (lap.on) lap.t += dt
  if (s > N * 0.45 && s < N * 0.6) lap.half = true
  if (from > N * 0.9 && s < N * 0.1) {                       // crossed the line forwards
    if (lap.on && lap.half && lap.valid) { prev = lap.t; const rec = !best || prev < best; if (!opt.auto && !lap.auto) { if (rec) { best = prev; try { localStorage.setItem('best-monaco', best) } catch {} } audio.win(); toast(rec ? `New best lap: ${fmt(prev)}` : `Lap ${fmt(prev)}`, 5000) } }
    lap = { t: 0, on: true, valid: true, half: false, auto: opt.auto }
  }
  if (opt.auto) lap.auto = true
}
function travel(i, keep) {
  if (busy) return; busy = true; $('wipe').classList.add('on')
  setTimeout(() => { car.reset(i); if (!keep) lap = { t: 0, on: false, valid: false, half: false }; snap = true; state = 'race'; $('wipe').classList.remove('on'); busy = false }, calm ? 0 : 380)
}
// ── garage ──────────────────────────────────────────────────
let garage
const wipe = (fn) => { if (busy) return; busy = true; $('wipe').classList.add('on'); setTimeout(() => { fn(); $('wipe').classList.remove('on'); busy = false }, calm ? 0 : 380) }
const garageEnter = (go) => wipe(() => { keys.clear(); go(); garage.enter() })
const garageLeave = (go) => wipe(() => { go(); garage.leave(scene); car.sync(0); snap = true })
let dragX = null
$('scene').addEventListener('pointerdown', (e) => { if (garage?.active) dragX = e.clientX })
addEventListener('pointermove', (e) => { if (dragX !== null && garage.active) { garage.drag(e.clientX - dragX); dragX = e.clientX } })
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => (dragX = null))
function garageFrame(dt) {
  const r = $('g-panel').getBoundingClientRect(), w = innerWidth, h = innerHeight
  garage.update(dt, w, h, r.left > 1 ? { x: 0, y: 0, w: r.left, h } : { x: 0, y: 0, w, h: Math.max(120, r.top) }, calm); renderer.render(garage.scene, garage.camera); audio.mute()
}
let seq = 0
function grid() { travel(-5); setTimeout(() => startLights(), calm ? 0 : 400) }
function startLights() { state = 'lights'; seq = 0; opt.auto = false; lights.forEach((l) => (l.emissiveIntensity = 0)) }
function lightTick(dt) {
  const a = Math.floor(seq / 0.5); seq += dt; const b = Math.floor(seq / 0.5)
  if (b > a && b >= 1 && b <= 5) { lights[b - 1].emissiveIntensity = 1.8; audio.light(false) }
  if (seq > 3.1) { lights.forEach((l) => (l.emissiveIntensity = 0)); audio.light(true); state = 'race'; lap = { t: 0, on: true, valid: true, half: false }; toast('Go!', 1100) }
}

// ── cameras ─────────────────────────────────────────────────
const cams = ['Chase', 'Onboard', 'High']; let cam = 0, snap = true, fov = 50, shake = 0, orbit = 0.55, camYaw = 0
const cp = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3()
const nextCam = () => { cam = (cam + 1) % 3; snap = true; toast(`${cams[cam]} camera`, 1200) }
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix() }
addEventListener('resize', resize)
function moveCamera(dt) {
  const tall = camera.aspect < 0.8 ? 1.3 : 1, a = Math.abs(car.v), roof = inTunnel(car.i) || inTunnel(wrap(car.i - 6)); let want = 52
  if (state === 'intro') {
    orbit = camera.aspect < 0.8 ? 0.26 + 0.12 * Math.sin(U.uTime.value * 0.35) : 0.4 + 0.24 * Math.sin(U.uTime.value * 0.35); const r = camera.aspect < 0.8 ? 8.8 : 8.6, y = car.gp
    cp.set(car.x + Math.sin(car.yaw + orbit) * r, car.y + 1.7, car.z + Math.cos(car.yaw + orbit) * r); look.set(car.x, car.y + (camera.aspect < 0.8 ? 0.1 : 0.25) + y, car.z); want = camera.aspect < 0.8 ? 62 : 40
  } else if (cam === 1) {
    tmp.set(0, 1.27, -0.24).applyEuler(car.group.rotation); cp.set(car.x, car.y, car.z).add(tmp); tmp.set(0, 0.75, 14).applyEuler(car.group.rotation); look.set(car.x, car.y, car.z).add(tmp); want = 72 + a * 0.12
  } else {
    let dy = car.yaw + car.slip * 0.6 - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); camYaw = snap ? car.yaw : camYaw + dy * (1 - Math.exp(-dt * 7))
    const high = cam === 2 && !roof, r = high ? 17 : (6.3 + a * 0.012) * tall, hgt = high ? 15 : 2.15 * tall, s = Math.sin(camYaw), c = Math.cos(camYaw)
    const bx = car.x - s * r, bz = car.z - c * r, by = car.y + hgt - Math.sin(car.gp) * (high ? 4 : r * 0.9)
    tmp.set(bx, by, bz); if (snap) cp.copy(tmp); else { cp.x = tmp.x; cp.z = tmp.z; cp.y += (tmp.y - cp.y) * (1 - Math.exp(-dt * 10)) }
    look.set(car.x + s * (high ? 5 : 4), car.y + 0.95 + Math.sin(car.gp) * 3, car.z + c * (high ? 5 : 4)); want = (high ? 48 : 54) + a * (calm ? 0 : 0.24) + (car.boost && !calm ? 5 : 0)
    // stay on this side of the walls
    if (!high) { const lim = 8; let m = 1e9, bi = car.i; for (let k = -14; k <= 2; k++) { const q = at(car.i + k), d = (q.x - cp.x) ** 2 + (q.z - cp.z) ** 2; if (d < m) { m = d; bi = car.i + k } } const q = at(bi), rx = -Math.cos(q.yaw), rz = Math.sin(q.yaw), d = (cp.x - q.x) * rx + (cp.z - q.z) * rz; if (Math.abs(d) > lim - 1.6) { const e = d - Math.sign(d) * (lim - 1.6); cp.x -= rx * e; cp.z -= rz * e } cp.y = Math.max(cp.y, q.y + 0.9) }
  }
  fov = snap ? want : fov + (want - fov) * (1 - Math.exp(-dt * 4)); snap = false; if (state === 'intro') { cam = 0 }
  camera.position.copy(cp); if (shake > 0 && !calm) { camera.position.x += rnd(shake); camera.position.y += rnd(shake) } shake = Math.max(0, shake - dt * 0.9)
  camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(look)
  tmp.set(car.x + Math.sin(car.yaw) * 26, car.y, car.z + Math.cos(car.yaw) * 26); const tx = 124 / sun.shadow.mapSize.x * 8; tmp.x = Math.round(tmp.x / tx) * tx; tmp.z = Math.round(tmp.z / tx) * tx
  sun.target.position.copy(tmp); sun.position.copy(tmp).addScaledVector(now.dir, 170)
}

// ── HUD ─────────────────────────────────────────────────────
let mapT = 0
function hud(dt) {
  $('speed').textContent = Math.round(Math.abs(car.v) * 3.6); $('gear').textContent = car.v < -0.5 ? 'R' : Math.abs(car.v) < 0.5 ? 'N' : car.gear
  $('ers').style.transform = `scaleX(${car.ers})`; $('rpm').style.transform = `scaleX(${car.rpm})`
  $('lap-now').textContent = lap.on ? fmt(lap.t) : '0:00.00'; $('lap-best').textContent = best ? fmt(best) : 'None yet'
  if ((mapT -= dt) < 0) { mapT = 0.08; drawMap($('mini'), car) }
  if (nearT > 0) nearT -= dt; else near = null
  if (state === 'race') for (const s of stops) { const d = ((s.i - car.i + N * 1.5) % N) - N / 2; if (d > -4 && d < 45) { near = s; nearT = 3.5 } }
  const b = $('prompt'); b.hidden = !near || state !== 'race'; if (near) { const t = near.view === 'project' ? content.projects[near.arg].title : { about: content.about.title, skills: 'My skills', contact: 'Get in touch' }[near.view]; b.textContent = `Open: ${t}${touch ? '' : ' (Enter)'}` }
}

// ── loop ────────────────────────────────────────────────────
let acc = 0
function update(dt) {
  U.uTime.value += dt; const paused = isOpen(); tun += ((inTunnel(car.i) ? 1 : 0) - tun) * (1 - Math.exp(-dt * 5)); lerpTime(1 - Math.exp(-dt * 1.8))
  if (!paused) {
    if (state === 'lights') lightTick(dt)
    const from = car.i; readInput(); acc += dt; while (acc >= 1 / 120) { car.step(inp, 1 / 120); acc -= 1 / 120 }
    if (state === 'race') lapTick(dt, from)
  } else keys.clear()
  car.sync(paused ? 0 : dt)
  if (car.hit > 1.2) { audio.hit(car.hit * 1.4); shake = Math.min(0.35, car.hit * 0.02) }
  const slide = paused ? 0 : effects(dt); car.hit = 0
  if (state !== 'intro') { audio.engine(paused ? 0.05 : state === 'lights' ? 0.35 + 0.3 * Math.abs(Math.sin(seq * 5)) : Math.max(0.08, car.rpm), paused ? 0 : Math.max(0, car.throttle), inTunnel(car.i), Math.max(slide * 0.8, car.scrape ? 1 : 0)); hud(dt) }
  moveCamera(paused ? 0 : dt)
}

async function boot() {
  resize()
  await Promise.all([document.fonts.load('400 40px "Bowlby One"'), document.fonts.load('700 20px Karla')])
  const step = async (t) => { $('start-label').textContent = t; await new Promise((r) => setTimeout(r, 0)) }
  await step('Laying the track'); buildRoad(scene); buildLand(scene); buildSea(scene)
  await step('Building Monaco'); buildLandmarks(scene); await buildSigns(scene); buildCity(scene); buildTunnel(scene); buildDressing(scene)
  car = new F1(scene, renderer); garage = new Garage(renderer, car); lerpTime(1)
  initUI({ car, opt, toggle, travel, grid, nextTime, nextCam, garageEnter, garageLeave, garageShow: (s, i) => garage.show(s, i) })
  $('start-garage').hidden = false; $('start-garage').onclick = () => open('about')
  const btn = $('start'); btn.disabled = false; $('start-label').textContent = 'Start engine'; $('start-hint').textContent = touch ? 'Plays sound' : 'Sound on. Press M to mute.'
  btn.onclick = () => {
    if (state !== 'intro') return
    $('start-garage').hidden = true; audio.start(); btn.classList.add('gone'); btn.blur(); setTimeout(() => (btn.hidden = true), 450); snap = true; $('hud').hidden = $('dash').hidden = $('lap').hidden = false; startLights()
    if (touch) $('stick').hidden = $('go').hidden = $('brake').hidden = false; else { $('help').hidden = false; setTimeout(() => ($('help').hidden = true), 14000) }
  }
  let last = performance.now()
  renderer.setAnimationLoop((t) => { const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t; if (garage.active) garageFrame(dt); else { update(dt); renderer.render(scene, camera) } })
  if (import.meta.env.DEV) window.game = { car, garage, garageFrame, renderer, scene, camera, keys, opt, update, travel, stops, lapInfo: () => ({ ...lap, prev, best }), setTime: (i) => { ti = i; lerpTime(1) }, setCam: (i) => { cam = i; snap = true }, snap: () => (snap = true), render: () => renderer.render(scene, camera) }
}
boot().catch((e) => { console.error(e); $('start-label').textContent = 'Could not load'; $('start-hint').textContent = 'Reload the page to try again.' })
